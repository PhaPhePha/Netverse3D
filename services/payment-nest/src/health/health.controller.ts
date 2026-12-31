import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { KafkaBusService } from '../kafka/kafka-bus.service';
import { PayOsClientService } from '../payos/payos-client.service';

@ApiTags('Health (Mod 5)')
@Controller()
export class HealthController {
  private readonly startedAt = new Date().toISOString();

  constructor(
    private readonly payosClientService: PayOsClientService,
    private readonly kafkaBusService: KafkaBusService,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Trạng thái sức khỏe Payment Service, PayOS SDK & Kafka Event Bus' })
  health() {
    const kafka = this.kafkaBusService.getStatus();
    return {
      status: 'ok',
      service: 'payment-service-nest',
      owner: 'To Nguyen Khai',
      module: 'Module 5 - PayOS Payment, Entitlement & DevOps',
      schema: 'payment',
      payosMode: this.payosClientService.getProviderMode(),
      kafka: {
        enabled: kafka.enabled,
        connected: kafka.connected,
        brokers: kafka.brokers,
        topicsReady: kafka.requiredTopics.every((t) => kafka.existingTopics.includes(t)),
        publishedCount: kafka.publishedCount,
      },
      kafkaTopics: kafka.requiredTopics,
      startedAt: this.startedAt,
      uptimeSec: Math.floor(process.uptime()),
    };
  }
}
