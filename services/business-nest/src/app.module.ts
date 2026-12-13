import { Controller, Get, Module } from '@nestjs/common';
import { AuthUserModule } from './modules/auth-user/auth-user.module';
import { BuilderAssetModule } from './modules/builder-asset/builder-asset.module';
import { CafeSocialPackageModule } from './modules/cafe-social-package/cafe-social-package.module';

@Controller()
class HealthController {
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'business-service-nest',
      modules: ['auth-user (Quoc Huy)', 'builder-asset (Hoang Anh)', 'cafe-social-package (Phuc An)'],
    };
  }
}

@Module({
  imports: [
    AuthUserModule,          // Module 4: Nguyễn Quốc Huy (Auth, JWT Issuer, RBAC, Profile)
    BuilderAssetModule,      // Module 2: Lê Hoàng Anh (MinIO .glb Assets, Draft/Publish & Layout Validation)
    CafeSocialPackageModule, // Module 3: Lê Lý Phúc An (Cafes, Discovery, Packages, Inventory, Friends, Reports)
  ],
  controllers: [HealthController],
})
export class AppModule {}
