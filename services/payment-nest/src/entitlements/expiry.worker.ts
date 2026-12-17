import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EntitlementsService } from './entitlements.service';

/**
 * Background Worker: Periodically revokes expired RentalEntitlements
 * (and in Sprint 4 publishes `rental.entitlement.updated` to Redpanda/Kafka).
 */
@Injectable()
export class ExpiryWorker {
  private readonly logger = new Logger(ExpiryWorker.name);

  constructor(private readonly entitlementsService: EntitlementsService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  handleEntitlementExpiration(): number {
    const revoked = this.entitlementsService.expireOverdueEntitlements();
    if (revoked > 0) {
      this.logger.log(`Revoked ${revoked} expired virtual PC entitlement(s).`);
    }
    return revoked;
  }
}
