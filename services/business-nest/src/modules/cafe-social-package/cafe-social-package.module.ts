import { Controller, Get, Module } from '@nestjs/common';

/**
 * MODULE 3 (Phần Backend): Lê Lý Phúc An - 080206002048
 * Bảng DB sở hữu: business.cafes, business.rental_packages, business.inventory_items,
 *                  business.friendships, business.abuse_reports, business.seat_sessions
 * API: CRUD Tiệm Net, Khám phá tiệm, Cấu hình Gói thuê & Kho đồ ăn/uống, Kết bạn & Báo cáo vi phạm.
 */
@Controller('cafes')
export class CafeSocialPackageController {
  @Get('status')
  status() {
    return { module: 'cafe-social-package', owner: 'Le Ly Phuc An', status: 'ready' };
  }
}

@Module({
  controllers: [CafeSocialPackageController],
})
export class CafeSocialPackageModule {}
