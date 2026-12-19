import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { EntitlementsController } from './entitlements/entitlements.controller';
import { EntitlementsService } from './entitlements/entitlements.service';
import { ExpiryWorker } from './entitlements/expiry.worker';
import { HealthController } from './health/health.controller';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { ReconciliationController } from './reconciliation/reconciliation.controller';
import { WebhooksController } from './webhooks/webhooks.controller';
import { WebhooksService } from './webhooks/webhooks.service';

/**
 * MODULE 5: Tô Nguyễn Khải - 080206006982
 * Bảng DB sở hữu: payment.payment_orders, payment.webhook_events, payment.rental_entitlements
 * Nguyên tắc bắt buộc:
 *   1. Order != Entitlement != Seat Occupancy
 *   2. Webhook PayOS phải verify HMAC checksum & xử lý Idempotent (bắn trùng 20 lần chỉ cấp quyền 1 lần)
 *   3. Background Worker tự động thu hồi Entitlement khi expires_at <= NOW()
 */
@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [
    HealthController,
    OrdersController,
    WebhooksController,
    EntitlementsController,
    ReconciliationController,
  ],
  providers: [OrdersService, EntitlementsService, WebhooksService, ExpiryWorker],
})
export class AppModule {}
