import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { loadPaymentConfig } from '../config/payment.config';
import { WebhookEventLog, WebhookProcessStatus } from '../domain/payment.types';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { KafkaBusService } from '../kafka/kafka-bus.service';
import { OrdersService } from '../orders/orders.service';
import { verifyPayOsWebhookSignature } from '../payos/payos-signature.util';
import { PayOsWebhookDto } from './dto/payos-webhook.dto';

export interface WebhookHandleResult {
  received: boolean;
  idempotentGuard: 'active';
  status: WebhookProcessStatus;
  orderCode: number;
  entitlementGranted: boolean;
  entitlementId: string | null;
  kafkaPublished: {
    paymentVerified: boolean;
    entitlementUpdated: boolean;
  };
}

@Injectable()
export class WebhooksService {
  private readonly processedOrderCodes = new Set<number>();
  private readonly eventLogs: WebhookEventLog[] = [];

  constructor(
    private readonly ordersService: OrdersService,
    private readonly entitlementsService: EntitlementsService,
    private readonly kafkaBusService?: KafkaBusService,
  ) {}

  async handlePayOsWebhook(
    payload: PayOsWebhookDto,
    checksumKeyOverride?: string,
  ): Promise<WebhookHandleResult> {
    const config = loadPaymentConfig();
    const configuredKey = checksumKeyOverride ?? config.payosChecksumKey;
    const strictVerificationEnabled =
      Boolean(configuredKey) && configuredKey !== 'your_payos_checksum_key';

    const data = payload.data ?? {};
    const orderCode = Number(data['orderCode'] ?? 0);
    const nowIso = new Date().toISOString();

    const eventHash = createHash('sha256')
      .update(JSON.stringify({ orderCode, code: payload.code, data }))
      .digest('hex');

    const signatureValid = strictVerificationEnabled
      ? verifyPayOsWebhookSignature(data, payload.signature, configuredKey)
      : true;

    if (!signatureValid) {
      this.recordEvent({
        orderCode,
        eventHash,
        signatureValid: false,
        processedStatus: 'INVALID_SIGNATURE',
        rawPayload: payload as unknown as Record<string, unknown>,
        nowIso,
      });
      throw new UnauthorizedException('Invalid PayOS HMAC signature');
    }

    // Idempotency Guard: Replay of an already-processed orderCode never double-grants or re-publishes
    if (orderCode > 0 && this.processedOrderCodes.has(orderCode)) {
      this.recordEvent({
        orderCode,
        eventHash,
        signatureValid: true,
        processedStatus: 'DUPLICATE_IGNORED',
        rawPayload: payload as unknown as Record<string, unknown>,
        nowIso,
      });
      return {
        received: true,
        idempotentGuard: 'active',
        status: 'DUPLICATE_IGNORED',
        orderCode,
        entitlementGranted: false,
        entitlementId: null,
        kafkaPublished: {
          paymentVerified: false,
          entitlementUpdated: false,
        },
      };
    }

    const order = this.ordersService.findByOrderCode(orderCode);
    if (!order) {
      this.recordEvent({
        orderCode,
        eventHash,
        signatureValid: true,
        processedStatus: 'ORDER_NOT_FOUND',
        rawPayload: payload as unknown as Record<string, unknown>,
        nowIso,
      });
      return {
        received: true,
        idempotentGuard: 'active',
        status: 'ORDER_NOT_FOUND',
        orderCode,
        entitlementGranted: false,
        entitlementId: null,
        kafkaPublished: {
          paymentVerified: false,
          entitlementUpdated: false,
        },
      };
    }

    // Atomic state transition: Order PAID -> Grant Entitlement ONCE -> Publish Kafka events ONCE
    this.processedOrderCodes.add(orderCode);
    this.ordersService.markOrderPaid(orderCode);
    const { entitlement, created } = this.entitlementsService.grantOnceForOrder(order);

    let paymentVerifiedPublished = false;
    let entitlementUpdatedPublished = false;

    if (created && this.kafkaBusService) {
      paymentVerifiedPublished = await this.kafkaBusService.publishPaymentVerified({
        eventType: 'PAYMENT_ORDER_VERIFIED',
        eventId: randomUUID(),
        orderId: order.id,
        orderCode: order.orderCode,
        userId: order.userId,
        cafeId: order.cafeId,
        packageId: order.packageId,
        amountVnd: order.amountVnd,
        durationMinutes: order.durationMinutes,
        verifiedAt: nowIso,
      });

      entitlementUpdatedPublished = await this.kafkaBusService.publishEntitlementUpdated({
        eventType: 'RENTAL_ENTITLEMENT_UPDATED',
        eventId: randomUUID(),
        action: 'GRANTED',
        entitlementId: entitlement.id,
        orderId: order.id,
        userId: order.userId,
        cafeId: order.cafeId,
        status: entitlement.status,
        expiresAt: entitlement.expiresAt,
        occurredAt: nowIso,
      });
    }

    this.recordEvent({
      orderCode,
      eventHash,
      signatureValid: true,
      processedStatus: created ? 'PROCESSED' : 'DUPLICATE_IGNORED',
      rawPayload: payload as unknown as Record<string, unknown>,
      nowIso,
    });

    return {
      received: true,
      idempotentGuard: 'active',
      status: created ? 'PROCESSED' : 'DUPLICATE_IGNORED',
      orderCode,
      entitlementGranted: created,
      entitlementId: entitlement.id,
      kafkaPublished: {
        paymentVerified: paymentVerifiedPublished,
        entitlementUpdated: entitlementUpdatedPublished,
      },
    };
  }

  listEventLogs(): WebhookEventLog[] {
    return [...this.eventLogs];
  }

  private recordEvent(params: {
    orderCode: number;
    eventHash: string;
    signatureValid: boolean;
    processedStatus: WebhookProcessStatus;
    rawPayload: Record<string, unknown>;
    nowIso: string;
  }): void {
    this.eventLogs.push({
      id: randomUUID(),
      orderCode: params.orderCode,
      eventHash: params.eventHash,
      signatureValid: params.signatureValid,
      processedStatus: params.processedStatus,
      rawPayload: params.rawPayload,
      receivedAt: params.nowIso,
      processedAt: params.nowIso,
    });
  }
}
