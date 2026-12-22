import { Module } from '@nestjs/common';
import { OpsReconciliationController } from './ops-reconciliation.controller';

@Module({
  controllers: [OpsReconciliationController],
})
export class OpsReconciliationModule {}
