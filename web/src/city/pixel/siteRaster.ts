// 聖地像素建築的小型光柵器（S125，2026-11-12）：用面（多邊形）描述建築，照固定北向的斜俯視（OBLIQUE）逐像素畫成一張圖。
// 鏡頭固定朝北，聖地的 rotY 依所在邊不同：先把建築座標轉成世界方向再投影，所以四個朝向各自看到「朝南那面」，不是把正面圖轉向。
// 純計算（不碰 DOM、Three.js），有測試；SitePixel 把結果放進 canvas。
import { hex, type RGB } from './groundArt';
import { OBLIQUE, PX } from './grid';

export { hex, type RGB }; // 色碼換 RGB 跟城外地面圖樣共用一份（groundArt.ts）

export type V3 = readonly [number, number, number]; // x、y（往上）、z（建築座標：正面 +z）
/** 面上的花紋：回傳亮度倍數，或直接換一個顏色（彩色玻璃）。p 是建築座標，四個朝向的花紋才一致。 */
export type Tex = (p: V3, n: V3) => number | RGB;

export interface Face {
  pts: V3[]; // 凸多邊形
  n: V3; // 朝外的法線（建築座標）
  rgb: RGB;
  part: number; // 同一塊東西（描邊用：不同塊交界才描）
  tex?: Tex;
  flat?: boolean; // 不打光（發光的燈、火）
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mean = (pts: V3[]): V3 => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length, pts.reduce((s, p) => s + p[2], 0) / pts.length];

/** 多邊形法線（Newell），朝 away 的反方向（away 是實心體的中心）。 */
function normal(pts: V3[], away: V3): V3 {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    x += (a[1] - b[1]) * (a[2] + b[2]);
    y += (a[2] - b[2]) * (a[0] + b[0]);
    z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const n = unit([x, y, z]);
  return dot(n, sub(mean(pts), away)) < 0 ? [-n[0], -n[1], -n[2]] : n;
}

/** 一座建築的面。每個方法一塊（part），回傳 this 方便串。 */
export class Shape {
  faces: Face[] = [];
  private parts = 0;
  /** 實心凸體的一組面：法線朝 center 的反方向。 */
  solid(polys: V3[][], color: string, tex?: Tex, flat = false) {
    const part = ++this.parts;
    const all = polys.flat();
    const center = mean(all);
    for (const pts of polys) this.faces.push({ pts, n: normal(pts, center), rgb: hex(color), part, tex, flat });
    return this;
  }
  /** 方塊：x0..x1、y0..y1、z0..z1。 */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, tex?: Tex, flat = false) {
    return this.frustum(x0, x1, z0, z1, y0, y1, 0, 0, color, tex, flat);
  }
  /** 上面往內縮 ix、iz 的台體（縮到一點就是四角錐）。 */
  frustum(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, ix: number, iz: number, color: string, tex?: Tex, flat = false) {
    const b: V3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    const tx0 = Math.min(x0 + ix, (x0 + x1) / 2), tx1 = Math.max(x1 - ix, (x0 + x1) / 2);
    const tz0 = Math.min(z0 + iz, (z0 + z1) / 2), tz1 = Math.max(z1 - iz, (z0 + z1) / 2);
    const t: V3[] = [[tx0, y1, tz0], [tx1, y1, tz0], [tx1, y1, tz1], [tx0, y1, tz1]];
    const polys: V3[][] = [b];
    if (tx1 - tx0 > 1e-6 && tz1 - tz0 > 1e-6) polys.push(t);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const side = [b[i]!, b[j]!, t[j]!, t[i]!].filter((p, k, a) => a.findIndex((q) => q[0] === p[0] && q[1] === p[1] && q[2] === p[2]) === k);
      if (side.length >= 3) polys.push(side);
    }
    return this.solid(polys, color, tex, flat);
  }
  /** 兩面坡屋頂：屋脊沿 axis（x 或 z），底在 y0、高 h。 */
  gable(x0: number, x1: number, z0: number, z1: number, y0: number, h: number, color: string, tex?: Tex, axis: 'x' | 'z' = 'x') {
    if (axis === 'x') {
      const zc = (z0 + z1) / 2;
      return this.solid([
        [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
        [[x0, y0, z1], [x1, y0, z1], [x1, y0 + h, zc], [x0, y0 + h, zc]],
        [[x0, y0, z0], [x1, y0, z0], [x1, y0 + h, zc], [x0, y0 + h, zc]],
        [[x0, y0, z0], [x0, y0, z1], [x0, y0 + h, zc]],
        [[x1, y0, z0], [x1, y0, z1], [x1, y0 + h, zc]]
      ], color, tex);
    }
    const xc = (x0 + x1) / 2;
    return this.solid([
      [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
      [[x0, y0, z0], [x0, y0, z1], [xc, y0 + h, z1], [xc, y0 + h, z0]],
      [[x1, y0, z0], [x1, y0, z1], [xc, y0 + h, z1], [xc, y0 + h, z0]],
      [[x0, y0, z0], [x1, y0, z0], [xc, y0 + h, z0]],
      [[x0, y0, z1], [x1, y0, z1], [xc, y0 + h, z1]]
    ], color, tex);
  }
  /** 四面坡（廡殿）屋頂：屋脊沿 x、兩端各內縮 inset。 */
  hip(x0: number, x1: number, z0: number, z1: number, y0: number, h: number, inset: number, color: string, tex?: Tex) {
    const zc = (z0 + z1) / 2, r0 = x0 + inset, r1 = x1 - inset, y = y0 + h;
    return this.solid([
      [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
      [[x0, y0, z1], [x1, y0, z1], [r1, y, zc], [r0, y, zc]],
      [[x0, y0, z0], [x1, y0, z0], [r1, y, zc], [r0, y, zc]],
      [[x0, y0, z0], [x0, y0, z1], [r0, y, zc]],
      [[x1, y0, z0], [x1, y0, z1], [r1, y, zc]]
    ], color, tex);
  }
  /** 貼在某一面上的平面（窗、門、玻璃）：pts 照順序、法線朝 out。 */
  decal(pts: V3[], out: V3, color: string, tex?: Tex, flat = false) {
    this.faces.push({ pts, n: unit(out), rgb: hex(color), part: ++this.parts, tex, flat });
    return this;
  }
}

/** 朝向 0～3：rotY = 朝向 × 90°（0 正面朝南、1 朝東、2 朝北、3 朝西），同 siteToWorld 的轉法。 */
export const dirOf = (rotY: number) => ((Math.round(rotY / (Math.PI / 2)) % 4) + 4) % 4;
const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1];
/** 建築座標轉成世界方向（相對建築中心）。 */
export function turn(p: V3, dir: number): V3 {
  const c = COS[dir]!, s = SIN[dir]!;
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}

// 光從西北上方來（跟神社那批圖一樣：屋頂朝南、朝西那面亮）
const LIGHT = unit([-0.35, 1, 0.55]);
const OUTLINE = hex('#231c29');

export interface Raster {
  w: number;
  h: number;
  /** 圖左上角相對建築中心的地面座標（畫面 x、畫面 z；高的東西已經照 OBLIQUE 往北挪） */
  x0: number;
  z0: number;
  rgba: Uint8ClampedArray;
  /** 世界方向的占地最南緣（相對建築中心，排前後用） */
  front: number;
}

/**
 * 微斜（使用者選的，同神社那批圖）：正門朝東或朝西時，那面牆跟北向鏡頭平行、照實投影畫不出來，
 * 所以高的東西再往正門的反方向挪 SKEW × 高度，露出正門那面。朝南不用；朝北的正門在背面，神社也一樣看不到。
 */
export const SKEW = 0.6;
export const depthOf = (dir: number) => dir === 2 ? -OBLIQUE : OBLIQUE;
export const skewOf = (dir: number) => (dir === 1 ? SKEW : dir === 3 ? -SKEW : 0);

/** 把 shape 照朝向 dir 畫成像素圖：z-buffer、打光、花紋、外框與前後交界描邊。 */
export function raster(shape: Shape, dir: number, frontView = true): Raster {
  const B = frontView ? depthOf(dir) : OBLIQUE;
  const K = frontView ? skewOf(dir) : 0; // 鏡頭方向 (K, 1, OBLIQUE)：畫面 x = x − K·y、畫面 z = z − OBLIQUE·y
  const faces = shape.faces.map((f) => ({ ...f, w: f.pts.map((p) => turn(p, dir)), wn: turn(f.n, dir) }));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, front = -Infinity;
  for (const f of faces) for (const p of f.w) {
    const sx = p[0] - K * p[1], sy = p[2] - B * p[1];
    minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
    minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
    front = Math.max(front, p[2]);
  }
  const x0 = Math.floor(minX * PX - 1) / PX, z0 = Math.floor(minY * PX - 1) / PX;
  const w = Math.ceil((maxX - x0) * PX + 1), h = Math.ceil((maxY - z0) * PX + 1);
  const depth = new Float32Array(w * h).fill(-Infinity);
  const part = new Int32Array(w * h);
  const rgba = new Uint8ClampedArray(w * h * 4);
  faces.forEach((f, order) => {
    const n = f.wn;
    const facing = K * n[0] + n[1] + B * n[2]; // 面向鏡頭（K, 1, OBLIQUE）的程度；K = 0 時東西向的牆剛好看不到
    if (facing <= 1e-4) return;
    const c = dot(n, f.w[0]!);
    const pts = f.w.map((p) => [(p[0] - K * p[1] - x0) * PX, (p[2] - B * p[1] - z0) * PX] as const);
    const bx0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[0])))), bx1 = Math.min(w - 1, Math.ceil(Math.max(...pts.map((p) => p[0]))));
    const by0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1])))), by1 = Math.min(h - 1, Math.ceil(Math.max(...pts.map((p) => p[1]))));
    const shade = f.flat ? 1 : 0.55 + 0.5 * Math.max(0, dot(f.n, LIGHT));
    const bias = order * 1e-6; // 同高度後加的贏（地上的花紋、貼在面上的窗）
    for (let j = by0; j <= by1; j++) for (let i = bx0; i <= bx1; i++) {
      const sx = i + 0.5, sy = j + 0.5;
      let pos = false, neg = false;
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k]!, b = pts[(k + 1) % pts.length]!;
        const cr = (b[0] - a[0]) * (sy - a[1]) - (b[1] - a[1]) * (sx - a[0]);
        if (cr > 1e-9) pos = true; else if (cr < -1e-9) neg = true;
      }
      if (pos && neg) continue;
      const X = x0 + sx / PX, Y = z0 + sy / PX;
      const y = (c - n[0] * X - n[2] * Y) / facing;
      const at = j * w + i;
      if (y + bias <= depth[at]!) continue;
      depth[at] = y + bias;
      part[at] = f.part;
      let col: RGB = f.rgb, k = shade;
      if (f.tex) {
        // 花紋吃建築座標：世界點轉回建築座標（turn 的反向 = 轉 4 − dir）
        const local = turn([X + K * y, y, Y + B * y], (4 - dir) % 4);
        const t = f.tex(local, f.n);
        if (typeof t === 'number') k *= t; else col = t;
      }
      rgba[at * 4] = col[0] * k; rgba[at * 4 + 1] = col[1] * k; rgba[at * 4 + 2] = col[2] * k; rgba[at * 4 + 3] = 255;
    }
  });
  // 描邊：外圍一圈深色；前面的東西蓋在遠很多的東西上，交界那排也加深
  const out = new Uint8ClampedArray(rgba);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const at = j * w + i;
    if (!rgba[at * 4 + 3]) continue;
    let edge = 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= w || jj >= h || !rgba[(jj * w + ii) * 4 + 3]) { edge = 2; break; }
      const q = jj * w + ii;
      if (part[q] !== part[at] && depth[q]! < depth[at]! - 0.25) edge = 1;
    }
    if (!edge) continue;
    const mix = edge === 2 ? 0.8 : 0.45;
    for (let c = 0; c < 3; c++) out[at * 4 + c] = rgba[at * 4 + c]! * (1 - mix) + OUTLINE[c]! * mix;
  }
  return { w, h, x0, z0, rgba: out, front };
}

/** 圖上 (x, z)（相對建築中心的地面座標）那一格有沒有畫東西。 */
export function opaqueAt(r: Raster, x: number, z: number) {
  const i = Math.floor((x - r.x0) * PX), j = Math.floor((z - r.z0) * PX);
  if (i < 0 || j < 0 || i >= r.w || j >= r.h) return false;
  return r.rgba[(j * r.w + i) * 4 + 3]! > 0;
}

// 常用花紋（座標是建築座標）
export const frac = (v: number) => v - Math.floor(v);
/** 瓦片：沿坡一排排、橫向一壟壟。 */
export const tiles = (row = 0.22, col = 0.24): Tex => (p) => (frac(p[1] / row) < 0.28 ? 0.78 : frac(p[0] / col + p[2] / col) < 0.2 ? 0.88 : 1);
/** 磚／石塊：一排排錯縫。 */
export const bricks = (row = 0.2, len = 0.4): Tex => (p) => {
  const r = Math.floor(p[1] / row);
  if (frac(p[1] / row) < 0.22) return 0.8;
  return frac((p[0] + p[2]) / len + (r % 2) * 0.5) < 0.1 ? 0.84 : 1;
};
/** 地板一片片。 */
export const planks = (w = 0.25): Tex => (p) => (frac(p[0] / w) < 0.12 ? 0.86 : 1);
/** 石板方格。 */
export const slabs = (s = 0.5): Tex => (p) => (frac(p[0] / s) < 0.08 || frac(p[2] / s) < 0.08 ? 0.85 : (Math.floor(p[0] / s) + Math.floor(p[2] / s)) % 3 === 0 ? 1.06 : 1);
