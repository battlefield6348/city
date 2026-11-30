// 城市效能基準（S209）：用 Playwright 開城市頁、網址帶 ?bench 跑固定情境，結果存成 JSON。
// 量測本身在頁面裡（web/src/city/bench.ts），這支只負責登入、開頁、等結果、存檔與截圖；
// 使用者在自己電腦的瀏覽器直接開 /city?bench=all 也是跑同一套（真機數字以那邊為準）。
//
// 用法（dev server 要開遊玩模式：cd web && VITE_PLAY_MODE=on npx vite --port 5179 --strictPort）：
//   BENCH_USER=帳號 BENCH_PASSWORD=密碼 node tools/bench-city.mjs
// 環境變數：
//   BENCH_BASE_URL   預設 http://localhost:5179
//   BENCH_QUERY      預設 bench=all&season=summer&time=12:00（其他：weather=rain|snow|clear、warmup=秒、sample=秒、soak=秒）
//   BENCH_CHROMIUM_PATH  Chromium 執行檔（playwright 套件版本跟快取的 Chromium 對不上時用）
//   BENCH_PLAYWRIGHT_MODULE  playwright 套件位置（repo 沒裝，預設 import 'playwright'）
//   BENCH_HEADED=1   開有畫面的瀏覽器（預設無頭＋SwiftShader 軟體繪圖，只能當同條件比較的參考值）
//   BENCH_OUT        結果檔，預設 .screenshots/bench-<時間>.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const { chromium } = await import(process.env.BENCH_PLAYWRIGHT_MODULE ?? 'playwright');
const base = process.env.BENCH_BASE_URL ?? 'http://localhost:5179';
const query = process.env.BENCH_QUERY ?? 'bench=all&season=summer&time=12:00';
const headed = process.env.BENCH_HEADED === '1';
for (const key of ['BENCH_USER', 'BENCH_PASSWORD']) if (!process.env[key]) throw Error(`缺少 ${key}`);
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '');
const out = process.env.BENCH_OUT ?? `.screenshots/bench-${stamp}.json`;

const args = ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
if (!headed) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const browser = await chromium.launch({ executablePath: process.env.BENCH_CHROMIUM_PATH, headless: !headed, args });
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.goto(base + '/');
  await page.evaluate(
    async ({ username, password }) => {
      const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) }).then((r) => r.json());
      if (!r.token) throw Error('登入失敗');
      localStorage.setItem('iini.token', r.token);
    },
    { username: process.env.BENCH_USER, password: process.env.BENCH_PASSWORD }
  );
  await page.goto(`${base}/city?${query}`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('city-bench').waitFor({ state: 'attached', timeout: 60_000 }).catch(() => {
    throw Error('頁面上沒有效能基準面板：dev server 要是開發模式，或建置時 VITE_BENCH=on');
  });
  const done = await page.waitForFunction(() => window.__cityBench ?? (window.__cityBenchError && { error: window.__cityBenchError }), undefined, { timeout: 30 * 60_000, polling: 1000 }).then((h) => h.jsonValue());
  if (done.error) throw Error(`頁面上的效能基準失敗：${done.error}`);
  const report = done;
  report.runner = { headless: !headed, swiftshader: !headed, query, wallMs: Date.now() - t0 };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(report, null, 2));
  await page.screenshot({ path: out.endsWith('.json') ? out.replace(/\.json$/, '.png') : `${out}.png` });
  for (const r of report.results) {
    const name = `${r.scenario.view}-${r.scenario.place}`.padEnd(10);
    console.log(r.skipped ? `${name} 略過：${r.skipped}` : `${name} ${String(r.fps).padStart(5)} FPS  每格 P50 ${r.frameMs.p50} / P95 ${r.frameMs.p95} ms  模擬 ${r.simMs.p50} ms  繪製 ${r.renderMs.p50} ms  呼叫 ${r.calls.p50}  三角形 ${Math.round(r.triangles.p50 / 1000)}k${r.walked === null ? '' : `  走了 ${r.walked}`}`);
  }
  for (const n of report.notes) console.log('注意：', n);
  console.log('結果：', out);
  if (errors.length) console.log('頁面錯誤：', errors);
} finally {
  await browser.close();
}
