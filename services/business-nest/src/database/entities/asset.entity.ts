import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type AssetApprovalStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';

@Entity({ schema: 'business', name: 'assets' })
export class AssetEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 64, unique: true })
  code!: string;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', length: 48 })
  category!: string;

  @Column({ name: 'model_object_key', type: 'varchar', length: 255 })
  modelObjectKey!: string;

  @Column({ name: 'thumbnail_object_key', type: 'varchar', length: 255, nullable: true })
  thumbnailObjectKey!: string | null;

  @Column({ name: 'footprint_width', type: 'int', default: 1 })
  footprintWidth!: number;

  @Column({ name: 'footprint_depth', type: 'int', default: 1 })
  footprintDepth!: number;

  @Column({ name: 'file_size_bytes', type: 'int', default: 0 })
  fileSizeBytes!: number;

  @Column({ type: 'varchar', length: 64, default: 'CC0-1.0' })
  license!: string;

  @Column({ type: 'varchar', length: 24, default: 'PENDING_APPROVAL' })
  status!: AssetApprovalStatus;

  @Column({ name: 'uploaded_by', type: 'uuid', nullable: true })
  uploadedBy!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
