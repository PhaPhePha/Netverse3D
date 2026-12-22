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

export type CafeLayoutStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

@Entity({ schema: 'business', name: 'cafe_layouts' })
export class CafeLayoutEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'cafe_id', type: 'uuid' })
  cafeId!: string;

  @ManyToOne(() => CafeEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cafe_id' })
  cafe!: CafeEntity;

  @Column({ type: 'int', default: 1 })
  version!: number;

  @Column({ type: 'varchar', length: 24, default: 'DRAFT' })
  status!: CafeLayoutStatus;

  @Column({ name: 'grid_width', type: 'int', default: 16 })
  gridWidth!: number;

  @Column({ name: 'grid_depth', type: 'int', default: 12 })
  gridDepth!: number;

  @Column({ name: 'layout_json', type: 'jsonb' })
  layoutJson!: Record<string, unknown>;

  @Column({ name: 'total_seats', type: 'int', default: 0 })
  totalSeats!: number;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
