// 四座聖地（媽祖廟、山寺、教堂、金字塔）的像素建築描述（S125，2026-11-12）：照各自 3D 模型與碰撞資料（mazu.ts、sansa.ts、church.ts、pyramid.ts）
// 用 siteRaster 的面拼，固定北向斜俯視時每個朝向各畫一次。純資料，不碰 DOM、Three.js。
// 一座拆成：建築（擋人、會遮人，排序照南緣）、室內剖面（人走進去時換這張，地板加矮牆與家具）、地面（石板、拜墊，永遠在人下面）、獨立道具（各自排序）。
// 3D 的屋簷比牆往前伸 1 單位以上，斜俯視時整面正面牆都被屋簷蓋住；這裡把屋簷收到牆前 0.2～0.35，看得到門口（只是畫面，碰撞照原本）。
import { ALTAR, ALTAR_CANDLES, CHURCH_INTERIOR, MAX_CANDLES, PEW_DEPTH, PEW_IN, PEW_OUT, PEW_PITCH, PEW_ROWS, PEW_Z0, VOTIVE } from '../church';
import { MAZU_ALTAR, MAZU_HALL, MAZU_INTERIOR, MAX_LAMPS } from '../mazu';
import { PYRAMID, pyramidParts } from '../pyramid';
import { SANSA_ALTAR, SANSA_HALL, SANSA_INTERIOR } from '../sansa';
import type { SiteKind } from '../suburbs';
import type { Point } from '../walk';
import { bricks, hex, planks, Shape, slabs, tiles, type RGB, type Tex, type V3 } from './siteRaster';

export type ArtKind = Exclude<SiteKind, 'shrine'>;
export const ART_KINDS: ArtKind[] = ['mazu', 'sansa', 'church', 'pyramid'];

/** 一個要額外疊上去的小亮點（點燈、燭火）：建築座標與離地高度。 */
export interface Glow { x: number; y: number; z: number; color: string }

export interface SiteArt {
  building: Shape;
  cutaway: Shape;
  ground: Shape;
  props: Shape[];
  /** 建築座標的這一點算不算在室內（走進去時屋頂拿掉、換剖面） */
  inside(p: Point): boolean;
  /** 點得亮的燈：第 i 格的位置（光明燈、獻燭台） */
  slots?: Glow[];
  /** slots 掛在哪一面（建築座標的外法線）：那面朝南（看得到）才畫；null 是在室內剖面上 */
  slotFace?: 'front' | 'inside';
  /** 一直亮著的火（祭壇燭火、火把），只在室內剖面時畫 */
  flames?: Glow[];
}

const frac = (v: number) => v - Math.floor(v);
const hash = (a: number, b: number) => frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

/** 盤龍柱：金、青交錯往上繞。 */
const spiral = (a: string, b: string): Tex => {
  const ca = hex(a), cb = hex(b);
  return (p) => (frac(p[1] * 2.2 + p[0] * 3 + p[2] * 3) < 0.38 ? ca : cb);
};
/** 丹青彩繪：一格格紅、綠、白。 */
const dancheong: Tex = (() => {
  const c = ['#2e7d6b', '#c8433a', '#e6dcc0', '#3d6ea8'].map(hex);
  return (p) => c[Math.floor(frac((p[0] + p[2]) / 0.9) * 4)]!;
})();
/** 格子窗、格子門。 */
const lattice = (s = 0.14): Tex => (p) => (frac((p[0] + p[2]) / s) < 0.25 || frac(p[1] / s) < 0.25 ? 0.62 : 1);
const GLASS = ['#b8322a', '#2b5ea8', '#e0b23a', '#2f8a58', '#7a3d98', '#e2772a', '#3d9ac4'].map(hex);
/** 彩色玻璃：一格一色、深色鉛條。 */
const glass = (cell = 0.14): Tex => (p) => {
  const u = (p[0] + p[2]) / cell, v = p[1] / cell;
  if (frac(u) < 0.2 || frac(v) < 0.2) return hex('#1c1a1a');
  return GLASS[(((Math.floor(u) * 3 + Math.floor(v) * 5) % GLASS.length) + GLASS.length) % GLASS.length]!;
};
/** 玫瑰窗：照角度、半徑分瓣。 */
const rose = (cx: number, cy: number): Tex => (p) => {
  const dx = p[0] - cx, dy = p[1] - cy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const ring = r < 0.14 ? 0 : r < 0.36 ? 1 : 2;
  const k = Math.floor(((a + Math.PI) / (2 * Math.PI)) * (ring ? 12 : 1));
  if (ring && frac(((a + Math.PI) / (2 * Math.PI)) * 12) < 0.12) return hex('#1c1a1a');
  return GLASS[(k + ring * 2) % GLASS.length]!;
};
/** 象形文字：一格格隨機符號。 */
const glyphs: Tex = (p) => {
  const u = Math.floor((p[0] + p[2]) / 0.11), v = Math.floor(p[1] / 0.11);
  const h = hash(u, v);
  return h < 0.22 ? hex('#7a2a1d') : h < 0.3 ? hex('#2f5f8a') : 1;
};
const circle = (cx: number, cy: number, z: number, r: number, n = 16): V3[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r, z] as V3);

const inBox = (p: Point, x: number, z0: number, z1: number) => Math.abs(p.x) < x && p.z > z0 && p.z < z1;

// ───────────── 媽祖廟 ─────────────
const RED = '#b5372a', GOLD = '#d9a730', JADE = '#2f8a79';
function mazu(): SiteArt {
  const H = MAZU_HALL, f = H.front;
  const b = new Shape();
  for (const w of MAZU_INTERIOR.walls) {
    b.box(w.minX, w.maxX, 0, H.h, w.minZ, w.maxZ, RED, bricks(0.22, 0.44));
    b.box(w.minX - 0.03, w.maxX + 0.03, 0, 0.45, w.minZ - 0.03, w.maxZ + 0.03, '#cdbfa5', bricks(0.15, 0.5)); // 石砌牆腳
  }
  b.box(-H.doorW / 2, H.doorW / 2, H.doorH, H.h, f - H.wall, f, RED);
  b.box(-H.doorW / 2, H.doorW / 2, 0, H.doorH, f - 0.3, f - 0.25, '#2a1610'); // 門裡暗處
  // 三川殿：側門門神板、金框
  for (const s of [-1, 1]) {
    const x = s * 2.5;
    b.box(x - 0.8, x + 0.8, 0.45, 1.75, f, f + 0.04, '#6b241e');
    for (const dx of [-0.38, 0.38]) {
      b.box(x + dx - 0.23, x + dx + 0.23, 0.5, 1.4, f + 0.04, f + 0.07, dx < 0 ? '#b8241c' : JADE);
      b.box(x + dx - 0.12, x + dx + 0.12, 1.12, 1.32, f + 0.07, f + 0.09, '#e0ba83');
    }
    b.box(x - 0.88, x + 0.88, 1.75, 1.88, f, f + 0.1, GOLD);
  }
  for (const x of [-3.4, -2.2, 2.2, 3.4]) b.box(x - 0.1, x + 0.1, 0, H.h, f - 0.05, f + 0.15, '#b8241c');
  for (const x of [-0.7, 0.7]) b.box(x - 0.07, x + 0.07, 0, 1.75, f, f + 0.12, '#b8241c');
  b.box(-0.9, 0.9, 1.78, 2.14, f, f + 0.12, GOLD); // 匾
  b.box(-0.76, 0.76, 1.85, 2.07, f + 0.12, f + 0.15, JADE);
  // 側牆、後牆的圓窗（別的朝向看得到）
  for (const s of [-1, 1]) for (const z of [-1.7, 0.2]) {
    const x0 = s * H.w / 2;
    b.box(Math.min(x0, x0 + s * 0.05), Math.max(x0, x0 + s * 0.05), 0.75, 1.55, z - 0.45, z + 0.45, GOLD);
    b.box(Math.min(x0, x0 + s * 0.08), Math.max(x0, x0 + s * 0.08), 0.85, 1.45, z - 0.35, z + 0.35, JADE, lattice());
  }
  for (const x of [-2.2, 0, 2.2]) {
    b.box(x - 0.45, x + 0.45, 0.75, 1.55, H.back - 0.05, H.back, GOLD);
    b.box(x - 0.35, x + 0.35, 0.85, 1.45, H.back - 0.08, H.back, JADE, lattice());
  }
  // 雙層重簷紅瓦、金邊
  const tiers = [{ w: 4.64, back: -3.35, front: f + 0.2, y: 2.2, h: 0.85, color: '#c4442a' }, { w: 4.1, back: -2.55, front: 0.85, y: 3.0, h: 0.95, color: '#e2643a' }];
  for (const t of tiers) {
    b.box(-t.w - 0.06, t.w + 0.06, t.y - 0.1, t.y, t.back - 0.05, t.front + 0.05, '#7a2a1d');
    b.box(-t.w, t.w, t.y - 0.18, t.y - 0.1, t.back, t.front, GOLD);
    b.gable(-t.w, t.w, t.back, t.front, t.y, t.h, t.color, tiles(0.16, 0.22));
    const zc = (t.back + t.front) / 2, top = t.y + t.h;
    b.box(-t.w + 0.5, t.w - 0.5, top - 0.04, top + 0.14, zc - 0.12, zc + 0.12, JADE);
    // 燕尾：兩端往上翹
    for (const s of [-1, 1]) for (let i = 0; i <= 8; i++) {
      const k = i / 8, x = s * (t.w - 1.1 + k * 1.15), y = top + k * k * 0.8;
      b.box(x - 0.12, x + 0.12, y - 0.04, y + 0.12, zc - 0.11, zc + 0.11, JADE);
      b.box(x - 0.05, x + 0.05, y + 0.12, y + 0.18, zc - 0.12, zc + 0.12, GOLD);
    }
  }
  // 剪黏雙龍搶珠
  const mosaic = [GOLD, JADE, '#e26743', '#4c91ac'];
  const ridge = (tiers[1]!.back + tiers[1]!.front) / 2, rTop = tiers[1]!.y + tiers[1]!.h;
  for (const s of [-1, 1]) for (let i = 0; i < 18; i++) {
    const k = i / 17, x = s * (0.55 + k * 2.4), y = rTop + 0.2 + Math.sin(k * Math.PI * 2) * 0.22;
    b.box(x - 0.1, x + 0.1, y - 0.1, y + 0.1, ridge - 0.1, ridge + 0.1, mosaic[i % 4]!);
  }
  b.frustum(-0.2, 0.2, ridge - 0.2, ridge + 0.2, rTop + 0.15, rTop + 0.6, 0.1, 0.1, '#ffcf4a', undefined, true); // 寶珠
  // 簷下一排紅燈籠
  for (const x of [-3.3, -2.2, -1.1, 1.1, 2.2, 3.3]) {
    b.box(x - 0.015, x + 0.015, 1.98, 2.18, f + 0.3, f + 0.33, GOLD);
    b.box(x - 0.13, x + 0.13, 1.62, 1.98, f + 0.22, f + 0.42, '#e8332a', (p) => (frac(p[1] / 0.09) < 0.25 ? 0.82 : 1));
    b.box(x - 0.09, x + 0.09, 1.56, 1.62, f + 0.27, f + 0.37, GOLD);
  }

  const cut = new Shape();
  cut.box(-H.w / 2, H.w / 2, -0.02, 0.01, H.back, f, '#c9a27a', slabs(0.4));
  for (const w of MAZU_INTERIOR.walls) cut.box(w.minX, w.maxX, 0, 0.4, w.minZ, w.maxZ, RED, bricks(0.2, 0.4));
  const A = MAZU_ALTAR;
  cut.box(A.x - A.w / 2, A.x + A.w / 2, 0, A.h, A.z - A.d / 2, A.z + A.d / 2, '#9a3020');
  cut.box(-0.3, 0.3, A.h, A.h + 0.03, A.z + 0.05, A.z + 0.3, '#f2d27a');
  cut.box(-0.25, 0.25, A.h, A.h + 0.55, A.z - 0.25, A.z + 0.05, '#b8241c'); // 神像：紅袍、金冠
  cut.box(-0.13, 0.13, A.h + 0.55, A.h + 0.75, A.z - 0.2, A.z, '#e0ba83');
  cut.box(-0.2, 0.2, A.h + 0.75, A.h + 0.88, A.z - 0.22, A.z + 0.02, GOLD);

  const ground = new Shape();
  ground.box(-4.5, 4.5, -0.03, 0, -3, 3, '#b9ab96', slabs(0.75));
  ground.box(-4.5, 4.5, -0.03, 0, 3, 6.25, '#bdb09b', slabs(0.5));
  ground.box(-0.8, 0.8, 0, 0.01, f, 3.7, '#d3c8ae', slabs(0.4)); // 中路
  ground.box(1.33, 1.67, 0.01, 0.02, 3.51, 3.79, '#a8322a'); // 擲筊拜墊

  const props: Shape[] = [];
  // 盤龍柱（廊前、獨立排序：人走過柱子前後才對）
  for (const x of [-1.2, 1.2]) {
    props.push(new Shape()
      .box(x - 0.21, x + 0.21, 0, 0.16, 1.81, 2.23, '#b9ab96')
      .box(x - 0.13, x + 0.13, 0.16, 2.0, 1.89, 2.15, '#b8241c', spiral(GOLD, JADE))
      .box(x - 0.21, x + 0.21, 2.0, 2.12, 1.82, 2.22, GOLD));
  }
  // 石獅
  for (const s of [-1, 1]) {
    const x = s * 2.6, z = 2.95;
    props.push(new Shape()
      .box(x - 0.34, x + 0.34, 0, 0.18, z - 0.36, z + 0.36, '#a39988')
      .box(x - 0.2, x + 0.2, 0.18, 0.58, z - 0.22, z + 0.2, '#b9ab96')
      .box(x - 0.27, x + 0.27, 0.56, 0.95, z - 0.12, z + 0.3, '#a39988', (p) => (frac(p[1] / 0.1 + p[0] / 0.1) < 0.3 ? 0.85 : 1))
      .box(x - 0.17, x + 0.17, 0.62, 0.8, z + 0.3, z + 0.4, '#b9ab96')
      .box(x - 0.15, x - 0.06, 0.8, 0.86, z + 0.3, z + 0.32, '#3e453e')
      .box(x + 0.06, x + 0.15, 0.8, 0.86, z + 0.3, z + 0.32, '#3e453e'));
  }
  // 天公爐（三足銅爐）
  props.push(new Shape()
    .box(-0.2, -0.14, 0, 0.12, 4.42, 4.48, '#6e5224').box(0.14, 0.2, 0, 0.12, 4.42, 4.48, '#6e5224').box(-0.03, 0.03, 0, 0.12, 4.22, 4.28, '#6e5224')
    .frustum(-0.24, 0.24, 4.16, 4.64, 0.1, 0.32, -0.02, -0.02, '#8a6a2f', (p) => (frac(p[1] / 0.07) < 0.3 ? 0.8 : 1))
    .box(-0.28, 0.28, 0.3, 0.35, 4.12, 4.68, '#6e5224')
    .box(-0.2, 0.2, 0.34, 0.36, 4.2, 4.6, '#3a2a18'));
  // 金爐：磚塔、爐口、小屋頂、煙囪
  props.push(new Shape()
    .box(3.1, 4.1, 0, 1.3, 4.1, 5.1, '#9c3b25', bricks(0.18, 0.36))
    .box(3.35, 3.85, 0.3, 0.75, 5.1, 5.13, '#2a1a12')
    .box(3.3, 3.9, 0.75, 0.82, 5.1, 5.15, GOLD)
    .frustum(2.95, 4.25, 3.95, 5.25, 1.3, 1.62, 0.45, 0.45, '#7a2a1d', tiles(0.1, 0.18))
    .box(3.48, 3.72, 1.5, 2.05, 4.48, 4.72, '#7a2a1d', bricks(0.14, 0.24)));
  // 光明燈架：木架、一格一格的燈（點亮的另外疊）
  const cols = 6, rows = Math.ceil(MAX_LAMPS / cols), rackH = 0.25 + rows * 0.3;
  const rack = new Shape().box(-4.55, -2.65, 0, rackH, 4.25, 4.55, '#5a3a22', planks(0.29))
    .box(-4.65, -2.55, rackH, rackH + 0.1, 4.2, 4.6, '#7a2a1d');
  const slots: Glow[] = [];
  for (let i = 0; i < MAX_LAMPS; i++) {
    const x = -3.6 + ((i % cols) - (cols - 1) / 2) * 0.29, y = 0.28 + Math.floor(i / cols) * 0.3;
    rack.box(x - 0.11, x + 0.11, y - 0.11, y + 0.11, 4.55, 4.61, '#a8905a');
    slots.push({ x, y, z: 4.62, color: '#ffd25a' });
  }
  props.push(rack);

  return {
    building: b, cutaway: cut, ground, props, slots, slotFace: 'front',
    inside: (p) => inBox(p, H.w / 2, H.back, f + 0.45)
  };
}

// ───────────── 山寺 ─────────────
function sansa(): SiteArt {
  const H = SANSA_HALL, f = H.front, WOOD = '#7a2f22';
  const b = new Shape();
  b.box(-H.w / 2 - 0.08, H.w / 2 + 0.08, 0, 0.28, H.back - 0.08, f + 0.08, '#a7a297', bricks(0.14, 0.5)); // 石基
  for (const w of SANSA_INTERIOR.walls) b.box(w.minX, w.maxX, 0.28, H.h, w.minZ, w.maxZ, '#efe7d3');
  b.box(-H.doorW / 2, H.doorW / 2, H.doorH, H.h, f - H.wall, f, '#efe7d3');
  b.box(-H.doorW / 2, H.doorW / 2, 0.28, H.doorH, f - 0.3, f - 0.25, '#2a1a12');
  // 木構：柱、橫樑、格子門（正面）
  for (const x of [-3.1, -1.4, -0.6, 0.6, 1.4, 3.1]) b.box(x - 0.09, x + 0.09, 0.28, H.h, f - 0.02, f + 0.1, WOOD);
  b.box(-3.2, 3.2, 1.85, 2.0, f, f + 0.12, WOOD);
  for (const s of [-1, 1]) b.box(Math.min(s * 0.7, s * 1.3), Math.max(s * 0.7, s * 1.3), 0.4, 1.8, f, f + 0.04, '#9a5a34', lattice(0.12));
  for (const s of [-1, 1]) b.box(Math.min(s * 1.5, s * 3.0), Math.max(s * 1.5, s * 3.0), 0.9, 1.75, f, f + 0.04, '#9a5a34', lattice(0.12));
  // 側面、後面的柱與格子窗
  for (const s of [-1, 1]) {
    const x0 = s * H.w / 2;
    for (const z of [H.back, -0.4, f]) b.box(Math.min(x0, x0 + s * 0.1), Math.max(x0, x0 + s * 0.1), 0.28, H.h, z - 0.09, z + 0.09, WOOD);
    b.box(Math.min(x0, x0 + s * 0.05), Math.max(x0, x0 + s * 0.05), 0.95, 1.7, -2.0, -0.6, '#9a5a34', lattice(0.12));
    b.box(Math.min(x0, x0 + s * 0.05), Math.max(x0, x0 + s * 0.05), 0.95, 1.7, -0.2, 1.2, '#9a5a34', lattice(0.12));
  }
  for (const x of [-3.1, -1.4, 1.4, 3.1]) b.box(x - 0.09, x + 0.09, 0.28, H.h, H.back - 0.1, H.back, WOOD);
  for (const x of [-2.25, 0, 2.25]) b.box(x - 0.55, x + 0.55, 0.95, 1.7, H.back - 0.05, H.back, '#9a5a34', lattice(0.12));
  // 丹青、屋簷、灰瓦廡殿頂、起翹屋角
  b.box(-3.35, 3.35, 2.24, 2.3, -2.6, f + 0.2, '#c8433a');
  b.box(-3.35, 3.35, 2.3, 2.58, -2.6, f + 0.2, '#2e7d6b', dancheong);
  b.box(-3.8, 3.8, 2.58, 2.68, -2.9, f + 0.35, '#4b5056');
  b.hip(-3.6, 3.6, -2.8, f + 0.25, 2.68, 1.05, 1.6, '#5d636a', tiles(0.15, 0.2));
  const zc = (-2.8 + f + 0.25) / 2;
  b.box(-2.1, 2.1, 3.68, 3.86, zc - 0.12, zc + 0.12, '#3f4449');
  for (const s of [-1, 1]) b.frustum(s * 2.1 - 0.12, s * 2.1 + 0.12, zc - 0.14, zc + 0.14, 3.7, 4.0, 0.04, 0.04, '#3f4449');
  for (const sx of [-1, 1]) for (const sz of [-2.9, f + 0.35]) b.frustum(sx * 3.8 - 0.25, sx * 3.8 + 0.25, sz - 0.2, sz + 0.2, 2.6, 2.95, 0.1, 0.1, '#565b61');

  const cut = new Shape();
  cut.box(-H.w / 2, H.w / 2, -0.02, 0.01, H.back, f, '#b08a5c', planks(0.25));
  for (const w of SANSA_INTERIOR.walls) cut.box(w.minX, w.maxX, 0, 0.4, w.minZ, w.maxZ, '#efe7d3');
  for (const x of [-3.1, -1.4, 1.4, 3.1]) cut.box(x - 0.09, x + 0.09, 0, 0.45, f - 0.02, f + 0.1, WOOD);
  const A = SANSA_ALTAR;
  cut.box(A.x - A.w / 2, A.x + A.w / 2, 0, A.h, A.z - A.d / 2, A.z + A.d / 2, WOOD);
  cut.box(-0.33, 0.33, A.h, A.h + 0.18, A.z - 0.2, A.z + 0.2, '#d9ad49'); // 蓮座、佛像
  cut.frustum(-0.22, 0.22, A.z - 0.18, A.z + 0.18, A.h + 0.18, A.h + 0.62, 0.06, 0.06, '#d9ad49');
  cut.box(-0.14, 0.14, A.h + 0.62, A.h + 0.84, A.z - 0.12, A.z + 0.12, '#e3bb57');
  cut.box(-0.17, 0.17, 0, 0.02, -0.64, -0.36, '#7c8179'); // 拜墊

  const ground = new Shape();
  ground.box(-4, 4, -0.03, 0, -3, 3, '#a7a297', slabs(0.6));
  for (let k = 0; k < 3; k++) ground.box(-1, 1, 0, 0.01, 2.75 + k * 0.3, 2.95 + k * 0.3, '#bdb8ad');

  return { building: b, cutaway: cut, ground, props: [], inside: (p) => inBox(p, H.w / 2, H.back, f + 0.4) };
}

// ───────────── 教堂 ─────────────
function church(): SiteArt {
  const hw = 3, hd = 5, WH = 2.6, STONE = '#ebe4d4', TRIM = '#bdb3a2', SLATE = '#424b59';
  const b = new Shape();
  for (const w of CHURCH_INTERIOR.walls) b.box(w.minX, w.maxX, 0, WH, w.minZ, w.maxZ, STONE, bricks(0.26, 0.52));
  b.box(-0.6, 0.6, 1.7, WH, hd - 0.2, hd, STONE, bricks(0.26, 0.52));
  b.box(-0.6, 0.6, 0, 1.7, hd - 0.45, hd - 0.4, '#3a2a20');
  for (const s of [-1, 1]) b.box(Math.min(s * 0.6, s * 0.82), Math.max(s * 0.6, s * 0.82), 0, 1.78, hd, hd + 0.08, TRIM);
  b.decal([[-0.82, 1.76, hd + 0.08], [0.82, 1.76, hd + 0.08], [0, 2.5, hd + 0.08]], [0, 0, 1], TRIM);
  b.decal([[-0.6, 1.8, hd + 0.09], [0.6, 1.8, hd + 0.09], [0, 2.32, hd + 0.09]], [0, 0, 1], '#3d6ea8', glass(0.1), true);
  // 屋頂：沿 z 的陡坡石板、前後三角山牆（石造）
  b.gable(-3.28, 3.28, -hd - 0.2, hd, WH, 3.8, SLATE, tiles(0.22, 0.3), 'z');
  b.box(-0.08, 0.08, WH + 3.78, WH + 3.9, -hd - 0.2, hd, '#30343b');
  for (const z of [hd, -hd - 0.26]) b.gable(-hw, hw, z, z + 0.06, WH, 3.48, STONE, bricks(0.26, 0.52), 'z');
  b.decal(circle(0, 3.65, hd + 0.08, 0.74), [0, 0, 1], TRIM);
  b.decal(circle(0, 3.65, hd + 0.09, 0.62), [0, 0, 1], '#2b5ea8', rose(0, 3.65), true);
  b.decal(circle(0, 3.65, -hd - 0.28, 0.5), [0, 0, -1], '#2b5ea8', rose(0, 3.65), true);
  // 扶壁、兩側尖拱彩窗（東西朝向時看得到）
  for (const s of [-1, 1]) {
    for (const z of [-4.5, -2.1, -0.3, 1.5, 3.5]) {
      const a = s * hw, c = s * (hw + 0.42);
      b.frustum(Math.min(a, c), Math.max(a, c), z - 0.17, z + 0.17, 0, 1.9, 0, 0, '#d4cebf', bricks(0.3, 0.4));
      b.frustum(Math.min(a, c - s * 0.2), Math.max(a, c - s * 0.2), z - 0.15, z + 0.15, 1.9, 2.5, 0, 0.05, STONE);
    }
    for (const z of [-3.0, -1.2, 0.6, 2.4]) {
      const a = s * hw, c = s * (hw + 0.04);
      b.box(Math.min(a, c), Math.max(a, c), 0.75, 1.85, z - 0.3, z + 0.3, TRIM);
      b.box(Math.min(a, c + s * 0.02), Math.max(a, c + s * 0.02), 0.8, 1.8, z - 0.24, z + 0.24, '#2b5ea8', glass(0.12), true);
      b.decal([[c + s * 0.02, 1.8, z - 0.24], [c + s * 0.02, 1.8, z + 0.24], [c + s * 0.02, 2.15, z]], [s, 0, 0], '#2b5ea8', glass(0.12), true);
    }
  }
  // 鐘樓尖塔（正面左側）、十字架
  const tx = -2.1, tz = hd - 0.5;
  b.box(tx - 0.675, tx + 0.675, 0, 7.3, tz - 0.675, tz + 0.675, STONE, bricks(0.26, 0.45));
  for (const y of [WH, 5.8, 7.3]) b.box(tx - 0.78, tx + 0.78, y - 0.08, y + 0.08, tz - 0.78, tz + 0.78, TRIM);
  b.box(tx - 0.3, tx + 0.3, 4.3, 5.3, tz + 0.675, tz + 0.7, '#2b5ea8', glass(0.1), true);
  for (const d of [-0.27, 0.27]) {
    b.box(tx + d - 0.15, tx + d + 0.15, 6.1, 6.85, tz + 0.675, tz + 0.7, '#30343b');
    b.box(tx + d - 0.15, tx + d + 0.15, 6.1, 6.85, tz - 0.7, tz - 0.675, '#30343b');
    b.box(tx - 0.7, tx - 0.675, 6.1, 6.85, tz + d - 0.15, tz + d + 0.15, '#30343b');
    b.box(tx + 0.675, tx + 0.7, 6.1, 6.85, tz + d - 0.15, tz + d + 0.15, '#30343b');
  }
  b.frustum(tx - 0.8, tx + 0.8, tz - 0.8, tz + 0.8, 7.38, 10.6, 0.8, 0.8, SLATE, tiles(0.25, 0.2));
  b.box(tx - 0.07, tx + 0.07, 10.55, 11.45, tz - 0.07, tz + 0.07, '#d9b04a');
  b.box(tx - 0.28, tx + 0.28, 11.05, 11.19, tz - 0.07, tz + 0.07, '#d9b04a');

  const cut = new Shape();
  cut.box(-hw, hw, -0.02, 0.01, -hd, hd, '#d8d0c0', slabs(0.5));
  cut.box(-0.5, 0.5, 0.01, 0.02, -3.3, hd - 0.2, '#8e1f24');
  cut.box(-hw + 0.2, hw - 0.2, 0.01, 0.025, -hd + 0.2, -3.4, '#b9ad94');
  for (const w of CHURCH_INTERIOR.walls) cut.box(w.minX, w.maxX, 0, 0.45, w.minZ, w.maxZ, STONE);
  for (let i = 0; i < PEW_ROWS; i++) {
    const z = PEW_Z0 + i * PEW_PITCH;
    for (const s of [-1, 1]) {
      const x0 = Math.min(s * PEW_IN, s * PEW_OUT), x1 = Math.max(s * PEW_IN, s * PEW_OUT);
      cut.box(x0, x1, 0, 0.14, z - PEW_DEPTH / 2, z + PEW_DEPTH / 2, '#7a4a2a', planks(0.3));
      cut.box(x0, x1, 0.1, 0.26, z + PEW_DEPTH / 2 - 0.03, z + PEW_DEPTH / 2 + 0.01, '#5e3820');
    }
  }
  cut.box(-ALTAR.w / 2, ALTAR.w / 2, 0, ALTAR.h, ALTAR.z - ALTAR.d / 2, ALTAR.z + ALTAR.d / 2, '#e8e2d6');
  cut.box(-ALTAR.w / 2 - 0.03, ALTAR.w / 2 + 0.03, ALTAR.h, ALTAR.h + 0.015, ALTAR.z - ALTAR.d / 2 - 0.03, ALTAR.z + ALTAR.d / 2 + 0.03, '#fbfaf5');
  cut.box(-0.11, 0.11, ALTAR.h + 0.015, ALTAR.h + 0.025, ALTAR.z - ALTAR.d / 2 - 0.04, ALTAR.z + ALTAR.d / 2 + 0.04, '#a2252a');
  cut.box(-0.05, 0.05, 0, 0.95, -hd + 0.2, -hd + 0.26, '#b48a3c');
  cut.box(-0.25, 0.25, 0.62, 0.7, -hd + 0.2, -hd + 0.26, '#b48a3c');
  const flames: Glow[] = [];
  for (const x of [-0.5, 0.5]) {
    cut.box(x - 0.02, x + 0.02, ALTAR.h, ALTAR.h + 0.13, ALTAR.z - 0.02, ALTAR.z + 0.02, '#f5f0e0');
    flames.push({ x, y: ALTAR.h + 0.16, z: ALTAR.z, color: '#ffb347' });
  }
  for (const x of ALTAR_CANDLES) {
    const z = ALTAR.z + 0.45;
    cut.box(x - 0.06, x + 0.06, 0, 0.03, z - 0.06, z + 0.06, '#8a6a2f');
    cut.box(x - 0.02, x + 0.02, 0.03, 0.46, z - 0.02, z + 0.02, '#c9a14a');
    flames.push({ x, y: 0.5, z, color: '#ffb347' });
  }
  // 獻燭台：三層階梯、一排排紅燭杯（點亮的另外疊）
  const tiers = 3, per = Math.ceil(MAX_CANDLES / tiers), td = VOTIVE.d / tiers;
  for (let t = 0; t < tiers; t++) cut.box(VOTIVE.x - VOTIVE.d / 2 + td * t, VOTIVE.x - VOTIVE.d / 2 + td * (t + 1), 0, 0.2 + t * 0.05, VOTIVE.z - VOTIVE.len / 2, VOTIVE.z + VOTIVE.len / 2, '#4a2f1c');
  const slots: Glow[] = [];
  for (let i = 0; i < MAX_CANDLES; i++) {
    const t = Math.floor(i / per), k = i % per;
    const x = VOTIVE.x - VOTIVE.d / 2 + td * (t + 0.5), z = VOTIVE.z - VOTIVE.len / 2 + ((k + 0.5) / per) * VOTIVE.len, top = 0.2 + t * 0.05;
    cut.box(x - 0.025, x + 0.025, top, top + 0.035, z - 0.025, z + 0.025, '#9c1f24');
    slots.push({ x, y: top + 0.07, z, color: '#ffb347' });
  }
  const src = { x: VOTIVE.x, z: VOTIVE.z - VOTIVE.len / 2 - 0.08 };
  cut.box(src.x - 0.02, src.x + 0.02, 0, 0.47, src.z - 0.02, src.z + 0.02, '#c9a14a');
  flames.push({ x: src.x, y: 0.52, z: src.z, color: '#ffb347' });

  const ground = new Shape();
  for (let i = 2; i >= 0; i--) ground.box(-0.8 - i * 0.1, 0.8 + i * 0.1, -0.03 + i * 0.001, 0, hd, hd + 0.2 + i * 0.2, i % 2 ? '#c9c0b0' : '#bdb3a2');

  return { building: b, cutaway: cut, ground, props: [], slots, slotFace: 'inside', flames, inside: (p) => inBox(p, hw, -hd, hd + 0.3) };
}

// ───────────── 金字塔 ─────────────
const stepBricks = bricks(0.21, 0.7);
/** 階梯：踏面亮、立面暗一階再加石縫，才看得出一層層。 */
const stepFace: Tex = (p, n) => {
  if (n[1] > 0.5) return frac(p[0] / 0.7) < 0.06 || frac(p[2] / 0.7) < 0.06 ? 0.94 : 1.06;
  const t = stepBricks(p, n);
  return (typeof t === 'number' ? t : 1) * 0.82;
};
function pyramid(): SiteArt {
  const P = PYRAMID, SAND = '#d9bb7c', STONE = '#c9a96a', steps = 9, capY = P.h - 0.7;
  const b = new Shape();
  for (let k = 0; k < steps; k++) {
    const h = P.half - (k * (P.half - 0.62)) / steps, y0 = (k * capY) / steps;
    b.box(-h, h, y0, y0 + capY / steps, -h, h, SAND, stepFace);
  }
  b.frustum(-0.62, 0.62, -0.62, 0.62, capY, P.h, 0.62, 0.62, '#f0c63e');
  const lintel = 1.15, back = P.half - (lintel * P.half) / P.h;
  for (const s of [-1, 1]) b.box(Math.min(s * P.hall, s * P.portal), Math.max(s * P.hall, s * P.portal), 0, P.hallH, back, P.mouth, STONE, bricks(0.17, 0.35));
  b.box(-P.portal, P.portal, P.hallH, lintel, back, P.mouth, STONE);
  b.box(-P.hall, P.hall, 0, P.hallH, P.mouth - 0.12, P.mouth - 0.08, '#1e140c');
  b.box(-0.11, 0.11, 0.9, 1.1, P.mouth, P.mouth + 0.03, '#c0392b');
  for (const s of [-1, 1]) b.box(Math.min(s * 0.13, s * 0.66), Math.max(s * 0.13, s * 0.66), 0.95, 1.05, P.mouth, P.mouth + 0.02, '#e8c24a');

  const cut = new Shape();
  const c = P.chamber;
  cut.box(-P.hall, P.hall, -0.02, 0.01, c.front, P.mouth, '#9a7d4c', slabs(0.35));
  cut.box(-c.x, c.x, -0.02, 0.01, c.back, c.front, '#9a7d4c', slabs(0.4));
  for (const w of pyramidParts().walls.slice(0, 5)) cut.box(w.minX, w.maxX, 0, 0.5, w.minZ, w.maxZ, SAND, bricks(0.25, 0.7));
  for (const s of [-1, 1]) cut.box(Math.min(s * P.hall, s * P.portal), Math.max(s * P.hall, s * P.portal), 0, 0.5, P.half, P.mouth, STONE);
  const t = P.tomb;
  cut.box(-t.x, t.x, 0, t.h, t.z0, t.z1, '#c8a24a');
  cut.box(-t.x - 0.015, t.x + 0.015, t.h, t.h + 0.04, t.z0 - 0.015, t.z1 + 0.015, '#e0b955');
  cut.box(-0.08, 0.08, t.h + 0.04, t.h + 0.055, t.z0 + 0.04, t.z0 + 0.22, '#2f5f8a');
  const st = P.stele;
  for (const s of [-1, 1]) cut.box(Math.min(s * st.x, s * c.x), Math.max(s * st.x, s * c.x), 0, 0.9, st.z - st.half, st.z + st.half, STONE, glyphs);
  cut.box(-0.8, 0.8, 0, 1.0, c.back, c.back + 0.08, '#d8c08c', glyphs);
  const flames: Glow[] = [];
  for (const sx of [-1, 1]) for (const z of [c.back + 0.3, c.front - 0.3]) {
    const x = sx * (c.x - 0.06);
    cut.box(x - 0.03, x + 0.03, 0.5, 0.75, z - 0.03, z + 0.03, '#5a3a22');
    flames.push({ x, y: 0.82, z, color: '#ffa53a' });
  }

  const props: Shape[] = [];
  const o = P.obelisk;
  for (const s of [-1, 1]) {
    const x = s * o.x;
    props.push(new Shape()
      .box(x - o.r - 0.06, x + o.r + 0.06, 0, 0.12, o.z - o.r - 0.06, o.z + o.r + 0.06, STONE)
      .frustum(x - o.r, x + o.r, o.z - o.r, o.z + o.r, 0.12, 2.2, 0.1, 0.1, '#d0b07a', glyphs)
      .frustum(x - o.r + 0.1, x + o.r - 0.1, o.z - o.r + 0.1, o.z + o.r - 0.1, 2.2, 2.5, 0.15, 0.15, '#e8c24a', undefined, true));
  }
  const ground = new Shape().box(-P.hall, P.hall, -0.03, 0, P.half, P.mouth + 0.3, '#b89a68', slabs(0.35));

  return {
    building: b, cutaway: cut, ground, props, flames,
    inside: (p) => inBox(p, c.x, c.back, c.front + 0.2) || inBox(p, P.hall + 0.05, c.front, P.mouth + 0.1)
  };
}

const BUILD: Record<ArtKind, () => SiteArt> = { mazu, sansa, church, pyramid };
const cache = new Map<ArtKind, SiteArt>();
/** 某座聖地的像素描述（建一次就留著）。 */
export function siteArt(kind: ArtKind): SiteArt {
  let a = cache.get(kind);
  if (!a) cache.set(kind, (a = BUILD[kind]()));
  return a;
}

/** 顏色轉 RGB（給疊上去的亮點用）。 */
export const glowRGB = (g: Glow): RGB => hex(g.color);
