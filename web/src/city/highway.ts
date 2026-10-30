// 環城高架快速道路（S35，使用者要求：道路要有變化，依城市規模自動變化；玩家能開上去、車流不上去）：純函式，不碰 Three.js。
// 高架在外圍道路外面繞一圈，跟城市之間隔一段空地 GAP（不能走也不能開，只有匝道過得去），匝道從外圍道路外緣垂直往外爬到高架。
// 這樣每個水平位置只有一個路面高度（高架不跨在城市的路上），走路、開車、跳傘、手榴彈都照同一個 groundAt 算高度就好。
import type { CityLayout } from './layout';
import { walkBounds, type Box, type Point } from './walk';

export const HIGHWAY_HEIGHT = 1.2; // 高架高度（約 4.5 公尺）
export const HIGHWAY_GAP = 7; // 城市外緣到高架內緣的空地（匝道長度；7 單位爬 1.2，坡度約 10 度）
export const DECK_WIDTH = 2.4; // 高架路面寬（雙向各一線）
export const RAMP_WIDTH = 1.4; // 匝道寬
const MIN_SIDE = 30; // 城市兩邊都至少這麼長才蓋（小城市不蓋）
const RAMP_EVERY = 40; // 每邊每這麼長一條匝道（至少一條）

export type Side = 'n' | 's' | 'e' | 'w';
export interface Ramp {
  side: Side;
  box: Box; // 匝道占的範圍
  at: number; // 沿著那一邊的中心位置（n、s 是 x；e、w 是 z）
}
export interface Highway {
  city: Box; // 城市（含外圍道路）範圍，即 walkBounds
  inner: Box; // 高架內緣
  outer: Box; // 高架外緣（走路、開車的總邊界）
  ramps: Ramp[];
}

/** 這座城市的高架；太小（任一邊不到 MIN_SIDE）不蓋，回 null。匝道數照每邊長度：每 RAMP_EVERY 一條、平均分布。 */
export function highwayFor(layout: CityLayout): Highway | null {
  const city = walkBounds(layout);
  const w = city.maxX - city.minX;
  const d = city.maxZ - city.minZ;
  if (w < MIN_SIDE || d < MIN_SIDE) return null;
  const grow = (b: Box, e: number): Box => ({ minX: b.minX - e, maxX: b.maxX + e, minZ: b.minZ - e, maxZ: b.maxZ + e });
  const inner = grow(city, HIGHWAY_GAP);
  const outer = grow(inner, DECK_WIDTH);
  const ramps: Ramp[] = [];
  const along = (len: number, lo: number) => {
    const n = Math.max(1, Math.round(len / RAMP_EVERY));
    return Array.from({ length: n }, (_, i) => lo + (len * (i + 0.5)) / n);
  };
  const h = RAMP_WIDTH / 2;
  for (const x of along(w, city.minX)) {
    ramps.push({ side: 'n', at: x, box: { minX: x - h, maxX: x + h, minZ: inner.minZ, maxZ: city.minZ } });
    ramps.push({ side: 's', at: x, box: { minX: x - h, maxX: x + h, minZ: city.maxZ, maxZ: inner.maxZ } });
  }
  for (const z of along(d, city.minZ)) {
    ramps.push({ side: 'w', at: z, box: { minX: inner.minX, maxX: city.minX, minZ: z - h, maxZ: z + h } });
    ramps.push({ side: 'e', at: z, box: { minX: city.maxX, maxX: inner.maxX, minZ: z - h, maxZ: z + h } });
  }
  return { city, inner, outer, ramps };
}

const inside = (p: Point, b: Box) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;

/** 這一點在高架或匝道上時的路面高度；在城市裡、空地或外面回 null。 */
export function highwayHeight(hw: Highway, p: Point): number | null {
  if (inside(p, hw.outer) && !inside(p, hw.inner)) return HIGHWAY_HEIGHT;
  for (const r of hw.ramps) {
    if (!inside(p, r.box)) continue;
    // 離城市外緣越遠越高
    const t = r.side === 'n' ? hw.city.minZ - p.z : r.side === 's' ? p.z - hw.city.maxZ : r.side === 'w' ? hw.city.minX - p.x : p.x - hw.city.maxX;
    return (Math.min(Math.max(t, 0), HIGHWAY_GAP) / HIGHWAY_GAP) * HIGHWAY_HEIGHT;
  }
  return null;
}

/** 空地（城市與高架之間、匝道以外）擋人擋車的方框：上、下兩條含四角，左、右兩條，各自被匝道切開。 */
export function gapBoxes(hw: Highway): Box[] {
  const { city, inner } = hw;
  const out: Box[] = [];
  // 沿著一邊把 [lo, hi] 扣掉匝道的區間，剩下的每段做一個方框
  const split = (lo: number, hi: number, holes: [number, number][], make: (a: number, b: number) => Box) => {
    let a = lo;
    for (const [h0, h1] of holes.sort((x, y) => x[0] - y[0])) {
      if (h0 > a) out.push(make(a, h0));
      a = Math.max(a, h1);
    }
    if (hi > a) out.push(make(a, hi));
  };
  const holes = (side: Side) => hw.ramps.filter((r) => r.side === side).map((r): [number, number] => (side === 'n' || side === 's' ? [r.box.minX, r.box.maxX] : [r.box.minZ, r.box.maxZ]));
  split(inner.minX, inner.maxX, holes('n'), (a, b) => ({ minX: a, maxX: b, minZ: inner.minZ, maxZ: city.minZ }));
  split(inner.minX, inner.maxX, holes('s'), (a, b) => ({ minX: a, maxX: b, minZ: city.maxZ, maxZ: inner.maxZ }));
  split(city.minZ, city.maxZ, holes('w'), (a, b) => ({ minX: inner.minX, maxX: city.minX, minZ: a, maxZ: b }));
  split(city.minZ, city.maxZ, holes('e'), (a, b) => ({ minX: city.maxX, maxX: inner.maxX, minZ: a, maxZ: b }));
  return out;
}
