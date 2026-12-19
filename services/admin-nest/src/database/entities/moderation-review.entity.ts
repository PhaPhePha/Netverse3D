import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type ModerationTargetType = 'CAFE' | 'ASSET' | 'USER' | 'ABUSE_REPORT';
export type ModerationDecision = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

@Entity({ schema: 'admin', name: 'moderation_reviews' })
export class ModerationReviewEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'target_type', type: 'varchar', length: 32 })
  targetType!: ModerationTargetType;

  @Column({ name: 'target_id', type: 'varchar', length: 64 })
  targetId!: string;

  @Column({ name: 'reviewer_id', type: 'varchar', length: 64, nullable: true })
  reviewerId!: string | null;

  @Column({ type: 'varchar', length: 24, default: 'PENDING' })
  decision!: ModerationDecision;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
