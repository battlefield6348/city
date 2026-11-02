// 郊區（S38，使用者決定）：城外東西南北各一條郊區公路通到郊區平台，北邊那條到底分叉（一邊上山到山寺、一邊到媽祖廟），
// 共五座聖地。只能開車去：公路只有車能開，平台上可以下車走；平台是安全區（不能打、不會受傷）。純函式，不碰 Three.js。
// 有環城高架時比照城裡的交流道（使用者要求，不能從高架直接多出一條路）：對齊城裡那側的交流道，高架外側也分出兩條匝道，
// 從外側車道順著高架方向分出去、彎出來降到地面，落地後才接郊區公路；沒有高架（小城市）就從城市外緣直接出去。
import { DECK_WIDTH, HIGHWAY_HEIGHT, RAMP_WIDTH, type Highway, type Side } from './highway';
import type { CityLayout } from './layout';
import { walkBounds, type Box, type Point } from './walk';

export type SiteKind = 'mazu' | 'sansa' | 'church' | 'shrine' | 'pyramid';
export const SITE_NAMES: Record<SiteKind, string> = { mazu: '媽祖廟', sansa: '山寺', church: '教堂', shrine: '神社', pyramid: '金字塔' };

export const SUB_ROAD_W = 2.2; // 郊區公路寬（雙向，約 8 公尺）
export const PLAZA = 22; // 平台邊長（約 80 公尺）
export const HILL = 2.6; // 山寺那座山的高度（約 10 公尺）
const TRUNK = 45; // 公路從起點往外多長才到平台（或北邊的分岔路口）
const OFF_LEN = 8; // 郊區匝道從高架外緣到落地多遠（同城裡那側的空地）
const OFF_REACH = 11; // 匝道在高架上分出去的地方離交流道中心多遠（沿高架方向，同城裡的匝道）
const OFF_SAMPLES = 32;
const BRANCH_SIDE = 22; // 北邊分叉：往左右各多遠
const BRANCH_OUT = 14; // 分叉後再往外多遠到平台

export interface RoadPt extends Point {
  y: number;
}
export interface Plaza {
  kind: SiteKind;
  box: Box;
  y: number;
  center: Point;
  rotY: number; // 建築正面朝向（朝公路來的方向）
  lot: Box; // 停車場（公路進來那側、偏一邊）
  slots: { x: number; z: number; heading: number }[]; // 車頭朝公路入口，開出去往公路一轉就是
}
export interface SubRoad {
  pts: RoadPt[];
  w: number; // 路寬
  ramp: boolean; // 高架外側的匝道（有擋牆、橋墩，高架外側護欄在這裡斷開）
}
export interface Suburbs {
  roads: SubRoad[];
  plazas: Plaza[];
  bounds: Box; // 公路與平台的外框
}

const OUT: Record<Side, Point> = { n: { x: 0, z: -1 }, s: { x: 0, z: 1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } };
const SITE_OF: Record<Exclude<Side, 'n'>, SiteKind> = { e: 'church', s: 'shrine', w: 'pyramid' };

const at = (o: Point, d: Point, k: number): Point => ({ x: o.x + d.x * k, z: o.z + d.z * k });
const pt = (p: Point, y: number): RoadPt => ({ x: p.x, z: p.z, y });

// 停車場：離平台中心往公路那側 LOT_FRONT、往旁邊 LOT_SIDE，車位沿公路方向一排
const LOT_SIDE = 7;
const LOT_FRONT = [-9.5, -8, -6.5];
const LOT_HALF = { side: 1.4, front: 2.4 };

function plazaAround(kind: SiteKind, near: Point, out: Point, y: number): Plaza {
  const center = at(near, out, PLAZA / 2);
  const h = PLAZA / 2;
  const side = { x: -out.z, z: out.x };
  const heading = Math.atan2(-side.x, -side.z);
  const lotC = at(at(center, side, LOT_SIDE), out, -8);
  const hx = Math.abs(side.x) * LOT_HALF.side + Math.abs(out.x) * LOT_HALF.front;
  const hz = Math.abs(side.z) * LOT_HALF.side + Math.abs(out.z) * LOT_HALF.front;
  return {
    kind,
    box: { minX: center.x - h, maxX: center.x + h, minZ: center.z - h, maxZ: center.z + h },
    y,
    center,
    rotY: Math.atan2(-out.x, -out.z),
    lot: { minX: lotC.x - hx, maxX: lotC.x + hx, minZ: lotC.z - hz, maxZ: lotC.z + hz },
    slots: LOT_FRONT.map((f) => ({ ...at(at(center, side, LOT_SIDE), out, f), heading }))
  };
}

/** 這邊離中間最近的菱形交流道（沿邊的位置，S39 的地面道路 cross）；這邊沒有交流道回 0。 */
function exitNear(hw: Highway, side: Side): number {
  const ns = side === 'n' || side === 's';
  const sign = side === 'n' || side === 'w' ? -1 : 1;
  const centers = hw.ribbons
    .filter((r) => r.kind === 'cross')
    .map((r) => r.pts[r.pts.length - 1]!)
    .filter((p) => (ns ? sign * p.z > 0 && Math.abs(p.z) > hw.hz - 1 : sign * p.x > 0 && Math.abs(p.x) > hw.hx - 1))
    .map((p) => (ns ? p.x : p.z));
  return centers.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), centers[0] ?? 0);
}

// 高架外側的兩條匝道（城裡匝道的鏡像）：從地面（公路起點兩側車道）往高架走，彎過去順著高架方向併進外側車道
function offRamps(start: Point, out: Point, c: Point, lane: number): SubRoad[] {
  const along = { x: Math.abs(out.z), z: Math.abs(out.x) };
  return [-1, 1].map((dir) => {
    const P = (a: number, d: number): Point => at(at(c, along, a), out, d);
    const p0 = at(start, along, dir * (SUB_ROAD_W / 4));
    const p1 = at(p0, out, -OFF_LEN * 0.55);
    const p2 = P(dir * (OFF_REACH - 5), lane);
    const p3 = P(dir * OFF_REACH, lane);
    const pts = Array.from({ length: OFF_SAMPLES + 1 }, (_, k) => {
      const t = k / OFF_SAMPLES;
      const u = 1 - t;
      const f = (a: number, b: number, cc: number, dd: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * cc + t * t * t * dd;
      return { x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z), y: t * HIGHWAY_HEIGHT };
    });
    return { pts, w: RAMP_WIDTH, ramp: true };
  });
}

/** 這座城市的郊區：四條公路，有高架時從高架外側的交流道落地處出去，沒有高架從城市外緣每邊正中間出去。 */
export function suburbsFor(layout: CityLayout, hw: Highway | null): Suburbs {
  const city = walkBounds(layout);
  const roads: SubRoad[] = [];
  const plazas: Plaza[] = [];
  const road = (pts: RoadPt[]) => roads.push({ pts, w: SUB_ROAD_W, ramp: false });
  for (const side of ['n', 'e', 's', 'w'] as Side[]) {
    const out = OUT[side];
    const ns = side === 'n' || side === 's';
    const along = { x: Math.abs(out.z), z: Math.abs(out.x) };
    let start: Point;
    if (hw) {
      const reach = ns ? hw.hz : hw.hx;
      const c = at({ x: 0, z: 0 }, along, exitNear(hw, side));
      start = at(c, out, reach + DECK_WIDTH / 2 + OFF_LEN);
      roads.push(...offRamps(start, out, c, reach + DECK_WIDTH / 4));
    } else start = at({ x: 0, z: 0 }, out, ns ? city.maxZ : city.maxX);
    const end = at(start, out, TRUNK);
    const trunk = [pt(start, 0), pt(end, 0)];
    if (side !== 'n') {
      road(trunk);
      plazas.push(plazaAround(SITE_OF[side], end, out, 0));
      continue;
    }
    // 北邊到底分叉：往西上山到山寺、往東到媽祖廟
    for (const [dir, kind] of [[-1, 'sansa'], [1, 'mazu']] as const) {
      const y = kind === 'sansa' ? HILL : 0;
      const near = at({ x: end.x + dir * BRANCH_SIDE, z: end.z }, out, BRANCH_OUT);
      road([...trunk, pt({ x: end.x + dir * BRANCH_SIDE * 0.5, z: end.z + out.z * BRANCH_OUT * 0.3 }, y * 0.3), pt(near, y)]);
      plazas.push(plazaAround(kind, near, out, y));
    }
  }
  const all = roads.flatMap((r) => r.pts);
  const xs = [...all.map((p) => p.x), ...plazas.flatMap((p) => [p.box.minX, p.box.maxX])];
  const zs = [...all.map((p) => p.z), ...plazas.flatMap((p) => [p.box.minZ, p.box.maxZ])];
  const e = SUB_ROAD_W;
  return { roads, plazas, bounds: { minX: Math.min(...xs) - e, maxX: Math.max(...xs) + e, minZ: Math.min(...zs) - e, maxZ: Math.max(...zs) + e } };
}

const inBox = (p: Point, b: Box, m = 0) => p.x >= b.minX + m && p.x <= b.maxX - m && p.z >= b.minZ + m && p.z <= b.maxZ - m;

// 到一段公路中心線最近的點：比例、距離、那點
function nearest(a: RoadPt, b: RoadPt, p: Point) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  const x = a.x + dx * f;
  const z = a.z + dz * f;
  return { f, d: Math.hypot(p.x - x, p.z - z), x, z, y: a.y + (b.y - a.y) * f };
}

/** 到一條路中心線的距離。 */
export const roadDist = (pts: RoadPt[], p: Point) => Math.min(...pts.slice(1).map((b, i) => nearest(pts[i]!, b, p).d));

function segments(s: Suburbs) {
  return s.roads.flatMap((r) => r.pts.slice(1).map((b, i) => [r.pts[i]!, b, r.w / 2] as const));
}

/** 站在哪個平台上（安全區），沒有回 null。 */
export const plazaAt = (s: Suburbs, p: Point): Plaza | null => s.plazas.find((z) => inBox(p, z.box)) ?? null;

/** 平台、公路路面的高度；不在上面回 null。 */
export function suburbHeight(s: Suburbs, p: Point): number | null {
  const z = plazaAt(s, p);
  if (z) return z.y;
  let best: { d: number; y: number } | null = null;
  for (const [a, b, h] of segments(s)) {
    const n = nearest(a, b, p);
    if (n.d <= h && (!best || n.d < best.d)) best = n;
  }
  return best?.y ?? null;
}

/** 在不在郊區能去的地方（m 是人或車的半寬）：平台都行，公路只有開車行。 */
export function onSuburb(s: Suburbs, p: Point, m: number, walking: boolean): boolean {
  if (s.plazas.some((z) => inBox(p, z.box, m))) return true;
  return !walking && segments(s).some(([a, b, h]) => nearest(a, b, p).d <= h - m);
}

/** 推回郊區最近能去的地方（給 onSuburb 不成立時用）。 */
export function pushOntoSuburb(s: Suburbs, p: Point, m: number, walking: boolean): Point {
  const options: Point[] = s.plazas.map(({ box: b }) => ({
    x: Math.min(Math.max(p.x, b.minX + m), b.maxX - m),
    z: Math.min(Math.max(p.z, b.minZ + m), b.maxZ - m)
  }));
  if (!walking) {
    for (const [a, b, h] of segments(s)) {
      const n = nearest(a, b, p);
      const k = n.d > 1e-9 ? (h - m) / n.d : 0;
      options.push({ x: n.x + (p.x - n.x) * k, z: n.z + (p.z - n.z) * k });
    }
  }
  return options.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
}

// 建築占地（寬：左右、深：前後，單位同城市；1 ≈ 3.75 公尺），放在平台中間往後退 SITE_BACK，前面留廣場
export const SITE_SIZE: Record<SiteKind, { w: number; d: number }> = {
  mazu: { w: 9, d: 6 },
  sansa: { w: 8, d: 6 },
  church: { w: 5, d: 9 },
  shrine: { w: 5, d: 4 },
  pyramid: { w: 10, d: 10 }
};
export const SITE_BACK = 3;

/** 建築的中心（平台中心往後退）。 */
export const siteCenter = (z: Plaza): Point => ({ x: z.center.x - Math.sin(z.rotY) * SITE_BACK, z: z.center.z - Math.cos(z.rotY) * SITE_BACK });

/** 建築擋人、擋車的方框（rotY 都是 90° 的倍數，寬深照朝向對調）。 */
export function siteBoxes(s: Suburbs, radius: number): Box[] {
  return s.plazas.map((z) => {
    const c = siteCenter(z);
    const { w, d } = SITE_SIZE[z.kind];
    const alongX = Math.abs(Math.sin(z.rotY)) > 0.5;
    const hx = (alongX ? d : w) / 2 + radius;
    const hz = (alongX ? w : d) / 2 + radius;
    return { minX: c.x - hx, maxX: c.x + hx, minZ: c.z - hz, maxZ: c.z + hz };
  });
}

/** 在公路上（不在平台、也不在城市或高架那段起點）：這裡不能下車。 */
export function onSuburbRoad(s: Suburbs, p: Point, city: Box): boolean {
  if (plazaAt(s, p) || inBox(p, city)) return false;
  return segments(s).some(([a, b, h]) => nearest(a, b, p).d <= h);
}
