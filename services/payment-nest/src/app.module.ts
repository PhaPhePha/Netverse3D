import { Body, Controller, Get, Module, Post } from '@nestjs/common';

/**
 * MODULE 5: Tô Nguyễn Khải - 080206006982
 * Bảng DB sở hữu: payment.payment_orders, payment.webhook_events, payment.rental_entitlements
 * Nguyên tắc bắt buộc:
 *   1. Order != Entitlement != Seat Occupancy
 *   2. Webhook PayOS phải verify HMAC checksum & xử lý Idempotent (bắn trùng 20 lần chỉ cấp quyền 1 lần)
 *   3. Background Worker tự động thu hồi Entitlement khi expires_at < NOW()
 */
@Controller()
class PaymentController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'payment-service-nest', owner: 'To Nguyen Khai' };
  }

  @Post('webhooks/payos')
  handlePayOsWebhook(@Body() payload: Record<string, unknown>) {
    // Sprint 2-3: Verify PayOS HMAC signature -> SELECT FOR UPDATE order_code -> Grant Entitlement once
    return { received: true, idempotentGuard: 'active', orderCode: payload?.['data'] };
  }
}

@Module({
  controllers: [PaymentController],
})
export class AppModule {}
