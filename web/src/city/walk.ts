import { cityHallBlockers } from './cityHall';
import { decorHalf, decorSpots, type DecorKind } from './decor';
import type { CityLayout } from './layout';
import { lampPosts, ROAD } from './layout';

// 第一人稱行走的移動與碰撞：純函式，只看 layout 的 2D 占地方框，不碰 Three.js。
// 碰撞方框已經加上人的半徑，所以人可以當成一個點來算。

export interface Point {
  x: number;
  z: number;
}

export interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const PLAYER_RADIUS = 0.15; // 約 55 公分寬的人
const EPS = 1e-3; // 停在牆前留的一點縫，下一格才不會算成在牆裡

/** 擋路的方框：蓋好的建築（Done）與市政大樓本體（S130）；藍圖樓層、鷹架、To Do 空地都走得過去（2026-11-27 使用者：還在規劃的不是實體）。radius 是誰在走（人或車）。 */
export function blockers(layout: CityLayout, radius = PLAYER_RADIUS): Box[] {
  const buildings = layout.buildings
    .filter((b) => b.builtFloors > 0)
    .map((b) => {
      const h = b.size / 2 + radius;
      return { minX: b.x - h, maxX: b.x + h, minZ: b.z - h, maxZ: b.z + h };
    });
  return [...buildings, ...cityHallBlockers(layout.districts, radius)];
}

const POLE_RADIUS = 0.04; // 路燈桿、紅綠燈桿（畫出來寬 0.05～0.07）
// 樹只擋樹幹（樹冠在頭上，人走得到樹下）；花台整個擋
const TRUNK_RADIUS: Record<DecorKind, number> = { 'tree-large': 0.1, 'tree-small': 0.08, planter: 0 };

/** 路燈桿、紅綠燈桿、樹、花台擋路的方框（S33），半徑加上 radius；建築另外由 blockers 給。 */
export function propBlockers(layout: CityLayout, radius = PLAYER_RADIUS): Box[] {
  const box = (x: number, z: number, h: number, hz = h) => ({ minX: x - h - radius, maxX: x + h + radius, minZ: z - hz - radius, maxZ: z + hz + radius });
  return [
    ...layout.signals.map((p) => box(p.x, p.z, POLE_RADIUS)),
    ...lampPosts(layout).map((l) => box(l.x, l.z, POLE_RADIUS)),
    ...decorSpots(layout).map((s) => {
      if (s.kind !== 'planter') return box(s.x, s.z, TRUNK_RADIUS[s.kind]);
      const h = decorHalf(s);
      return box(s.x, s.z, h.x, h.z);
    })
  ];
}

/** 方框往外加 e（沿兩個軸的半寬），開車用車身的外框。 */
export function grow(boxes: readonly Box[], e: Point): Box[] {
  return boxes.map((b) => ({ minX: b.minX - e.x, maxX: b.maxX + e.x, minZ: b.minZ - e.z, maxZ: b.maxZ + e.z }));
}

const SIDEWALK = 0.3; // 復活點離街區邊緣多遠（人行道緣寬 0.6 的中間）

/** 復活點（S33）：離 p 最近的街區人行道（街區邊緣往內 SIDEWALK 那一圈），被東西擋著就推出去；沒有街區就在原地推出去。 */
export function sidewalkSpot(p: Point, layout: CityLayout, boxes: readonly Box[], bounds: Box): Point {
  let best: Point | null = null;
  let bestDist = Infinity;
  for (const d of layout.districts) {
    const x0 = d.x + SIDEWALK;
    const x1 = d.x + d.width - SIDEWALK;
    const z0 = d.z + SIDEWALK;
    const z1 = d.z + d.depth - SIDEWALK;
    let x = Math.min(Math.max(p.x, x0), x1);
    let z = Math.min(Math.max(p.z, z0), z1);
    // 在那一圈裡面（街區內部）：貼到最近的那一邊
    if (x > x0 && x < x1 && z > z0 && z < z1) {
      const edges = [
        { d: x - x0, x: x0, z },
        { d: x1 - x, x: x1, z },
        { d: z - z0, x, z: z0 },
        { d: z1 - z, x, z: z1 }
      ].sort((a, b) => a.d - b.d);
      ({ x, z } = edges[0]!);
    }
    const dist = Math.hypot(x - p.x, z - p.z);
    if (dist < bestDist) [best, bestDist] = [{ x, z }, dist];
  }
  return landingSpot(best ?? p, boxes, bounds);
}

/** 能走的範圍：到城市外圍道路的外緣。 */
export function walkBounds(layout: CityLayout): Box {
  const hx = layout.width / 2 + ROAD;
  const hz = layout.depth / 2 + ROAD;
  return { minX: -hx, maxX: hx, minZ: -hz, maxZ: hz };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

function clampToBounds(p: Point, bounds: Box): Point {
  return {
    x: clamp(p.x, bounds.minX + PLAYER_RADIUS, bounds.maxX - PLAYER_RADIUS),
    z: clamp(p.z, bounds.minZ + PLAYER_RADIUS, bounds.maxZ - PLAYER_RADIUS)
  };
}

// 沿一個軸走：路徑上碰到方框就停在牆前（一步再大也不會穿過去）；起點已在方框裡的不擋，才走得出來
function sweep(from: number, to: number, across: number, boxes: readonly Box[], axis: 'x' | 'z'): number {
  let end = to;
  for (const b of boxes) {
    const [lo, hi, alo, ahi] = axis === 'x' ? [b.minX, b.maxX, b.minZ, b.maxZ] : [b.minZ, b.maxZ, b.minX, b.maxX];
    if (across <= alo || across >= ahi) continue;
    if (from <= lo && end > lo) end = lo - EPS;
    else if (from >= hi && end < hi) end = hi + EPS;
  }
  return end;
}

/** 從 pos 走 (dx, dz)：兩個軸分開算，撞牆時另一個軸照走，就是沿牆滑；不出邊界。 */
export function moveWithin(pos: Point, dx: number, dz: number, boxes: readonly Box[], bounds: Box): Point {
  // x 先夾進邊界再掃 z，z 才是用實際站的位置算
  const { x } = clampToBounds({ x: sweep(pos.x, pos.x + dx, pos.z, boxes, 'x'), z: pos.z }, bounds);
  const z = sweep(pos.z, pos.z + dz, x, boxes, 'z');
  return clampToBounds({ x, z }, bounds);
}

/** 落地點：先拉回城裡，落在建築上就推到最近的那一面牆外。 */
export function landingSpot(point: Point, boxes: readonly Box[], bounds: Box): Point {
  let p = clampToBounds(point, bounds);
  // 建築彼此不相碰（占地加地基小於一格），推出一棟不會落進另一棟；保險起見多推幾次
  for (let i = 0; i < 4; i++) {
    const b = boxes.find((o) => p.x > o.minX && p.x < o.maxX && p.z > o.minZ && p.z < o.maxZ);
    if (!b) break;
    const options: Point[] = [
      { x: b.minX - EPS, z: p.z },
      { x: b.maxX + EPS, z: p.z },
      { x: p.x, z: b.minZ - EPS },
      { x: p.x, z: b.maxZ + EPS }
    ];
    const dist = (o: Point) => Math.abs(o.x - p.x) + Math.abs(o.z - p.z);
    p = clampToBounds(options.reduce((a, o) => (dist(o) < dist(a) ? o : a)), bounds);
  }
  return p;
}

/** 從 from 往 to 能走多遠才碰到方框（slab 法求線段進入方框的位置），第三人稱鏡頭用來拉近；起點在方框裡回 0。 */
export function clearDistance(from: Point, to: Point, boxes: readonly Box[]): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz);
  let t = 1;
  for (const b of boxes) {
    let lo = 0;
    let hi = 1;
    for (const [p, d, min, max] of [
      [from.x, dx, b.minX, b.maxX],
      [from.z, dz, b.minZ, b.maxZ]
    ] as const) {
      if (d === 0) {
        if (p <= min || p >= max) hi = -1;
        continue;
      }
      const a = (min - p) / d;
      const c = (max - p) / d;
      lo = Math.max(lo, Math.min(a, c));
      hi = Math.min(hi, Math.max(a, c));
    }
    if (lo < hi) t = Math.min(t, lo);
  }
  return t * len;
}
