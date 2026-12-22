import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { DatabaseHealthService } from '../database/database-health.service';

@ApiTags('Health')
@Controller()
export class HealthController {
  private readonly startedAt = new Date().toISOString();

  constructor(private readonly dbHealth: DatabaseHealthService) {}

  @Public()
  @Get('health')
  @ApiOperation({
    summary: 'Kiểm tra sức khỏe Admin Service và kết nối PostgreSQL 3 schemas',
  })
  @ApiResponse({ status: 200, description: 'Trạng thái dịch vụ Admin và PostgreSQL' })
  async health() {
    const database = await this.dbHealth.checkSchemas();

    return {
      status: 'ok',
      service: 'admin-service-nest',
      owners: [
        'Nguyen Quoc Huy (Moderation, System Configs, Audit Logs)',
        'To Nguyen Khai (Payment Reconciliation & Services Health)',
      ],
      modules: [
        'moderation (Quoc Huy)',
        'system-config (Quoc Huy)',
        'audit-log (Quoc Huy)',
        'ops-reconciliation (To Nguyen Khai)',
      ],
      securityPolicy: 'JWT HS256 + ADMIN role enforced globally (except /health)',
      database,
      swaggerPath: '/docs',
      startedAt: this.startedAt,
      uptimeSec: Math.floor(process.uptime()),
    };
  }
}
