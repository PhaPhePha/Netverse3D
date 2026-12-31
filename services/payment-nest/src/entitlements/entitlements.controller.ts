import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { EntitlementsService } from './entitlements.service';

@ApiTags('Rental Entitlements (Mod 5)')
@Controller('entitlements')
export class EntitlementsController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  @Get('check')
  @ApiOperation({ summary: 'Kiểm tra quyền thuê máy ảo còn hiệu lực theo userId & cafeId' })
  checkEntitlement(
    @Query('userId') userId: string,
    @Query('cafeId') cafeId: string,
  ) {
    if (!userId || !cafeId) {
      return {
        authorized: false,
        remainingSeconds: 0,
        denialReason: 'userId and cafeId query parameters are required',
        entitlement: null,
      };
    }
    return this.entitlementsService.checkActiveEntitlement(userId, cafeId);
  }

  @Get()
  @ApiOperation({ summary: 'Danh sách toàn bộ Rental Entitlements hiện có' })
  listEntitlements() {
    return {
      items: this.entitlementsService.listAll(),
    };
  }
}
