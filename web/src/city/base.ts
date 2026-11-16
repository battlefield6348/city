// 軍事基地（S128，使用者 2026-11-12 要求「戒備森嚴的軍事基地，把打怪獸的武器都放在裡面」；純函式，不碰 Three.js）。
// 使用者決定：郊區新園區（機場那一邊、外環外側，那邊原本沒有聖地）；坦克、飛彈車、軍用直升機、戰鬥機平常停在基地裡，
// 有人變身怪獸才從基地出動；圍牆、瞭望塔、大門柵欄、衛兵，闖進圍牆裡會被衛兵開槍並通緝。
// 局部座標同園區（campusRoads.ts）：u 沿外環方向（大門 0）、s 從外環中心線往外；Q(u, s) 換到世界座標。
// 圍牆前面是一塊門前廣場（停車、下車），大門的柵欄擋車不擋人（人走得進去，進去就被打）。
import type { Stand, UnitKind } from './army';
import type { RoadPt, SubRoad } from './suburbs';
import type { Box, Point } from './walk';

// 2026-11-12 使用者覺得太龐大：60 × 56 縮成 40 × 40
export const BASE_W = 40; // 沿外環的寬
export const BASE_D = 40; // 往外的深（含門前廣場）
const FORE = 6; // 門前廣場深（外環那側）
const WALL_T = 0.3; // 圍牆厚
export const WALL_H = 1; // 圍牆高（約 3.75 公尺，頂上有鐵絲網）
const GATE_W = 3; // 大門開口寬
export const TOWER_H = 3.2; // 瞭望塔平台高（衛兵站在上面）
const TOWER_HALF = 0.6;
const ROAD_W = 2.2; // 進基地的路寬（同郊區公路）

export type BaseBuildingKind = 'hangar' | 'barracks' | 'hq' | 'booth';
export interface BaseBuilding {
  kind: BaseBuildingKind;
  box: Box; // 世界座標
  h: number; // 高
  heading: number; // 正面朝向（朝大門那邊）
}
export interface Guard {
  x: number;
  z: number;
  y: number; // 離地高度（瞭望塔上的是 TOWER_H）
  heading: number;
}
export interface Base {
  area: Point[]; // 整個基地（含門前廣場）的四角
  box: Box; // 同 area 的外框
  inner: Box; // 圍牆裡面（闖進這裡衛兵開槍）
  gate: Point; // 外環上的入口
  door: Point; // 大門正中間（圍牆開口）
  out: Point; // 往外（離外環）的單位向量
  walls: Box[]; // 圍牆（大門留開口），世界座標
  barrier: Box; // 大門柵欄：只擋車
  towers: Box[]; // 四座瞭望塔的腳
  buildings: BaseBuilding[];
  pads: Point[]; // 直升機停機坪中心
  stands: Stand[]; // 平常停著的軍隊載具（怪獸來了從這裡出動）
  parkedJets: Stand[]; // 給玩家開的戰鬥機（S126 原本停機場，現在停基地）
  guards: Guard[];
  road: SubRoad; // 外環到基地中央的路
}

type Q = (u: number, s: number) => Point;
const boxOf = (pts: Point[]): Box => ({ minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minZ: Math.min(...pts.map((p) => p.z)), maxZ: Math.max(...pts.map((p) => p.z)) });

/** 基地：s0 是基地前緣離外環中心線多遠（suburbsFor 往外推到不碰其他園區）。 */
export function baseAt(Q: Q, s0: number): Base {
  const o = Q(0, 0);
  const o1 = Q(0, 1);
  const out = { x: o1.x - o.x, z: o1.z - o.z };
  const g = Q(0, -1);
  const toGate = Math.atan2(g.x - o.x, g.z - o.z); // 朝外環（大門）
  const rect = (u0: number, s0_: number, u1: number, s1: number) => boxOf([Q(u0, s0_), Q(u1, s1)]);
  const hw = BASE_W / 2;
  const sF = s0 + FORE; // 前牆
  const sB = s0 + BASE_D; // 後牆
  const t = WALL_T / 2;
  const walls = [
    rect(-hw, sF - t, -GATE_W / 2, sF + t),
    rect(GATE_W / 2, sF - t, hw, sF + t),
    rect(-hw, sB - t, hw, sB + t),
    rect(-hw - t, sF, -hw + t, sB),
    rect(hw - t, sF, hw + t, sB)
  ];
  const tu = hw - 1.5;
  const towerAt = [Q(-tu, sF + 1.5), Q(tu, sF + 1.5), Q(-tu, sB - 1.5), Q(tu, sB - 1.5)];
  const towers = towerAt.map((p) => ({ minX: p.x - TOWER_HALF, maxX: p.x + TOWER_HALF, minZ: p.z - TOWER_HALF, maxZ: p.z + TOWER_HALF }));
  const buildings: BaseBuilding[] = [
    { kind: 'barracks', box: rect(-18, sB - 8, -8, sB - 2), h: 1.2, heading: toGate },
    { kind: 'hq', box: rect(-5, sB - 8, 5, sB - 2), h: 1.6, heading: toGate },
    { kind: 'hangar', box: rect(8, sB - 9, 18.5, sB - 2), h: 2, heading: toGate },
    { kind: 'booth', box: rect(GATE_W / 2 + 0.6, sF + 0.4, GATE_W / 2 + 1.8, sF + 1.6), h: 0.8, heading: toGate }
  ];
  const stand = (kind: UnitKind, u: number, s: number): Stand => ({ kind, ...Q(u, s), heading: toGate });
  const pads = [Q(9, sF + 5), Q(16, sF + 5)];
  const stands: Stand[] = [
    ...[-17, -13.5, -10, -6.5].map((u) => stand('tank', u, sF + 6)),
    ...[-16, -10].map((u) => stand('missile', u, sF + 12)),
    ...pads.map((p) => ({ kind: 'heli' as const, ...p, heading: toGate })),
    ...[7, 10].map((u) => stand('jet', u, sF + 15))
  ];
  const parkedJets = [13, 16, 19].map((u) => stand('jet', u, sF + 15));
  const mid = Q(0, sF + 17);
  const guards: Guard[] = [
    ...[-1, 1].map((k) => ({ ...Q(k * (GATE_W / 2 + 0.5), sF - 0.6), y: 0, heading: toGate })),
    ...towerAt.map((p) => ({ ...p, y: TOWER_H, heading: Math.atan2(p.x - mid.x, p.z - mid.z) })) // 塔上的面朝外
  ];
  const line = (s: number): RoadPt => ({ ...Q(0, s), y: 0 });
  const area = [Q(-hw, s0), Q(hw, s0), Q(hw, sB), Q(-hw, sB)];
  return {
    area,
    box: boxOf(area),
    inner: rect(-hw + t, sF + t, hw - t, sB - t),
    gate: o,
    door: Q(0, sF),
    out,
    walls,
    barrier: rect(-GATE_W / 2, sF - 0.15, GATE_W / 2, sF + 0.15),
    towers,
    buildings,
    pads,
    stands,
    parkedJets,
    guards,
    road: { pts: [line(0), line(sB - 8)], w: ROAD_W }
  };
}

/** 跟軍港合併（S146）：拆掉最靠海（往 out 最遠）那面圍牆，軍港的圍籬從那兩個角接出去。 */
export function openToSea(b: Base, out: Point) {
  const far = (q: Box) => ((q.minX + q.maxX) / 2) * out.x + ((q.minZ + q.maxZ) / 2) * out.z;
  const i = b.walls.reduce((best, q, k) => (far(q) > far(b.walls[best]!) ? k : best), 0);
  b.walls.splice(i, 1);
}

const inside = (b: Box, p: Point, m = 0) => p.x >= b.minX - m && p.x <= b.maxX + m && p.z >= b.minZ - m && p.z <= b.maxZ + m;

/** 在圍牆裡（闖入）。 */
export const inBase = (b: Base | null, p: Point) => !!b && inside(b.inner, p);
/** 在基地範圍裡（含門前廣場）：能下車、能走。 */
export const onBase = (b: Base | null, p: Point, m = 0) => !!b && inside(b.box, p, -m);

/** 擋子彈、火箭的實體與各自的高（S128 使用者回報飛彈砲彈穿過瞭望塔）：圍牆、瞭望塔（到尖頂）、建築。 */
export function baseSolids(b: Base | null): { box: Box; top: number }[] {
  if (!b) return [];
  return [...b.walls.map((box) => ({ box, top: WALL_H })), ...b.towers.map((box) => ({ box, top: TOWER_H + 1 })), ...b.buildings.map((q) => ({ box: q.box, top: q.h + 0.1 }))];
}

/** 擋人擋車的方框（加 radius）：圍牆、瞭望塔、建築；drive 多擋大門柵欄（人從柵欄底下鑽過去）。 */
export function baseBoxes(b: Base | null, radius: number, use: 'walk' | 'drive' | 'camera' = 'walk'): Box[] {
  if (!b) return [];
  const grow = (q: Box) => ({ minX: q.minX - radius, maxX: q.maxX + radius, minZ: q.minZ - radius, maxZ: q.maxZ + radius });
  return [...b.walls, ...b.towers, ...b.buildings.map((q) => q.box), ...(use === 'drive' ? [b.barrier] : [])].map(grow);
}

// 衛兵（S128）：看得到闖入者（範圍內、視線沒被擋）就每 GUARD_FIRE 秒開一槍
export const GUARD_RANGE = 40;
export const GUARD_FIRE = 1.2;
export const GUARD_DAMAGE = 12;
// 低空才算闖入（使用者決定）：離地超過這個高度（瞭望塔兩倍，約 24 公尺）飛過基地上空不算、衛兵不開槍
export const GUARD_CEILING = TOWER_H * 2;
