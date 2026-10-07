import { fileURLToPath, URL } from 'node:url';

import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  // 開發時把 API 請求轉給本機 docker compose 起的 API
  const apiTarget = env.VITE_API_ORIGIN || 'http://localhost:8080';
  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    server: {
      port: 5173,
      proxy: {
        // ws: true 讓 /api/ws（即時同步）也能經過 proxy
        '/api': { target: apiTarget, changeOrigin: true, ws: true },
        '/healthz': { target: apiTarget, changeOrigin: true }
      }
    }
  };
});
