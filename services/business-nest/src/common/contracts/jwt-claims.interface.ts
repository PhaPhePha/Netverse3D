export type UserRole = 'PLAYER' | 'OWNER' | 'ADMIN';

/**
 * Chuẩn JWT Payload (HS256) do Business Service (Module 4 - Quốc Huy) phát hành.
 * Đồng bộ 100% với packages/contracts/ws/ws-protocol.ts.
 */
export interface JwtClaims {
  sub: string;
  username: string;
  role: UserRole;
  avatarId?: string;
  iat?: number;
  exp?: number;
}
