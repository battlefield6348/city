import type { Side } from './highway';
import type { SpringBoardSpot } from './springBoard';
import type { Box, Point } from './walk';
import type { Plaza } from './suburbs';
import { cafeAt, cafeCarve, cafeFloor, type Cafe } from './cafe';
import { carveMountain, mountainFor, mountainRoadDistance as roadDistance, mountainSurface, type Mountain, type MountainPoint, type MountainSuburbs, SUMMIT_Y, SUMMIT_R, ROAD_LIFT, mountainPaved } from './mountain';

export type { MountainPoint } from './mountain';
export type LeisureKind = 'spring' | 'gossip';
export type RestPose = 'soak';
export interface LeisureSite { rotY?: number; kind: LeisureKind; name: string; center: Point; box: Box; entry: Point }
export interface SpringLink { from: Point; to: Point; fromY: number; toY: number }
/**
 * `mountain` 是八卦山的世界外框、`hill` 是山形與山路（見 mountain.ts）；`road` 是山路中心線（世界、含高度）；
 * `parking` 山腳停車場中心（環狀線轉乘站、纜車找它）。
 */
export interface LeisureLayout { link: SpringLink | null; board: SpringBoardSpot; sites: LeisureSite[]; bounds: Box; mountain: Box; hill: Mountain; road: MountainPoint[]; parking: Point & { heading: number }; cafe: Cafe }
export const LEISURE_NAMES: Record<LeisureKind, string> = { spring: '雲霧溫泉', gossip: '八卦山' };

// 機場那一邊順時針轉過去那一邊往外的方向（海那邊，S132／S133）
const CW_OUT: Record<Side, Point> = { n: { x: 1, z: 0 }, e: { x: 0, z: 1 }, s: { x: -1, z: 0 }, w: { x: 0, z: -1 } };

// 山區放在機場相反側、郊區範圍外；給了郊區（sub）時山路的平面道路接到外環（見 mountain.ts 的 mountainFor）。
export function leisureFor(bounds: Box, shrine?: Plaza, airportSide?: Side, sub?: MountainSuburbs): LeisureLayout {
  const hill = mountainFor(bounds, airportSide, sub);
  const mountain = hill.box;
  // 沒有神社（只有測試）時溫泉放在山的一側外面
  const x = (mountain.minX + mountain.maxX) / 2, z = mountain.minZ - 30;
  const sites: LeisureSite[] = [{ kind: 'spring', name: LEISURE_NAMES.spring, center: { x, z }, entry: { x: x - 17, z }, box: { minX: x - 18, maxX: x + 18, minZ: z - 17, maxZ: z + 17 } }];
  if (shrine) {
    // 園區中心遠離入口的一側，整池移到神社腹地後方，保留步道空間。
    const dx = shrine.center.x - shrine.gate.x, dz = shrine.center.z - shrine.gate.z;
    const len = Math.hypot(dx, dz) || 1;
    const center = { x: shrine.center.x + dx / len * 30, z: shrine.center.z + dz / len * 30 };
    const spring = sites[0]!;
    spring.center = center;
    spring.box = { minX: center.x - 18, maxX: center.x + 18, minZ: center.z - 17, maxZ: center.z + 17 };
    spring.entry = { x: center.x - dx / len * 16, z: center.z - dz / len * 16 };
  }
  sites.push({ kind: 'gossip', name: LEISURE_NAMES.gossip, center: hill.summit, entry: hill.entry, box: mountain });
  const road = hill.road.pts.map(p => ({ ...p }));
  const all = sites.map(s => s.box);
  const spring = sites.find(s => s.kind === 'spring')!;
  const dx = spring.center.x - spring.entry.x, dz = spring.center.z - spring.entry.z;
  const len = Math.hypot(dx, dz) || 1;
  const board = { x: spring.entry.x - dz / len * 1.6, z: spring.entry.z + dx / len * 1.6, heading: Math.atan2(-dx, -dz) };
  const link = shrine ? {
    from: { x: shrine.center.x + dx / len * 7, z: shrine.center.z + dz / len * 7 },
    to: { x: spring.center.x - dx / len * 10, z: spring.center.z - dz / len * 10 },
    fromY: shrine.y + 0.018, toY: 0.12
  } : null;
  // 景觀咖啡廳（S133）：山頂往海那一側（海在機場順時針那一邊，同 suburbs.ts 的 addBeach）
  const sea = CW_OUT[airportSide ?? 'e'];
  const cafe = cafeAt(hill.summit, sea, (p) => mountainSurface(hill, p) ?? 0);
  carveMountain(hill, (p) => cafeCarve(cafe, p)); // 兩側與前面的山坡削平（使用者：側邊看出去被山擋住）
  return { link, board, sites, mountain, hill, road, parking: hill.parking, cafe, bounds: {
    minX: Math.min(bounds.minX, ...all.map(b => b.minX)) - 2,
    maxX: Math.max(bounds.maxX, ...all.map(b => b.maxX)) + 2,
    minZ: Math.min(bounds.minZ, ...all.map(b => b.minZ)) - 2,
    maxZ: Math.max(bounds.maxZ, ...all.map(b => b.maxZ)) + 2
  } };
}
/** 到山路中心線的距離（世界座標）；離路超過 6 是 Infinity。 */
export const mountainRoadDistance = (layout: LeisureLayout, p: Point) => roadDistance(layout.hill, p);
export const insideBox = (b: Box, p: Point) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;
export function leisureAt(layout: LeisureLayout | null, p: Point): LeisureSite | null {
  return layout?.sites.find(s => insideBox(s.box, p)) ?? null;
}
// 與場景告示牌共用同一個局部位置，靠近牌面才可互動。
export const GOSSIP_BOARD = { x: -0.85, z: -5.5, reach: 1.0 } as const;
export const GOSSIP_BOARDS = [
  { ...GOSSIP_BOARD, heading: 0 },
  { x: 0, z: -5.5, heading: 0 },
  { x: 0.85, z: -5.5, heading: 0 }
] as const;
export function gossipBoardSpot(site: LeisureSite, index = 0): Point {
  const c = Math.cos(site.rotY ?? 0), s = Math.sin(site.rotY ?? 0);
  const board = GOSSIP_BOARDS[index]!;
  return { x: site.center.x + board.x * c + board.z * s, z: site.center.z - board.x * s + board.z * c };
}
export function canInteractLeisure(site: LeisureSite, p: Point, feetY?: number): boolean {
  if (site.kind !== 'gossip') return false;
  if (feetY !== undefined && Math.abs(feetY - (SUMMIT_Y + ROAD_LIFT)) > 1) return false;
  return GOSSIP_BOARDS.some((_, i) => { const board = gossipBoardSpot(site, i); return Math.hypot(p.x - board.x, p.z - board.z) <= GOSSIP_BOARD.reach; });
}
/**
 * 溫泉池（S122）：池子是走得進去的區域，在水裡照常走（不另立鏡頭與按鍵）。
 * 水面 `water` 跟畫出來的水面同高；池底 `floor` 讓角色（高 0.47、頭佔一半）只露頭肩。
 * 入口方向（池心→entry）留一條寬 2 × `gap` 的通道：步道 `rampOut` 起木棧板緩坡爬上池緣 `rimTop`，`ledge` 起往池裡斜下到池底（`stepIn`）。
 * 其他方向的池緣與石頭（`pool`～`rocks`）擋人。
 */
export const SPRING = { water: 0.54, floor: 0.38, pool: 5.8, rocks: 7.05, rimTop: 0.5, gap: 0.95, stepIn: 4.6, ledge: 6, ledgeOut: 6.9, rampOut: 9.6, path: 0.12 } as const;
function springFrame(s: LeisureSite, p: Point) {
  const dx = s.entry.x - s.center.x, dz = s.entry.z - s.center.z;
  const length = Math.hypot(dx, dz) || 1;
  const px = p.x - s.center.x, pz = p.z - s.center.z;
  return { along: (px * dx + pz * dz) / length, across: Math.abs((px * dz - pz * dx) / length), r: Math.hypot(px, pz) };
}
/** 池裡與入口坡道的腳下高度；池外回 null。 */
export function springFloor(s: LeisureSite, p: Point): number | null {
  const { along, across, r } = springFrame(s, p);
  const S = SPRING;
  if (across <= S.gap && along >= S.stepIn && along <= S.rampOut) {
    if (along < S.ledge) return S.floor + (S.rimTop - S.floor) * (along - S.stepIn) / (S.ledge - S.stepIn);
    if (along <= S.ledgeOut) return S.rimTop;
    return S.rimTop + (S.path - S.rimTop) * (along - S.ledgeOut) / (S.rampOut - S.ledgeOut);
  }
  if (r < S.pool) return S.floor;
  if (r <= S.rocks) return S.rimTop;
  return null;
}
/** 腳泡在水裡（池底或入口往下那段）：自己的 rest 'soak' 照這個決定。 */
export function inSpringWater(layout: LeisureLayout | null, p: Point): boolean {
  const s = layout?.sites.find(x => x.kind === 'spring');
  if (!s || springFrame(s, p).r >= SPRING.pool) return false;
  const h = springFloor(s, p);
  return h !== null && h < SPRING.water - 0.05;
}
/** 走路時池緣擋人：池緣與石頭那一圈（含人的半徑 m）只有入口通道走得過。 */
export function springBlocked(layout: LeisureLayout | null, p: Point, m: number): boolean {
  const s = layout?.sites.find(x => x.kind === 'spring');
  if (!s) return false;
  const { along, across, r } = springFrame(s, p);
  if (r <= SPRING.pool - m || r >= SPRING.rocks + m) return false;
  return !(along > 0 && across <= SPRING.gap - m);
}
export function gossipPopulation(count: number) {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  return { crowd: Math.min(10, n), ghosts: Math.min(10, Math.floor(n / 3)) };
}
// 八卦山有可步行的緩坡，不會瞬間把角色抬上山頂。
export function scenicLinkEdge(link: SpringLink, t: number) {
  void link; void t;
  return {
    center: 0,
    half: 1.1
  };
}
export function springLinkHeight(link: SpringLink | null | undefined, p: Point): number | null {
  if (!link) return null;
  const dx = link.to.x - link.from.x, dz = link.to.z - link.from.z;
  const len = Math.hypot(dx, dz) || 1;
  const along = ((p.x - link.from.x) * dx + (p.z - link.from.z) * dz) / (len * len);
  if (along < 0 || along > 1) return null;
  const edge = scenicLinkEdge(link, along);
  const across = ((p.x - link.from.x) * -dz + (p.z - link.from.z) * dx) / len;
  if (Math.abs(across - edge.center) > edge.half) return null;
  return link.fromY + (link.toY - link.fromY) * along;
}
export function leisureHeight(layout: LeisureLayout | null, p: Point): number | null {
  // 景觀咖啡廳（S133）的地板（一階一階往窗邊下去）蓋過山的地形
  const cafe = cafeFloor(layout?.cafe, p);
  if (cafe !== null) return cafe;
  // 八卦山（S122）：地形網格＋路面，跟畫出來的同一份高度
  if (layout && insideBox(layout.mountain, p)) return mountainSurface(layout.hill, p);
  const path = springLinkHeight(layout?.link, p);
  if (path !== null) return path;
  const s = leisureAt(layout, p);
  if (!s) return null;
  if (s.kind === 'spring') {
    const pool = springFloor(s, p);
    if (pool !== null) return pool;
    const { along, across } = springFrame(s, p);
    if (along >= 1.5 && along <= 10.5 && across <= 1) return SPRING.path;
    const px = p.x - s.center.x, pz = p.z - s.center.z;
    return (px / 16) ** 2 + (pz / 14) ** 2 <= 1 ? 0.05 : 0;
  }
  return null;
}

/** 俯瞰選落點：先辨識獨立纜車站，再依山頂／山腳分區。 */
export function mountainLanding(layout: LeisureLayout | null, p: Point, stops: { x: number; z: number; exit: Point }[] = []): Point {
  if (!layout) return p;
  for (const st of stops) if (Math.hypot(p.x - st.x, p.z - st.z) <= 4.5) return st.exit;
  if (!insideBox(layout.mountain, p)) return p;
  const hill = layout.hill;
  // 使用者指定：上半山統一到山頂平台；纜車站在前面先處理，保留站點出口。
  if ((leisureHeight(layout, p) ?? 0) >= SUMMIT_Y / 2 || Math.hypot(p.x - hill.summit.x, p.z - hill.summit.z) <= SUMMIT_R) {
    return { x: hill.summit.x - 2, z: hill.summit.z };
  }
  // 下半山點到道路／停車場留在當地，山坡移到最近的路面。
  if (mountainPaved(hill, p)) return p;
  let nearest: Point = hill.entry, best = Infinity;
  for (const q of hill.road.pts) {
    const d = Math.hypot(p.x - q.x, p.z - q.z);
    if (d < best) { nearest = { x: q.x, z: q.z }; best = d; }
  }
  return nearest;
}
