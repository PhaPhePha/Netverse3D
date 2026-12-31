import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { KafkaBusService } from '../kafka/kafka-bus.service';
import { OrdersService } from '../orders/orders.service';
import { WebhooksService } from '../webhooks/webhooks.service';

@ApiTags('Reconciliation & Ops (Mod 5)')
@Controller('reconciliation')
export class ReconciliationController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly entitlementsService: EntitlementsService,
    private readonly webhooksService: WebhooksService,
    private readonly kafkaBusService: KafkaBusService,
  ) {}

  @Get('summary')
  @ApiOperation({ summary: 'Tổng hợp đối soát Order vs Entitlement, Webhook Replay & Kafka Bus' })
  getReconciliationSummary() {
    const orders = this.ordersService.listOrders();
    const entitlements = this.entitlementsService.listAll();
    const events = this.webhooksService.listEventLogs();
    const kafka = this.kafkaBusService.getStatus();

    const paidOrders = orders.filter((o) => o.status === 'PAID');
    const duplicateWebhooksBlocked = events.filter(
      (e) => e.processedStatus === 'DUPLICATE_IGNORED',
    ).length;
    const invalidSignaturesBlocked = events.filter(
      (e) => e.processedStatus === 'INVALID_SIGNATURE',
    ).length;

    return {
      generatedAt: new Date().toISOString(),
      orders: {
        total: orders.length,
        paid: paidOrders.length,
        pending: orders.filter((o) => o.status === 'PENDING').length,
        cancelled: orders.filter((o) => o.status === 'CANCELLED').length,
        totalPaidAmountVnd: paidOrders.reduce((sum, o) => sum + o.amountVnd, 0),
      },
      entitlements: {
        total: entitlements.length,
        active: entitlements.filter((e) => e.status === 'ACTIVE').length,
        expired: entitlements.filter((e) => e.status === 'EXPIRED').length,
      },
      webhooks: {
        totalReceived: events.length,
        duplicateReplaysBlocked: duplicateWebhooksBlocked,
        invalidSignaturesBlocked,
      },
      kafka: {
        connected: kafka.connected,
        publishedCount: kafka.publishedCount,
        topicsReady: kafka.requiredTopics.every((t) => kafka.existingTopics.includes(t)),
      },
      consistent: paidOrders.length === entitlements.length,
    };
  }
}
