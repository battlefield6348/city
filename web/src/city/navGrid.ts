// 軍隊的找路（2026-11-13 使用者：軍隊要有自己的巡路系統，都卡在軍營裡）：整張地圖切成 cell 大小的格子，擋路方框蓋到的格子不能走；
// 從目標（怪獸）往外 8 方向一格一格擴散算「離目標幾步」（flow field，所有單位共用一次），每個單位往相鄰格裡步數最少的那格走。
// 純函式，不碰 Three.js。
import type { Box, Point } from './walk';

export interface NavGrid {
  x0: number;
  z0: number;
  cell: number;
  cols: number;
  rows: number;
  blocked: Uint8Array; // 1：走不過去
}

/** bounds 範圍、cell 一格多大；boxes 碰到的格子不能走；extra 另外不能走的（照格子中心，海）。 */
export function navGrid(bounds: Box, boxes: Box[], cell: number, extra?: (p: Point) => boolean): NavGrid {
  const cols = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / cell));
  const rows = Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) / cell));
  const g: NavGrid = { x0: bounds.minX, z0: bounds.minZ, cell, cols, rows, blocked: new Uint8Array(cols * rows) };
  for (const b of boxes) {
    // 方框碰到的格子都算（只看中心的話，比一格還薄的牆會漏掉、穿過去，測試抓到）
    const c0 = Math.max(0, Math.floor((b.minX - g.x0) / cell));
    const c1 = Math.min(cols - 1, Math.ceil((b.maxX - g.x0) / cell) - 1);
    const r0 = Math.max(0, Math.floor((b.minZ - g.z0) / cell));
    const r1 = Math.min(rows - 1, Math.ceil((b.maxZ - g.z0) / cell) - 1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) g.blocked[r * cols + c] = 1;
  }
  if (extra) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (extra(center(g, r * cols + c))) g.blocked[r * cols + c] = 1;
  return g;
}

const center = (g: NavGrid, k: number): Point => ({ x: g.x0 + ((k % g.cols) + 0.5) * g.cell, z: g.z0 + (Math.floor(k / g.cols) + 0.5) * g.cell });
const cellOf = (g: NavGrid, p: Point) => {
  const c = Math.floor((p.x - g.x0) / g.cell);
  const r = Math.floor((p.z - g.z0) / g.cell);
  return c < 0 || r < 0 || c >= g.cols || r >= g.rows ? -1 : r * g.cols + c;
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** 從 target 往外擴散，每格離 target 幾步（走不到是 Infinity）。target 那格被擋（怪獸站在樓上）就從附近最近的空格開始。 */
export function flowField(g: NavGrid, target: Point): Float32Array {
  const dist = new Float32Array(g.cols * g.rows).fill(Infinity);
  const queue = new Int32Array(g.cols * g.rows);
  let head = 0;
  let tail = 0;
  const start = cellOf(g, { x: Math.min(Math.max(target.x, g.x0), g.x0 + g.cols * g.cell - 1e-6), z: Math.min(Math.max(target.z, g.z0), g.z0 + g.rows * g.cell - 1e-6) });
  if (start < 0) return dist;
  // 目標那格被擋（怪獸站在樓上、樓裡）：從附近最近的空格開始擴散
  let seed = start;
  if (g.blocked[start]) {
    const sc = start % g.cols;
    const sr = (start - sc) / g.cols;
    seed = -1;
    for (let rad = 1; rad <= 40 && seed < 0; rad++)
      for (let dr = -rad; dr <= rad && seed < 0; dr++)
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue;
          const c = sc + dc;
          const r = sr + dr;
          if (c < 0 || r < 0 || c >= g.cols || r >= g.rows || g.blocked[r * g.cols + c]) continue;
          seed = r * g.cols + c;
          break;
        }
    if (seed < 0) return dist;
  }
  dist[seed] = 0;
  queue[tail++] = seed;
  while (head < tail) {
    const k = queue[head++]!;
    const c = k % g.cols;
    const r = (k - c) / g.cols;
    for (const [dc, dr] of DIRS) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
      const n = nr * g.cols + nc;
      if (g.blocked[n] || dist[n] !== Infinity) continue;
      // 斜著走不能切過兩邊都是牆的角
      if (dc && dr && (g.blocked[r * g.cols + nc] || g.blocked[nr * g.cols + c])) continue;
      dist[n] = dist[k]! + 1;
      queue[tail++] = n;
    }
  }
  return dist;
}

/** 站在 p 要往哪走（單位向量）：相鄰格裡步數最少、比自己這格少的那格的中心；在目標那格、走不到、或不在格子裡回 null（照直線走）。 */
export function flowDir(g: NavGrid, dist: Float32Array, p: Point): Point | null {
  const k = cellOf(g, p);
  if (k < 0) return null;
  const c = k % g.cols;
  const r = (k - c) / g.cols;
  let best = dist[k]!;
  let pick = -1;
  for (const [dc, dr] of DIRS) {
    const nc = c + dc;
    const nr = r + dr;
    if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
    const n = nr * g.cols + nc;
    if (dist[n]! < best) {
      best = dist[n]!;
      pick = n;
    }
  }
  if (pick < 0 || best === Infinity) return null;
  const q = center(g, pick);
  const dx = q.x - p.x;
  const dz = q.z - p.z;
  const l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
}
