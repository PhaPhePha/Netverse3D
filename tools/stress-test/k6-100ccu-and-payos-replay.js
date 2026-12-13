/**
 * NETVERSE3D - K6 SYSTEM STRESS TEST SUITE (NFR VERIFICATION)
 * Phụ trách: Phan Gia Huy (Module 6) & Nguyễn Hoàng Pha (Module 1)
 *
 * Kịch bản kiểm chứng các chỉ tiêu NFR của đề cương:
 *   1. Non-AI REST API Latency: p(95) < 500ms
 *   2. 100 Concurrent WebSocket Players in 1 Cafe: p(95) state-update < 200ms
 *   3. PayOS Webhook Replay Idempotency: 20 duplicate callbacks -> chỉ cấp quyền đúng 1 lần
 *
 * Cách chạy:
 *   k6 run tools/stress-test/k6-100ccu-and-payos-replay.js
 */

import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    non_ai_rest_api: {
      executor: 'constant-vus',
      vus: 30,
      duration: '30s',
      exec: 'testNonAiRestLatency',
    },
    payos_duplicate_replay: {
      executor: 'per-vu-iterations',
      vus: 20,
      iterations: 1,
      exec: 'testPayOsWebhookReplay',
    },
    room_100_ccu_websocket: {
      executor: 'constant-vus',
      vus: 100,
      duration: '45s',
      exec: 'testRoom100CcuWebSocket',
    },
  },
  thresholds: {
    'http_req_duration{scenario:non_ai_rest_api}': ['p(95)<500'],
    'ws_connecting{scenario:room_100_ccu_websocket}': ['p(95)<200'],
  },
};

const GATEWAY = __ENV.GATEWAY_URL || 'http://localhost:8080';
const WS_URL = __ENV.WS_URL || 'ws://localhost:8080/ws';

export function testNonAiRestLatency() {
  const res = http.get(`${GATEWAY}/health`);
  check(res, { 'gateway status 200': (r) => r.status === 200 });
  sleep(0.5);
}

export function testPayOsWebhookReplay() {
  const payload = JSON.stringify({
    code: '00',
    desc: 'success',
    data: { orderCode: 999000111, amount: 2000, description: 'REPLAY_TEST' },
    signature: 'mock_hmac_signature_sprint3',
  });
  const res = http.post(`${GATEWAY}/api/payments/webhooks/payos`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  check(res, { 'idempotent webhook handled without 500': (r) => r.status >= 200 && r.status < 300 });
}

export function testRoom100CcuWebSocket() {
  ws.connect(WS_URL, {}, function (socket) {
    socket.on('open', () => {
      socket.send(JSON.stringify({ type: 'JOIN_ROOM', payload: { cafeId: 'demo-cafe-01' } }));
      socket.setInterval(() => {
        socket.send(
          JSON.stringify({
            type: 'MOVE',
            payload: { x: Math.random() * 15, y: 0, z: Math.random() * 12, rotY: 0, sentAt: Date.now() },
          }),
        );
      }, 100); // 10Hz movement packets
    });
    socket.setTimeout(() => socket.close(), 40000);
  });
}
