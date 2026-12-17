import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PaymentOrder } from '../domain/payment.types';
import { CreateOrderDto } from './dto/create-order.dto';

/**
 * Manages PayOS Payment Orders (M1 in-memory scaffold; Sprint 2-3 persists to PostgreSQL payment.payment_orders).
 * Strictly separated from RentalEntitlement (Order != Entitlement).
 */
@Injectable()
export class OrdersService {
  private readonly ordersByCode = new Map<number, PaymentOrder>();
  private orderSequence = 1000;

  createOrder(dto: CreateOrderDto): PaymentOrder {
    const now = new Date();
    const orderCode = Number(`${Math.floor(now.getTime() / 1000)}${this.orderSequence++ % 1000}`);
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

    const order: PaymentOrder = {
      id: randomUUID(),
      orderCode,
      userId: dto.userId,
      cafeId: dto.cafeId,
      packageId: dto.packageId,
      amountVnd: dto.amountVnd,
      durationMinutes: dto.durationMinutes,
      status: 'PENDING',
      checkoutUrl: `https://pay.payos.vn/web/sandbox-${orderCode}`,
      qrCode: `00020101021238570010A000000727012700069704220113NETVERSE${orderCode}53037045404${dto.amountVnd}5802VN`,
      expiresAt,
      paidAt: null,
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

  listOrders(userId?: string): PaymentOrder[] {
    const all = Array.from(this.ordersByCode.values());
    if (!userId) {
      return all;
    }
    return all.filter((o) => o.userId === userId);
  }
}
