import { fileURLToPath, URL } from 'node:url';

import { defineConfig, loadEnv, searchForWorkspaceRoot } from 'vite';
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
      // ApiDocsView 讀 repo 根目錄的 docs/api.md；vite 預設只准讀 web/ 底下
      fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../docs'] },
      proxy: {
        // ws: true 讓 /api/ws（即時同步）也能經過 proxy
        // 結尾要有斜線（跟 nginx 的 location /api/ 一樣），不然 /api-docs 這種前端頁面也會被轉給 API
        '/api/': { target: apiTarget, changeOrigin: true, ws: true },
        '/healthz': { target: apiTarget, changeOrigin: true }
      }
    }
  };
});
