import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';

import { defineConfig, loadEnv, searchForWorkspaceRoot, type Plugin, type Connect } from 'vite';
import vue from '@vitejs/plugin-vue';

const tvRoot = fileURLToPath(new URL('../deploy/assets', import.meta.url));

function tvFile(url: string | undefined): string | null {
  let rel = (url ?? '').split('?')[0] ?? '';
  try {
    rel = decodeURIComponent(rel);
  } catch {
    return null;
  }
  rel = rel.replace(/^\/+/, '');
  if (!rel || rel.includes('..') || rel.includes('/') || rel.includes('\\')) return null;
  const base = path.resolve(tvRoot);
  const file = path.resolve(base, rel);
  if (!file.startsWith(base + path.sep)) return null;
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

function tvType(file: string): string {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.gif') return 'image/gif';
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.webm') return 'video/webm';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  return 'application/octet-stream';
}

/** 客廳電視讀 deploy/assets。開發與 preview 直接送檔，打包時複製到 dist/tv-media。 */
function tvMedia(): Plugin {
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    const file = tvFile(req.url);
    if (!file) return next();
    const stat = fs.statSync(file);
    const type = tvType(file);
    const range = req.headers.range;
    const match = range && /bytes=(\d+)-(\d*)/.exec(range);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Number(match[2]) : stat.size - 1;
      res.writeHead(206, {
        'Content-Type': type,
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1
      });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(file).pipe(res);
  };
  return {
    name: 'tv-media',
    configureServer(server) {
      server.middlewares.use('/tv-media', serve);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/tv-media', serve);
    },
    closeBundle() {
      if (!fs.existsSync(tvRoot)) return;
      const out = fileURLToPath(new URL('./dist/tv-media', import.meta.url));
      fs.mkdirSync(out, { recursive: true });
      for (const name of fs.readdirSync(tvRoot)) {
        const src = path.join(tvRoot, name);
        if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(out, name));
      }
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  // 開發時把 API 請求轉給本機 docker compose 起的 API
  const apiTarget = env.VITE_API_ORIGIN || 'http://localhost:8080';
  return {
    plugins: [vue(), tvMedia()],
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
