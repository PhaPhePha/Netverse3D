import { Controller, Get } from '@nestjs/common';
import { loadPaymentConfig } from '../config/payment.config';

@Controller()
export class HealthController {
  private readonly startedAt = new Date().toISOString();

  @Get('health')
  health() {
    const config = loadPaymentConfig();
    const payosConfigured =
      Boolean(config.payosChecksumKey) &&
      config.payosChecksumKey !== 'your_payos_checksum_key';

    return {
      status: 'ok',
      service: 'payment-service-nest',
      owner: 'To Nguyen Khai',
      module: 'Module 5 - PayOS Payment, Entitlement & DevOps',
      schema: 'payment',
      payosMode: payosConfigured ? 'hmac-strict' : 'dev-sandbox-stub',
      kafkaTopics: [
        config.kafkaTopicPaymentVerified,
        config.kafkaTopicEntitlementUpdated,
      ],
      startedAt: this.startedAt,
      uptimeSec: Math.floor(process.uptime()),
    };
  }
}
