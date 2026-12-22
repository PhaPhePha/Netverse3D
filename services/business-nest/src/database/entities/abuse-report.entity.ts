import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CafeEntity } from './cafe.entity';
import { UserEntity } from './user.entity';

export type AbuseReportStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';

@Entity({ schema: 'business', name: 'abuse_reports' })
export class AbuseReportEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'reporter_id', type: 'uuid' })
  reporterId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'reporter_id' })
  reporter!: UserEntity;

  @Column({ name: 'target_user_id', type: 'uuid', nullable: true })
  targetUserId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'target_user_id' })
  targetUser!: UserEntity | null;

  @Column({ name: 'target_cafe_id', type: 'uuid', nullable: true })
  targetCafeId!: string | null;

  @ManyToOne(() => CafeEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'target_cafe_id' })
  targetCafe!: CafeEntity | null;

  @Column({ name: 'reason_code', type: 'varchar', length: 64 })
  reasonCode!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'varchar', length: 24, default: 'OPEN' })
  status!: AbuseReportStatus;

  @Column({ name: 'resolution_note', type: 'text', nullable: true })
  resolutionNote!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
