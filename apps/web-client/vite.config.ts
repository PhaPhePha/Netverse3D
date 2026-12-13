import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Netverse3D – Tiệm Net 3D Đa Người Chơi',
        short_name: 'Netverse3D',
        description: 'Nền tảng tiệm Net 3D đa người chơi tích hợp xây dựng tiệm ảo, AI tiếng Việt và PayOS',
        theme_color: '#16335B',
        background_color: '#0B1320',
        display: 'standalone',
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
      '/ws': {
        target: 'ws://localhost:8080',
        ws: true,
      },
    },
  },
});
