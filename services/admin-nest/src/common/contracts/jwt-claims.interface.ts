export type UserRole = 'PLAYER' | 'OWNER' | 'ADMIN';

export interface JwtClaims {
  sub: string;
  username: string;
  role: UserRole;
  avatarId?: string;
  iat?: number;
  exp?: number;
}
