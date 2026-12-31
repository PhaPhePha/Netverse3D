import { UnauthorizedException } from '@nestjs/common';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { KafkaBusService } from '../kafka/kafka-bus.service';
import { OrdersService } from '../orders/orders.service';
import { PayOsClientService } from '../payos/payos-client.service';
import { computePayOsHmacSignature } from '../payos/payos-signature.util';
import { WebhooksService } from './webhooks.service';

describe('WebhooksService (HMAC + 20x Replay Idempotency + Kafka Publish + Expiry)', () => {
  const checksumKey = 'unit_test_checksum_key_netverse3d';
  let payosClientService: PayOsClientService;
  let ordersService: OrdersService;
  let entitlementsService: EntitlementsService;
  let kafkaMock: jest.Mocked<
    Pick<KafkaBusService, 'publishPaymentVerified' | 'publishEntitlementUpdated'>
  >;
  let webhooksService: WebhooksService;

  beforeEach(() => {
    payosClientService = new PayOsClientService();
    ordersService = new OrdersService(payosClientService);
    entitlementsService = new EntitlementsService();
    kafkaMock = {
      publishPaymentVerified: jest.fn().mockResolvedValue(true),
      publishEntitlementUpdated: jest.fn().mockResolvedValue(true),
    };
    webhooksService = new WebhooksService(
      ordersService,
      entitlementsService,
      kafkaMock as unknown as KafkaBusService,
    );
  });

  it('rejects webhook with invalid HMAC signature and never grants entitlement or publishes Kafka', async () => {
    const order = await ordersService.createOrder({
      userId: 'user-01',
      cafeId: 'cafe-demo',
      packageId: 'pkg-1h',
      amountVnd: 2000,
      durationMinutes: 60,
    });

    await expect(
      webhooksService.handlePayOsWebhook(
        {
          code: '00',
          desc: 'success',
          data: { orderCode: order.orderCode, amount: order.amountVnd },
          signature: 'forged_signature_123',
        },
        checksumKey,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(ordersService.getByOrderCodeOrThrow(order.orderCode).status).toBe('PENDING');
    expect(entitlementsService.listAll()).toHaveLength(0);
    expect(kafkaMock.publishPaymentVerified).not.toHaveBeenCalled();
    expect(kafkaMock.publishEntitlementUpdated).not.toHaveBeenCalled();
  });

  it('grants entitlement and publishes Kafka events strictly ONCE even when replayed 20 times', async () => {
    const order = await ordersService.createOrder({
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
      const res = await webhooksService.handlePayOsWebhook(
        { code: '00', desc: 'success', data, signature },
        checksumKey,
      );
      if (res.entitlementGranted) grantedCount += 1;
      if (res.status === 'DUPLICATE_IGNORED') duplicateCount += 1;
    }

    expect(grantedCount).toBe(1);
    expect(duplicateCount).toBe(19);
    expect(kafkaMock.publishPaymentVerified).toHaveBeenCalledTimes(1);
    expect(kafkaMock.publishEntitlementUpdated).toHaveBeenCalledTimes(1);
    expect(ordersService.getByOrderCodeOrThrow(order.orderCode).status).toBe('PAID');
    expect(entitlementsService.listAll()).toHaveLength(1);
    expect(entitlementsService.checkActiveEntitlement('user-02', 'cafe-demo').authorized).toBe(true);
  });

  it('revokes overdue entitlements automatically via expiry logic', async () => {
    const order = await ordersService.createOrder({
      userId: 'user-03',
      cafeId: 'cafe-demo',
      packageId: 'pkg-30m',
      amountVnd: 1000,
      durationMinutes: 30,
    });

    const startTime = new Date('2026-12-31T10:00:00.000Z');
    entitlementsService.grantOnceForOrder(order, startTime);

    const beforeExpiry = new Date('2026-12-31T10:15:00.000Z');
    expect(entitlementsService.expireOverdueEntitlements(beforeExpiry)).toBe(0);
    expect(entitlementsService.checkActiveEntitlement('user-03', 'cafe-demo', beforeExpiry).authorized).toBe(true);

    const afterExpiry = new Date('2026-12-31T10:31:00.000Z');
    expect(entitlementsService.expireOverdueEntitlements(afterExpiry)).toBe(1);
    expect(entitlementsService.checkActiveEntitlement('user-03', 'cafe-demo', afterExpiry).authorized).toBe(false);
  });
});
