// Store quan ly trang thai phong 3D, ghe dang ngoi va quyen dung may ao
import { create } from 'zustand';
import type { ActiveEntitlementDto, WsConnectionStatus } from '@/shared/types/contracts';

export interface RoomState {
  currentCafeId: string | null;
  currentCafeName: string | null;
  wsStatus: WsConnectionStatus;
  onlineCount: number;
  maxCapacity: number;
  // Ghe 3D nguoi choi dang ngoi (tach biet voi quyen thue may ao)
  occupiedSeatId: string | null;
  // Quyen thue may ao con hieu luc duoc xac nhan tu Payment Service
  entitlement: ActiveEntitlementDto | null;

  enterRoom: (cafeId: string, cafeName?: string) => void;
  setCafeInfo: (cafeId: string, cafeName: string, onlineCount?: number, maxCapacity?: number) => void;
  leaveRoom: () => void;
  setWsStatus: (status: WsConnectionStatus) => void;
  setRoomPopulation: (onlineCount: number, maxCapacity?: number) => void;
  setOccupiedSeat: (seatId: string | null) => void;
  setEntitlement: (entitlement: ActiveEntitlementDto | null) => void;
  revokeEntitlement: () => void;
}

export const useRoomStore = create<RoomState>()((set) => ({
  currentCafeId: null,
  currentCafeName: null,
  wsStatus: 'disconnected',
  onlineCount: 0,
  maxCapacity: 100,
  occupiedSeatId: null,
  entitlement: null,

  // Khi vao phong moi: dat trang thai ket noi va xoa quyen cua tiem cu neu khac cafeId
  enterRoom: (cafeId, cafeName) =>
    set((state) => ({
      currentCafeId: cafeId,
      currentCafeName: cafeName ?? `Tiệm ${cafeId}`,
      wsStatus: 'connecting',
      onlineCount: state.currentCafeId === cafeId ? state.onlineCount : 0,
      occupiedSeatId: null,
      entitlement: state.entitlement?.cafeId === cafeId ? state.entitlement : null,
    })),

  // Cap nhat thong tin tiem that tu API ma khong reset wsStatus hay ghe dang ngoi
  setCafeInfo: (cafeId, cafeName, onlineCount, maxCapacity) =>
    set((state) => ({
      currentCafeId: cafeId,
      currentCafeName: cafeName,
      onlineCount: onlineCount ?? state.onlineCount,
      maxCapacity: maxCapacity ?? state.maxCapacity,
    })),

  // Dat lai trang thai phong va ghe khi nguoi choi roi khoi tiem
  leaveRoom: () =>
    set({
      currentCafeId: null,
      currentCafeName: null,
      wsStatus: 'disconnected',
      onlineCount: 0,
      occupiedSeatId: null,
    }),

  setWsStatus: (wsStatus) => set({ wsStatus }),

  setRoomPopulation: (onlineCount, maxCapacity) =>
    set((state) => ({
      onlineCount,
      maxCapacity: maxCapacity ?? state.maxCapacity,
    })),

  setOccupiedSeat: (occupiedSeatId) => set({ occupiedSeatId }),

  setEntitlement: (entitlement) => set({ entitlement }),

  // Thu hoi quyen ngay lap tuc khi goi thue het han hoac bi khoa
  revokeEntitlement: () =>
    set((state) => ({
      entitlement: state.entitlement
        ? { ...state.entitlement, status: 'REVOKED', remainingSeconds: 0 }
        : null,
    })),
}));
