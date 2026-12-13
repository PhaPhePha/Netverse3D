import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { CafeLayoutInput, validateCafeGridLayout } from './layout-validator';

/**
 * MODULE 2 (Phần Backend): Lê Hoàng Anh - 052206016037
 * Bảng DB sở hữu: business.assets, business.cafe_layouts (+ MinIO bucket netverse-assets)
 * API: GET /builder/assets, PUT /builder/cafes/:id/draft, POST /builder/cafes/:id/publish
 */
@Controller('builder')
export class BuilderAssetController {
  @Get('status')
  status() {
    return { module: 'builder-asset', owner: 'Le Hoang Anh', status: 'ready' };
  }

  @Post('validate-preview')
  validatePreview(@Body() layout: CafeLayoutInput) {
    return validateCafeGridLayout(layout);
  }
}

@Module({
  controllers: [BuilderAssetController],
})
export class BuilderAssetModule {}
