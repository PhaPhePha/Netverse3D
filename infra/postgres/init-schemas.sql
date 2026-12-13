-- ============================================================================
-- Khởi tạo 3 Logical Schemas tách biệt cho kiến trúc Microservices trên 1 cụm DB
-- Giúp tiết kiệm RAM khi dev trên laptop nhưng vẫn tách biệt hoàn toàn dữ liệu:
--   1. business : Auth/Users, Cafes, Layouts, Assets, Packages, Social, Reports
--   2. payment  : PayOS Orders, Webhook Idempotency Logs, Rental Entitlements
--   3. admin    : Moderation Reviews, System Quotas/Configs, Audit Logs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE SCHEMA IF NOT EXISTS business;
CREATE SCHEMA IF NOT EXISTS payment;
CREATE SCHEMA IF NOT EXISTS admin;
