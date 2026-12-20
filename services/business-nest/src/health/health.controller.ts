import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { DatabaseHealthService } from '../database/database-health.service';
import { MinioStorageService } from '../storage/minio.service';

@ApiTags('Health')
@Controller()
export class HealthController {
  private readonly startedAt = new Date().toISOString();

  constructor(
    private readonly dbHealth: DatabaseHealthService,
    private readonly minioStorage: MinioStorageService,
  ) {}

  @Public()
  @Get('health')
  @ApiOperation({
    summary: 'Kiểm tra sức khỏe Business Service, PostgreSQL 3 schemas và MinIO SDK',
  })
  @ApiResponse({ status: 200, description: 'Trạng thái dịch vụ và hạ tầng kết nối' })
  async health() {
    const [database, storage] = await Promise.all([
      this.dbHealth.checkSchemas(),
      this.minioStorage.checkHealth(),
    ]);

    return {
      status: 'ok',
      service: 'business-service-nest',
      owner: 'Nguyen Quoc Huy (Base/Auth), Le Hoang Anh (Builder/Asset), Le Ly Phuc An (Cafe/Social)',
      modules: [
        'auth-user (Quoc Huy)',
        'builder-asset (Hoang Anh)',
        'cafe-social-package (Phuc An)',
      ],
      database,
      storage,
      swaggerPath: '/docs',
      startedAt: this.startedAt,
      uptimeSec: Math.floor(process.uptime()),
    };
  }
}
