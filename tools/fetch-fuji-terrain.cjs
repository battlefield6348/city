// S205 景點航線：抓國土地理院的標高圖磚（dem_png z11）與航空照片（seamlessphoto z12），拼成富士山周圍約 80 × 80 公里，
// 寫到 web/public/flight/fuji/：photo.jpg（2048²）、height.bin（640² 的 Uint16，單位 0.1 公尺，北在上、西在左）。
// 出典：国土地理院（地理院タイル利用規約，相容 CC BY 4.0），畫面上要標示。
// 用法：PLAYWRIGHT_MODULE=<playwright 路徑> CHROMIUM_PATH=<chrome> node tools/fetch-fuji-terrain.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const X0 = 3622, Y0 = 1612, N = 10; // z12 圖磚範圍（富士山頂約在 3626.41, 1617.40）
const OUT = path.join(__dirname, '../web/public/flight/fuji');

async function get(url) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url);
    if (r.ok) return Buffer.from(await r.arrayBuffer()).toString('base64');
    if (r.status === 404) return null; // 海上沒有圖磚
  }
  throw new Error(`抓不到 ${url}`);
}

(async () => {
  const photo = [], dem = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) photo.push(await get(`https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/12/${X0 + i}/${Y0 + j}.jpg`));
  for (let j = 0; j < N / 2; j++) for (let i = 0; i < N / 2; i++) dem.push(await get(`https://cyberjapandata.gsi.go.jp/xyz/dem_png/11/${X0 / 2 + i}/${Y0 / 2 + j}.png`));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage();
  const out = await page.evaluate(async ({ photo, dem, N }) => {
    const img = (b64, type) => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = `data:${type};base64,${b64}`; });
    const c = document.createElement('canvas');
    c.width = c.height = 2048;
    const g = c.getContext('2d');
    g.fillStyle = '#3b5d7a'; // 海
    g.fillRect(0, 0, 2048, 2048);
    const s = 2048 / N;
    for (let k = 0; k < photo.length; k++) if (photo[k]) g.drawImage(await img(photo[k], 'image/jpeg'), (k % N) * s, Math.floor(k / N) * s, s, s);
    const jpg = c.toDataURL('image/jpeg', 0.86).split(',')[1];
    // 標高：RGB 合成 24 位元、單位 0.01 m，2^23 是沒有資料（海）
    const M = N / 2, big = 256 * M, h = new Float32Array(big * big);
    const d = document.createElement('canvas');
    d.width = d.height = 256;
    const dg = d.getContext('2d', { willReadFrequently: true });
    for (let k = 0; k < dem.length; k++) {
      if (!dem[k]) continue;
      dg.clearRect(0, 0, 256, 256);
      dg.drawImage(await img(dem[k], 'image/png'), 0, 0);
      const px = dg.getImageData(0, 0, 256, 256).data;
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        const o = (y * 256 + x) * 4, v = px[o] * 65536 + px[o + 1] * 256 + px[o + 2];
        h[(Math.floor(k / M) * 256 + y) * big + (k % M) * 256 + x] = v === 8388608 ? 0 : (v > 8388608 ? v - 16777216 : v) * 0.01;
      }
    }
    const half = big / 2, u16 = new Uint16Array(half * half);
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
      const a = (2 * y * big + 2 * x);
      u16[y * half + x] = Math.max(0, Math.round(((h[a] + h[a + 1] + h[a + big] + h[a + big + 1]) / 4) * 10));
    }
    let bin = '';
    const bytes = new Uint8Array(u16.buffer);
    for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    let peak = 0;
    for (const v of u16) if (v > peak) peak = v;
    return { jpg, bin: btoa(bin), peak: peak / 10 };
  }, { photo, dem, N });
  await browser.close();
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'photo.jpg'), Buffer.from(out.jpg, 'base64'));
  fs.writeFileSync(path.join(OUT, 'height.bin'), Buffer.from(out.bin, 'base64'));
  console.log('peak', out.peak, 'm');
})();
