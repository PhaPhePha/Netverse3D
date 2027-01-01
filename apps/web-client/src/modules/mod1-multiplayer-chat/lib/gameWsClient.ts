// Bo ket noi WebSocket Client SDK cua Module 1 (ket noi Game Service Go :4000 qua Gateway :8080/ws)
import { apiClient } from '@/shared/lib/api-client';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useRoomStore } from '@/shared/stores/useRoomStore';
import { useUiStore } from '@/shared/stores/useUiStore';
import { useMultiplayerStore } from '../store/useMultiplayerStore';
import {
  WS_PROTOCOL_CONSTANTS,
  type ClientWsEvent,
  type RoomsStatsSummaryDto,
  type RoomStatsDto,
  type ServerWsEvent,
} from '../types';

const DEV_TAB_STORAGE_KEY = 'netverse3d-dev-ws-tab-id';
const MOVE_MIN_INTERVAL_MS = Math.ceil(1000 / WS_PROTOCOL_CONSTANTS.CLIENT_MOVE_MAX_HZ); // ~67ms (15Hz)
const MAX_RECONNECT_DELAY_MS = 8000;

interface MoveVector {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

// Gan hau to dinh danh rieng cho tung tab trinh duyet khi dung dev-mock-jwt-*
// Giup mo 2+ tab test nhieu nguoi choi di chuyen, trong khi F5 tren cung 1 tab van giu nguyen danh tinh
function resolveEffectiveWsToken(rawToken: string | null): string | null {
  if (!rawToken) return null;
  if (!import.meta.env.DEV || !rawToken.startsWith('dev-mock-jwt-') || rawToken.includes(':')) {
    return rawToken;
  }
  try {
    let tabId = window.sessionStorage.getItem(DEV_TAB_STORAGE_KEY);
    if (!tabId) {
      tabId = `t${Math.random().toString(36).slice(2, 6)}`;
      window.sessionStorage.setItem(DEV_TAB_STORAGE_KEY, tabId);
    }
    return `${rawToken}:${tabId}`;
  } catch {
    return rawToken;
  }
}

function buildWsEndpoints(token: string): string[] {
  const encodedToken = encodeURIComponent(token);
  const customUrl = import.meta.env.VITE_WS_URL as string | undefined;
  if (customUrl && customUrl.trim().length > 0) {
    const base = customUrl.trim().replace(/\/+$/, '');
    return [`${base}?token=${encodedToken}`];
  }

  const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const gatewayUrl = `${wsProto}//${window.location.host}/ws?token=${encodedToken}`;

  // Khi chay local dev ma chua bat Docker Gateway :8080, ho tro fallback truc tiep sang Go Server :4000
  const isLocalhost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (import.meta.env.DEV && isLocalhost && window.location.port !== '4000') {
    return [gatewayUrl, `ws://${window.location.hostname}:4000/ws?token=${encodedToken}`];
  }
  return [gatewayUrl];
}

class GameWsClient {
  private socket: WebSocket | null = null;
  private activeCafeId: string | null = null;
  private activeToken: string | null = null;
  private endpointIndex = 0;
  private openedAtLeastOnce = false;
  private manualClose = false;
  private haltReconnect = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;

  private lastMoveSentAt = 0;
  private pendingMove: MoveVector | null = null;
  private trailingMoveTimer: ReturnType<typeof setTimeout> | null = null;

  private storeWatcherInitialized = false;

  // Tu dong dong bo ket noi WS theo useRoomStore.currentCafeId (khong bi ngat khi an/hien khung Chat hay bam F Fullscreen)
  ensureAutoSyncStarted(): void {
    if (this.storeWatcherInitialized || typeof window === 'undefined') return;
    this.storeWatcherInitialized = true;

    const syncDesiredState = () => {
      const cafeId = useRoomStore.getState().currentCafeId;
      const token = resolveEffectiveWsToken(useAuthStore.getState().accessToken);

      if (!cafeId) {
        this.disconnect();
        return;
      }

      if (!token) {
        this.disconnect(false);
        useRoomStore.getState().setWsStatus('disconnected');
        useMultiplayerStore.getState().setLastError({
          code: 'UNAUTHORIZED',
          message: 'Chưa có phiên đăng nhập JWT. Hãy đăng nhập hoặc chọn vai trò Dev để vào phòng.',
          occurredAt: Date.now(),
        });
        return;
      }

      if (this.activeCafeId !== cafeId || this.activeToken !== token) {
        this.connect(cafeId, token);
      }
    };

    useRoomStore.subscribe((state, prevState) => {
      if (state.currentCafeId !== prevState.currentCafeId) {
        syncDesiredState();
      }
    });

    useAuthStore.subscribe((state, prevState) => {
      if (state.accessToken !== prevState.accessToken) {
        syncDesiredState();
      }
    });

    syncDesiredState();
  }

  connect(cafeId: string, rawToken?: string | null): void {
    const token = resolveEffectiveWsToken(rawToken ?? useAuthStore.getState().accessToken);
    if (!cafeId || !token) return;

    this.cleanupTimers();
    this.closeSocketOnly();

    this.activeCafeId = cafeId;
    this.activeToken = token;
    this.manualClose = false;
    this.haltReconnect = false;
    this.reconnectAttempts = 0;
    this.endpointIndex = 0;

    this.openSocket('connecting');
  }

  reconnectNow(): void {
    const cafeId = useRoomStore.getState().currentCafeId;
    if (!cafeId) return;
    this.connect(cafeId);
  }

  disconnect(resetStore = true): void {
    this.manualClose = true;
    this.haltReconnect = false;
    this.cleanupTimers();

    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'LEAVE_ROOM', payload: {} });
    }
    this.closeSocketOnly();

    this.activeCafeId = null;
    this.activeToken = null;
    useRoomStore.getState().setWsStatus('disconnected');
    if (resetStore) {
      useMultiplayerStore.getState().resetMultiplayer();
    }
  }

  // Gui toa do di chuyen cua nhan vat 3D (tu dong throttle <= 15Hz va dam bao gui goi dung cuoi cung)
  sendMove(x: number, y: number, z: number, rotY: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(rotY)) {
      return;
    }

    const now = performance.now();
    const elapsed = now - this.lastMoveSentAt;

    if (elapsed >= MOVE_MIN_INTERVAL_MS) {
      if (this.trailingMoveTimer) {
        clearTimeout(this.trailingMoveTimer);
        this.trailingMoveTimer = null;
      }
      this.pendingMove = null;
      this.flushMove({ x, y, z, rotY });
      return;
    }

    this.pendingMove = { x, y, z, rotY };
    if (!this.trailingMoveTimer) {
      const waitMs = Math.max(8, MOVE_MIN_INTERVAL_MS - elapsed);
      this.trailingMoveTimer = setTimeout(() => {
        this.trailingMoveTimer = null;
        if (this.pendingMove) {
          const next = this.pendingMove;
          this.pendingMove = null;
          this.flushMove(next);
        }
      }, waitMs);
    }
  }

  private flushMove(vec: MoveVector): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.lastMoveSentAt = performance.now();
    this.sendRaw({
      type: 'MOVE',
      payload: {
        x: Number(vec.x.toFixed(3)),
        y: Number(vec.y.toFixed(3)),
        z: Number(vec.z.toFixed(3)),
        rotY: Number(vec.rotY.toFixed(4)),
        sentAt: Date.now(),
      },
    });
  }

  private openSocket(initialStatus: 'connecting' | 'reconnecting'): void {
    if (!this.activeCafeId || !this.activeToken) return;

    const endpoints = buildWsEndpoints(this.activeToken);
    const targetUrl = endpoints[Math.min(this.endpointIndex, endpoints.length - 1)];

    useRoomStore.getState().setWsStatus(initialStatus);
    this.openedAtLeastOnce = false;

    let ws: WebSocket;
    try {
      ws = new WebSocket(targetUrl);
    } catch {
      this.scheduleReconnect(endpoints.length);
      return;
    }

    this.socket = ws;

    ws.onopen = () => {
      if (this.socket !== ws) return;
      this.openedAtLeastOnce = true;
      this.reconnectAttempts = 0;
      useRoomStore.getState().setWsStatus('connected');
      useMultiplayerStore.getState().setLastError(null);

      if (this.activeCafeId) {
        this.sendRaw({
          type: 'JOIN_ROOM',
          payload: { cafeId: this.activeCafeId },
        });
      }

      this.startPingLoop();
      this.sendPing();
    };

    ws.onmessage = (event) => {
      if (this.socket !== ws || typeof event.data !== 'string') return;
      this.handleIncomingMessage(event.data);
    };

    ws.onclose = () => {
      if (this.socket !== ws) return;
      this.socket = null;
      this.stopPingLoop();

      if (this.manualClose || this.haltReconnect || !this.activeCafeId) {
        useRoomStore.getState().setWsStatus('disconnected');
        return;
      }

      // Neu endpoint Gateway :8080 chua bat khi chay local dev, thu ngay cong truc tiep :4000
      if (!this.openedAtLeastOnce && this.endpointIndex + 1 < endpoints.length) {
        this.endpointIndex += 1;
        this.openSocket('connecting');
        return;
      }

      useMultiplayerStore.getState().setLastError({
        code: 'CONNECTION_ERROR',
        message: 'Kết nối máy chủ phòng 3D bị gián đoạn. Hệ thống đang tự động kết nối lại...',
        occurredAt: Date.now(),
      });
      this.scheduleReconnect(endpoints.length);
    };
  }

  private handleIncomingMessage(raw: string): void {
    let parsed: ServerWsEvent;
    try {
      parsed = JSON.parse(raw) as ServerWsEvent;
    } catch {
      return;
    }

    const roomStore = useRoomStore.getState();
    const mpStore = useMultiplayerStore.getState();

    switch (parsed.type) {
      case 'ROOM_JOINED': {
        const { selfUserId, layoutVersion, maxCapacity, players, seatOwners, restoredSeatId } =
          parsed.payload;
        mpStore.applyRoomJoined({
          selfUserId,
          layoutVersion,
          players,
          seatOwners,
        });
        roomStore.setRoomPopulation(players.length, maxCapacity);
        if (restoredSeatId !== undefined) {
          roomStore.setOccupiedSeat(restoredSeatId);
        }
        break;
      }

      case 'PLAYER_JOINED': {
        mpStore.upsertPlayer(parsed.payload.player);
        const total = Object.keys(useMultiplayerStore.getState().playersById).length;
        roomStore.setRoomPopulation(total);
        break;
      }

      case 'PLAYER_LEFT': {
        mpStore.removePlayer(parsed.payload.userId, parsed.payload.releasedSeatId);
        const total = Object.keys(useMultiplayerStore.getState().playersById).length;
        roomStore.setRoomPopulation(total);
        break;
      }

      case 'STATE_TICK': {
        mpStore.applyStateTick(parsed.payload);
        roomStore.setRoomPopulation(parsed.payload.players.length);
        break;
      }

      case 'PONG': {
        const rtt = Math.max(0, Date.now() - parsed.payload.clientTime);
        mpStore.setLatencyMs(rtt);
        break;
      }

      case 'WS_ERROR': {
        const { code, message } = parsed.payload;
        mpStore.setLastError({
          code,
          message,
          occurredAt: Date.now(),
        });

        if (code === 'ROOM_FULL') {
          this.haltReconnect = true;
          useUiStore.getState().addToast({
            type: 'warning',
            title: 'Phòng tiệm Net đã đầy (100/100)',
            description: message,
          });
          this.closeSocketOnly();
          roomStore.setWsStatus('disconnected');
        } else if (code === 'UNAUTHORIZED') {
          this.haltReconnect = true;
          useUiStore.getState().addToast({
            type: 'error',
            title: 'Không thể xác thực phiên chơi',
            description: message,
          });
          this.closeSocketOnly();
          roomStore.setWsStatus('disconnected');
        }
        break;
      }

      default:
        break;
    }
  }

  private scheduleReconnect(endpointCount: number): void {
    if (this.manualClose || this.haltReconnect || !this.activeCafeId) return;

    useRoomStore.getState().setWsStatus('reconnecting');
    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, MAX_RECONNECT_DELAY_MS);
    this.reconnectAttempts += 1;
    if (endpointCount > 1) {
      this.endpointIndex = 0;
    }

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket('reconnecting');
    }, delay);
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = setInterval(() => {
      this.sendPing();
    }, WS_PROTOCOL_CONSTANTS.PING_INTERVAL_MS);
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private sendPing(): void {
    this.sendRaw({
      type: 'PING',
      payload: { clientTime: Date.now() },
    });
  }

  private sendRaw(event: ClientWsEvent): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    try {
      this.socket.send(JSON.stringify(event));
    } catch {
      // Bo qua neu socket vua dong dot ngot giua luc gui
    }
  }

  private closeSocketOnly(): void {
    if (!this.socket) return;
    const prev = this.socket;
    this.socket = null;
    prev.onopen = null;
    prev.onmessage = null;
    prev.onclose = null;
    prev.onerror = null;
    try {
      prev.close();
    } catch {
      // Bo qua loi dong socket
    }
  }

  private cleanupTimers(): void {
    this.stopPingLoop();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.trailingMoveTimer) {
      clearTimeout(this.trailingMoveTimer);
      this.trailingMoveTimer = null;
    }
    this.pendingMove = null;
  }
}

export const gameWsClient = new GameWsClient();

// API lay thong ke si so online thuc te cua cac phong cho trang Kham pha tiem Net (Mod 3)
export async function fetchAllGameRoomsStats(): Promise<RoomsStatsSummaryDto> {
  const res = await apiClient.get<RoomsStatsSummaryDto>(
    `${apiClient.routes.GAME}/rooms/stats`,
    { skipAuth: true },
  );
  return res.data;
}

export async function fetchCafeRoomStats(cafeId: string): Promise<RoomStatsDto> {
  const res = await apiClient.get<RoomStatsDto>(
    `${apiClient.routes.GAME}/rooms/${encodeURIComponent(cafeId)}/stats`,
    { skipAuth: true },
  );
  return res.data;
}
