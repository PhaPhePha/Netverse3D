// Dinh nghia hop dong giao thuc WebSocket & thong ke phong cho Module 1 (khop 100% packages/contracts/ws/ws-protocol.ts)

export const WS_PROTOCOL_CONSTANTS = {
  MAX_ROOM_CAPACITY: 100,
  SERVER_TICK_HZ: 20,
  CLIENT_MOVE_MAX_HZ: 15,
  PING_INTERVAL_MS: 5000,
} as const;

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

export type ClientWsEvent =
  | { type: 'JOIN_ROOM'; payload: { cafeId: string } }
  | { type: 'LEAVE_ROOM'; payload: Record<string, never> }
  | { type: 'MOVE'; payload: { x: number; y: number; z: number; rotY: number; sentAt: number } }
  | { type: 'PING'; payload: { clientTime: number } };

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
        seatOwners: Record<string, string>;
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
        refEventType?: string;
      };
    };

export interface RoomErrorBannerState {
  code: WsErrorCode | 'CONNECTION_ERROR';
  message: string;
  occurredAt: number;
}

export interface RoomStatsDto {
  cafeId: string;
  layoutVersion: number;
  onlinePlayers: number;
  maxCapacity: number;
  totalSeats: number;
  occupiedSeats: number;
}

export interface RoomsStatsSummaryDto {
  totalActiveRooms: number;
  totalOnlinePlayers: number;
  maxRoomCapacity: number;
  rooms: RoomStatsDto[];
}
