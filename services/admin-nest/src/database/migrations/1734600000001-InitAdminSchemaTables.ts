import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration 001 (KAN-14): Đảm bảo 3 logical schemas (business, payment, admin)
 * và khởi tạo 3 bảng cốt lõi thuộc schema `admin` cho Module 4 (Nguyễn Quốc Huy):
 *  - admin.moderation_reviews : Quy trình duyệt tiệm Net, duyệt asset .glb & xử lý báo cáo vi phạm
 *  - admin.system_configs     : Tham số hạn mức hệ thống (room capacity, AI quota, seat lock TTL...)
 *  - admin.audit_logs         : Nhật ký kiểm toán bất biến (đồng bộ thêm từ Kafka `system.audit.logged`)
 */
export class InitAdminSchemaTables1734600000001 implements MigrationInterface {
  name = 'InitAdminSchemaTables1734600000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE SCHEMA IF NOT EXISTS business`);
    await queryRunner.query(`CREATE SCHEMA IF NOT EXISTS payment`);
    await queryRunner.query(`CREATE SCHEMA IF NOT EXISTS admin`);

    // 1. admin.moderation_reviews
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS admin.moderation_reviews (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        target_type VARCHAR(32) NOT NULL
                    CHECK (target_type IN ('CAFE', 'ASSET', 'USER', 'ABUSE_REPORT')),
        target_id   VARCHAR(64) NOT NULL,
        reviewer_id VARCHAR(64),
        decision    VARCHAR(24) NOT NULL DEFAULT 'PENDING'
                    CHECK (decision IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')),
        reason      TEXT,
        metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
        reviewed_at TIMESTAMPTZ,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_admin_moderation_target
        ON admin.moderation_reviews (target_type, target_id, created_at DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_admin_moderation_decision
        ON admin.moderation_reviews (decision, created_at DESC)
    `);

    // 2. admin.system_configs
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS admin.system_configs (
        id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        config_key   VARCHAR(96) NOT NULL UNIQUE,
        config_value JSONB NOT NULL,
        category     VARCHAR(48) NOT NULL DEFAULT 'SYSTEM',
        description  TEXT,
        updated_by   VARCHAR(64),
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      INSERT INTO admin.system_configs (config_key, config_value, category, description)
      VALUES
        ('max_room_capacity', '{"value": 100}'::jsonb, 'GAME', 'Số người chơi tối đa đồng thời trong 1 phòng tiệm Net 3D (NFR 100 CCU)'),
        ('seat_lock_ttl_sec', '{"value": 60}'::jsonb, 'GAME', 'Thời gian TTL khóa ghế Redis (giây)'),
        ('reconnect_grace_sec', '{"value": 30}'::jsonb, 'GAME', 'Thời gian giữ ghế khi người chơi mất kết nối đột ngột (giây)'),
        ('ai_max_concurrent_jobs', '{"value": 2}'::jsonb, 'AI', 'Số tác vụ suy luận Local LLM/TTS chạy đồng thời tối đa'),
        ('ai_user_daily_quota', '{"value": 20}'::jsonb, 'AI', 'Hạn ngạch số lượt hỏi AI tối đa mỗi ngày trên mỗi người chơi'),
        ('max_cafe_asset_mb', '{"value": 15}'::jsonb, 'BUILDER', 'Giới hạn tổng dung lượng asset .glb tối đa cho mỗi phòng 3D (MB)')
      ON CONFLICT (config_key) DO NOTHING
    `);

    // 3. admin.audit_logs
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS admin.audit_logs (
        id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        event_id       VARCHAR(64) UNIQUE,
        actor_id       VARCHAR(64) NOT NULL,
        actor_role     VARCHAR(24) NOT NULL,
        action         VARCHAR(96) NOT NULL,
        target_type    VARCHAR(48) NOT NULL,
        target_id      VARCHAR(64) NOT NULL,
        reason         TEXT,
        source_service VARCHAR(48) NOT NULL DEFAULT 'admin-service',
        details        JSONB NOT NULL DEFAULT '{}'::jsonb,
        ip_address     VARCHAR(64),
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor_created
        ON admin.audit_logs (actor_id, created_at DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target_created
        ON admin.audit_logs (target_type, target_id, created_at DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action_created
        ON admin.audit_logs (action, created_at DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS admin.audit_logs`);
    await queryRunner.query(`DROP TABLE IF EXISTS admin.system_configs`);
    await queryRunner.query(`DROP TABLE IF EXISTS admin.moderation_reviews`);
  }
}
