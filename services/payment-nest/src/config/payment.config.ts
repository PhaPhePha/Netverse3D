export interface PaymentServiceConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  kafkaBrokers: string[];
  kafkaTopicPaymentVerified: string;
  kafkaTopicEntitlementUpdated: string;
  payosClientId: string;
  payosApiKey: string;
  payosChecksumKey: string;
  payosReturnUrl: string;
  payosCancelUrl: string;
}

export function loadPaymentConfig(): PaymentServiceConfig {
  return {
    port: Number(process.env.PORT || 4002),
    nodeEnv: process.env.NODE_ENV || 'development',
    databaseUrl:
      process.env.DATABASE_URL ||
      'postgresql://netverse:netverse_dev_pass@localhost:5432/netverse3d?schema=payment',
    kafkaBrokers: (process.env.KAFKA_BROKERS || 'localhost:19092')
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean),
    kafkaTopicPaymentVerified:
      process.env.KAFKA_TOPIC_PAYMENT_VERIFIED || 'payment.order.verified',
    kafkaTopicEntitlementUpdated:
      process.env.KAFKA_TOPIC_ENTITLEMENT_UPDATED || 'rental.entitlement.updated',
    payosClientId: process.env.PAYOS_CLIENT_ID || '',
    payosApiKey: process.env.PAYOS_API_KEY || '',
    payosChecksumKey: process.env.PAYOS_CHECKSUM_KEY || '',
    payosReturnUrl:
      process.env.PAYOS_RETURN_URL || 'http://localhost:5173/payments/return',
    payosCancelUrl:
      process.env.PAYOS_CANCEL_URL || 'http://localhost:5173/payments/cancel',
  };
}
