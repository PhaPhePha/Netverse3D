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

export type InventoryItemType = 'FOOD' | 'DRINK' | 'SNACK';

@Entity({ schema: 'business', name: 'inventory_items' })
export class InventoryItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'cafe_id', type: 'uuid' })
  cafeId!: string;

  @ManyToOne(() => CafeEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cafe_id' })
  cafe!: CafeEntity;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ name: 'item_type', type: 'varchar', length: 24, default: 'DRINK' })
  itemType!: InventoryItemType;

  @Column({ name: 'price_vnd', type: 'int', default: 0 })
  priceVnd!: number;

  @Column({ name: 'icon_url', type: 'varchar', length: 512, nullable: true })
  iconUrl!: string | null;

  @Column({ name: 'is_available', type: 'boolean', default: true })
  isAvailable!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
