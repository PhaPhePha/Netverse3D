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
import { AuditLogEntity } from '../../database/entities/audit-log.entity';

@ApiTags('Audit Logs (Mod 4)')
@ApiBearerAuth('JWT-auth')
@Roles('ADMIN')
@Controller('audit-logs')
export class AuditLogController {
  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Tra cứu 50 bản ghi nhật ký kiểm toán mới nhất (admin.audit_logs)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách nhật ký kiểm toán' })
  async listRecent() {
    const items = await this.auditLogRepository.find({
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return {
      total: items.length,
      items,
    };
  }
}
