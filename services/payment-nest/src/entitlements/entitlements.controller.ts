import { Controller, Get, Query } from '@nestjs/common';
import { EntitlementsService } from './entitlements.service';

@Controller('entitlements')
export class EntitlementsController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  @Get('check')
  checkEntitlement(
    @Query('userId') userId: string,
    @Query('cafeId') cafeId: string,
  ) {
    if (!userId || !cafeId) {
      return {
        authorized: false,
        denialReason: 'userId and cafeId query parameters are required',
        entitlement: null,
      };
    }
    return this.entitlementsService.checkActiveEntitlement(userId, cafeId);
  }

  @Get()
  listEntitlements() {
    return {
      items: this.entitlementsService.listAll(),
    };
  }
}
