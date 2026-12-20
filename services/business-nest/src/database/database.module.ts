import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { buildBusinessDataSourceOptions } from './data-source';
import { DatabaseHealthService } from './database-health.service';
import { BUSINESS_ENTITIES } from './entities';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...buildBusinessDataSourceOptions(),
        retryAttempts: Number(process.env.DB_RETRY_ATTEMPTS || 5),
        retryDelay: Number(process.env.DB_RETRY_DELAY_MS || 2000),
      }),
    }),
    TypeOrmModule.forFeature(BUSINESS_ENTITIES),
  ],
  providers: [DatabaseHealthService],
  exports: [TypeOrmModule, DatabaseHealthService],
})
export class DatabaseModule {}
