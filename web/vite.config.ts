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
    // GitHub Pages 展示版放在 /<repo>/ 底下，build 時用 VITE_BASE 指定（見 .github/workflows/pages.yml）
    base: env.VITE_BASE || '/',
    plugins: [vue(), tvMedia()],
    // 正式 build 不縮短變數名稱（2026-11-24 部署 build 失敗）：esbuild 會把變數改名成 `of` 這種名字，
    // 產生 `of/2`，Vite 7.3 內建的舊版 es-module-lexer 把它當成 for…of 後面的正規表示式，大括號算錯、
    // 整個 build 停在「Parse error」。改名是照整個 chunk 的變數數量分配的，任何改動都可能再撞上，只能整個關掉。
    // 代價：CityView 大約多 13%（gzip 後約 86 KB）。Vite 內建的 lexer 升到 2.x 以後可以拿掉。
    esbuild: { minifyIdentifiers: false },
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
