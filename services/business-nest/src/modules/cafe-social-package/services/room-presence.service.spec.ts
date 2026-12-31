// Unit test cho RoomPresenceService va cac ham xu ly RESP Redis
import * as net from 'node:net';
import {
  encodeRespCommand,
  extractCafeIdFromSeatLockKey,
  parseRedisUrl,
  parseRespValue,
  RoomPresenceService,
} from './room-presence.service';

interface MockRedisServer {
  port: number;
  commands: string[][];
  close: () => Promise<void>;
}

// Tao mock Redis TCP cuc bo tren port ngau nhien de kiem tra giao thuc RESP
function startMockRedisServer(
  handler: (args: string[]) => string,
): Promise<MockRedisServer> {
  return new Promise((resolve) => {
    const commands: string[][] = [];
    const sockets = new Set<net.Socket>();

    const server = net.createServer((socket) => {
      sockets.add(socket);
      socket.on('close', () => sockets.delete(socket));

      let buffer = Buffer.alloc(0);
      socket.on('data', (chunk: Buffer) => {
        buffer = Buffer.concat([buffer, chunk]);
        while (buffer.length > 0) {
          const parsed = parseRespValue(buffer, 0);
          if (!parsed || !Array.isArray(parsed.value)) break;
          buffer = buffer.subarray(parsed.nextOffset);
          const args = parsed.value.map((item) => String(item ?? ''));
          commands.push(args);
          socket.write(handler(args));
        }
      });
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = addr && typeof addr === 'object' ? addr.port : 0;
      resolve({
        port,
        commands,
        close: () =>
          new Promise((done) => {
            for (const socket of sockets) {
              socket.destroy();
            }
            server.close(() => done());
          }),
      });
    });
  });
}

describe('RoomPresenceService (Mod 3 - KAN-19)', () => {
  const originalRedisUrl = process.env.REDIS_URL;

  afterEach(() => {
    if (originalRedisUrl === undefined) {
      delete process.env.REDIS_URL;
    } else {
      process.env.REDIS_URL = originalRedisUrl;
    }
  });

  it('ma hoa lenh RESP dung do dai byte voi ca UTF-8', () => {
    const encoded = encodeRespCommand(['SET', 'greeting', 'chào']).toString('utf8');
    expect(encoded).toBe('*3\r\n$3\r\nSET\r\n$8\r\ngreeting\r\n$5\r\nchào\r\n');
  });

  it('giai ma day du cac kieu RESP co ban va bao co isError khi gap -ERR', () => {
    expect(parseRespValue(Buffer.from('+OK\r\n'))).toEqual({
      value: 'OK',
      nextOffset: 5,
    });
    expect(parseRespValue(Buffer.from(':42\r\n'))).toEqual({
      value: 42,
      nextOffset: 5,
    });
    expect(parseRespValue(Buffer.from('$5\r\nhello\r\n'))).toEqual({
      value: 'hello',
      nextOffset: 11,
    });
    expect(parseRespValue(Buffer.from('$-1\r\n'))).toEqual({
      value: null,
      nextOffset: 5,
    });
    expect(parseRespValue(Buffer.from('*2\r\n$1\r\n0\r\n*1\r\n$3\r\nfoo\r\n'))).toEqual({
      value: ['0', ['foo']],
      nextOffset: 24,
    });
    expect(parseRespValue(Buffer.from('$5\r\nhe'))).toBeNull();
    expect(parseRespValue(Buffer.from('-NOAUTH Authentication required.\r\n'))).toEqual({
      value: 'NOAUTH Authentication required.',
      nextOffset: 34,
      isError: true,
    });
  });

  it('tach dung host, port, password, db tu REDIS_URL va fallback khi loi', () => {
    expect(parseRedisUrl('redis://:s3cr3t%21@10.0.0.5:6380/2')).toEqual({
      host: '10.0.0.5',
      port: 6380,
      password: 's3cr3t!',
      db: 2,
    });
    expect(parseRedisUrl('not-a-url')).toEqual({
      host: 'localhost',
      port: 6379,
      password: null,
      db: 0,
    });
  });

  it('tach dung cafeId tu key seat_lock:{cafeId}:{seatId}', () => {
    expect(extractCafeIdFromSeatLockKey('seat_lock:cafe-1:seat-05')).toBe('cafe-1');
    expect(extractCafeIdFromSeatLockKey('seat_lock:cafe-uuid:pc:01')).toBe('cafe-uuid');
    expect(extractCafeIdFromSeatLockKey('seat_lock:only-one')).toBeNull();
    expect(extractCafeIdFromSeatLockKey('room:cafe-1:players')).toBeNull();
  });

  it('tra map rong khi danh sach cafeIds rong', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:1';
    const service = new RoomPresenceService();
    const map = await service.getPresenceMap([]);
    expect(map.size).toBe(0);
  });

  it('doc presence cho nhieu tiem voi dung 1 lenh SCAN trong batch', async () => {
    const server = await startMockRedisServer((args) => {
      const cmd = args[0];
      if (cmd === 'TYPE') {
        if (args[1] === 'room:cafe-a:players') return '+set\r\n';
        if (args[1] === 'room:cafe-b:players') return '+hash\r\n';
        return '+none\r\n';
      }
      if (cmd === 'SCARD') return ':7\r\n';
      if (cmd === 'HLEN') return ':3\r\n';
      if (cmd === 'SCAN') {
        const keys = [
          'seat_lock:cafe-a:seat-1',
          'seat_lock:cafe-a:seat-2',
          'seat_lock:cafe-b:seat-9',
          'seat_lock:cafe-other:seat-1',
        ];
        const items = keys.map((key) => `$${Buffer.byteLength(key)}\r\n${key}\r\n`).join('');
        return `*2\r\n$1\r\n0\r\n*${keys.length}\r\n${items}`;
      }
      return '+OK\r\n';
    });

    try {
      process.env.REDIS_URL = `redis://127.0.0.1:${server.port}/0`;
      const service = new RoomPresenceService();
      const map = await service.getPresenceMap(['cafe-a', 'cafe-b']);

      expect(map.get('cafe-a')).toEqual({ onlinePlayers: 7, occupiedSeats: 2 });
      expect(map.get('cafe-b')).toEqual({ onlinePlayers: 3, occupiedSeats: 1 });
      expect(server.commands.filter((cmd) => cmd[0] === 'SCAN')).toHaveLength(1);
    } finally {
      await server.close();
    }
  });

  it('tu choi lenh khi Redis tra -NOAUTH thay vi coi la thanh cong', async () => {
    const server = await startMockRedisServer((args) => {
      if (args[0] === 'AUTH') {
        return '-NOAUTH Authentication required.\r\n';
      }
      return ':99\r\n';
    });

    try {
      process.env.REDIS_URL = `redis://:wrong@127.0.0.1:${server.port}/0`;
      const service = new RoomPresenceService();
      const map = await service.getPresenceMap(['cafe-a']);

      expect(map.get('cafe-a')).toEqual({ onlinePlayers: 0, occupiedSeats: 0 });
      expect(server.commands.map((cmd) => cmd[0])).toEqual(['AUTH']);
    } finally {
      await server.close();
    }
  });

  it('fallback ve 0 khi khong ket noi duoc Redis', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:1';
    const service = new RoomPresenceService();
    const snapshot = await service.getPresence('cafe-offline');
    expect(snapshot).toEqual({ onlinePlayers: 0, occupiedSeats: 0 });
  });
});
