import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { buildAdminDataSourceOptions } from './data-source';
import { DatabaseHealthService } from './database-health.service';
import { ADMIN_ENTITIES } from './entities';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...buildAdminDataSourceOptions(),
        retryAttempts: Number(process.env.DB_RETRY_ATTEMPTS || 5),
        retryDelay: Number(process.env.DB_RETRY_DELAY_MS || 2000),
      }),
    }),
    TypeOrmModule.forFeature(ADMIN_ENTITIES),
  ],
  providers: [DatabaseHealthService],
  exports: [TypeOrmModule, DatabaseHealthService],
})
export class DatabaseModule {}
