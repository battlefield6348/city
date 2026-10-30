// 車行地下道（S35，使用者要求道路有變化、依城市規模自動變化；玩家與車流都會走）：純函式，不碰 Three.js。
// 某些十字路口的一個方向（axis）下沉：路口兩側各 TRENCH_LEN 的坑道從地面斜下去，到路口正下方深 UNDER_DEPTH，從路口下面穿過去；
// 路口地面照常給另一個方向走。坑道兩側有牆；路口裡同一個水平位置有上下兩層，所以要知道在哪一層（under）才算得出高度。
import { BUILDING_SIZE, ROAD, type CityLayout } from './layout';
import type { Box, Point } from './walk';

export const UNDER_DEPTH = 0.9; // 路口下面多深（約 3.4 公尺）
export const TRENCH_LEN = 7; // 路口兩側的坑道各多長（7 單位往下 0.9，坡度約 7 度）
const MIN_APPROACH = ROAD + TRENCH_LEN + 2; // 這個方向兩側的路段都至少這麼長才做（坑道放得下、還有一段平的）
const BUILDINGS_PER_UNDERPASS = 60; // 城市規模：每這麼多棟一座
const MIN_SPACING = 15; // 兩座地下道至少隔多遠
const WALL = 0.1; // 牆厚

export type Axis = 'ew' | 'ns';
export interface Underpass extends Point {
  axis: Axis; // 哪個方向下沉（ew：東西向的路從路口下面穿過去）
}

const key = (x: number, z: number) => `${x},${z}`;

/** 這座城市的地下道：十字路口裡，某個方向兩側路段都夠長的；數量照建築數，彼此隔 MIN_SPACING，同樣的佈局挑出來一樣。 */
export function underpassesFor(layout: CityLayout): Underpass[] {
  const want = Math.floor(layout.buildings.length / BUILDINGS_PER_UNDERPASS);
  if (!want) return [];
  // 每個路口每個方向接的路段長度
  const arms = new Map<string, { ew: number[]; ns: number[] }>();
  for (const r of layout.roads) {
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const axis: Axis = r.z1 === r.z2 ? 'ew' : 'ns';
    for (const k of [key(r.x1, r.z1), key(r.x2, r.z2)]) {
      const a = arms.get(k) ?? { ew: [], ns: [] };
      a[axis].push(len);
      arms.set(k, a);
    }
  }
  const candidates: Underpass[] = [];
  for (const n of layout.intersections) {
    if (n.arms !== 4) continue;
    const a = arms.get(key(n.x, n.z));
    if (!a) continue;
    // 兩個方向都行的話挑路段比較長的那個（坑道外面平的那段比較長）
    const ok = (axis: Axis) => a[axis].length === 2 && Math.min(...a[axis]) >= MIN_APPROACH;
    const pick = (['ns', 'ew'] as const).filter(ok).sort((p, q) => Math.min(...a[q]) - Math.min(...a[p]))[0];
    if (pick) candidates.push({ x: n.x, z: n.z, axis: pick });
  }
  // 從城市中心往外挑，彼此隔開
  candidates.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z) || p.x - q.x || p.z - q.z);
  const out: Underpass[] = [];
  for (const c of candidates) {
    if (out.length >= want) break;
    if (out.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < Math.max(MIN_SPACING, BUILDING_SIZE))) continue;
    out.push(c);
  }
  return out;
}

// 換到地下道自己的座標：a 沿下沉的方向、b 橫向（都從路口中心算）
const local = (u: Underpass, p: Point) => (u.axis === 'ew' ? { a: p.x - u.x, b: p.z - u.z } : { a: p.z - u.z, b: p.x - u.x });
// 地下道座標的方框換回世界座標
const box = (u: Underpass, a0: number, a1: number, b0: number, b1: number): Box =>
  u.axis === 'ew' ? { minX: u.x + a0, maxX: u.x + a1, minZ: u.z + b0, maxZ: u.z + b1 } : { minX: u.x + b0, maxX: u.x + b1, minZ: u.z + a0, maxZ: u.z + a1 };

const H = ROAD / 2;

/** 在坑道裡（路口兩側的斜坡，整個路寬）。 */
export function inTrench(ups: Underpass[], p: Point): boolean {
  return ups.some((u) => {
    const { a, b } = local(u, p);
    return Math.abs(b) <= H && Math.abs(a) > H && Math.abs(a) <= H + TRENCH_LEN;
  });
}

/** 在地下道的路口正上方或正下方（同一個水平位置有上下兩層）。 */
export function inUnderNode(ups: Underpass[], p: Point): boolean {
  return ups.some((u) => {
    const { a, b } = local(u, p);
    return Math.abs(b) <= H && Math.abs(a) <= H;
  });
}

/** 路面高度：坑道裡照離路口多遠線性往下；路口那格 under 時是最深、不是 under 時是地面（回 null）；其他地方 null。 */
export function underpassHeight(ups: Underpass[], p: Point, under: boolean): number | null {
  for (const u of ups) {
    const { a, b } = local(u, p);
    if (Math.abs(b) > H) continue;
    const d = Math.abs(a);
    if (d <= H) return under ? -UNDER_DEPTH : null;
    if (d <= H + TRENCH_LEN) return -UNDER_DEPTH * (1 - (d - H) / TRENCH_LEN);
  }
  return null;
}

/** 兩段坑道的範圍（走路不能進去）。 */
export function trenchBoxes(u: Underpass): Box[] {
  return [box(u, -H - TRENCH_LEN, -H, -H, H), box(u, H, H + TRENCH_LEN, -H, H)];
}

/**
 * 開車時擋車的牆：坑道兩側一定有；在上層（under 為 false）時路口邊的洞口也擋（不然從路口直接掉進坑道），
 * 在下層時路口下面兩側也擋（路口下面不能轉彎）。
 */
export function underpassWalls(u: Underpass, under: boolean): Box[] {
  const sides = (a0: number, a1: number) => [box(u, a0, a1, -H - WALL, -H), box(u, a0, a1, H, H + WALL)];
  const walls = [...sides(-H - TRENCH_LEN, -H), ...sides(H, H + TRENCH_LEN)];
  if (under) walls.push(...sides(-H, H));
  else walls.push(box(u, -H - WALL, -H, -H, H), box(u, H, H + WALL, -H, H));
  return walls;
}

/** 大方框扣掉幾個洞（都是軸對齊的方框）剩下的方框：照洞的邊切格子，留不在洞裡的格子，同一列相鄰的併起來（地面挖坑道用）。 */
export function boxMinus(outer: Box, holes: Box[]): Box[] {
  const xs = [...new Set([outer.minX, outer.maxX, ...holes.flatMap((h) => [h.minX, h.maxX])])].filter((x) => x >= outer.minX && x <= outer.maxX).sort((a, b) => a - b);
  const zs = [...new Set([outer.minZ, outer.maxZ, ...holes.flatMap((h) => [h.minZ, h.maxZ])])].filter((z) => z >= outer.minZ && z <= outer.maxZ).sort((a, b) => a - b);
  const out: Box[] = [];
  for (let j = 0; j + 1 < zs.length; j++) {
    let run: Box | null = null;
    for (let i = 0; i + 1 < xs.length; i++) {
      const cx = (xs[i]! + xs[i + 1]!) / 2;
      const cz = (zs[j]! + zs[j + 1]!) / 2;
      const hole = holes.some((h) => cx > h.minX && cx < h.maxX && cz > h.minZ && cz < h.maxZ);
      if (hole) {
        if (run) out.push(run);
        run = null;
      } else if (run) run.maxX = xs[i + 1]!;
      else run = { minX: xs[i]!, maxX: xs[i + 1]!, minZ: zs[j]!, maxZ: zs[j + 1]! };
    }
    if (run) out.push(run);
  }
  return out;
}
