import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { loadPaymentConfig } from '../config/payment.config';
import { WebhookEventLog, WebhookProcessStatus } from '../domain/payment.types';
import { EntitlementsService } from '../entitlements/entitlements.service';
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
}

@Injectable()
export class WebhooksService {
  private readonly processedOrderCodes = new Set<number>();
  private readonly eventLogs: WebhookEventLog[] = [];

  constructor(
    private readonly ordersService: OrdersService,
    private readonly entitlementsService: EntitlementsService,
  ) {}

  handlePayOsWebhook(
    payload: PayOsWebhookDto,
    checksumKeyOverride?: string,
  ): WebhookHandleResult {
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

    // Idempotency Guard: Replay of an already-processed orderCode never double-grants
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
      };
    }

    // Atomic state transition (M2-M3: PostgreSQL SELECT FOR UPDATE + Kafka publish)
    this.processedOrderCodes.add(orderCode);
    this.ordersService.markOrderPaid(orderCode);
    const { entitlement, created } = this.entitlementsService.grantOnceForOrder(order);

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
