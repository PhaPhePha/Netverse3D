// Cau hinh Vite, Tailwind CSS v4, alias @ va proxy ket noi API Gateway / WebSocket
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Cau hinh nen PWA manifest cho Desktop va Mobile
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Netverse3D – Tiệm Net 3D Đa Người Chơi',
        short_name: 'Netverse3D',
        description:
          'Nền tảng tiệm Net 3D đa người chơi tích hợp xây dựng tiệm ảo, AI tiếng Việt và PayOS',
        theme_color: '#15151A',
        background_color: '#0E0E11',
        display: 'standalone',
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
