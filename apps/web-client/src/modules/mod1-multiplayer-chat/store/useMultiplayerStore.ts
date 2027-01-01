// Store Zustand luu trang thai dong bo nguoi choi trong phong 3D (20Hz STATE_TICK), ping RTT va loi WS
import { create } from 'zustand';
import type { PlayerStateSnapshot, RoomErrorBannerState } from '../types';

export interface MultiplayerStoreState {
  selfUserId: string | null;
  layoutVersion: number;
  playersById: Record<string, PlayerStateSnapshot>;
  seatOwners: Record<string, string>;
  lastTickSeq: number;
  lastServerTime: number | null;
  latencyMs: number | null;
  lastError: RoomErrorBannerState | null;

  applyRoomJoined: (payload: {
    selfUserId: string;
    layoutVersion: number;
    players: PlayerStateSnapshot[];
    seatOwners: Record<string, string>;
  }) => void;
  upsertPlayer: (player: PlayerStateSnapshot) => void;
  removePlayer: (userId: string, releasedSeatId?: string | null) => void;
  applyStateTick: (payload: {
    serverTime: number;
    tickSeq: number;
    players: PlayerStateSnapshot[];
  }) => void;
  setLatencyMs: (latencyMs: number | null) => void;
  setLastError: (error: RoomErrorBannerState | null) => void;
  resetMultiplayer: () => void;
}

function indexPlayers(list: PlayerStateSnapshot[]): Record<string, PlayerStateSnapshot> {
  const map: Record<string, PlayerStateSnapshot> = {};
  for (const p of list) {
    map[p.userId] = p;
  }
  return map;
}

export const useMultiplayerStore = create<MultiplayerStoreState>()((set) => ({
  selfUserId: null,
  layoutVersion: 1,
  playersById: {},
  seatOwners: {},
  lastTickSeq: 0,
  lastServerTime: null,
  latencyMs: null,
  lastError: null,

  applyRoomJoined: ({ selfUserId, layoutVersion, players, seatOwners }) =>
    set({
      selfUserId,
      layoutVersion,
      playersById: indexPlayers(players),
      seatOwners: { ...seatOwners },
      lastError: null,
    }),

  upsertPlayer: (player) =>
    set((state) => ({
      playersById: {
        ...state.playersById,
        [player.userId]: player,
      },
    })),

  removePlayer: (userId, releasedSeatId) =>
    set((state) => {
      const nextPlayers = { ...state.playersById };
      delete nextPlayers[userId];

      const nextSeats = { ...state.seatOwners };
      if (releasedSeatId && nextSeats[releasedSeatId] === userId) {
        delete nextSeats[releasedSeatId];
      }

      return {
        playersById: nextPlayers,
        seatOwners: nextSeats,
      };
    }),

  applyStateTick: ({ serverTime, tickSeq, players }) =>
    set((state) => {
      if (tickSeq < state.lastTickSeq) {
        return state;
      }
      return {
        lastServerTime: serverTime,
        lastTickSeq: tickSeq,
        playersById: indexPlayers(players),
      };
    }),

  setLatencyMs: (latencyMs) => set({ latencyMs }),

  setLastError: (lastError) => set({ lastError }),

  resetMultiplayer: () =>
    set({
      selfUserId: null,
      layoutVersion: 1,
      playersById: {},
      seatOwners: {},
      lastTickSeq: 0,
      lastServerTime: null,
      latencyMs: null,
      lastError: null,
    }),
}));
