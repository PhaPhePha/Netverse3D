import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { loadAdminConfig } from '../config/admin.config';
import { ADMIN_ENTITIES } from './entities';
import { InitAdminSchemaTables1734600000001 } from './migrations/1734600000001-InitAdminSchemaTables';

export const ADMIN_MIGRATIONS = [InitAdminSchemaTables1734600000001];

export function buildAdminDataSourceOptions(
  env: NodeJS.ProcessEnv = process.env,
): DataSourceOptions {
  const config = loadAdminConfig(env);

  return {
    type: 'postgres',
    url: config.database.url,
    schema: config.database.schema,
    entities: ADMIN_ENTITIES,
    migrations: ADMIN_MIGRATIONS,
    migrationsTableName: 'typeorm_migrations',
    migrationsRun: config.database.runMigrations,
    synchronize: false,
    logging: config.database.logging,
  };
}

const AdminDataSource = new DataSource(buildAdminDataSourceOptions());

export default AdminDataSource;
