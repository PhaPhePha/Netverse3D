import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration 001 (KAN-14): Khởi tạo 3 logical schemas (business, payment, admin)
 * và toàn bộ 11 bảng gốc thuộc schema `business` cho Business Service:
 *  - Mod 4 (Quốc Huy): roles, users, refresh_tokens
 *  - Mod 2 (Hoàng Anh): assets, cafe_layouts
 *  - Mod 3 (Phúc An): cafes, rental_packages, inventory_items, friendships, abuse_reports, seat_sessions
 */
export class InitThreeSchemasAndBusinessTables1734600000001 implements MigrationInterface {
  name = 'InitThreeSchemasAndBusinessTables1734600000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE SCHEMA IF NOT EXISTS business`);
    await queryRunner.query(`CREATE SCHEMA IF NOT EXISTS payment`);
    await queryRunner.query(`CREATE SCHEMA IF NOT EXISTS admin`);

    // 1. business.roles
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.roles (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        code        VARCHAR(32) NOT NULL UNIQUE
                    CHECK (code IN ('PLAYER', 'OWNER', 'ADMIN')),
        name        VARCHAR(64) NOT NULL,
        description TEXT,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      INSERT INTO business.roles (code, name, description)
      VALUES
        ('PLAYER', 'Người chơi', 'Tài khoản người chơi tham gia phòng 3D, thuê máy ảo và tương tác AI'),
        ('OWNER', 'Chủ tiệm Net', 'Tài khoản chủ tiệm thiết kế mặt bằng 3D, cấu hình gói thuê và vận hành tiệm'),
        ('ADMIN', 'Quản trị viên', 'Tài khoản quản trị kiểm duyệt tiệm/asset, xử lý vi phạm và giám sát hệ thống')
      ON CONFLICT (code) DO NOTHING
    `);

    // 2. business.users
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.users (
        id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        username         VARCHAR(50) NOT NULL UNIQUE,
        email            VARCHAR(255) NOT NULL UNIQUE,
        password_hash    VARCHAR(255) NOT NULL,
        display_name     VARCHAR(100),
        avatar_id        VARCHAR(64) NOT NULL DEFAULT 'avatar-default-01',
        role_id          UUID NOT NULL REFERENCES business.roles(id) ON DELETE RESTRICT,
        status           VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
                         CHECK (status IN ('ACTIVE', 'SUSPENDED', 'BANNED')),
        suspended_reason TEXT,
        last_login_at    TIMESTAMPTZ,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_users_role_status
        ON business.users (role_id, status)
    `);

    // 3. business.refresh_tokens
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.refresh_tokens (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id     UUID NOT NULL REFERENCES business.users(id) ON DELETE CASCADE,
        token_hash  VARCHAR(255) NOT NULL UNIQUE,
        user_agent  VARCHAR(255),
        ip_address  VARCHAR(64),
        expires_at  TIMESTAMPTZ NOT NULL,
        revoked_at  TIMESTAMPTZ,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_refresh_tokens_user_active
        ON business.refresh_tokens (user_id, expires_at DESC)
        WHERE revoked_at IS NULL
    `);

    // 4. business.assets (Mod 2 - Hoàng Anh)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.assets (
        id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        code                 VARCHAR(64) NOT NULL UNIQUE,
        name                 VARCHAR(120) NOT NULL,
        category             VARCHAR(48) NOT NULL,
        model_object_key     VARCHAR(255) NOT NULL,
        thumbnail_object_key VARCHAR(255),
        footprint_width      INTEGER NOT NULL DEFAULT 1 CHECK (footprint_width > 0),
        footprint_depth      INTEGER NOT NULL DEFAULT 1 CHECK (footprint_depth > 0),
        file_size_bytes      INTEGER NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
        license              VARCHAR(64) NOT NULL DEFAULT 'CC0-1.0',
        status               VARCHAR(24) NOT NULL DEFAULT 'PENDING_APPROVAL'
                             CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
        uploaded_by          UUID REFERENCES business.users(id) ON DELETE SET NULL,
        created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_assets_status_category
        ON business.assets (status, category)
    `);

    // 5. business.cafes (Mod 3 - Phúc An)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.cafes (
        id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        owner_id      UUID NOT NULL REFERENCES business.users(id) ON DELETE RESTRICT,
        name          VARCHAR(120) NOT NULL,
        slug          VARCHAR(140) NOT NULL UNIQUE,
        description   TEXT NOT NULL DEFAULT '',
        thumbnail_url VARCHAR(512),
        max_capacity  INTEGER NOT NULL DEFAULT 100 CHECK (max_capacity > 0 AND max_capacity <= 100),
        status        VARCHAR(24) NOT NULL DEFAULT 'PENDING_APPROVAL'
                      CHECK (status IN ('PENDING_APPROVAL', 'PUBLISHED', 'CLOSED', 'SUSPENDED')),
        is_open       BOOLEAN NOT NULL DEFAULT TRUE,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_cafes_owner_status
        ON business.cafes (owner_id, status)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_cafes_discovery
        ON business.cafes (status, is_open, created_at DESC)
    `);

    // 6. business.cafe_layouts (Mod 2 - Hoàng Anh)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.cafe_layouts (
        id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        cafe_id      UUID NOT NULL REFERENCES business.cafes(id) ON DELETE CASCADE,
        version      INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
        status       VARCHAR(24) NOT NULL DEFAULT 'DRAFT'
                     CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
        grid_width   INTEGER NOT NULL DEFAULT 16 CHECK (grid_width BETWEEN 8 AND 40),
        grid_depth   INTEGER NOT NULL DEFAULT 12 CHECK (grid_depth BETWEEN 8 AND 40),
        layout_json  JSONB NOT NULL,
        total_seats  INTEGER NOT NULL DEFAULT 0 CHECK (total_seats >= 0),
        published_at TIMESTAMPTZ,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (cafe_id, version)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_cafe_layouts_cafe_status
        ON business.cafe_layouts (cafe_id, status, version DESC)
    `);

    // 7. business.rental_packages (Mod 3 - Phúc An)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.rental_packages (
        id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        cafe_id          UUID NOT NULL REFERENCES business.cafes(id) ON DELETE CASCADE,
        name             VARCHAR(100) NOT NULL,
        description      TEXT,
        price_vnd        INTEGER NOT NULL CHECK (price_vnd > 0),
        duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
        is_active        BOOLEAN NOT NULL DEFAULT TRUE,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_rental_packages_cafe_active
        ON business.rental_packages (cafe_id, is_active)
    `);

    // 8. business.inventory_items (Mod 3 - Phúc An)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.inventory_items (
        id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        cafe_id      UUID NOT NULL REFERENCES business.cafes(id) ON DELETE CASCADE,
        name         VARCHAR(100) NOT NULL,
        item_type    VARCHAR(24) NOT NULL DEFAULT 'DRINK'
                     CHECK (item_type IN ('FOOD', 'DRINK', 'SNACK')),
        price_vnd    INTEGER NOT NULL DEFAULT 0 CHECK (price_vnd >= 0),
        icon_url     VARCHAR(512),
        is_available BOOLEAN NOT NULL DEFAULT TRUE,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_inventory_items_cafe
        ON business.inventory_items (cafe_id, is_available)
    `);

    // 9. business.friendships (Mod 3 - Phúc An)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.friendships (
        id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        requester_id UUID NOT NULL REFERENCES business.users(id) ON DELETE CASCADE,
        addressee_id UUID NOT NULL REFERENCES business.users(id) ON DELETE CASCADE,
        status       VARCHAR(24) NOT NULL DEFAULT 'PENDING'
                     CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'BLOCKED')),
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (requester_id, addressee_id),
        CHECK (requester_id <> addressee_id)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_friendships_addressee_status
        ON business.friendships (addressee_id, status)
    `);

    // 10. business.abuse_reports (Mod 3 & Mod 4)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.abuse_reports (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        reporter_id     UUID NOT NULL REFERENCES business.users(id) ON DELETE CASCADE,
        target_user_id  UUID REFERENCES business.users(id) ON DELETE SET NULL,
        target_cafe_id  UUID REFERENCES business.cafes(id) ON DELETE SET NULL,
        reason_code     VARCHAR(64) NOT NULL,
        description     TEXT NOT NULL,
        status          VARCHAR(24) NOT NULL DEFAULT 'OPEN'
                        CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED')),
        resolution_note TEXT,
        created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_abuse_reports_status_created
        ON business.abuse_reports (status, created_at DESC)
    `);

    // 11. business.seat_sessions (Mod 3 - Phúc An)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS business.seat_sessions (
        id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id          UUID NOT NULL REFERENCES business.users(id) ON DELETE CASCADE,
        cafe_id          UUID NOT NULL REFERENCES business.cafes(id) ON DELETE CASCADE,
        seat_id          VARCHAR(64) NOT NULL,
        started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ended_at         TIMESTAMPTZ,
        duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
        virtual_pc_used  BOOLEAN NOT NULL DEFAULT FALSE,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_seat_sessions_user_started
        ON business.seat_sessions (user_id, started_at DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_business_seat_sessions_cafe_started
        ON business.seat_sessions (cafe_id, started_at DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS business.seat_sessions`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.abuse_reports`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.friendships`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.inventory_items`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.rental_packages`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.cafe_layouts`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.cafes`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.assets`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.refresh_tokens`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.users`);
    await queryRunner.query(`DROP TABLE IF EXISTS business.roles`);
  }
}
