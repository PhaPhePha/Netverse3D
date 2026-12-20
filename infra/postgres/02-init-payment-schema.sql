-- ============================================================================
-- MODULE 5: PAYMENT & ENTITLEMENT SCHEMA (Tô Nguyễn Khải - 080206006982)
-- Khởi tạo 3 bảng cốt lõi trong schema `payment` đảm bảo nguyên tắc:
--   Order != Entitlement != Seat Occupancy
--   1. payment.payment_orders       : Đơn hàng thanh toán PayOS
--   2. payment.webhook_events       : Nhật ký Webhook & Chống xử lý trùng (Idempotency)
--   3. payment.rental_entitlements  : Quyền sử dụng máy ảo còn hạn (độc lập với trạng thái ghế)
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS payment;

CREATE TABLE IF NOT EXISTS payment.payment_orders (
    id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_code            BIGINT NOT NULL UNIQUE,
    user_id               VARCHAR(64) NOT NULL,
    cafe_id               VARCHAR(64) NOT NULL,
    package_id            VARCHAR(64) NOT NULL,
    amount_vnd            INTEGER NOT NULL CHECK (amount_vnd > 0),
    duration_minutes      INTEGER NOT NULL CHECK (duration_minutes > 0),
    status                VARCHAR(24) NOT NULL DEFAULT 'PENDING'
                          CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'FAILED')),
    payos_payment_link_id VARCHAR(128),
    checkout_url          TEXT,
    qr_code               TEXT,
    expires_at            TIMESTAMPTZ NOT NULL,
    paid_at               TIMESTAMPTZ,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_user_status
    ON payment.payment_orders (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_orders_cafe_created
    ON payment.payment_orders (cafe_id, created_at DESC);

-- Bảng chống cộng trùng Webhook (Idempotency Log)
-- Unique trên (order_code, event_hash) đảm bảo replay 20 lần vẫn chỉ grant đúng 1 lần
CREATE TABLE IF NOT EXISTS payment.webhook_events (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_code       BIGINT NOT NULL,
    event_hash       VARCHAR(128) NOT NULL UNIQUE,
    signature_valid  BOOLEAN NOT NULL,
    processed_status VARCHAR(32) NOT NULL
                     CHECK (processed_status IN ('PROCESSED', 'DUPLICATE_IGNORED', 'INVALID_SIGNATURE', 'ORDER_NOT_FOUND')),
    raw_payload      JSONB NOT NULL,
    received_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_order_code
    ON payment.webhook_events (order_code, received_at DESC);

-- Quyền thuê máy ảo (Entitlement) - Tách rời hoàn toàn khỏi đơn thanh toán & khóa ghế
-- Unique constraint trên order_id bảo vệ tầng DB: 1 đơn hàng KHÔNG BAO GIỜ tạo 2 entitlement
CREATE TABLE IF NOT EXISTS payment.rental_entitlements (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id    UUID NOT NULL UNIQUE REFERENCES payment.payment_orders(id) ON DELETE RESTRICT,
    user_id     VARCHAR(64) NOT NULL,
    cafe_id     VARCHAR(64) NOT NULL,
    status      VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
                CHECK (status IN ('ACTIVE', 'EXPIRED', 'REVOKED')),
    starts_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rental_entitlements_active_lookup
    ON payment.rental_entitlements (user_id, cafe_id, status, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_rental_entitlements_expiry_worker
    ON payment.rental_entitlements (status, expires_at)
    WHERE status = 'ACTIVE';
