// 保留使用者喜歡的方頭、短手、笨重喜感；方向圖、嘴口與命中共用錨點。
import { OBLIQUE, PX } from './grid';
import { Shape, raster, type Raster } from './siteRaster';

export type KaijuAction = 'idle' | 'walk' | 'run' | 'roar' | 'death';
export const KAIJU_DIRECTIONS = 16;
export const KAIJU_MOUTH = { x: 0, y: 8.3, z: 4.31 } as const;
export const KAIJU_PALETTE = [
  '#182b30', '#2e4140', '#40584a', '#58704e', '#78905d', '#9aa86a',
  '#b4b17a', '#d4ca92', '#412f35', '#9a4c3c', '#d37743', '#efa94e',
  '#ffe1a0', '#fff4d5', '#7db99d', '#e7c959'
] as const;
export function kaijuDirection(heading: number) {
  return ((Math.round(heading / (Math.PI * 2 / KAIJU_DIRECTIONS)) % KAIJU_DIRECTIONS) + KAIJU_DIRECTIONS) % KAIJU_DIRECTIONS;
}
export const kaijuAngle = (heading: number) => kaijuDirection(heading) * Math.PI * 2 / KAIJU_DIRECTIONS;
/** 2D 命中射線使用真實地面高度；顯示投影時同一函式接收顯示高度。 */
export function kaijuMouth(at: { x: number; y: number; z: number; heading: number }) {
  const a = kaijuAngle(at.heading);
  return { x: at.x + Math.sin(a) * KAIJU_MOUTH.z, y: at.y + KAIJU_MOUTH.y, z: at.z + Math.cos(a) * KAIJU_MOUTH.z };
}
const COLORS = KAIJU_PALETTE.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
// 所有動作共用腳底原點與畫布，避免張嘴／轉向時整隻跳位置。
const X0 = -12, Z0 = -13, W = 24 * PX, H = 23 * PX;

export function kaijuArt(direction: number, step = 0, jaw: 0 | 1 | 2 = 0, dying = 0): Raster {
  const s = new Shape(), a = direction * Math.PI * 2 / KAIJU_DIRECTIONS;
  const stride = [0, 0.6, 0, -0.6][step % 4]!;
  const drop = Math.min(1, Math.max(0, dying));
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => s.box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, color);
  // 原先方型輪廓的比例；尾巴、背鰭與抬起的前爪仍能一眼辨認。
  s.frustum(-1.6, 1.6, -1.6, 1.1, 3, 8, 0.6, 0.4, '#40584a');
  box(0, 3.3, 1.05, 1.5, 3.8, 0.24, '#78905d');
  for (let i = 0; i < 4; i++) box(0, 3.7 + i * 0.8, 1.2, 1.3, 0.12, 0.08, '#9aa86a');
  box(0, 7.7, 1.5, 2.8, 2, 3.2, '#58704e');
  // 鼻子稍長，嘴腔與下顎分件。張嘴只動下顎，出口保持固定。
  const gap = jaw === 2 ? 0.68 : jaw === 1 ? 0.35 : 0.04;
  box(0, 8.45, 3.55, 2.2, 0.65, 1.5, '#78905d');
  box(0, 8.25 - gap, 3.55, 1.98, 0.14 + gap, 1.5, '#412f35');
  box(0, 7.88 - gap, 3.45, 2.02, 0.37, 1.6, '#9aa86a');
  // 方眉、黃眼、鼻孔與小牙齒，保留呆萌的表情。
  for (const side of [-1, 1]) {
    box(side * 1.42, 8.75, 2.3, 0.08, 0.32, 0.52, '#e7c959');
    box(side * 1.47, 8.78, 2.48, 0.04, 0.25, 0.12, '#182b30');
    box(side * 1.4, 9.08, 2.25, 0.18, 0.18, 0.78, '#2e4140');
    box(side * 0.72, 8.72, 4.31, 0.16, 0.12, 0.06, '#2e4140');
    box(side * 1.1, 0, side * stride, 1.1, 3.4, 1.2, '#2e4140');
    box(side * 1.1, 0, side * stride + 0.3, 1.2, 0.5, 1.75, '#40584a');
    box(side * 1.6, 5, 1.5, 0.5, 1.2, 1.4, '#78905d');
    for (const toe of [-0.3, 0, 0.3]) box(side * 1.1 + toe, 0.1, side * stride + 1.1, 0.15, 0.2, 0.3, '#d4ca92');
    for (const finger of [-0.12, 0.12]) box(side * 1.6 + finger, 5.15, 2.24, 0.10, 0.18, 0.35, '#d4ca92');
  }
  if (jaw) for (const x of [-0.75, -0.25, 0.25, 0.75]) box(x, 8.24, 4.27, 0.16, 0.22, 0.12, '#fff4d5');
  for (let i = 0; i < 6; i++) box(0, 6.8 - i * 0.6, -1.2 - i * 0.7, 0.5, 1.1 - i * 0.1, 0.55, jaw === 2 ? '#ffe1a0' : '#7db99d');
  s.frustum(-0.8, 0.8, -5, -1.2, 1.7, 3, 0.5, 0.5, '#2e4140');
  // 避免依賴一般載具的方塊拼裝器；怪獸有自己的方向、步態與下顎圖格。
  const c = Math.cos(a), sin = Math.sin(a);
  for (const f of s.faces) {
    f.pts = f.pts.map(([x, y, z]) => [x * c + z * sin + drop * 2.4, y * (1 - drop * 0.75), -x * sin + z * c]);
    const [nx, ny, nz] = f.n;
    f.n = [nx * c + nz * sin, ny, -nx * sin + nz * c];
  }
  const image = raster(s, 0, false), rgba = new Uint8ClampedArray(W * H * 4);
  // 固定 16 色，不產生灰階濾鏡或模型材質的平滑漸層。
  const quantized = new Map<number, readonly number[]>();
  for (let y = 0; y < image.h; y++) for (let x = 0; x < image.w; x++) {
    const i = (y * image.w + x) * 4;
    if (!image.rgba[i + 3]) continue;
    const rgb = [image.rgba[i]!, image.rgba[i + 1]!, image.rgba[i + 2]!];
    const key = rgb[0]! * 65536 + rgb[1]! * 256 + rgb[2]!;
    let col = quantized.get(key);
    if (!col) {
      let distance = Infinity;
      for (const candidate of COLORS) {
        const d = candidate.reduce((sum, v, j) => sum + (v - rgb[j]!) ** 2, 0);
        if (d < distance) { distance = d; col = candidate; }
      }
      quantized.set(key, col!);
    }
    const xx = x + Math.round((image.x0 - X0) * PX), yy = y + Math.round((image.z0 - Z0) * PX);
    if (xx >= 0 && yy >= 0 && xx < W && yy < H) rgba.set([col![0]!, col![1]!, col![2]!, 255], (yy * W + xx) * 4);
  }
  if (jaw && !drop) {
    // 對每個方向都把口腔最前緣畫在同一個錨點，光束接在口內、不接在腹部。
    const mouth = kaijuMouth({ x: 0, y: 0, z: 0, heading: a });
    const x = Math.floor((mouth.x - X0) * PX), y = Math.floor((mouth.z - mouth.y * OBLIQUE - Z0) * PX);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 3) continue;
      rgba.set([...(Math.abs(dx) <= 1 && Math.abs(dy) <= 1 ? COLORS[13]! : COLORS[jaw === 2 ? 12 : 10]!), 255], ((y + dy) * W + x + dx) * 4);
    }
  }
  return { w: W, h: H, x0: X0, z0: Z0, rgba, front: 2.5 };
}
