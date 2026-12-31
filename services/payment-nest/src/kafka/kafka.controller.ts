import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { loadPaymentConfig } from '../config/payment.config';
import { KafkaBusService } from './kafka-bus.service';

@ApiTags('Kafka Event Bus (Mod 5)')
@Controller('kafka')
export class KafkaController {
  constructor(private readonly kafkaBusService: KafkaBusService) {}

  @Get('status')
  @ApiOperation({ summary: 'Trạng thái kết nối Redpanda/Kafka và danh sách 4 topics chuẩn' })
  async getStatus() {
    await this.kafkaBusService.refreshTopics();
    return this.kafkaBusService.getStatus();
  }

  @Post('ping')
  @ApiOperation({ summary: 'Gửi sự kiện kiểm chứng lên topic system.audit.logged trên Redpanda' })
  async publishPing(@Body() body?: { message?: string }) {
    const cfg = loadPaymentConfig();
    const eventId = randomUUID();
    const published = await this.kafkaBusService.publishEvent(
      cfg.kafkaTopicAuditLog,
      eventId,
      {
        eventType: 'KAFKA_BUS_HEALTH_PING',
        eventId,
        service: 'payment-service-nest',
        message: body?.message || 'Sprint 2 Kafka Bus smoke test',
        timestamp: new Date().toISOString(),
      },
    );

    return {
      published,
      topic: cfg.kafkaTopicAuditLog,
      eventId,
      bus: this.kafkaBusService.getStatus(),
    };
  }
}
