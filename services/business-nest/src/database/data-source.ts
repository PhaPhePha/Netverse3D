import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { loadBusinessConfig } from '../config/business.config';
import { BUSINESS_ENTITIES } from './entities';
import { InitThreeSchemasAndBusinessTables1734600000001 } from './migrations/1734600000001-InitThreeSchemasAndBusinessTables';

export const BUSINESS_MIGRATIONS = [InitThreeSchemasAndBusinessTables1734600000001];

export function buildBusinessDataSourceOptions(
  env: NodeJS.ProcessEnv = process.env,
): DataSourceOptions {
  const config = loadBusinessConfig(env);

  return {
    type: 'postgres',
    url: config.database.url,
    schema: config.database.schema,
    entities: BUSINESS_ENTITIES,
    migrations: BUSINESS_MIGRATIONS,
    migrationsTableName: 'typeorm_migrations',
    migrationsRun: config.database.runMigrations,
    synchronize: false,
    logging: config.database.logging,
  };
}

const BusinessDataSource = new DataSource(buildBusinessDataSourceOptions());

export default BusinessDataSource;
