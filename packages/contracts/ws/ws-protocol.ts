/**
 * NETVERSE3D - SHARED AUTH & WEBSOCKET PROTOCOL CONTRACT v1
 * Dùng chung giữa Frontend (apps/web-client) và các Backend Services.
 */

export type UserRole = 'PLAYER' | 'OWNER' | 'ADMIN';

/**
 * Chuẩn JWT Payload duy nhất do Business Service (Module 4 - Quốc Huy) phát hành.
 * Tất cả các service khác (Go, Payment, Admin, Python AI) chỉ verify chữ ký.
 */
export interface JwtClaims {
  sub: string;       // UUID của User
  username: string;
  role: UserRole;
  avatarId?: string;
  iat: number;
  exp: number;
}

// ==================== CLIENT -> GAME SERVICE (GO) ====================
export type ClientWsEvent =
  | { type: 'JOIN_ROOM'; payload: { cafeId: string } }
  | { type: 'LEAVE_ROOM'; payload: Record<string, never> }
  | { type: 'MOVE'; payload: { x: number; y: number; z: number; rotY: number; sentAt: number } }
  | { type: 'OCCUPY_SEAT'; payload: { seatId: string } }
  | { type: 'RELEASE_SEAT'; payload: { seatId: string } }
  | { type: 'OPEN_VIRTUAL_PC'; payload: { seatId: string } }
  | { type: 'ROOM_CHAT'; payload: { message: string } };

// ==================== GAME SERVICE (GO) -> CLIENT ====================
export interface PlayerStateSnapshot {
  userId: string;
  username: string;
  avatarId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  occupiedSeatId: string | null;
}

export type ServerWsEvent =
  | {
      type: 'ROOM_JOINED';
      payload: {
        cafeId: string;
        maxCapacity: number;
        players: PlayerStateSnapshot[];
        seatOwners: Record<string, string>; // seatId -> userId
      };
    }
  | {
      type: 'STATE_TICK';
      payload: {
        serverTime: number;
        players: PlayerStateSnapshot[];
      };
    }
  | { type: 'SEAT_UPDATED'; payload: { seatId: string; userId: string | null } }
  | { type: 'VIRTUAL_PC_AUTHORIZED'; payload: { seatId: string; entitlementExpiresAt: string } }
  | { type: 'ROOM_CHAT_BROADCAST'; payload: { userId: string; username: string; message: string; sentAt: number } }
  | {
      type: 'WS_ERROR';
      payload: {
        code: 'ROOM_FULL' | 'SEAT_TAKEN' | 'ENTITLEMENT_REQUIRED' | 'UNAUTHORIZED' | 'RATE_LIMITED';
        message: string;
      };
    };
