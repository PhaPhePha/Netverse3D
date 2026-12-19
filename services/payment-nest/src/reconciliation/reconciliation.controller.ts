import { Controller, Get } from '@nestjs/common';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { OrdersService } from '../orders/orders.service';
import { WebhooksService } from '../webhooks/webhooks.service';

@Controller('reconciliation')
export class ReconciliationController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly entitlementsService: EntitlementsService,
    private readonly webhooksService: WebhooksService,
  ) {}

  @Get('summary')
  getReconciliationSummary() {
    const orders = this.ordersService.listOrders();
    const entitlements = this.entitlementsService.listAll();
    const events = this.webhooksService.listEventLogs();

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
      consistent: paidOrders.length === entitlements.length,
    };
  }
}
