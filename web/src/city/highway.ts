// 環城高架快速道路（S35，使用者要求：道路要有變化、依城市規模自動變化；玩家能開上去、車流不上去）：純函式，不碰 Three.js。
// 高架是圓角矩形（使用者：高速公路不會有直角彎），在外圍道路外面隔一段空地繞一圈，中央有分隔島；交流道是菱形（S39）。
// 能走、能開的範圍＝城市、橋面兩邊的車道、帶狀路面（匝道、交流道道路）；碰撞照「離路中心線多遠」判斷，不用方框
// （方框照車身外框長大，斜著時比車身大一圈，轉彎容易卡住，使用者回報）。
// 同一個水平位置可能有上下兩層（交流道道路從橋面下穿過）：高度與碰撞都要給「腳下現在多高」，只算同一層。
import type { CityLayout } from './layout';
import { walkBounds, type Box, type Point } from './walk';

export const HIGHWAY_HEIGHT = 1.2; // 高架高度（約 4.5 公尺）
export const HIGHWAY_GAP = 8; // 城市外緣到高架內緣的空地（內側匝道在這裡爬升；高架外側也留這麼寬給外側匝道）
export const DECK_WIDTH = 3; // 高架路面寬（雙向各一線，約 11 公尺）
export const MEDIAN = 0.2; // 中央分隔島：兩個方向各走一邊，跨不過去
export const RAMP_WIDTH = 1.6; // 匝道、交流道道路寬
export const CORNER = 8; // 高架轉角的圓弧半徑（中心線）
const MIN_SIDE = 30; // 城市兩邊都至少這麼長才蓋（小城市不蓋）
const EXIT_EVERY = 45; // 每邊每這麼長一個交流道（至少一個）
const RAMP_START = 2.8; // 內側匝道從交流道道路分出去的地方離城市外緣多遠（外側匝道離高架外緣 HIGHWAY_GAP − 這個）
const RAMP_REACH = 11; // 匝道爬到橋面高度、貼到橋面邊的地方離交流道中心多遠（沿高架方向）
const MERGE = 5; // 貼著橋面平行的加減速車道多長：同高度、中間沒有擋牆，車在這段併進去或分出來
const RISE_SAMPLES = 24;
const MERGE_SAMPLES = 4;
const OVERLAP = 0.7; // 加減速車道往橋面裡疊這麼多：碰撞邊界各往內縮人車半寬，只是貼著的話中間有一條兩邊都不算的縫（大於兩倍車半寬）
const LEVEL_STEP = 0.4; // 腳下換到別的路面時最多差多少（高架下的道路與橋面差一整層，不會互相跳）

export type Side = 'n' | 's' | 'e' | 'w';
// 一條帶狀路面（匝道、交流道道路）：中心線取樣、每點的路面高度、每點左右有沒有擋牆（左右照 ribbonNormal 的正負）
export interface Ribbon {
  kind: 'ramp' | 'cross'; // cross：交流道的地面道路，從城市外緣穿過高架下方到外側
  side: Side;
  pts: Point[];
  ys: number[];
  walls: [boolean, boolean][];
}
export interface Highway {
  city: Box; // 城市（含外圍道路）範圍，即 walkBounds
  hx: number; // 高架中心線（圓角矩形）的半寬、半深
  hz: number;
  outer: Box; // 走路、開車的總邊界（高架加外側匝道）
  ribbons: Ribbon[];
}

/** 取樣點 k 的水平法線（往前看的左邊；Ribbon.walls 的第一個是這邊）。 */
export function ribbonNormal(pts: Point[], k: number): Point {
  const q = pts[Math.min(pts.length - 1, k + 1)]!;
  const o = pts[Math.max(0, k - 1)]!;
  const l = Math.hypot(q.x - o.x, q.z - o.z) || 1;
  return { x: -(q.z - o.z) / l, z: (q.x - o.x) / l };
}

/**
 * 這座城市的高架；太小（任一邊不到 MIN_SIDE）不蓋，回 null。交流道數照每邊長度：每 EXIT_EVERY 一個、平均分布。
 * 交流道是菱形（使用者要求仿現實）：一條地面道路從城市外緣穿過高架下方到外側，高架兩側各一上一下兩條匝道——
 * 中央有分隔島，內側匝道只接內側車道、外側匝道只接外側車道，兩條都是同方向分流、匯流，不會像路口一樣隨便轉。
 */
export function highwayFor(layout: CityLayout): Highway | null {
  const city = walkBounds(layout);
  const w = city.maxX - city.minX;
  const d = city.maxZ - city.minZ;
  if (w < MIN_SIDE || d < MIN_SIDE) return null;
  const hx = city.maxX + HIGHWAY_GAP + DECK_WIDTH / 2;
  const hz = city.maxZ + HIGHWAY_GAP + DECK_WIDTH / 2;
  const e = DECK_WIDTH / 2 + HIGHWAY_GAP - RAMP_START + RAMP_WIDTH / 2; // 外側匝道與交流道道路伸到高架中心線外這麼遠
  const outer = { minX: -hx - e, maxX: hx + e, minZ: -hz - e, maxZ: hz + e };
  const ribbons: Ribbon[] = [];
  const along = (len: number, lo: number) => {
    const n = Math.max(1, Math.round(len / EXIT_EVERY));
    return Array.from({ length: n }, (_, i) => lo + (len * (i + 0.5)) / n);
  };
  // 一個交流道：沿邊位置 c；a 是沿邊座標、b 是離城市中心的距離（往外為正），P 換成世界座標
  const exit = (side: Side, c: number) => {
    const alongX = side === 'n' || side === 's';
    const out = side === 'n' || side === 'w' ? -1 : 1;
    const P = (a: number, b: number): Point => (alongX ? { x: a, z: out * b } : { x: out * b, z: a });
    const R = alongX ? hz : hx; // 高架中心線
    const cityEdge = R - DECK_WIDTH / 2 - HIGHWAY_GAP;
    const farEnd = R + e - RAMP_WIDTH / 2;
    ribbons.push({ kind: 'cross', side, pts: [P(c, cityEdge), P(c, farEnd)], ys: [0, 0], walls: [[false, false], [false, false]] });
    // 內側：從交流道道路分出去、貼到橋面內緣；外側同樣、貼到橋面外緣
    const sides = [
      { start: cityEdge + RAMP_START, lane: R - DECK_WIDTH / 2 - RAMP_WIDTH / 2, deck: 1 },
      { start: farEnd, lane: R + DECK_WIDTH / 2 + RAMP_WIDTH / 2, deck: -1 }
    ];
    for (const { start, lane, deck } of sides) {
      for (const dir of [-1, 1]) {
        // 三次貝茲：沿著高架方向分出去、爬升、靠過去，最後跟橋面平行（控制點都在 lane 這側，不會先碰到橋面）
        const p0 = P(c, start);
        const p1 = P(c + dir * 4, start);
        const p2 = P(c + dir * (RAMP_REACH - 5), lane);
        const p3 = P(c + dir * RAMP_REACH, lane);
        const pts: Point[] = [];
        const ys: number[] = [];
        for (let k = 0; k <= RISE_SAMPLES; k++) {
          const t = k / RISE_SAMPLES;
          const u = 1 - t;
          const f = (a: number, b: number, cc: number, dd: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * cc + t * t * t * dd;
          pts.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) });
          ys.push(t * HIGHWAY_HEIGHT);
        }
        for (let k = 1; k <= MERGE_SAMPLES; k++) {
          pts.push(P(c + dir * (RAMP_REACH + (MERGE * k) / MERGE_SAMPLES), lane + deck * OVERLAP * Math.min(1, (2 * k) / MERGE_SAMPLES)));
          ys.push(HIGHWAY_HEIGHT);
        }
        // 擋牆：離地才有；靠橋面那側到了橋面高度就拿掉（加減速車道）
        const toDeck = P(0, deck);
        const base = P(0, 0);
        const walls = pts.map((_, k): [boolean, boolean] => {
          const n = ribbonNormal(pts, k);
          const leftIsDeck = n.x * (toDeck.x - base.x) + n.z * (toDeck.z - base.z) > 0;
          const up = ys[k]! > 0.05;
          const open = k >= RISE_SAMPLES;
          return [up && !(open && leftIsDeck), up && !(open && !leftIsDeck)];
        });
        ribbons.push({ kind: 'ramp', side, pts, ys, walls });
      }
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
  return { city, hx, hz, outer, ribbons };
}

const inside = (p: Point, b: Box, m = 0) => p.x >= b.minX + m && p.x <= b.maxX - m && p.z >= b.minZ + m && p.z <= b.maxZ - m;

/** 到高架中心線（圓角矩形）的帶號距離：外面正、裡面負。 */
export function ringOffset(hw: Highway, p: Point): number {
  const qx = Math.abs(p.x) - (hw.hx - CORNER);
  const qz = Math.abs(p.z) - (hw.hz - CORNER);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - CORNER;
}

// 到帶狀路面中心線最近的點：第幾段、段上的比例、距離
function nearestOn(r: Ribbon, p: Point) {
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

// 在帶狀路面上（離中心線 RAMP_WIDTH / 2 − m 內、不在頭尾的延長線上）時的路面高度，不在回 null
function ribbonHeight(r: Ribbon, n: ReturnType<typeof nearestOn>, m: number): number | null {
  if (n.d > RAMP_WIDTH / 2 - m || (n.i === 0 && n.f === 0) || (n.i === r.pts.length - 2 && n.f === 1)) return null;
  return r.ys[n.i]! + (r.ys[n.i + 1]! - r.ys[n.i]!) * n.f;
}

// 這一點有的高架路面高度（城市地面另外算）：walk 時橋面只算分隔島兩邊的車道、邊界往內縮 m
function surfaces(hw: Highway, p: Point, m: number, walk: boolean): number[] {
  const hs: number[] = [];
  const ring = Math.abs(ringOffset(hw, p));
  if (ring <= DECK_WIDTH / 2 - m && (!walk || ring >= MEDIAN / 2 + m)) hs.push(HIGHWAY_HEIGHT);
  for (const r of hw.ribbons) {
    const h = ribbonHeight(r, nearestOn(r, p), m);
    if (h !== null) hs.push(h);
  }
  return hs;
}

/**
 * 這一點腳下的高架路面高度；城市地面、空地回 null。同一個水平位置可能有好幾層（高架下穿過的交流道道路），
 * 取不高過 y + LEVEL_STEP 的最高那層（y 是腳下現在的高度；沒給是最高那層，從上面掉下來的東西用）。
 */
export function highwayHeight(hw: Highway, p: Point, y = Infinity): number | null {
  const hs = surfaces(hw, p, 0, false);
  if (inside(p, hw.city)) hs.push(NaN); // 城市地面（高度照場景算，回 null）
  if (!hs.length) return null;
  const level = (h: number) => (Number.isNaN(h) ? 0 : h);
  const below = hs.filter((h) => level(h) <= y + LEVEL_STEP);
  // 腳下以下最高的那層；全都比腳高（例如從底下鑽出來）就取最低的
  const pick = below.length ? below.reduce((a, h) => (level(h) > level(a) ? h : a)) : hs.reduce((a, h) => (level(h) < level(a) ? h : a));
  return Number.isNaN(pick) ? null : pick;
}

/**
 * 走、開出能走的範圍時，推回最近的路面上（m 是人或車的半寬：邊界往內縮這麼多；y 是腳下現在的高度，只算同一層的路面——
 * 高架下的交流道道路不能走進橋面範圍、橋面上也不能走到底下的道路；中央分隔島兩邊是不同路面，跨不過去）；本來就在裡面原樣回傳。
 * 每格的位移很小，推到最近的那一塊就是沿著邊滑，不會卡住。
 */
export function keepOnRoad(hw: Highway, p: Point, m: number, y: number): Point {
  const ok = (q: Point) => (y <= LEVEL_STEP && inside(q, hw.city)) || surfaces(hw, q, m, true).some((h) => Math.abs(h - y) <= LEVEL_STEP);
  if (ok(p)) return p;
  const options: Point[] = [];
  // 城市：夾進城市範圍
  options.push({ x: Math.min(Math.max(p.x, hw.city.minX), hw.city.maxX), z: Math.min(Math.max(p.z, hw.city.minZ), hw.city.maxZ) });
  // 橋面兩邊的車道：沿著帶號距離的梯度推回車道範圍（數值梯度）
  const ring = ringOffset(hw, p);
  const e = 0.01;
  const gx = (ringOffset(hw, { x: p.x + e, z: p.z }) - ringOffset(hw, { x: p.x - e, z: p.z })) / (2 * e);
  const gz = (ringOffset(hw, { x: p.x, z: p.z + e }) - ringOffset(hw, { x: p.x, z: p.z - e })) / (2 * e);
  const g = Math.hypot(gx, gz) || 1;
  const lo = MEDIAN / 2 + m + 1e-6;
  const hi = DECK_WIDTH / 2 - m - 1e-6;
  for (const [a, b] of [[lo, hi], [-hi, -lo]] as const) {
    const to = Math.min(Math.max(ring, a), b);
    options.push({ x: p.x - (gx / g) * (ring - to), z: p.z - (gz / g) * (ring - to) });
  }
  // 帶狀路面：推回離中心線 RAMP_WIDTH / 2 − m
  for (const r of hw.ribbons) {
    const n = nearestOn(r, p);
    const k = n.d > 1e-9 ? (RAMP_WIDTH / 2 - m - 1e-6) / n.d : 0;
    options.push({ x: n.x + (p.x - n.x) * k, z: n.z + (p.z - n.z) * k });
  }
  const dist = (q: Point) => Math.hypot(q.x - p.x, q.z - p.z);
  const good = options.filter(ok);
  return (good.length ? good : options).reduce((a, b) => (dist(b) < dist(a) ? b : a));
}
