// AI 城市區立體化（S228，規格 06）的配置：純函式，只看 layout、捷運與工單建築的位置，不碰 Three.js（futureVerticalModel.ts 照它畫）。
// 兩部分：
// 1. 工單建築之間：相鄰高樓的空中走廊、外掛景觀電梯、屋頂無人機平台——只接在現有工單建築上，不加假工單；全部是純景觀（走不上去）
// 2. 代表性街區裡最大的空地（照實際配置找，工單變了位置跟著變，沒有夠大的空地就不蓋）：一組非工單的景觀建築群
//    （兩層商業街、巨型複合住宅、環形科技塔、捷運共構轉乘棟與空中步道），地面占地擋人擋車
import type { Box } from './walk';
import { ROAD, ROADSIDE, type CityLayout, type District } from './layout';
import type { Rail } from './rail';
import type { Region } from './futureLook';

export const V_FLOOR = 0.8; // 一層（跟工單建築的 FLOOR_HEIGHT 一樣）
const FOOT = 0.9; // 系列建築占地的一半（地塊 2 的九成）
const PITCH = 3; // 工單建築的間距（CELL）
const SIDEWALK = 0.6;
const LOT_MIN = 10; // 空地至少這麼大才蓋地標
const GRID = 0.5;

export interface Lot { minX: number; maxX: number; minZ: number; maxZ: number }

/** 工單建築（只給完工、換成系列模組的） */
export interface TallBuilding { key: string; x: number; z: number; floors: number; districtKey: string | null }

/** 空中走廊：從 a 棟中心往 b 棟中心，y 是走廊底 */
export interface Bridge { ax: number; az: number; bx: number; bz: number; y: number; levels: number }
/** 外掛電梯：井道貼在建築外牆（n 是牆面朝外的方向），從地面到 top */
export interface Lift { x: number; z: number; nx: number; nz: number; top: number; key: string }
/** 屋頂無人機平台：甲板高 y */
export interface Pad { x: number; z: number; y: number; key: string }

/** 地標建築群的各棟（世界座標；front 是朝哪條路，-1 是朝 -z） */
export interface Landmark {
  lot: Lot;
  shops: Box; // 兩層商業街（北側一排）
  deckY: number; // 二樓商業平台高
  mega: Box; // 巨型複合住宅
  megaH: number;
  ring: Box; // 環形科技塔
  ringH: number;
  hub: Box; // 捷運共構轉乘棟
  hubH: number;
  plaza: Box; // 中間的廣場（設施擺這裡）
  /** 廣場設施：自然樹、長椅、資訊亭、動態公共藝術 */
  props: { kind: 'tree' | 'bench' | 'kiosk' | 'art'; x: number; z: number }[];
  /** 送貨機器人繞的路線（廣場內一圈） */
  robotLoop: Box;
  /** 空中步道：從轉乘棟往東門站樓梯，穿過 A 線軌道下方 */
  skywalk: { x0: number; x1: number; z: number; y: number } | null;
}

export interface VerticalPlan {
  bridges: Bridge[];
  lifts: Lift[];
  pads: Pad[];
  landmark: Landmark | null;
  /** 擋人擋車的地面占地（還沒加半徑） */
  blockers: Box[];
  /** 空中的柱狀碰撞（直升機、飛機、跳傘） */
  solids: { box: Box; top: number }[];
}

const inside = (b: Box, x: number, z: number, m = 0) => x >= b.minX - m && x <= b.maxX + m && z >= b.minZ - m && z <= b.maxZ + m;

/** 代表性街區裡最大的空地：不在街區、不在路與人行道上、不碰捷運橋墩與車站；最大長方形，太小回 null */
export function freeLot(layout: Pick<CityLayout, 'districts' | 'roads'>, region: Region, rails: ReadonlyArray<Rail | null> = []): Lot | null {
  const cols = Math.floor((region.maxX - region.minX) / GRID);
  const rows = Math.floor((region.maxZ - region.minZ) / GRID);
  if (cols <= 0 || rows <= 0) return null;
  const roadClear = ROADSIDE + SIDEWALK + 0.15;
  const districtBox = (d: District): Box => ({ minX: d.x, maxX: d.x + d.width, minZ: d.z, maxZ: d.z + d.depth });
  const dBoxes = layout.districts.map(districtBox);
  const railBoxes = rails.flatMap((r) => r?.blocks ?? []);
  const railPts = rails.flatMap((r) => r?.pts ?? []);
  const free = (x: number, z: number) => {
    if (dBoxes.some((b) => inside(b, x, z, 0.2))) return false;
    for (const r of layout.roads) {
      const dx = Math.max(Math.min(r.x1, r.x2) - x, 0, x - Math.max(r.x1, r.x2));
      const dz = Math.max(Math.min(r.z1, r.z2) - z, 0, z - Math.max(r.z1, r.z2));
      if (Math.hypot(dx, dz) < roadClear) return false;
    }
    if (railBoxes.some((b) => inside(b, x, z, 0.4))) return false;
    // 軌道底下留給橋墩與列車淨空
    if (railPts.some((p) => Math.hypot(p.x - x, p.z - z) < 1.8)) return false;
    return true;
  };
  // 每格是不是空的（格中心與四角都要空）
  const ok: boolean[][] = [];
  for (let j = 0; j < rows; j++) {
    const row: boolean[] = [];
    for (let i = 0; i < cols; i++) {
      const x0 = region.minX + i * GRID;
      const z0 = region.minZ + j * GRID;
      row.push(free(x0 + GRID / 2, z0 + GRID / 2) && free(x0, z0) && free(x0 + GRID, z0) && free(x0, z0 + GRID) && free(x0 + GRID, z0 + GRID));
    }
    ok.push(row);
  }
  // 直方圖找最大長方形
  const hgt = new Array<number>(cols).fill(0);
  let best: { area: number; i0: number; i1: number; j0: number; j1: number } | null = null;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) hgt[i] = ok[j]![i] ? hgt[i]! + 1 : 0;
    const stack: number[] = [];
    for (let i = 0; i <= cols; i++) {
      const h = i < cols ? hgt[i]! : 0;
      while (stack.length && hgt[stack[stack.length - 1]!]! >= h) {
        const top = stack.pop()!;
        const height = hgt[top]!;
        const left = stack.length ? stack[stack.length - 1]! + 1 : 0;
        const area = height * (i - left);
        if (height && (!best || area > best.area)) best = { area, i0: left, i1: i, j0: j - height + 1, j1: j + 1 };
      }
      stack.push(i);
    }
  }
  if (!best) return null;
  const lot = { minX: region.minX + best.i0 * GRID, maxX: region.minX + best.i1 * GRID, minZ: region.minZ + best.j0 * GRID, maxZ: region.minZ + best.j1 * GRID };
  return lot.maxX - lot.minX >= LOT_MIN && lot.maxZ - lot.minZ >= LOT_MIN ? lot : null;
}

/** 相鄰（同一街區、隔一格）而且都夠高的兩棟之間接空中走廊；每棟最多接一條，高的先接 */
export function bridgePlan(list: TallBuilding[], max = 6): Bridge[] {
  const tall = list.filter((b) => b.floors >= 4);
  const pairs: { a: TallBuilding; b: TallBuilding; low: number }[] = [];
  for (const a of tall) {
    for (const b of tall) {
      if (a.key >= b.key || a.districtKey !== b.districtKey) continue;
      const dx = Math.abs(a.x - b.x);
      const dz = Math.abs(a.z - b.z);
      if ((Math.abs(dx - PITCH) < 0.01 && dz < 0.01) || (Math.abs(dz - PITCH) < 0.01 && dx < 0.01)) pairs.push({ a, b, low: Math.min(a.floors, b.floors) });
    }
  }
  pairs.sort((p, q) => q.low - p.low || p.a.key.localeCompare(q.a.key));
  const used = new Set<string>();
  const out: Bridge[] = [];
  for (const { a, b, low } of pairs) {
    if (out.length >= max || used.has(a.key) || used.has(b.key)) continue;
    used.add(a.key);
    used.add(b.key);
    // 走廊放在矮的那棟的中上段、對齊樓板；高的兩層一組
    const levels = low >= 7 ? 2 : 1;
    const y = Math.max(2, Math.floor(low * 0.6)) * V_FLOOR;
    out.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, y, levels });
  }
  return out;
}

/** 外掛電梯：最高的幾棟，貼在離街區邊最近的那面外牆（朝路，不擋旁邊的樓） */
export function liftPlan(list: TallBuilding[], districts: District[], skip: ReadonlySet<string>, max = 4): Lift[] {
  const byKey = new Map(districts.map((d) => [d.key, d]));
  const out: Lift[] = [];
  for (const b of [...list].filter((b) => b.floors >= 5 && !skip.has(b.key)).sort((p, q) => q.floors - p.floors || p.key.localeCompare(q.key))) {
    if (out.length >= max) break;
    const d = byKey.get(b.districtKey);
    if (!d) continue;
    const faces = [
      { nx: -1, nz: 0, gap: b.x - d.x },
      { nx: 1, nz: 0, gap: d.x + d.width - b.x },
      { nx: 0, nz: -1, gap: b.z - d.z },
      { nx: 0, nz: 1, gap: d.z + d.depth - b.z }
    ].sort((p, q) => p.gap - q.gap);
    const f = faces[0]!;
    if (f.gap > PITCH) continue; // 在街區中間，四面都是別棟
    out.push({ x: b.x + f.nx * (FOOT + 0.14), z: b.z + f.nz * (FOOT + 0.14), nx: f.nx, nz: f.nz, top: b.floors * V_FLOOR + 0.35, key: b.key });
  }
  return out;
}

/** 屋頂無人機平台：電梯以外最高的幾棟，甲板架在屋頂設備上方 */
export function padPlan(list: TallBuilding[], skip: ReadonlySet<string>, max = 3): Pad[] {
  return [...list].filter((b) => b.floors >= 5 && !skip.has(b.key)).sort((p, q) => q.floors - p.floors || p.key.localeCompare(q.key)).slice(0, max).map((b) => ({ x: b.x, z: b.z, y: b.floors * V_FLOOR + 0.6, key: b.key }));
}

/** 地標建築群照空地比例切：北側一排兩層商業街、東北角捷運共構轉乘棟、南側巨型複合住宅與環形科技塔，中間廣場 */
export function landmarkPlan(lot: Lot, rails: ReadonlyArray<Rail | null>): Landmark {
  const W = lot.maxX - lot.minX;
  const D = lot.maxZ - lot.minZ;
  const X = (u: number) => lot.minX + u * W;
  const Z = (v: number) => lot.minZ + v * D;
  const shopsD = Math.min(3.4, D * 0.22);
  const hubW = Math.min(4.6, W * 0.3);
  const shops: Box = { minX: lot.minX, maxX: lot.maxX - hubW - 0.6, minZ: lot.minZ, maxZ: lot.minZ + shopsD };
  const hub: Box = { minX: lot.maxX - hubW, maxX: lot.maxX, minZ: lot.minZ, maxZ: lot.minZ + Math.min(4.4, D * 0.3) };
  const mega: Box = { minX: X(0.04), maxX: X(0.56), minZ: Z(0.5), maxZ: Z(0.97) };
  const ring: Box = { minX: X(0.64), maxX: X(0.98), minZ: Z(0.52), maxZ: Z(0.96) };
  const plaza: Box = { minX: lot.minX, maxX: lot.maxX, minZ: shops.maxZ + 0.4, maxZ: mega.minZ - 0.3 };
  const deckY = 1.1;
  // 空中步道：東門站（環狀線那條，樓梯歸它畫）在轉乘棟東邊幾格內才接；穿過軌道下方，接到月台樓梯半高處
  let skywalk: Landmark['skywalk'] = null;
  for (const rail of rails) {
    const st = rail?.stations.find((s) => s.name === '東門站' && s.transfer === 'stairs');
    if (!st) continue;
    const gap = st.center.x - hub.maxX;
    const z = Math.min(hub.maxZ - 0.8, Math.max(hub.minZ + 0.8, st.center.z + 1));
    if (gap > 1 && gap < 6 && Math.abs(st.dir.x) < 0.1) skywalk = { x0: hub.maxX - 0.2, x1: st.center.x + st.side.x * 1.65, z, y: 1.95 };
  }
  const props: Landmark['props'] = [];
  const pMidZ = (plaza.minZ + plaza.maxZ) / 2;
  const artX = X(0.42);
  props.push({ kind: 'art', x: artX, z: pMidZ }, { kind: 'kiosk', x: hub.minX - 1.2, z: Math.min(plaza.maxZ - 0.6, hub.maxZ + 0.9) });
  // 樹沿廣場南北兩邊，每 2.6 一棵，中間夾長椅；動態藝術與資訊亭附近留空
  for (const [z, side] of [[plaza.minZ + 0.45, 0], [plaza.maxZ - 0.45, 1]] as const) {
    for (let x = lot.minX + 1.2; x < lot.maxX - 0.8; x += 2.6) {
      if (Math.abs(x - artX) < 2 || (side === 0 && x > hub.minX - 2)) continue;
      props.push({ kind: 'tree', x, z });
      if (x + 1.3 < lot.maxX - 0.8 && Math.abs(x + 1.3 - artX) > 2 && !(side === 0 && x + 1.3 > hub.minX - 2)) props.push({ kind: 'bench', x: x + 1.3, z });
    }
  }
  const robotLoop: Box = { minX: lot.minX + 0.9, maxX: hub.minX - 0.4, minZ: plaza.minZ + 1.1, maxZ: plaza.maxZ - 1.1 };
  return { lot, shops, deckY, mega, megaH: 13.6, ring, ringH: 12.4, hub, hubH: 3.6, plaza, props, robotLoop, skywalk };
}

/** 全部排起來；region 是代表性街區（futureLights.blockRegion），null 就不做 */
export function verticalPlan(layout: Pick<CityLayout, 'districts' | 'roads'>, region: Region | null, tickets: TallBuilding[], rails: ReadonlyArray<Rail | null>): VerticalPlan {
  const empty: VerticalPlan = { bridges: [], lifts: [], pads: [], landmark: null, blockers: [], solids: [] };
  if (!region) return empty;
  const inR = tickets.filter((b) => b.x >= region.minX && b.x <= region.maxX && b.z >= region.minZ && b.z <= region.maxZ);
  const bridges = bridgePlan(inR);
  const lifts = liftPlan(inR, layout.districts as District[], new Set());
  const pads = padPlan(inR, new Set(lifts.map((l) => l.key)));
  const lot = freeLot(layout, region, rails);
  const landmark = lot ? landmarkPlan(lot, rails) : null;
  const blockers: Box[] = lifts.map((l) => ({ minX: l.x - 0.2, maxX: l.x + 0.2, minZ: l.z - 0.2, maxZ: l.z + 0.2 }));
  const solids: VerticalPlan['solids'] = [];
  if (landmark) {
    const { shops, mega, ring, hub, deckY } = landmark;
    // 商業街：一樓店面往後退一格、前面是二樓平台下的騎樓（走得過去）
    const shopBody = { ...shops, minZ: shops.minZ + 0.95 };
    // 外部樓梯在商業街兩端、從店後往前爬上平台，包在店面占地裡
    blockers.push(shopBody, mega, ring, hub);
    const half: Record<string, number> = { tree: 0.28, bench: 0.2, kiosk: 0.25, art: 0.7 };
    for (const p of landmark.props) blockers.push({ minX: p.x - half[p.kind]!, maxX: p.x + half[p.kind]!, minZ: p.z - half[p.kind]!, maxZ: p.z + half[p.kind]! });
    solids.push({ box: shops, top: deckY + 1.2 }, { box: mega, top: landmark.megaH + 1 }, { box: ring, top: landmark.ringH + 0.6 }, { box: hub, top: landmark.hubH + 0.4 });
  }
  return { bridges, lifts, pads, landmark, blockers, solids };
}
