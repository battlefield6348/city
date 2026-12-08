// S229 畫符施法：把 2D 光痕變成可飛行的 3D 形狀資料與同步封包。
// 「畫什麼飛什麼」：照原樣保留（歪的也照歪），只做正規化與減點，不套範本。

import type { Point } from './recognizer';

/** 飛行形狀最多幾個點。 */
export const MAX_SHAPE_POINTS = 64;
/** 同步量化倍率：正規化座標 × 1000 取整數（誤差 ≤ 0.0005）。 */
export const ENCODE_SCALE = 1000;

/**
 * 正規化：以重心為中心、外框最大邊長 1，再減到 ≤ MAX_SHAPE_POINTS 點。
 * 座標仍是螢幕方向（y 往下）；轉 3D 時由 toLinePositions 翻轉。
 */
export function normalizeStroke(points: Point[]): Point[] {
  if (points.length === 0) return [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let cx = 0, cy = 0;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    cx += p.x; cy += p.y;
  }
  cx /= points.length;
  cy /= points.length;
  const size = Math.max(maxX - minX, maxY - minY) || 1;
  const norm = points.map((p) => ({ x: (p.x - cx) / size, y: (p.y - cy) / size }));
  return simplify(norm, MAX_SHAPE_POINTS);
}

/** Douglas-Peucker 減點；點數還超過上限就放大容許誤差再跑。保留頭尾與轉角。 */
export function simplify(points: Point[], maxPoints = MAX_SHAPE_POINTS): Point[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));
  let eps = 0.004;
  let out = douglasPeucker(points, eps);
  while (out.length > maxPoints) {
    eps *= 1.5;
    out = douglasPeucker(points, eps);
  }
  return out;
}

function douglasPeucker(points: Point[], eps: number): Point[] {
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    let maxD = -1;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = segDist(points[i]!, points[s]!, points[e]!);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (idx >= 0 && maxD > eps) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const out: Point[] = [];
  for (let i = 0; i < points.length; i++) if (keep[i]) out.push({ ...points[i]! });
  return out;
}

function segDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * 給 THREE.Line（連續折線）的 xyz：乘上 size（世界單位）、z=0、y 翻成往上。
 * 要用 LineSegments 時改用 toSegmentPositions。
 */
export function toLinePositions(points: Point[], size: number): Float32Array {
  const out = new Float32Array(points.length * 3);
  points.forEach((p, i) => {
    out[i * 3] = p.x * size;
    out[i * 3 + 1] = -p.y * size;
    out[i * 3 + 2] = 0;
  });
  return out;
}

/** 給 THREE.LineSegments 的 xyz：每段兩個端點各寫一次。 */
export function toSegmentPositions(points: Point[], size: number): Float32Array {
  const segs = Math.max(0, points.length - 1);
  const out = new Float32Array(segs * 6);
  for (let i = 0; i < segs; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    out.set([a.x * size, -a.y * size, 0, b.x * size, -b.y * size, 0], i * 6);
  }
  return out;
}

/** 同步壓縮：正規化後的點量化成整數 [x0, y0, x1, y1, …]，夾在 ±ENCODE_SCALE。 */
export function encodeStroke(points: Point[]): number[] {
  const out: number[] = [];
  const q = (v: number) => Math.max(-ENCODE_SCALE, Math.min(ENCODE_SCALE, Math.round(v * ENCODE_SCALE)));
  for (const p of points) out.push(q(p.x), q(p.y));
  return out;
}

/** encodeStroke 的反向；非數字或奇數長度的尾巴丟掉（別人送來的封包不可信）。 */
export function decodeStroke(data: number[]): Point[] {
  const out: Point[] = [];
  if (!Array.isArray(data)) return out;
  const n = Math.min(data.length >> 1, MAX_SHAPE_POINTS * 4);
  for (let i = 0; i < n; i++) {
    const x = Number(data[i * 2]);
    const y = Number(data[i * 2 + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    out.push({ x: x / ENCODE_SCALE, y: y / ENCODE_SCALE });
  }
  return out;
}
