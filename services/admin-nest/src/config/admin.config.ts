export interface AdminDatabaseConfig {
  url: string;
  schema: string;
  schemas: readonly ['business', 'payment', 'admin'];
  runMigrations: boolean;
  logging: boolean;
}

export interface AdminJwtConfig {
  secret: string;
}

export interface AdminServiceConfig {
  nodeEnv: string;
  port: number;
  database: AdminDatabaseConfig;
  jwt: AdminJwtConfig;
  kafkaBrokers: string[];
  kafkaAuditTopic: string;
  kafkaPaymentVerifiedTopic: string;
}

function resolveDatabaseUrl(env: NodeJS.ProcessEnv): string {
  if (env.DATABASE_URL && env.DATABASE_URL.trim().length > 0) {
    return env.DATABASE_URL.trim();
  }
  if (env.DATABASE_URL_ADMIN && env.DATABASE_URL_ADMIN.trim().length > 0) {
    return env.DATABASE_URL_ADMIN.trim();
  }

  const host = env.POSTGRES_HOST || 'localhost';
  const port = env.POSTGRES_PORT || '5432';
  const db = env.POSTGRES_DB || 'netverse3d';
  const user = env.POSTGRES_USER || 'netverse';
  const password = env.POSTGRES_PASSWORD || 'netverse_dev_pass';

  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${db}?schema=admin`;
}

export function loadAdminConfig(env: NodeJS.ProcessEnv = process.env): AdminServiceConfig {
  return {
    nodeEnv: env.NODE_ENV || 'development',
    port: Number(env.PORT || env.ADMIN_SERVICE_PORT || 4003),
    database: {
      url: resolveDatabaseUrl(env),
      schema: 'admin',
      schemas: ['business', 'payment', 'admin'] as const,
      runMigrations: (env.DB_RUN_MIGRATIONS ?? 'true').toLowerCase() !== 'false',
      logging: (env.DB_LOGGING ?? 'false').toLowerCase() === 'true',
    },
    jwt: {
      secret: env.JWT_SECRET || 'change-me-in-local-env-netverse3d-hs256-secret-key',
    },
    kafkaBrokers: (env.KAFKA_BROKERS || 'localhost:19092')
      .split(',')
      .map((broker) => broker.trim())
      .filter(Boolean),
    kafkaAuditTopic: env.KAFKA_TOPIC_AUDIT_LOG || 'system.audit.logged',
    kafkaPaymentVerifiedTopic:
      env.KAFKA_TOPIC_PAYMENT_VERIFIED || 'payment.order.verified',
  };
}
