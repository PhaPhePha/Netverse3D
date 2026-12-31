import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PaymentOrder } from '../domain/payment.types';
import { PayOsClientService } from '../payos/payos-client.service';
import { CreateOrderDto } from './dto/create-order.dto';

/**
 * Manages PayOS Payment Orders (Order != Entitlement != Seat Occupancy).
 * Sprint 2: Integrates PayOsClientService (@payos/node Sandbox SDK + VietQR simulator fallback).
 */
@Injectable()
export class OrdersService {
  private readonly ordersByCode = new Map<number, PaymentOrder>();
  private orderSequence = 100;

  constructor(private readonly payosClientService: PayOsClientService) {}

  async createOrder(dto: CreateOrderDto): Promise<PaymentOrder> {
    const now = new Date();
    // PayOS orderCode must be a positive safe integer (<= 9007199254740991, typically <= 13 digits)
    const seq = this.orderSequence++;
    const orderCode = Number(`${Math.floor(now.getTime() / 1000)}${String(seq % 1000).padStart(3, '0')}`);
    const expiresDate = new Date(now.getTime() + 15 * 60 * 1000);
    const expiresAtUnix = Math.floor(expiresDate.getTime() / 1000);
    const packageName = dto.packageName?.trim() || `Gói ${dto.durationMinutes} phút`;
    const description = `NV3D ${orderCode}`.slice(0, 25);

    const payosLink = await this.payosClientService.createPaymentLink({
      orderCode,
      amountVnd: dto.amountVnd,
      description,
      itemName: `${packageName} (${dto.cafeId})`,
      expiresAtUnix,
    });

    const order: PaymentOrder = {
      id: randomUUID(),
      orderCode,
      userId: dto.userId,
      cafeId: dto.cafeId,
      packageId: dto.packageId,
      packageName,
      amountVnd: dto.amountVnd,
      durationMinutes: dto.durationMinutes,
      status: 'PENDING',
      providerMode: payosLink.providerMode,
      payosPaymentLinkId: payosLink.payosPaymentLinkId,
      checkoutUrl: payosLink.checkoutUrl,
      qrCode: payosLink.qrCode,
      bankInfo: payosLink.bankInfo,
      expiresAt: expiresDate.toISOString(),
      paidAt: null,
      cancelledAt: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.ordersByCode.set(orderCode, order);
    return order;
  }

  findByOrderCode(orderCode: number): PaymentOrder | undefined {
    return this.ordersByCode.get(orderCode);
  }

  getByOrderCodeOrThrow(orderCode: number): PaymentOrder {
    const order = this.ordersByCode.get(orderCode);
    if (!order) {
      throw new NotFoundException(`Order ${orderCode} not found`);
    }
    return order;
  }

  markOrderPaid(orderCode: number): PaymentOrder | undefined {
    const order = this.ordersByCode.get(orderCode);
    if (!order) {
      return undefined;
    }
    if (order.status === 'PAID') {
      return order;
    }
    const nowIso = new Date().toISOString();
    order.status = 'PAID';
    order.paidAt = nowIso;
    order.updatedAt = nowIso;
    return order;
  }

  async cancelOrder(orderCode: number, reason = 'Cancelled by user'): Promise<PaymentOrder> {
    const order = this.getByOrderCodeOrThrow(orderCode);
    if (order.status === 'PAID') {
      throw new BadRequestException(`Cannot cancel order ${orderCode} because it is already PAID`);
    }
    if (order.status === 'CANCELLED') {
      return order;
    }

    await this.payosClientService.cancelPaymentLink(orderCode, reason);

    const nowIso = new Date().toISOString();
    order.status = 'CANCELLED';
    order.cancelledAt = nowIso;
    order.updatedAt = nowIso;
    return order;
  }

  listOrders(userId?: string): PaymentOrder[] {
    const all = Array.from(this.ordersByCode.values()).sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
    if (!userId) {
      return all;
    }
    return all.filter((o) => o.userId === userId);
  }
}
