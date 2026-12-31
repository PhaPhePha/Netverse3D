// Service doc so nguoi online va so ghe dang ngoi tu Redis (khong can thu vien ngoai)
import { Injectable, Logger } from '@nestjs/common';
import * as net from 'node:net';
import { loadBusinessConfig } from '../../../config/business.config';

export interface RoomPresenceSnapshot {
  onlinePlayers: number;
  occupiedSeats: number;
}

type RespValue = string | number | null | RespValue[];

export class RespError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RespError';
  }
}

interface ParsedRespResult {
  value: RespValue;
  nextOffset: number;
  isError?: boolean;
}

interface ParsedRedisTarget {
  host: string;
  port: number;
  password: string | null;
  db: number;
}

// Ma hoa mang lenh Redis theo chuan giao thuc RESP
export function encodeRespCommand(args: string[]): Buffer {
  const parts: string[] = [`*${args.length}\r\n`];
  for (const arg of args) {
    const byteLen = Buffer.byteLength(arg, 'utf8');
    parts.push(`$${byteLen}\r\n${arg}\r\n`);
  }
  return Buffer.from(parts.join(''), 'utf8');
}

// Giai ma mot phan hoi RESP tu Buffer, tra null neu chua nhan du byte
export function parseRespValue(buf: Buffer, offset = 0): ParsedRespResult | null {
  if (offset >= buf.length) return null;
  const prefix = String.fromCharCode(buf[offset]);
  const lineEnd = buf.indexOf('\r\n', offset);
  if (lineEnd === -1) return null;

  if (prefix === '+') {
    return {
      value: buf.toString('utf8', offset + 1, lineEnd),
      nextOffset: lineEnd + 2,
    };
  }

  if (prefix === '-') {
    return {
      value: buf.toString('utf8', offset + 1, lineEnd),
      nextOffset: lineEnd + 2,
      isError: true,
    };
  }

  if (prefix === ':') {
    const num = Number.parseInt(buf.toString('utf8', offset + 1, lineEnd), 10);
    return {
      value: Number.isFinite(num) ? num : 0,
      nextOffset: lineEnd + 2,
    };
  }

  if (prefix === '$') {
    const len = Number.parseInt(buf.toString('utf8', offset + 1, lineEnd), 10);
    if (len < 0) {
      return { value: null, nextOffset: lineEnd + 2 };
    }
    const dataStart = lineEnd + 2;
    const dataEnd = dataStart + len;
    if (buf.length < dataEnd + 2) return null;
    return {
      value: buf.toString('utf8', dataStart, dataEnd),
      nextOffset: dataEnd + 2,
    };
  }

  if (prefix === '*') {
    const count = Number.parseInt(buf.toString('utf8', offset + 1, lineEnd), 10);
    if (count < 0) {
      return { value: null, nextOffset: lineEnd + 2 };
    }
    const items: RespValue[] = [];
    let cursor = lineEnd + 2;
    for (let i = 0; i < count; i += 1) {
      const parsed = parseRespValue(buf, cursor);
      if (!parsed) return null;
      items.push(parsed.value);
      cursor = parsed.nextOffset;
    }
    return { value: items, nextOffset: cursor };
  }

  return null;
}

// Tach host, port, password va db tu chuoi REDIS_URL
export function parseRedisUrl(rawUrl: string): ParsedRedisTarget {
  try {
    const parsed = new URL(rawUrl);
    const dbText = parsed.pathname.replace('/', '').trim();
    const db = dbText ? Number.parseInt(dbText, 10) : 0;
    return {
      host: parsed.hostname || 'localhost',
      port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
      password: parsed.password ? decodeURIComponent(parsed.password) : null,
      db: Number.isFinite(db) && db >= 0 ? db : 0,
    };
  } catch {
    return { host: 'localhost', port: 6379, password: null, db: 0 };
  }
}

// Tach cafeId tu key Redis dang seat_lock:{cafeId}:{seatId}
export function extractCafeIdFromSeatLockKey(key: string): string | null {
  if (!key.startsWith('seat_lock:')) return null;
  const parts = key.slice('seat_lock:'.length).split(':');
  if (parts.length < 2 || !parts[0]) return null;
  return parts[0];
}

@Injectable()
export class RoomPresenceService {
  private readonly logger = new Logger(RoomPresenceService.name);
  private readonly redisTarget: ParsedRedisTarget;
  private readonly timeoutMs = 300;

  constructor() {
    const config = loadBusinessConfig();
    this.redisTarget = parseRedisUrl(config.redisUrl);
  }

  // Lay so nguoi online va so ghe dang khoa cho danh sach cafeId, fallback ve 0 neu Redis tat
  async getPresenceMap(cafeIds: string[]): Promise<Map<string, RoomPresenceSnapshot>> {
    const result = new Map<string, RoomPresenceSnapshot>();
    const uniqueIds = Array.from(new Set(cafeIds.filter(Boolean)));
    for (const id of uniqueIds) {
      result.set(id, { onlinePlayers: 0, occupiedSeats: 0 });
    }
    if (uniqueIds.length === 0) {
      return result;
    }

    try {
      const targetIds = new Set(uniqueIds);
      await this.withRedisSocket(async (sendCommand) => {
        const onlineMap = new Map<string, number>();
        for (const cafeId of uniqueIds) {
          onlineMap.set(cafeId, await this.readOnlinePlayers(sendCommand, cafeId));
        }
        const seatLockCounts = await this.countSeatLocksBatch(sendCommand, targetIds);
        for (const cafeId of uniqueIds) {
          result.set(cafeId, {
            onlinePlayers: onlineMap.get(cafeId) ?? 0,
            occupiedSeats: seatLockCounts.get(cafeId) ?? 0,
          });
        }
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown';
      this.logger.debug(`Bo qua doc Redis presence (fallback 0): ${reason}`);
    }

    return result;
  }

  async getPresence(cafeId: string): Promise<RoomPresenceSnapshot> {
    const map = await this.getPresenceMap([cafeId]);
    return map.get(cafeId) ?? { onlinePlayers: 0, occupiedSeats: 0 };
  }

  // Ho tro nhieu kieu du lieu key room:{cafeId}:players tu Game Service (set, hash, zset, string)
  private async readOnlinePlayers(
    sendCommand: (args: string[]) => Promise<RespValue>,
    cafeId: string,
  ): Promise<number> {
    const key = `room:${cafeId}:players`;
    const keyType = await sendCommand(['TYPE', key]);
    if (keyType === 'set') {
      const count = await sendCommand(['SCARD', key]);
      return typeof count === 'number' && count > 0 ? count : 0;
    }
    if (keyType === 'hash') {
      const count = await sendCommand(['HLEN', key]);
      return typeof count === 'number' && count > 0 ? count : 0;
    }
    if (keyType === 'zset') {
      const count = await sendCommand(['ZCARD', key]);
      return typeof count === 'number' && count > 0 ? count : 0;
    }
    if (keyType === 'string') {
      const raw = await sendCommand(['GET', key]);
      const parsed = typeof raw === 'string' ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    }
    return 0;
  }

  // Quet seat_lock:* 1 lan cho ca batch thay vi SCAN rieng tung cafeId
  // shortcut: gioi han toi da 20 vong SCAN de giu do tre thap khi keyspace lon
  private async countSeatLocksBatch(
    sendCommand: (args: string[]) => Promise<RespValue>,
    targetIds: Set<string>,
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    const seenKeys = new Set<string>();
    let cursor = '0';
    let loops = 0;

    do {
      const reply = await sendCommand(['SCAN', cursor, 'MATCH', 'seat_lock:*', 'COUNT', '200']);
      if (!Array.isArray(reply) || reply.length < 2) break;
      cursor = typeof reply[0] === 'string' ? reply[0] : '0';
      const batch = reply[1];
      if (Array.isArray(batch)) {
        for (const key of batch) {
          if (typeof key !== 'string' || seenKeys.has(key)) continue;
          seenKeys.add(key);
          const cafeId = extractCafeIdFromSeatLockKey(key);
          if (!cafeId || !targetIds.has(cafeId)) continue;
          counts.set(cafeId, (counts.get(cafeId) ?? 0) + 1);
        }
      }
      loops += 1;
    } while (cursor !== '0' && loops < 20);

    return counts;
  }

  // Mo ket noi TCP ngan han toi Redis voi timeout chat de khong lam treo REST API
  private withRedisSocket(
    fn: (sendCommand: (args: string[]) => Promise<RespValue>) => Promise<void>,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({
        host: this.redisTarget.host,
        port: this.redisTarget.port,
      });

      let buffer = Buffer.alloc(0);
      let settled = false;
      let pendingResolve: ((value: RespValue) => void) | null = null;
      let pendingReject: ((err: Error) => void) | null = null;

      const finish = (err?: Error) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (err) {
          pendingReject?.(err);
          reject(err);
        } else {
          resolve();
        }
      };

      socket.setTimeout(this.timeoutMs);

      socket.on('timeout', () => finish(new Error('Redis TCP timeout')));
      socket.on('error', (err) => finish(err));

      socket.on('data', (chunk: Buffer) => {
        buffer = Buffer.concat([buffer, chunk]);
        if (!pendingResolve) return;
        const parsed = parseRespValue(buffer, 0);
        if (!parsed) return;
        buffer = buffer.subarray(parsed.nextOffset);
        const resolveNow = pendingResolve;
        const rejectNow = pendingReject;
        pendingResolve = null;
        pendingReject = null;
        if (parsed.isError) {
          rejectNow?.(new RespError(String(parsed.value ?? 'Redis error')));
          return;
        }
        resolveNow(parsed.value);
      });

      const sendCommand = (args: string[]): Promise<RespValue> =>
        new Promise((cmdResolve, cmdReject) => {
          if (settled) {
            cmdReject(new Error('Redis socket da dong'));
            return;
          }
          pendingResolve = cmdResolve;
          pendingReject = cmdReject;
          socket.write(encodeRespCommand(args));
        });

      socket.on('connect', () => {
        void (async () => {
          try {
            if (this.redisTarget.password) {
              await sendCommand(['AUTH', this.redisTarget.password]);
            }
            if (this.redisTarget.db > 0) {
              await sendCommand(['SELECT', String(this.redisTarget.db)]);
            }
            await fn(sendCommand);
            finish();
          } catch (err) {
            finish(err instanceof Error ? err : new Error('Redis command failed'));
          }
        })();
      });
    });
  }
}
