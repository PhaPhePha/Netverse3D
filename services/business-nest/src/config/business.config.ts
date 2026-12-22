export interface BusinessDatabaseConfig {
  url: string;
  schema: string;
  schemas: readonly ['business', 'payment', 'admin'];
  runMigrations: boolean;
  logging: boolean;
}

export interface BusinessJwtConfig {
  secret: string;
  accessExpiresIn: string;
  refreshExpiresIn: string;
}

export interface BusinessMinioConfig {
  endPoint: string;
  port: number;
  useSSL: boolean;
  accessKey: string;
  secretKey: string;
  assetsBucket: string;
  ttsBucket: string;
  publicBaseUrl: string;
}

export interface BusinessServiceConfig {
  nodeEnv: string;
  port: number;
  grpcPort: number;
  database: BusinessDatabaseConfig;
  jwt: BusinessJwtConfig;
  minio: BusinessMinioConfig;
  redisUrl: string;
  kafkaBrokers: string[];
}

function resolveDatabaseUrl(env: NodeJS.ProcessEnv): string {
  if (env.DATABASE_URL && env.DATABASE_URL.trim().length > 0) {
    return env.DATABASE_URL.trim();
  }
  if (env.DATABASE_URL_BUSINESS && env.DATABASE_URL_BUSINESS.trim().length > 0) {
    return env.DATABASE_URL_BUSINESS.trim();
  }

  const host = env.POSTGRES_HOST || 'localhost';
  const port = env.POSTGRES_PORT || '5432';
  const db = env.POSTGRES_DB || 'netverse3d';
  const user = env.POSTGRES_USER || 'netverse';
  const password = env.POSTGRES_PASSWORD || 'netverse_dev_pass';

  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${db}?schema=business`;
}

export function loadBusinessConfig(env: NodeJS.ProcessEnv = process.env): BusinessServiceConfig {
  const minioEndPoint = env.MINIO_ENDPOINT || 'localhost';
  const minioPort = Number(env.MINIO_PORT || 9000);
  const minioUseSSL = (env.MINIO_USE_SSL || 'false').toLowerCase() === 'true';
  const protocol = minioUseSSL ? 'https' : 'http';

  return {
    nodeEnv: env.NODE_ENV || 'development',
    port: Number(env.PORT || env.BUSINESS_SERVICE_PORT || 4001),
    grpcPort: Number(env.BUSINESS_GRPC_PORT || 50051),
    database: {
      url: resolveDatabaseUrl(env),
      schema: 'business',
      schemas: ['business', 'payment', 'admin'] as const,
      runMigrations: (env.DB_RUN_MIGRATIONS ?? 'true').toLowerCase() !== 'false',
      logging: (env.DB_LOGGING ?? 'false').toLowerCase() === 'true',
    },
    jwt: {
      secret: env.JWT_SECRET || 'change-me-in-local-env-netverse3d-hs256-secret-key',
      accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN || '1h',
      refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN || '7d',
    },
    minio: {
      endPoint: minioEndPoint,
      port: Number.isFinite(minioPort) ? minioPort : 9000,
      useSSL: minioUseSSL,
      accessKey: env.MINIO_ACCESS_KEY || 'netverse_minio',
      secretKey: env.MINIO_SECRET_KEY || 'netverse_minio_pass',
      assetsBucket: env.MINIO_BUCKET_ASSETS || 'netverse-assets',
      ttsBucket: env.MINIO_BUCKET_TTS || 'netverse-tts-audio',
      publicBaseUrl: env.MINIO_PUBLIC_URL || `${protocol}://${minioEndPoint}:${minioPort}`,
    },
    redisUrl: env.REDIS_URL || 'redis://localhost:6379/0',
    kafkaBrokers: (env.KAFKA_BROKERS || 'localhost:19092')
      .split(',')
      .map((broker) => broker.trim())
      .filter(Boolean),
  };
}
