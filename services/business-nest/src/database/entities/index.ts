import { AbuseReportEntity } from './abuse-report.entity';
import { AssetEntity } from './asset.entity';
import { CafeLayoutEntity } from './cafe-layout.entity';
import { CafeEntity } from './cafe.entity';
import { FriendshipEntity } from './friendship.entity';
import { InventoryItemEntity } from './inventory-item.entity';
import { RefreshTokenEntity } from './refresh-token.entity';
import { RentalPackageEntity } from './rental-package.entity';
import { RoleEntity } from './role.entity';
import { SeatSessionEntity } from './seat-session.entity';
import { UserEntity } from './user.entity';

export const BUSINESS_ENTITIES = [
  RoleEntity,
  UserEntity,
  RefreshTokenEntity,
  AssetEntity,
  CafeEntity,
  CafeLayoutEntity,
  RentalPackageEntity,
  InventoryItemEntity,
  FriendshipEntity,
  AbuseReportEntity,
  SeatSessionEntity,
];

export {
  AbuseReportEntity,
  AssetEntity,
  CafeEntity,
  CafeLayoutEntity,
  FriendshipEntity,
  InventoryItemEntity,
  RefreshTokenEntity,
  RentalPackageEntity,
  RoleEntity,
  SeatSessionEntity,
  UserEntity,
};
