import { UnauthorizedException } from '@nestjs/common';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { OrdersService } from '../orders/orders.service';
import { computePayOsHmacSignature } from '../payos/payos-signature.util';
import { WebhooksService } from './webhooks.service';

describe('WebhooksService (HMAC + 20x Replay Idempotency + Expiry)', () => {
  const checksumKey = 'unit_test_checksum_key_netverse3d';
  let ordersService: OrdersService;
  let entitlementsService: EntitlementsService;
  let webhooksService: WebhooksService;

  beforeEach(() => {
    ordersService = new OrdersService();
    entitlementsService = new EntitlementsService();
    webhooksService = new WebhooksService(ordersService, entitlementsService);
  });

  it('rejects webhook with invalid HMAC signature and never grants entitlement', () => {
    const order = ordersService.createOrder({
      userId: 'user-01',
      cafeId: 'cafe-demo',
      packageId: 'pkg-1h',
      amountVnd: 2000,
      durationMinutes: 60,
    });

    expect(() =>
      webhooksService.handlePayOsWebhook(
        {
          code: '00',
          desc: 'success',
          data: { orderCode: order.orderCode, amount: order.amountVnd },
          signature: 'forged_signature_123',
        },
        checksumKey,
      ),
    ).toThrow(UnauthorizedException);

    expect(ordersService.getByOrderCodeOrThrow(order.orderCode).status).toBe('PENDING');
    expect(entitlementsService.listAll()).toHaveLength(0);
  });

  it('grants entitlement strictly ONCE even when replayed 20 times with valid HMAC signature', () => {
    const order = ordersService.createOrder({
      userId: 'user-02',
      cafeId: 'cafe-demo',
      packageId: 'pkg-2h',
      amountVnd: 4000,
      durationMinutes: 120,
    });

    const data = { orderCode: order.orderCode, amount: order.amountVnd, description: 'REPLAY_20X' };
    const signature = computePayOsHmacSignature(data, checksumKey);

    let grantedCount = 0;
    let duplicateCount = 0;

    for (let i = 0; i < 20; i += 1) {
      const res = webhooksService.handlePayOsWebhook(
        { code: '00', desc: 'success', data, signature },
        checksumKey,
      );
      if (res.entitlementGranted) grantedCount += 1;
      if (res.status === 'DUPLICATE_IGNORED') duplicateCount += 1;
    }

    expect(grantedCount).toBe(1);
    expect(duplicateCount).toBe(19);
    expect(ordersService.getByOrderCodeOrThrow(order.orderCode).status).toBe('PAID');
    expect(entitlementsService.listAll()).toHaveLength(1);
    expect(entitlementsService.checkActiveEntitlement('user-02', 'cafe-demo').authorized).toBe(true);
  });

  it('revokes overdue entitlements automatically via expiry logic', () => {
    const order = ordersService.createOrder({
      userId: 'user-03',
      cafeId: 'cafe-demo',
      packageId: 'pkg-30m',
      amountVnd: 1000,
      durationMinutes: 30,
    });

    const startTime = new Date('2026-12-17T10:00:00.000Z');
    entitlementsService.grantOnceForOrder(order, startTime);

    const beforeExpiry = new Date('2026-12-17T10:15:00.000Z');
    expect(entitlementsService.expireOverdueEntitlements(beforeExpiry)).toBe(0);
    expect(entitlementsService.checkActiveEntitlement('user-03', 'cafe-demo', beforeExpiry).authorized).toBe(true);

    const afterExpiry = new Date('2026-12-17T10:31:00.000Z');
    expect(entitlementsService.expireOverdueEntitlements(afterExpiry)).toBe(1);
    expect(entitlementsService.checkActiveEntitlement('user-03', 'cafe-demo', afterExpiry).authorized).toBe(false);
  });
});
