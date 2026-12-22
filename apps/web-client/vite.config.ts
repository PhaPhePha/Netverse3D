// Cau hinh Vite, Tailwind CSS v4, alias @, PWA manifest/Workbox va proxy Gateway
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Cau hinh PWA manifest, bo icon va chien luoc cache Workbox cho Desktop va Mobile
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Netverse3D – Tiệm Net 3D Đa Người Chơi',
        short_name: 'Netverse3D',
        description:
          'Nền tảng tiệm Net 3D đa người chơi tích hợp xây dựng tiệm ảo, AI tiếng Việt và thanh toán PayOS',
        lang: 'vi',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#15151A',
        background_color: '#0E0E11',
        icons: [
          {
            src: '/icons/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        // Khong de Service Worker chan nham cac duong dan API Gateway, WebSocket va Healthcheck
        navigateFallbackDenylist: [/^\/api/, /^\/ws/, /^\/health/],
        runtimeCaching: [
          {
            // Luon lay du lieu moi nhat cho tat ca request API
            urlPattern: /^\/api\/.*/i,
            handler: 'NetworkOnly',
          },
          {
            // Cache font Google Fonts de tai giao dien nhanh hon
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'netverse3d-fonts',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    // Alias @ tro thang vao thu muc src de import gon hon
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // Chuyen tiep /api va /ws sang Nginx API Gateway cong 8080 khi chay dev
    proxy: {
      '/api': 'http://localhost:8080',
      '/ws': {
        target: 'ws://localhost:8080',
        ws: true,
      },
    },
  },
});
