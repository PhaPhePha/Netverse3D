import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';

/**
 * Khung module sẵn sàng cho Module 5 (Tô Nguyễn Khải - 080206006982):
 * Đối soát thanh toán PayOS (Payment Reconciliation) & Giám sát sức khỏe 5 Services.
 */
@ApiTags('Ops & Reconciliation (Mod 5)')
@ApiBearerAuth('JWT-auth')
@Roles('ADMIN')
@Controller('ops')
export class OpsReconciliationController {
  @Get('status')
  @ApiOperation({
    summary: 'Trạng thái khung module Đối soát & Giám sát 5 Services (chỉ ADMIN)',
  })
  @ApiResponse({ status: 200, description: 'Khung sẵn sàng cho Module 5 tích hợp' })
  status() {
    return {
      module: 'ops-reconciliation',
      owner: 'To Nguyen Khai (080206006982)',
      status: 'ready',
      nextMilestone: 'M4: Payment Reconciliation & 5-Service Aggregated Health',
    };
  }
}
