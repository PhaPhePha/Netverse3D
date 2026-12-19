import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';
import { loadBusinessConfig } from './config/business.config';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { AuthUserModule } from './modules/auth-user/auth-user.module';
import { BuilderAssetModule } from './modules/builder-asset/builder-asset.module';
import { CafeSocialPackageModule } from './modules/cafe-social-package/cafe-social-package.module';
import { MinioStorageModule } from './storage/minio.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    JwtModule.registerAsync({
      global: true,
      useFactory: () => {
        const jwtConfig = loadBusinessConfig().jwt;
        return {
          secret: jwtConfig.secret,
          signOptions: {
            algorithm: 'HS256',
            expiresIn: jwtConfig.accessExpiresIn,
          },
          verifyOptions: {
            algorithms: ['HS256'],
          },
        };
      },
    }),
    DatabaseModule,          // TypeORM PostgreSQL (3 schemas check + schema `business` migrations)
    MinioStorageModule,      // MinIO Object Storage SDK (bucket `netverse-assets`)
    AuthUserModule,          // Module 4: Nguyễn Quốc Huy (Auth, JWT Issuer, RBAC, Profile)
    BuilderAssetModule,      // Module 2: Lê Hoàng Anh (MinIO .glb Assets, Draft/Publish & Layout Validation)
    CafeSocialPackageModule, // Module 3: Lê Lý Phúc An (Cafes, Discovery, Packages, Inventory, Friends, Reports)
  ],
  controllers: [HealthController],
  providers: [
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
