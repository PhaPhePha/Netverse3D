import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PaymentOrder, RentalEntitlement } from '../domain/payment.types';

/**
 * Manages time-bound Virtual PC Rental Entitlements (Order != Entitlement != Seat Occupancy).
 * Enforces 1:1 uniqueness on orderId so no order can ever double-grant an entitlement.
 */
@Injectable()
export class EntitlementsService {
  private readonly entitlementsByOrderId = new Map<string, RentalEntitlement>();

  grantOnceForOrder(order: PaymentOrder, now: Date = new Date()): {
    entitlement: RentalEntitlement;
    created: boolean;
  } {
    const existing = this.entitlementsByOrderId.get(order.id);
    if (existing) {
      return { entitlement: existing, created: false };
    }

    const startsAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + order.durationMinutes * 60 * 1000).toISOString();

    const entitlement: RentalEntitlement = {
      id: randomUUID(),
      orderId: order.id,
      userId: order.userId,
      cafeId: order.cafeId,
      status: 'ACTIVE',
      startsAt,
      expiresAt,
      revokedAt: null,
      createdAt: startsAt,
      updatedAt: startsAt,
    };

    this.entitlementsByOrderId.set(order.id, entitlement);
    return { entitlement, created: true };
  }

  checkActiveEntitlement(userId: string, cafeId: string, now: Date = new Date()): {
    authorized: boolean;
    entitlement: RentalEntitlement | null;
  } {
    const nowMs = now.getTime();
    for (const ent of this.entitlementsByOrderId.values()) {
      if (
        ent.userId === userId &&
        ent.cafeId === cafeId &&
        ent.status === 'ACTIVE' &&
        Date.parse(ent.expiresAt) > nowMs
      ) {
        return { authorized: true, entitlement: ent };
      }
    }
    return { authorized: false, entitlement: null };
  }

  expireOverdueEntitlements(now: Date = new Date()): number {
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    let expiredCount = 0;

    for (const ent of this.entitlementsByOrderId.values()) {
      if (ent.status === 'ACTIVE' && Date.parse(ent.expiresAt) <= nowMs) {
        ent.status = 'EXPIRED';
        ent.revokedAt = nowIso;
        ent.updatedAt = nowIso;
        expiredCount += 1;
      }
    }

    return expiredCount;
  }

  listAll(): RentalEntitlement[] {
    return Array.from(this.entitlementsByOrderId.values());
  }
}
