// Hook React dung chung cho UI Phong Chat (Mod 1) va Canvas 3D (Mod 2 - Hoang Anh)
import { useCallback, useEffect, useMemo } from 'react';
import { useRoomStore } from '@/shared/stores/useRoomStore';
import { gameWsClient } from '../lib/gameWsClient';
import { useMultiplayerStore } from '../store/useMultiplayerStore';
import type { PlayerStateSnapshot } from '../types';

export function useGameRoomSync() {
  useEffect(() => {
    gameWsClient.ensureAutoSyncStarted();
  }, []);

  const cafeId = useRoomStore((s) => s.currentCafeId);
  const wsStatus = useRoomStore((s) => s.wsStatus);
  const onlineCount = useRoomStore((s) => s.onlineCount);
  const maxCapacity = useRoomStore((s) => s.maxCapacity);

  const selfUserId = useMultiplayerStore((s) => s.selfUserId);
  const layoutVersion = useMultiplayerStore((s) => s.layoutVersion);
  const playersById = useMultiplayerStore((s) => s.playersById);
  const seatOwners = useMultiplayerStore((s) => s.seatOwners);
  const lastTickSeq = useMultiplayerStore((s) => s.lastTickSeq);
  const latencyMs = useMultiplayerStore((s) => s.latencyMs);
  const lastError = useMultiplayerStore((s) => s.lastError);
  const setLastError = useMultiplayerStore((s) => s.setLastError);

  const players = useMemo<PlayerStateSnapshot[]>(
    () => Object.values(playersById),
    [playersById],
  );

  const selfPlayer = useMemo<PlayerStateSnapshot | null>(
    () => (selfUserId ? playersById[selfUserId] ?? null : null),
    [playersById, selfUserId],
  );

  const remotePlayers = useMemo<PlayerStateSnapshot[]>(
    () => players.filter((p) => p.userId !== selfUserId),
    [players, selfUserId],
  );

  const sendMove = useCallback((x: number, y: number, z: number, rotY = 0) => {
    gameWsClient.sendMove(x, y, z, rotY);
  }, []);

  const reconnect = useCallback(() => {
    gameWsClient.reconnectNow();
  }, []);

  const clearError = useCallback(() => {
    setLastError(null);
  }, [setLastError]);

  return {
    cafeId,
    wsStatus,
    onlineCount,
    maxCapacity,
    selfUserId,
    layoutVersion,
    players,
    selfPlayer,
    remotePlayers,
    seatOwners,
    lastTickSeq,
    latencyMs,
    lastError,
    sendMove,
    reconnect,
    clearError,
  };
}
