// 把 pixelfx（MIT，https://github.com/patch-gg/pixelfx）的特效烤成城市魔法用的連續圖。用法：
//   git clone https://github.com/patch-gg/pixelfx <目錄> && node scripts/pixelfx.mjs <目錄>
// 產出 public/textures/pixelfx/*.png 與 src/city/spells/pixelFx.json（要換特效、剪輯起點改下面的表再跑一次）
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const FPS = 15;
// [特效, 從第幾秒, 到第幾秒, 圖上幾個像素等於招式範圍半徑, 原點往上移幾個像素（打在半空的要對到光環中心）]：前面的蓄力剪掉，飛到就要炸開
const TABLE = {
  zap: ['lightning/zap-hit', 0.2, 0.87, 26],
  plasma: ['explosions/plasma-explosion', 0, 1.2, 92],
  smite: ['holy/smite', 0.53, 2.4, 70],
  lightning: ['lightning/lightning-strike', 0.73, 2.6, 55],
  flame: ['fire/flame-pillar', 0.8, 4.2, 75],
  frost: ['ice/frost-nova', 0.4, 3.2, 108],
  tornado: ['nature/tornado', 0, 2, 48],
  blackHole: ['shadow/black-hole', 0, 4, 60, 70],
  mana: ['arcane/mana-burst', 0.27, 1.6, 60, 38]
};

const repo = resolve(process.argv[2]);
const lib = (f) => import(pathToFileURL(`${repo}/tools/lib/${f}`).href);
const { loadEffect, renderFrames } = await lib('fxlib.mjs');
const { encodePNG } = await lib('png.mjs');
const out = new URL('../public/textures/pixelfx/', import.meta.url);
mkdirSync(out, { recursive: true });
const sheets = {};
for (const [name, [id, from, to, radius, up = 0]] of Object.entries(TABLE)) {
  const fx = await loadEffect(id);
  const r = renderFrames(fx, { fps: FPS, bg: 'none', actor: false });
  const frames = r.frames.slice(Math.round(from * FPS), Math.round(to * FPS)).map((f) => f.clear);
  // 只留所有格都用得到的範圍
  let x0 = r.w, y0 = r.h, x1 = 0, y1 = 0;
  for (const f of frames) for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (f[(y * r.w + x) * 4 + 3] > 8) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
  }
  if (fx.meta.loop) frames.slice(-6).forEach((f, i) => { for (let k = 3; k < f.length; k += 4) f[k] *= (5 - i) / 6; }); // 循環的只播一輪：結尾淡出
  const w = x1 - x0, h = y1 - y0, cols = Math.ceil(Math.sqrt((frames.length * h) / w)), rows = Math.ceil(frames.length / cols);
  const sheet = new Uint8Array(w * cols * h * rows * 4);
  frames.forEach((f, i) => {
    for (let y = 0; y < h; y++) {
      const src = ((y + y0) * r.w + x0) * 4;
      sheet.set(f.subarray(src, src + w * 4), ((Math.floor(i / cols) * h + y) * w * cols + (i % cols) * w) * 4);
    }
  });
  writeFileSync(new URL(`${name}.png`, out), encodePNG(w * cols, h * rows, sheet));
  sheets[name] = { w, h, cols, rows, frames: frames.length, pivot: [fx.meta.origin[0] - x0, fx.meta.origin[1] - up - y0], radius };
  console.log(name, sheets[name], `${w * cols}x${h * rows}`);
}
writeFileSync(new URL('../src/city/spells/pixelFx.json', import.meta.url), `${JSON.stringify({ fps: FPS, sheets }, null, 2)}\n`);
