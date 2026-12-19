import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Roles } from '../../common/decorators/roles.decorator';
import { SystemConfigEntity } from '../../database/entities/system-config.entity';

@ApiTags('System Configs (Mod 4)')
@ApiBearerAuth('JWT-auth')
@Roles('ADMIN')
@Controller('system-configs')
export class SystemConfigController {
  constructor(
    @InjectRepository(SystemConfigEntity)
    private readonly configRepository: Repository<SystemConfigEntity>,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lấy danh sách tham số hạn mức/quota hệ thống (admin.system_configs)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách cấu hình hệ thống' })
  async listConfigs() {
    const items = await this.configRepository.find({
      order: { category: 'ASC', configKey: 'ASC' },
    });
    return {
      total: items.length,
      items,
    };
  }
}
