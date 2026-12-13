import { Controller, Get, Module } from '@nestjs/common';

/**
 * ADMIN SERVICE:
 * - Nguyễn Quốc Huy (Module 4): Quản lý User/Role, Duyệt Tiệm & Asset, Xử lý Report, Cấu hình Quota, Audit Logs
 * - Tô Nguyễn Khải (Module 5): Đối soát giao dịch PayOS (Reconciliation) & Giám sát sức khỏe 5 Services
 */
@Controller()
class AdminController {
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'admin-service-nest',
      owners: ['Nguyen Quoc Huy (Moderation & Audit)', 'To Nguyen Khai (Reconciliation & Health)'],
    };
  }
}

@Module({
  controllers: [AdminController],
})
export class AppModule {}
