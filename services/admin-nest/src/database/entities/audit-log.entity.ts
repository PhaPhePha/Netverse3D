import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * Nhật ký kiểm toán bất biến (Immutable Audit Logs).
 * Ghi nhận mọi hành động nhạy cảm từ Admin Service và Kafka topic `system.audit.logged`.
 */
@Entity({ schema: 'admin', name: 'audit_logs' })
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'event_id', type: 'varchar', length: 64, nullable: true, unique: true })
  eventId!: string | null;

  @Column({ name: 'actor_id', type: 'varchar', length: 64 })
  actorId!: string;

  @Column({ name: 'actor_role', type: 'varchar', length: 24 })
  actorRole!: string;

  @Column({ type: 'varchar', length: 96 })
  action!: string;

  @Column({ name: 'target_type', type: 'varchar', length: 48 })
  targetType!: string;

  @Column({ name: 'target_id', type: 'varchar', length: 64 })
  targetId!: string;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ name: 'source_service', type: 'varchar', length: 48, default: 'admin-service' })
  sourceService!: string;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  details!: Record<string, unknown>;

  @Column({ name: 'ip_address', type: 'varchar', length: 64, nullable: true })
  ipAddress!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
