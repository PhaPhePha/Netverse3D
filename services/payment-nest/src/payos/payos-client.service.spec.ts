import { BadRequestException } from '@nestjs/common';
import { OrdersService } from '../orders/orders.service';
import { PayOsClientService } from './payos-client.service';
import { buildVietQrPayload, computeCrc16Ccitt } from './vietqr.util';

describe('PayOsClientService & VietQR Utility (Sprint 2)', () => {
  it('generates a valid VietQR EMVCo payload with matching CRC-16/CCITT-FALSE checksum', () => {
    const qr = buildVietQrPayload({
      bin: '970422',
      accountNumber: '080206006982',
      amountVnd: 2000,
      description: 'NV3D 123456',
    });

    expect(qr.startsWith('000201010212')).toBe(true);
    expect(qr).toContain('A000000727');
    expect(qr).toContain('5303704');
    expect(qr).toContain('54042000');
    expect(qr).toContain('5802VN');

    const bodyWithCrcTag = qr.slice(0, -4);
    const embeddedCrc = qr.slice(-4);
    expect(embeddedCrc).toBe(computeCrc16Ccitt(bodyWithCrcTag));
  });

  it('creates sandbox simulator order with checkoutUrl, VietQR code, and bank info', async () => {
    const payosClient = new PayOsClientService();
    const ordersService = new OrdersService(payosClient);

    const order = await ordersService.createOrder({
      userId: 'player-01',
      cafeId: 'cyberzone-q1',
      packageId: 'pkg-1h',
      packageName: 'Gói 1 giờ',
      amountVnd: 2000,
      durationMinutes: 60,
    });

    expect(order.status).toBe('PENDING');
    expect(order.providerMode).toBe('sandbox-simulator');
    expect(order.checkoutUrl).toContain(String(order.orderCode));
    expect(order.qrCode.startsWith('000201010212')).toBe(true);
    expect(order.bankInfo.bin).toBe('970422');
  });

  it('allows cancelling PENDING orders and rejects cancelling PAID orders', async () => {
    const payosClient = new PayOsClientService();
    const ordersService = new OrdersService(payosClient);

    const pendingOrder = await ordersService.createOrder({
      userId: 'player-02',
      cafeId: 'cyberzone-q1',
      packageId: 'pkg-30m',
      amountVnd: 1000,
      durationMinutes: 30,
    });
    const cancelled = await ordersService.cancelOrder(pendingOrder.orderCode);
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.cancelledAt).not.toBeNull();

    const paidOrder = await ordersService.createOrder({
      userId: 'player-03',
      cafeId: 'cyberzone-q1',
      packageId: 'pkg-1h',
      amountVnd: 2000,
      durationMinutes: 60,
    });
    ordersService.markOrderPaid(paidOrder.orderCode);

    await expect(ordersService.cancelOrder(paidOrder.orderCode)).rejects.toThrow(
      BadRequestException,
    );
  });
});
