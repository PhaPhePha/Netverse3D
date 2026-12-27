// Controller khung cho nhom API tiem Net (se bo sung full CRUD va Discovery o GD 2)
import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';

@ApiTags('Cafes & Discovery (Mod 3)')
@Controller('cafes')
export class CafesController {
  @Public()
  @Get('status')
  @ApiOperation({ summary: 'Kiểm tra trạng thái module Café, Social & Package (Mod 3)' })
  @ApiResponse({ status: 200, description: 'Module sẵn sàng nhận request' })
  status() {
    return {
      module: 'cafe-social-package',
      owner: 'Le Ly Phuc An',
      status: 'ready',
      features: ['avatars-presets', 'cafes-crud-planned', 'discovery-planned'],
    };
  }
}
