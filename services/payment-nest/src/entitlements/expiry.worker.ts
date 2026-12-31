import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { randomUUID } from 'crypto';
import { KafkaBusService } from '../kafka/kafka-bus.service';
import { EntitlementsService } from './entitlements.service';

/**
 * Background Worker: Periodically revokes expired RentalEntitlements
 * and publishes `rental.entitlement.updated` (action: EXPIRED) to Redpanda/Kafka.
 */
@Injectable()
export class ExpiryWorker {
  private readonly logger = new Logger(ExpiryWorker.name);

  constructor(
    private readonly entitlementsService: EntitlementsService,
    private readonly kafkaBusService?: KafkaBusService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleEntitlementExpiration(): Promise<number> {
    const expiredList = this.entitlementsService.expireOverdueEntitlementsAndReturn();
    if (expiredList.length === 0) {
      return 0;
    }

    const nowIso = new Date().toISOString();
    if (this.kafkaBusService) {
      for (const ent of expiredList) {
        await this.kafkaBusService.publishEntitlementUpdated({
          eventType: 'RENTAL_ENTITLEMENT_UPDATED',
          eventId: randomUUID(),
          action: 'EXPIRED',
          entitlementId: ent.id,
          orderId: ent.orderId,
          userId: ent.userId,
          cafeId: ent.cafeId,
          status: 'EXPIRED',
          expiresAt: ent.expiresAt,
          occurredAt: nowIso,
        });
      }
    }

    this.logger.log(`Revoked ${expiredList.length} expired virtual PC entitlement(s).`);
    return expiredList.length;
  }
}
