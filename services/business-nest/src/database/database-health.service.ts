import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

export interface DatabaseSchemasHealth {
  connected: boolean;
  activeSchema: string;
  availableSchemas: string[];
  allThreeSchemasReady: boolean;
  error?: string;
}

const REQUIRED_SCHEMAS = ['admin', 'business', 'payment'] as const;

@Injectable()
export class DatabaseHealthService {
  private readonly logger = new Logger(DatabaseHealthService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async checkSchemas(): Promise<DatabaseSchemasHealth> {
    try {
      if (!this.dataSource.isInitialized) {
        return {
          connected: false,
          activeSchema: 'business',
          availableSchemas: [],
          allThreeSchemasReady: false,
          error: 'DataSource chưa được khởi tạo.',
        };
      }

      const rows = (await this.dataSource.query(
        `SELECT schema_name
         FROM information_schema.schemata
         WHERE schema_name IN ('business', 'payment', 'admin')
         ORDER BY schema_name ASC`,
      )) as Array<{ schema_name: string }>;

      const availableSchemas = rows.map((row) => row.schema_name);
      const allThreeSchemasReady = REQUIRED_SCHEMAS.every((schema) =>
        availableSchemas.includes(schema),
      );

      return {
        connected: true,
        activeSchema: 'business',
        availableSchemas,
        allThreeSchemasReady,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown database error';
      this.logger.warn(`PostgreSQL health check failed: ${message}`);
      return {
        connected: false,
        activeSchema: 'business',
        availableSchemas: [],
        allThreeSchemasReady: false,
        error: message,
      };
    }
  }
}
