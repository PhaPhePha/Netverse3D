/**
 * NETVERSE3D - SHARED AUTH & WEBSOCKET PROTOCOL CONTRACT v1
 * Gatekeeper: Nguyễn Hoàng Pha (Module 1 - NT)
 * Dùng chung giữa Frontend (`apps/web-client`) và các Backend Services (`game-go`, `*-nest`, `ai-python`).
 *
 * Quy ước bắt tay kết nối WebSocket:
 *   - Browser Client: `ws://localhost:8080/ws?token=<JWT_ACCESS_TOKEN>`
 *   - Go Bot / k6 Load Test: query `?token=<JWT>` hoặc HTTP header `Authorization: Bearer <JWT>`
 */

export type UserRole = 'PLAYER' | 'OWNER' | 'ADMIN';

/**
 * Chuẩn JWT Payload duy nhất (HS256) do Business Service (Module 4 - Quốc Huy) ký phát hành.
 * Tất cả các service khác (Go, Payment, Admin, Python AI) chỉ verify chữ ký qua `JWT_SECRET`.
 */
export interface JwtClaims {
  sub: string;       // UUID của User
  username: string;
  role: UserRole;
  avatarId?: string;
  iat: number;
  exp: number;
}

/**
 * Hằng số vận hành phòng thời gian thực chốt cho toàn hệ thống (M1 -> M6).
 */
export const WS_PROTOCOL_CONSTANTS = {
  MAX_ROOM_CAPACITY: 100,
  SERVER_TICK_HZ: 20,              // 50ms / tick (mục tiêu p95 < 200ms @ 100 CCU)
  CLIENT_MOVE_MAX_HZ: 15,          // Client gửi tối đa 10-15 gói MOVE/giây
  SEAT_LOCK_TTL_SEC: 60,           // Redis SET seat_lock:{cafeId}:{seatId} NX EX 60
  SEAT_LOCK_REFRESH_SEC: 20,       // Chu kỳ gia hạn khóa ghế khi WS còn sống
  RECONNECT_GRACE_SEC: 30,         // Thời gian giữ chỗ & giữ ghế khi rớt mạng đột ngột
  CHAT_MAX_LENGTH: 256,            // Giới hạn ký tự 1 tin nhắn phòng
  CHAT_RATE_LIMIT_COUNT: 5,        // Tối đa 5 tin nhắn / cửa sổ 10 giây
  CHAT_RATE_LIMIT_WINDOW_SEC: 10,
} as const;

// ==================== CLIENT -> GAME SERVICE (GO) ====================
export type ClientWsEvent =
  | { type: 'JOIN_ROOM'; payload: { cafeId: string } }
  | { type: 'LEAVE_ROOM'; payload: Record<string, never> }
  | { type: 'MOVE'; payload: { x: number; y: number; z: number; rotY: number; sentAt: number } }
  | { type: 'OCCUPY_SEAT'; payload: { seatId: string } }
  | { type: 'RELEASE_SEAT'; payload: { seatId: string } }
  | { type: 'OPEN_VIRTUAL_PC'; payload: { seatId: string } }
  | { type: 'CLOSE_VIRTUAL_PC'; payload: { seatId: string } }
  | { type: 'ROOM_CHAT'; payload: { message: string } }
  | { type: 'PING'; payload: { clientTime: number } };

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

export type WsErrorCode =
  | 'ROOM_FULL'
  | 'SEAT_TAKEN'
  | 'SEAT_NOT_FOUND'
  | 'NOT_SEAT_OWNER'
  | 'ENTITLEMENT_REQUIRED'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'INVALID_PAYLOAD';

export type ServerWsEvent =
  | {
      type: 'ROOM_JOINED';
      payload: {
        cafeId: string;
        layoutVersion: number;
        maxCapacity: number;
        selfUserId: string;
        reconnected: boolean;
        restoredSeatId: string | null;
        players: PlayerStateSnapshot[];
        seatOwners: Record<string, string>; // seatId -> userId
      };
    }
  | {
      type: 'PLAYER_JOINED';
      payload: {
        player: PlayerStateSnapshot;
      };
    }
  | {
      type: 'PLAYER_LEFT';
      payload: {
        userId: string;
        releasedSeatId: string | null;
      };
    }
  | {
      type: 'STATE_TICK';
      payload: {
        serverTime: number;
        tickSeq: number;
        players: PlayerStateSnapshot[];
      };
    }
  | {
      type: 'SEAT_UPDATED';
      payload: {
        seatId: string;
        userId: string | null;
      };
    }
  | {
      type: 'VIRTUAL_PC_AUTHORIZED';
      payload: {
        seatId: string;
        cafeId: string;
        entitlementExpiresAt: string;
        remainingSeconds: number;
      };
    }
  | {
      type: 'VIRTUAL_PC_REVOKED';
      payload: {
        seatId: string;
        cafeId: string;
        reason: 'ENTITLEMENT_EXPIRED' | 'ADMIN_REVOKED' | 'SEAT_RELEASED';
      };
    }
  | {
      type: 'ROOM_CHAT_BROADCAST';
      payload: {
        messageId: string;
        userId: string;
        username: string;
        message: string;
        sentAt: number;
      };
    }
  | {
      type: 'LAYOUT_UPDATED';
      payload: {
        cafeId: string;
        layoutVersion: number;
        layoutJson: string;
        publishedAt: string;
      };
    }
  | {
      type: 'PONG';
      payload: {
        clientTime: number;
        serverTime: number;
      };
    }
  | {
      type: 'WS_ERROR';
      payload: {
        code: WsErrorCode;
        message: string;
        refEventType?: ClientWsEvent['type'];
      };
    };
