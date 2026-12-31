import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Admin, Kafka, logLevel, Producer } from 'kafkajs';
import { loadPaymentConfig } from '../config/payment.config';
import {
  KafkaBusStatusSnapshot,
  PaymentOrderVerifiedEvent,
  RentalEntitlementUpdatedEvent,
} from './kafka-topics';

/**
 * Redpanda / Kafka Event Bus Client (Module 5 - Sprint 2)
 * - Idempotently ensures the 4 standard Netverse3D topics exist on Redpanda.
 * - Publishes `payment.order.verified` & `rental.entitlement.updated`.
 * - Degrades gracefully if broker is temporarily unavailable so REST API never crashes.
 */
@Injectable()
export class KafkaBusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaBusService.name);
  private kafka: Kafka | null = null;
  private producer: Producer | null = null;
  private admin: Admin | null = null;

  private connected = false;
  private existingTopics: string[] = [];
  private publishedCount = 0;
  private lastPublishedAt: string | null = null;
  private lastError: string | null = null;

  private getRequiredTopics(): string[] {
    const cfg = loadPaymentConfig();
    return [
      cfg.kafkaTopicPaymentVerified,
      cfg.kafkaTopicEntitlementUpdated,
      cfg.kafkaTopicLayoutPublished,
      cfg.kafkaTopicAuditLog,
    ];
  }

  async onModuleInit(): Promise<void> {
    const cfg = loadPaymentConfig();
    if (!cfg.kafkaEnabled) {
      this.logger.log('Kafka bus disabled via KAFKA_ENABLED=false (or test mode).');
      return;
    }

    await this.connectAndEnsureTopics();
  }

  async onModuleDestroy(): Promise<void> {
    try {
      if (this.producer) {
        await this.producer.disconnect();
      }
      if (this.admin) {
        await this.admin.disconnect();
      }
    } catch {
      // Ignore disconnect errors on shutdown
    } finally {
      this.connected = false;
    }
  }

  async connectAndEnsureTopics(): Promise<boolean> {
    const cfg = loadPaymentConfig();
    if (!cfg.kafkaEnabled) {
      return false;
    }

    try {
      this.kafka = new Kafka({
        clientId: cfg.kafkaClientId,
        brokers: cfg.kafkaBrokers,
        logLevel: logLevel.NOTHING,
        connectionTimeout: 3000,
        requestTimeout: 5000,
        retry: {
          retries: 2,
          initialRetryTime: 200,
        },
      });

      this.admin = this.kafka.admin();
      await this.admin.connect();

      const requiredTopics = this.getRequiredTopics();
      const currentTopics = await this.admin.listTopics();
      const missingTopics = requiredTopics.filter((t) => !currentTopics.includes(t));

      if (missingTopics.length > 0) {
        await this.admin.createTopics({
          waitForLeaders: true,
          topics: missingTopics.map((topic) => ({
            topic,
            numPartitions: 1,
            replicationFactor: 1,
          })),
        });
        this.logger.log(`Created missing Kafka topics: ${missingTopics.join(', ')}`);
      }

      this.existingTopics = await this.admin.listTopics();

      this.producer = this.kafka.producer({
        allowAutoTopicCreation: false,
      });
      await this.producer.connect();

      this.connected = true;
      this.lastError = null;
      this.logger.log(
        `Connected to Redpanda/Kafka [${cfg.kafkaBrokers.join(', ')}] — ${requiredTopics.length} topics ready.`,
      );
      return true;
    } catch (err) {
      this.connected = false;
      this.lastError = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Redpanda/Kafka unavailable (${this.lastError}). Running in degraded non-blocking mode.`,
      );
      return false;
    }
  }

  async publishEvent(topic: string, key: string, payload: Record<string, unknown>): Promise<boolean> {
    const cfg = loadPaymentConfig();
    if (!cfg.kafkaEnabled) {
      return false;
    }

    if (!this.connected || !this.producer) {
      const reconnected = await this.connectAndEnsureTopics();
      if (!reconnected || !this.producer) {
        return false;
      }
    }

    try {
      await this.producer.send({
        topic,
        messages: [
          {
            key,
            value: JSON.stringify(payload),
            headers: {
              source: 'payment-service-nest',
              publishedAt: new Date().toISOString(),
            },
          },
        ],
      });
      this.publishedCount += 1;
      this.lastPublishedAt = new Date().toISOString();
      this.lastError = null;
      return true;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Failed to publish to topic ${topic}: ${this.lastError}`);
      return false;
    }
  }

  async publishPaymentVerified(event: PaymentOrderVerifiedEvent): Promise<boolean> {
    const cfg = loadPaymentConfig();
    return this.publishEvent(
      cfg.kafkaTopicPaymentVerified,
      String(event.orderCode),
      event as unknown as Record<string, unknown>,
    );
  }

  async publishEntitlementUpdated(event: RentalEntitlementUpdatedEvent): Promise<boolean> {
    const cfg = loadPaymentConfig();
    return this.publishEvent(
      cfg.kafkaTopicEntitlementUpdated,
      event.userId,
      event as unknown as Record<string, unknown>,
    );
  }

  async refreshTopics(): Promise<string[]> {
    if (this.admin && this.connected) {
      try {
        this.existingTopics = await this.admin.listTopics();
      } catch (err) {
        this.lastError = err instanceof Error ? err.message : String(err);
      }
    }
    return this.existingTopics;
  }

  getStatus(): KafkaBusStatusSnapshot {
    const cfg = loadPaymentConfig();
    return {
      enabled: cfg.kafkaEnabled,
      connected: this.connected,
      brokers: cfg.kafkaBrokers,
      requiredTopics: this.getRequiredTopics(),
      existingTopics: this.existingTopics.filter((t) => !t.startsWith('_')),
      publishedCount: this.publishedCount,
      lastPublishedAt: this.lastPublishedAt,
      lastError: this.lastError,
    };
  }
}
