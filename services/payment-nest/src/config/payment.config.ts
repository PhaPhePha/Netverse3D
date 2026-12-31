export interface PaymentServiceConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  kafkaEnabled: boolean;
  kafkaBrokers: string[];
  kafkaClientId: string;
  kafkaTopicPaymentVerified: string;
  kafkaTopicEntitlementUpdated: string;
  kafkaTopicLayoutPublished: string;
  kafkaTopicAuditLog: string;
  payosClientId: string;
  payosApiKey: string;
  payosChecksumKey: string;
  payosReturnUrl: string;
  payosCancelUrl: string;
}

const PLACEHOLDER_KEYS = new Set([
  '',
  'your_payos_client_id',
  'your_payos_api_key',
  'your_payos_checksum_key',
]);

export function hasRealPayOsCredentials(config: PaymentServiceConfig): boolean {
  return (
    !PLACEHOLDER_KEYS.has(config.payosClientId.trim()) &&
    !PLACEHOLDER_KEYS.has(config.payosApiKey.trim()) &&
    !PLACEHOLDER_KEYS.has(config.payosChecksumKey.trim())
  );
}

export function loadPaymentConfig(): PaymentServiceConfig {
  const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.JEST_WORKER_ID);
  const kafkaEnabledRaw = process.env.KAFKA_ENABLED;
  const kafkaEnabled =
    kafkaEnabledRaw !== undefined ? kafkaEnabledRaw.toLowerCase() === 'true' : !isTestEnv;

  return {
    port: Number(process.env.PORT || 4002),
    nodeEnv: process.env.NODE_ENV || 'development',
    databaseUrl:
      process.env.DATABASE_URL ||
      'postgresql://netverse:netverse_dev_pass@localhost:5432/netverse3d?schema=payment',
    kafkaEnabled,
    kafkaBrokers: (process.env.KAFKA_BROKERS || 'localhost:19092')
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean),
    kafkaClientId: process.env.KAFKA_CLIENT_ID || 'netverse-payment-service',
    kafkaTopicPaymentVerified:
      process.env.KAFKA_TOPIC_PAYMENT_VERIFIED || 'payment.order.verified',
    kafkaTopicEntitlementUpdated:
      process.env.KAFKA_TOPIC_ENTITLEMENT_UPDATED || 'rental.entitlement.updated',
    kafkaTopicLayoutPublished:
      process.env.KAFKA_TOPIC_LAYOUT_PUBLISHED || 'cafe.layout.published',
    kafkaTopicAuditLog:
      process.env.KAFKA_TOPIC_AUDIT_LOG || 'system.audit.logged',
    payosClientId: process.env.PAYOS_CLIENT_ID || '',
    payosApiKey: process.env.PAYOS_API_KEY || '',
    payosChecksumKey: process.env.PAYOS_CHECKSUM_KEY || '',
    payosReturnUrl:
      process.env.PAYOS_RETURN_URL || 'http://localhost:5173/payments?result=return',
    payosCancelUrl:
      process.env.PAYOS_CANCEL_URL || 'http://localhost:5173/payments?result=cancel',
  };
}
