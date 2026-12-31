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

  grantOnceForOrder(
    order: PaymentOrder,
    now: Date = new Date(),
  ): {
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

  checkActiveEntitlement(
    userId: string,
    cafeId: string,
    now: Date = new Date(),
  ): {
    authorized: boolean;
    remainingSeconds: number;
    entitlement: RentalEntitlement | null;
  } {
    const nowMs = now.getTime();
    let best: RentalEntitlement | null = null;

    for (const ent of this.entitlementsByOrderId.values()) {
      if (
        ent.userId === userId &&
        ent.cafeId === cafeId &&
        ent.status === 'ACTIVE' &&
        Date.parse(ent.expiresAt) > nowMs
      ) {
        if (!best || Date.parse(ent.expiresAt) > Date.parse(best.expiresAt)) {
          best = ent;
        }
      }
    }

    if (!best) {
      return { authorized: false, remainingSeconds: 0, entitlement: null };
    }

    return {
      authorized: true,
      remainingSeconds: Math.max(0, Math.floor((Date.parse(best.expiresAt) - nowMs) / 1000)),
      entitlement: best,
    };
  }

  expireOverdueEntitlementsAndReturn(now: Date = new Date()): RentalEntitlement[] {
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const expired: RentalEntitlement[] = [];

    for (const ent of this.entitlementsByOrderId.values()) {
      if (ent.status === 'ACTIVE' && Date.parse(ent.expiresAt) <= nowMs) {
        ent.status = 'EXPIRED';
        ent.revokedAt = nowIso;
        ent.updatedAt = nowIso;
        expired.push(ent);
      }
    }

    return expired;
  }

  expireOverdueEntitlements(now: Date = new Date()): number {
    return this.expireOverdueEntitlementsAndReturn(now).length;
  }

  listAll(): RentalEntitlement[] {
    return Array.from(this.entitlementsByOrderId.values());
  }
}
