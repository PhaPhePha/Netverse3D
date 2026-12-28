// Script seed idempotent 4 tiem Net mau cho Review M2 (chay bang npx ts-node)
import 'reflect-metadata';
import * as crypto from 'node:crypto';
import { DataSource } from 'typeorm';
import { buildBusinessDataSourceOptions } from '../../../database/data-source';
import { CafeStatus } from '../../../database/entities/cafe.entity';

interface DemoCafeSeed {
  name: string;
  slug: string;
  description: string;
  maxCapacity: number;
  status: CafeStatus;
  isOpen: boolean;
}

const DEMO_CAFES: DemoCafeSeed[] = [
  {
    name: 'CyberZone Quận 1',
    slug: 'cyberzone-q1',
    description: 'Phòng máy cấu hình cao, không gian tối giản, có khu góc yên tĩnh dùng trợ lý AI.',
    maxCapacity: 100,
    status: 'PUBLISHED',
    isOpen: true,
  },
  {
    name: 'Nexus Gaming Hub',
    slug: 'nexus-hub',
    description: 'Khu vực máy nhóm 5 người, phòng chat sôi động và nhiều gói thuê linh hoạt.',
    maxCapacity: 100,
    status: 'PUBLISHED',
    isOpen: true,
  },
  {
    name: 'Indigo Study & Net',
    slug: 'indigo-lounge',
    description: 'Không gian học tập kết hợp máy ảo tích hợp hỏi đáp AI và giọng đọc tiếng Việt.',
    maxCapacity: 80,
    status: 'PUBLISHED',
    isOpen: true,
  },
  {
    name: 'Orbit Arena (Bảo trì)',
    slug: 'orbit-arena',
    description: 'Đang cập nhật mặt bằng tiệm 3D mới qua World Builder.',
    maxCapacity: 60,
    status: 'CLOSED',
    isOpen: false,
  },
];

// Tao hash scrypt cuc bo cho tai khoan chu tiem demo (chi dung cho moi truong dev)
function createDevPasswordHash(): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const secret = crypto.randomBytes(24).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

async function resolveOwnerId(dataSource: DataSource): Promise<string> {
  const roles = (await dataSource.query(
    `SELECT id FROM business.roles WHERE code = 'OWNER' LIMIT 1`,
  )) as Array<{ id: string }>;

  if (roles.length === 0) {
    throw new Error('Chua co role OWNER trong business.roles. Hay chay npm run migration:run truoc.');
  }

  const ownerRoleId = roles[0].id;
  const existingOwners = (await dataSource.query(
    `SELECT id FROM business.users WHERE role_id = $1 ORDER BY created_at ASC LIMIT 1`,
    [ownerRoleId],
  )) as Array<{ id: string }>;

  if (existingOwners.length > 0) {
    return existingOwners[0].id;
  }

  const devHash = createDevPasswordHash();
  await dataSource.query(
    `INSERT INTO business.users (username, email, password_hash, display_name, avatar_id, role_id, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
     ON CONFLICT (username) DO NOTHING`,
    [
      'owner_demo',
      'owner.demo@netverse3d.local',
      devHash,
      'Chủ tiệm Demo',
      'avatar_owner_06',
      ownerRoleId,
    ],
  );

  const demoOwners = (await dataSource.query(
    `SELECT id FROM business.users WHERE username = $1 LIMIT 1`,
    ['owner_demo'],
  )) as Array<{ id: string }>;

  if (demoOwners.length === 0) {
    throw new Error('Khong the tao hoac tim thay tai khoan chu tiem demo.');
  }
  return demoOwners[0].id;
}

export async function seedDemoCafes(): Promise<void> {
  const dataSource = new DataSource(buildBusinessDataSourceOptions());
  await dataSource.initialize();

  try {
    const ownerId = await resolveOwnerId(dataSource);
    let inserted = 0;
    let skipped = 0;

    for (const cafe of DEMO_CAFES) {
      const rows = (await dataSource.query(
        `INSERT INTO business.cafes (owner_id, name, slug, description, max_capacity, status, is_open)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [
          ownerId,
          cafe.name,
          cafe.slug,
          cafe.description,
          cafe.maxCapacity,
          cafe.status,
          cafe.isOpen,
        ],
      )) as Array<{ id: string }>;

      if (rows.length > 0) {
        inserted += 1;
      } else {
        skipped += 1;
      }
    }

    console.log(`[seed-demo-cafes] Hoan tat: them moi ${inserted}, bo qua ${skipped} tiem da ton tai.`);
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

if (require.main === module) {
  seedDemoCafes().catch((err: unknown) => {
    console.error('[seed-demo-cafes] Loi:', err);
    process.exit(1);
  });
}
