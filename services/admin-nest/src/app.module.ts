import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { AdminRolesGuard } from './common/guards/admin-roles.guard';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';
import { loadAdminConfig } from './config/admin.config';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { OpsReconciliationModule } from './modules/ops-reconciliation/ops-reconciliation.module';
import { SystemConfigModule } from './modules/system-config/system-config.module';

/**
 * ADMIN SERVICE:
 * - Nguyễn Quốc Huy (Module 4): Quản lý User/Role, Duyệt Tiệm & Asset, Xử lý Report, Cấu hình Quota, Audit Logs
 * - Tô Nguyễn Khải (Module 5): Đối soát giao dịch PayOS (Reconciliation) & Giám sát sức khỏe 5 Services
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({
        secret: loadAdminConfig().jwt.secret,
        verifyOptions: {
          algorithms: ['HS256'],
        },
      }),
    }),
    DatabaseModule,          // TypeORM PostgreSQL (3 schemas check + schema `admin` migrations)
    ModerationModule,        // Module 4: Nguyễn Quốc Huy (Moderation reviews & reports)
    SystemConfigModule,      // Module 4: Nguyễn Quốc Huy (Quotas & system limits)
    AuditLogModule,          // Module 4: Nguyễn Quốc Huy (Immutable audit logs)
    OpsReconciliationModule, // Module 5: Tô Nguyễn Khải (Reconciliation & 5-service health)
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: AdminRolesGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalHttpExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformResponseInterceptor,
    },
  ],
})
export class AppModule {}
