import { AuditLogEntity } from './audit-log.entity';
import { ModerationReviewEntity } from './moderation-review.entity';
import { SystemConfigEntity } from './system-config.entity';

export const ADMIN_ENTITIES = [
  ModerationReviewEntity,
  SystemConfigEntity,
  AuditLogEntity,
];

export { AuditLogEntity, ModerationReviewEntity, SystemConfigEntity };
