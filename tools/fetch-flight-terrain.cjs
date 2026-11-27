// S205 景點航線：抓地標一帶的標高圖磚（z11）與航空照片（z12），拼成約 80～90 公里見方，
// 寫到 web/public/flight/<航線>/：photo.jpg（2048²）、height.bin（640² 的 Uint16，單位 0.1 公尺，北在上、西在左）、
// meta.json（size 邊長公尺、dem 每邊點數、peak 最高點在照片上的 u, v）。出典要標示在畫面上（route.ts 的 credit）。
// 用法：PLAYWRIGHT_MODULE=<playwright 路徑> CHROMIUM_PATH=<chrome> node tools/fetch-flight-terrain.cjs <fuji|yushan>
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const N = 10; // z12 圖磚每邊幾張
const ROUTES = {
  // 富士山：國土地理院（地理院タイル利用規約，相容 CC BY 4.0）。dem_png：RGB 24 位元、0.01 m、2^23 是沒資料
  fuji: {
    lat: 35.36, x0: 3622, y0: 1612,
    photo: (z, x, y) => `https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${x}/${y}.jpg`,
    dem: (z, x, y) => `https://cyberjapandata.gsi.go.jp/xyz/dem_png/${z}/${x}/${y}.png`,
    decode: 'gsi'
  },
  // 玉山：照片內政部國土測繪中心 WMTS PHOTO2（政府資料開放授權條款第 1 版，註明出處；網址是 z/y/x），
  // 地形 AWS Terrain Tiles terrarium（台灣一帶來源是 USGS SRTM）：h = R*256 + G + B/256 − 32768
  yushan: {
    lat: 23.47, x0: 3420, y0: 1768,
    photo: (z, x, y) => `https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/${z}/${y}/${x}`,
    dem: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
    decode: 'terrarium'
  }
};

async function get(url) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url);
    if (r.ok) return Buffer.from(await r.arrayBuffer()).toString('base64');
    if (r.status === 404) return null; // 海上沒有圖磚
  }
  throw new Error(`抓不到 ${url}`);
}

(async () => {
  const id = process.argv[2];
  const cfg = ROUTES[id];
  if (!cfg) throw new Error(`不認得的航線 ${id}（${Object.keys(ROUTES).join('、')}）`);
  const out = path.join(__dirname, '../web/public/flight', id);
  const photo = [], dem = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) photo.push(await get(cfg.photo(12, cfg.x0 + i, cfg.y0 + j)));
  for (let j = 0; j < N / 2; j++) for (let i = 0; i < N / 2; i++) dem.push(await get(cfg.dem(11, cfg.x0 / 2 + i, cfg.y0 / 2 + j)));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage();
  const res = await page.evaluate(async ({ photo, dem, N, decode }) => {
    const img = (b64, type) => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = `data:${type};base64,${b64}`; });
    const c = document.createElement('canvas');
    c.width = c.height = 2048;
    const g = c.getContext('2d');
    g.fillStyle = '#3b5d7a'; // 海
    g.fillRect(0, 0, 2048, 2048);
    const s = 2048 / N;
    for (let k = 0; k < photo.length; k++) if (photo[k]) g.drawImage(await img(photo[k], 'image/jpeg'), (k % N) * s, Math.floor(k / N) * s, s, s);
    const jpg = c.toDataURL('image/jpeg', 0.86).split(',')[1];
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
        const o = (y * 256 + x) * 4, R = px[o], G = px[o + 1], B = px[o + 2];
        let v;
        if (decode === 'gsi') { const n = R * 65536 + G * 256 + B; v = n === 8388608 ? 0 : (n > 8388608 ? n - 16777216 : n) * 0.01; }
        else v = R * 256 + G + B / 256 - 32768;
        h[(Math.floor(k / M) * 256 + y) * big + (k % M) * 256 + x] = v;
      }
    }
    const half = big / 2, u16 = new Uint16Array(half * half);
    let top = 0;
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
      const a = 2 * y * big + 2 * x, i = y * half + x;
      u16[i] = Math.max(0, Math.round(((h[a] + h[a + 1] + h[a + big] + h[a + big + 1]) / 4) * 10));
      if (u16[i] > u16[top]) top = i;
    }
    let bin = '';
    const bytes = new Uint8Array(u16.buffer);
    for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { jpg, bin: btoa(bin), dem: half, peak: [((top % half) + 0.5) / half, (Math.floor(top / half) + 0.5) / half], top: u16[top] / 10 };
  }, { photo, dem, N, decode: cfg.decode });
  await browser.close();
  const size = Math.round((N * 40075016.686 * Math.cos((cfg.lat * Math.PI) / 180)) / 4096);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'photo.jpg'), Buffer.from(res.jpg, 'base64'));
  fs.writeFileSync(path.join(out, 'height.bin'), Buffer.from(res.bin, 'base64'));
  fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ size, dem: res.dem, peak: res.peak }) + '\n');
  console.log(id, 'peak', res.top, 'm at', res.peak, 'size', size);
})();
