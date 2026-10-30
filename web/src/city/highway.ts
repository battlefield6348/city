// 環城高架快速道路（S35，使用者要求：道路要有變化、依城市規模自動變化；玩家能開上去、車流不上去）：純函式，不碰 Three.js。
// 高架是圓角矩形（使用者：高速公路不會有直角彎），在外圍道路外面隔一段空地繞一圈；交流道仿現實：每個交流道兩條匝道，
// 從外圍道路斜斜地分出去、沿曲線爬升，順著高架的方向併進去（不是直角接上去）。
// 能走、能開的範圍＝城市、高架路面、匝道路面（其他是空地，不能進去）；碰撞照「離路中心線多遠」判斷，不用方框
// （方框照車身外框長大，斜著時比車身大一圈，轉彎容易卡住，使用者回報）。每個水平位置只有一個路面高度。
import type { CityLayout } from './layout';
import { walkBounds, type Box, type Point } from './walk';

export const HIGHWAY_HEIGHT = 1.2; // 高架高度（約 4.5 公尺）
export const HIGHWAY_GAP = 8; // 城市外緣到高架內緣的空地（匝道在這裡爬升）
export const DECK_WIDTH = 3; // 高架路面寬（雙向各一線，約 11 公尺）
export const RAMP_WIDTH = 1.6; // 匝道寬
export const CORNER = 8; // 高架轉角的圓弧半徑（中心線）
const MIN_SIDE = 30; // 城市兩邊都至少這麼長才蓋（小城市不蓋）
const EXIT_EVERY = 45; // 每邊每這麼長一個交流道（至少一個）
const RAMP_SPREAD = 2; // 交流道兩條匝道在城市外緣各離交流道中心多遠
const RAMP_REACH = 11; // 匝道在高架上併進去的地方離交流道中心多遠（沿高架方向）
const RAMP_SAMPLES = 32;

export type Side = 'n' | 's' | 'e' | 'w';
export interface Ramp {
  side: Side;
  pts: Point[]; // 中心線取樣：第 0 點在城市外緣（地面）、最後一點併進高架內側車道（高架高度）
}
export interface Highway {
  city: Box; // 城市（含外圍道路）範圍，即 walkBounds
  hx: number; // 高架中心線（圓角矩形）的半寬、半深
  hz: number;
  outer: Box; // 高架外緣的外框（走路、開車的總邊界）
  ramps: Ramp[];
}

/** 這座城市的高架；太小（任一邊不到 MIN_SIDE）不蓋，回 null。交流道數照每邊長度：每 EXIT_EVERY 一個、平均分布。 */
export function highwayFor(layout: CityLayout): Highway | null {
  const city = walkBounds(layout);
  const w = city.maxX - city.minX;
  const d = city.maxZ - city.minZ;
  if (w < MIN_SIDE || d < MIN_SIDE) return null;
  const hx = city.maxX + HIGHWAY_GAP + DECK_WIDTH / 2;
  const hz = city.maxZ + HIGHWAY_GAP + DECK_WIDTH / 2;
  const e = DECK_WIDTH / 2;
  const outer = { minX: -hx - e, maxX: hx + e, minZ: -hz - e, maxZ: hz + e };
  const ramps: Ramp[] = [];
  const along = (len: number, lo: number) => {
    const n = Math.max(1, Math.round(len / EXIT_EVERY));
    return Array.from({ length: n }, (_, i) => lo + (len * (i + 0.5)) / n);
  };
  // 一個交流道：在城市外緣 (c 沿邊的位置) 往外（out）分出兩條，各往左右（dir = ±1 沿邊）斜出去、併進高架內側車道
  const exit = (side: Side, c: number) => {
    const alongX = side === 'n' || side === 's';
    const out = side === 'n' || side === 'w' ? -1 : 1; // 往城市外的方向（沿 z 或 x）
    const edge = alongX ? (out < 0 ? city.minZ : city.maxZ) : out < 0 ? city.minX : city.maxX;
    const lane = out * ((alongX ? hz : hx) - DECK_WIDTH / 4); // 高架內側車道中心線（離城市中心）
    for (const dir of [-1, 1]) {
      // 三次貝茲：從城市外緣垂直出去，彎過去、最後順著高架方向併進去
      const P = (a: number, b: number): Point => (alongX ? { x: a, z: b } : { x: b, z: a });
      const p0 = P(c + dir * RAMP_SPREAD, edge);
      const p1 = P(c + dir * RAMP_SPREAD, edge + out * HIGHWAY_GAP * 0.55);
      const p2 = P(c + dir * (RAMP_REACH - 5), lane);
      const p3 = P(c + dir * RAMP_REACH, lane);
      const pts = Array.from({ length: RAMP_SAMPLES + 1 }, (_, k) => {
        const t = k / RAMP_SAMPLES;
        const u = 1 - t;
        const f = (a: number, b: number, cc: number, dd: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * cc + t * t * t * dd;
        return { x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) };
      });
      ramps.push({ side, pts });
    }
  };
  for (const x of along(w, city.minX)) {
    exit('n', x);
    exit('s', x);
  }
  for (const z of along(d, city.minZ)) {
    exit('w', z);
    exit('e', z);
  }
  return { city, hx, hz, outer, ramps };
}

const inside = (p: Point, b: Box, m = 0) => p.x >= b.minX + m && p.x <= b.maxX - m && p.z >= b.minZ + m && p.z <= b.maxZ - m;

/** 到高架中心線（圓角矩形）的帶號距離：外面正、裡面負。 */
export function ringOffset(hw: Highway, p: Point): number {
  const qx = Math.abs(p.x) - (hw.hx - CORNER);
  const qz = Math.abs(p.z) - (hw.hz - CORNER);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - CORNER;
}

// 到匝道中心線最近的點：第幾段、段上的比例、距離
function nearestOnRamp(r: Ramp, p: Point) {
  let best = { i: 0, f: 0, d: Infinity, x: 0, z: 0 };
  for (let i = 0; i + 1 < r.pts.length; i++) {
    const a = r.pts[i]!;
    const b = r.pts[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const x = a.x + dx * f;
    const z = a.z + dz * f;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best.d) best = { i, f, d, x, z };
  }
  return best;
}

/** 這一點在高架或匝道路面上時的高度；在城市裡、空地或外面回 null。 */
export function highwayHeight(hw: Highway, p: Point): number | null {
  if (inside(p, hw.city)) return null;
  if (Math.abs(ringOffset(hw, p)) <= DECK_WIDTH / 2) return HIGHWAY_HEIGHT;
  for (const r of hw.ramps) {
    const n = nearestOnRamp(r, p);
    // 匝道端點以外不算（最近點落在第一段的起點或最後一段的終點時，人在匝道頭尾的延長線上）
    if (n.d > RAMP_WIDTH / 2 || (n.i === 0 && n.f === 0) || (n.i === r.pts.length - 2 && n.f === 1)) continue;
    return ((n.i + n.f) / (r.pts.length - 1)) * HIGHWAY_HEIGHT;
  }
  return null;
}

/**
 * 走、開出能走的範圍（城市、高架、匝道）時，推回最近的路面上（m 是人或車的半寬：邊界往內縮這麼多）；本來就在裡面原樣回傳。
 * 每格的位移很小，推到最近的那一塊就是沿著邊滑，不會卡住。
 */
export function keepOnRoad(hw: Highway, p: Point, m: number): Point {
  if (inside(p, hw.city, 0)) return p;
  const ring = ringOffset(hw, p);
  const half = DECK_WIDTH / 2 - m;
  if (Math.abs(ring) <= half) return p;
  const ramps = hw.ramps.map((r) => ({ r, n: nearestOnRamp(r, p) }));
  if (ramps.some(({ r, n }) => n.d <= RAMP_WIDTH / 2 - m && !(n.i === 0 && n.f === 0) && !(n.i === r.pts.length - 2 && n.f === 1))) return p;
  const options: Point[] = [];
  // 城市：夾進城市範圍
  options.push({ x: Math.min(Math.max(p.x, hw.city.minX), hw.city.maxX), z: Math.min(Math.max(p.z, hw.city.minZ), hw.city.maxZ) });
  // 高架：沿著帶號距離的梯度推回 ±half（數值梯度）
  const e = 0.01;
  const gx = (ringOffset(hw, { x: p.x + e, z: p.z }) - ringOffset(hw, { x: p.x - e, z: p.z })) / (2 * e);
  const gz = (ringOffset(hw, { x: p.x, z: p.z + e }) - ringOffset(hw, { x: p.x, z: p.z - e })) / (2 * e);
  const g = Math.hypot(gx, gz) || 1;
  const push = ring > 0 ? ring - half : ring + half;
  options.push({ x: p.x - (gx / g) * push, z: p.z - (gz / g) * push });
  // 匝道：推回離中心線 RAMP_WIDTH / 2 - m
  for (const { n } of ramps) {
    const k = n.d > 1e-9 ? (RAMP_WIDTH / 2 - m) / n.d : 0;
    options.push({ x: n.x + (p.x - n.x) * k, z: n.z + (p.z - n.z) * k });
  }
  return options.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
}
