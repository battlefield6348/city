import type { LeisureLayout, MountainPoint } from './leisure';
import { leisureHeight } from './leisure';
import type { SubRoad } from './suburbs';
import { PLAYER_RADIUS, type Point } from './walk';
// 八卦山纜車（S122）：時刻表照 Date.now 算，每個分頁一樣、不用同步。
// 每台車廂：山腳站停 DWELL 秒（先繞迴轉輪 TURN 秒換到上行線、停在月台邊開門）→ 上行 TRAVEL 秒 →
// 山頂站停 DWELL 秒（停在月台邊開門、最後 TURN 秒繞迴轉輪換到下行線）→ 下行 TRAVEL 秒。
// 車廂不轉向（只平移繞過迴轉輪），所以兩站停靠時都在上行線那側（+side），車門一律朝 +side 的月台。
export const GONDOLA_DWELL = 12;
export const GONDOLA_TRAVEL = 24;
export const GONDOLA_TURN = 2.5;
export const GONDOLA_PERIOD = 2 * (GONDOLA_DWELL + GONDOLA_TRAVEL);
export const GONDOLA_CABINS = 4;
/** 上下行纜繩離中心線多遠（支柱橫擔的吊輪照這個寬度縮放） */
export const GONDOLA_LANE = 0.85;
/** 車門開關要多久、開到幾成才走得過 */
export const DOOR_MOVE = 0.8;
export const DOOR_PASS = 0.7;
/**
 * 車廂局部座標（車廂原點在地板中央、跟纜繩下方 HANG 處）：x 往月台那側（= 路線的 side）、z 往山頂、y 往上。
 * halfW 外牆半寬、inner 內牆、back～front 車內前後（back 那頭是長椅）、door 車門（在 +x 那面）的 z 範圍、roof 車頂高。
 * 數字跟 gondolaModel.ts 切模型的範圍一起定（原始模型 × CABIN_SCALE），改一邊要改另一邊。
 */
export const CABIN = { halfW: 0.58, halfL: 0.86, inner: 0.4, back: -0.486, front: 0.634, door: [0.0675, 0.634] as const, roof: 0.82, hang: 2 };
const EXIT_X = CABIN.halfW + 0.06; // 走到門外這麼遠就算下車（站在月台上）
/** 月台旁擋人的範圍（站座標 a 沿路線、b 往月台；|a| ≤ FENCE_A、FENCE_B0 ≤ b ≤ FENCE_B1）：車廂進出站、繞迴轉輪都在這裡面 */
export const FENCE_A = 2.5;
export const FENCE_B0 = -(GONDOLA_LANE + CABIN.halfW + 0.05);
export const FENCE_B1 = GONDOLA_LANE + CABIN.halfW + 0.04;
export interface GondolaStop extends MountainPoint { exit: Point }
export interface Gondola { stops: [GondolaStop, GondolaStop]; poles: (MountainPoint & { u: number; ground: number })[]; heading: number }
/** doors：車門開了幾成（0 關、1 全開）；lane：往 side 偏多少；along：迴轉時沿路線偏多少 */
export interface CabinAt extends MountainPoint { u: number; stop: 0 | 1 | null; left: number; heading: number; doors: number; lane: number; along: number }
/** 車廂裡的局部座標 */
export interface CabinPoint { x: number; z: number }
// 山腳站固定在山腳平地、支線捷運終點站月台旁（S122，2026-11-10 使用者決定不再接環狀線的站）
export const GONDOLA_POLE_CLEARANCE = 0.65;
export function poleRoadClearance(p: Point, roads: SubRoad[]): number {
  let clearance = Infinity;
  for (const road of roads) for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1]!, b = road.pts[i]!, dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    clearance = Math.min(clearance, Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz) - road.w / 2);
  }
  return clearance;
}
export function gondolaFor(leisure: LeisureLayout, otherRoads: SubRoad[] = []): Gondola {
  const out = { x: Math.sin(leisure.parking.heading), z: Math.cos(leisure.parking.heading) };
  const base = leisure.hill.gondolaBase;
  const summit = leisure.sites.find(s => s.kind === 'gossip')!;
  const top = { x: summit.center.x + out.z * 5, z: summit.center.z - out.x * 5 };
  const heading = Math.atan2(top.x - base.x, top.z - base.z);
  const side = { x: Math.cos(heading), z: -Math.sin(heading) };
  const stops = [base, top].map(p => ({ ...p, y: leisureHeight(leisure, p) ?? 0, exit: { x: p.x + side.x * 2.6, z: p.z + side.z * 2.6 } })) as [GondolaStop, GondolaStop];
  const roads = [leisure.hill.road, leisure.hill.connector, ...otherRoads];
  const poles = Array.from({ length: 9 }, (_, i) => {
    let u = i / 8;
    let x = base.x + (top.x - base.x) * u, z = base.z + (top.z - base.z) * u;
    if (i > 0 && i < 8 && poleRoadClearance({ x, z }, roads) < GONDOLA_POLE_CLEARANCE) {
      // 優先沿纜線前後移，保留纜線的直線與支柱順序。
      let found = false;
      for (let n = 1; n <= 14 && !found; n++) for (const sign of [-1, 1]) {
        const next = i / 8 + sign * n * 0.004;
        const p = { x: base.x + (top.x - base.x) * next, z: base.z + (top.z - base.z) * next };
        if (poleRoadClearance(p, roads) >= GONDOLA_POLE_CLEARANCE) { u = next; x = p.x; z = p.z; found = true; break; }
      }
      // 若纜線沿著公路延伸，改將支點側移至路肩外；纜線與車廂共用此路線。
      for (let d = 0.5; d <= 20 && !found; d += 0.5) for (const sign of [-1, 1]) {
        const p = { x: base.x + (top.x - base.x) * u + side.x * d * sign, z: base.z + (top.z - base.z) * u + side.z * d * sign };
        if (poleRoadClearance(p, roads) >= GONDOLA_POLE_CLEARANCE) { x = p.x; z = p.z; found = true; break; }
      }
    }
    // 起終點低速上車，中間支柱保留離地空間，避開山體。
    const ground = leisureHeight(leisure, { x, z }) ?? 0;
    const y = i === 0 || i === 8 ? stops[i === 0 ? 0 : 1].y + 2.12 : Math.max(ground + 10, stops[0].y + (stops[1].y - stops[0].y) * u + 11);
    return { x, y, z, u, ground };
  });
  return { stops, poles, heading };
}
export function cableAt(g: Gondola, u: number): MountainPoint {
  const t = Math.max(0, Math.min(1, u));
  const index = Math.max(0, g.poles.findIndex((p, i) => i < g.poles.length - 1 && t <= g.poles[i + 1]!.u));
  const a = g.poles[index]!, b = g.poles[index + 1]!, k = (t - a.u) / (b.u - a.u);
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * (index === 0 || index === 7 ? 0.1 : 0.3) };
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
/** 停站 τ 秒時車門開了幾成：開完迴轉（山腳）才開、迴轉（山頂）前關好 */
export function doorsAt(stop: 0 | 1, tau: number) {
  const start = stop === 0 ? GONDOLA_TURN + 0.3 : 0.3;
  const end = stop === 0 ? GONDOLA_DWELL - 0.4 : GONDOLA_DWELL - GONDOLA_TURN - 0.4;
  return Math.min(clamp01((tau - start) / DOOR_MOVE), clamp01((end - tau) / DOOR_MOVE));
}
export function cabinAt(g: Gondola, now: number, id: number): CabinAt {
  const t = ((now + id * GONDOLA_PERIOD / GONDOLA_CABINS) % GONDOLA_PERIOD + GONDOLA_PERIOD) % GONDOLA_PERIOD;
  const L = GONDOLA_LANE, D = GONDOLA_DWELL, T = GONDOLA_TRAVEL;
  let u: number, stop: 0 | 1 | null = null, left = 0, lane: number, along = 0, doors = 0;
  if (t < D) {
    // 山腳站：從下行線（−L）沿迴轉輪往站後方繞半圈到上行線（+L），停在月台邊
    u = 0; stop = 0; left = D - t;
    const k = Math.PI * smooth(clamp01(t / GONDOLA_TURN));
    lane = -L * Math.cos(k); along = -L * Math.sin(k);
    doors = doorsAt(0, t);
  } else if (t < D + T) { u = (t - D) / T; lane = L; }
  else if (t < 2 * D + T) {
    // 山頂站：停在月台邊（+L），最後 TURN 秒往站後方（山頂那側）繞半圈到下行線
    const tau = t - D - T;
    u = 1; stop = 1; left = D - tau;
    const k = Math.PI * smooth(clamp01((tau - (D - GONDOLA_TURN)) / GONDOLA_TURN));
    lane = L * Math.cos(k); along = L * Math.sin(k);
    doors = doorsAt(1, tau);
  } else { u = 1 - (t - 2 * D - T) / T; lane = -L; }
  const p = cableAt(g, u);
  const h = g.heading;
  return {
    x: p.x + Math.cos(h) * lane + Math.sin(h) * along,
    z: p.z - Math.sin(h) * lane + Math.cos(h) * along,
    y: p.y - CABIN.hang,
    u, stop, left, heading: h, doors, lane, along
  };
}

/** 世界座標 → 車廂局部（車廂只平移不轉向，跟 three 的 rotation.y = heading 同一套） */
export function toCabin(c: { x: number; z: number; heading: number }, p: Point): CabinPoint {
  const dx = p.x - c.x, dz = p.z - c.z, cos = Math.cos(c.heading), sin = Math.sin(c.heading);
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}
/** 車廂局部 → 世界座標 */
export function fromCabin(c: { x: number; z: number; heading: number }, l: CabinPoint): Point {
  const cos = Math.cos(c.heading), sin = Math.sin(c.heading);
  return { x: c.x + l.x * cos + l.z * sin, z: c.z - l.x * sin + l.z * cos };
}

const DOOR_LO = CABIN.door[0] + PLAYER_RADIUS, DOOR_HI = CABIN.door[1] - PLAYER_RADIUS;
/** 車廂裡站得到的地方：牆內（扣掉人的半徑）；門開到 DOOR_PASS 以上時門口那段可以往外走 */
export function inCabin(l: CabinPoint, open: boolean) {
  const R = PLAYER_RADIUS;
  if (l.z < CABIN.back + R || l.z > CABIN.front - R) return false;
  if (Math.abs(l.x) <= CABIN.inner - R) return true;
  return open && l.x > 0 && l.z >= DOOR_LO && l.z <= DOOR_HI;
}
/**
 * 車廂裡走一步（局部位移 d）：x、z 一起走不行就各自試（沿牆滑）；門沒開時被牆擋住，門開著走到門外 EXIT_X 就 out（下車）。
 * open：車廂停站而且車門開到 DOOR_PASS 以上。門在走到一半時關上：退回牆內。
 */
export function cabinStep(l: CabinPoint, d: CabinPoint, open: boolean): { l: CabinPoint; out: boolean } {
  let cur = inCabin(l, open) ? l : { x: Math.max(-(CABIN.inner - PLAYER_RADIUS), Math.min(CABIN.inner - PLAYER_RADIUS, l.x)), z: Math.max(CABIN.back + PLAYER_RADIUS, Math.min(CABIN.front - PLAYER_RADIUS, l.z)) };
  for (const n of [{ x: cur.x + d.x, z: cur.z + d.z }, { x: cur.x + d.x, z: cur.z }, { x: cur.x, z: cur.z + d.z }]) {
    if (inCabin(n, open)) { cur = n; break; }
    if (open && n.x > EXIT_X && n.z >= DOOR_LO && n.z <= DOOR_HI) return { l: n, out: true };
  }
  if (open && cur.x > CABIN.inner - PLAYER_RADIUS) cur = { x: cur.x, z: Math.max(DOOR_LO, Math.min(DOOR_HI, cur.z)) };
  return { l: cur, out: open && cur.x > EXIT_X };
}

/** 站座標：a 沿路線（往山頂）、b 往月台（side） */
export function stationLocal(g: Gondola, i: 0 | 1, p: Point) {
  const st = g.stops[i], dx = p.x - st.x, dz = p.z - st.z, cos = Math.cos(g.heading), sin = Math.sin(g.heading);
  return { a: dx * sin + dz * cos, b: dx * cos - dz * sin };
}
/** 在哪一站的軌道區（車廂進出、迴轉的範圍，人不能直接走進去）裡；都不在回 null */
export function fenceAt(g: Gondola, p: Point): 0 | 1 | null {
  for (const i of [0, 1] as const) {
    const { a, b } = stationLocal(g, i, p);
    if (Math.abs(a) <= FENCE_A && b >= FENCE_B0 && b <= FENCE_B1) return i;
  }
  return null;
}
/** 把軌道區裡的人推到最近的邊外（傳送、復活落在裡面時用） */
export function fenceOut(g: Gondola, i: 0 | 1, p: Point): Point {
  const { a, b } = stationLocal(g, i, p), st = g.stops[i], h = g.heading;
  const opts = [{ a, b: FENCE_B1 + 0.02, d: FENCE_B1 - b }, { a, b: FENCE_B0 - 0.02, d: b - FENCE_B0 }, { a: FENCE_A + 0.02, b, d: FENCE_A - a }, { a: -FENCE_A - 0.02, b, d: a + FENCE_A }];
  const o = opts.reduce((m, q) => (q.d < m.d ? q : m));
  return { x: st.x + o.b * Math.cos(h) + o.a * Math.sin(h), z: st.z - o.b * Math.sin(h) + o.a * Math.cos(h) };
}
/** 從月台走進停著、車門開著的車廂：p 落在哪台車廂的門口（局部座標）；不是回 null */
export function boardAt(g: Gondola, now: number, p: Point): { id: number; l: CabinPoint } | null {
  for (let id = 0; id < GONDOLA_CABINS; id++) {
    const c = cabinAt(g, now, id);
    if (c.stop === null || c.doors < DOOR_PASS) continue;
    const l = toCabin(c, p);
    if (l.x <= EXIT_X + 0.1 && l.x > CABIN.inner - PLAYER_RADIUS && l.z >= DOOR_LO && l.z <= DOOR_HI) return { id, l: { x: Math.min(l.x, EXIT_X), z: l.z } };
  }
  return null;
}
/** 按 F 上車站的位置（車廂局部座標）：車門正中間往內、車廂中線上（同捷運按 F 上車站到車門裡） */
export const BOARD_POINT: CabinPoint = { x: 0, z: (CABIN.door[0] + CABIN.door[1]) / 2 };
/** 停在第 i 站、車門開著（DOOR_PASS 以上）的車廂；沒有回 null */
export function openCabinAt(g: Gondola, now: number, i: 0 | 1) {
  for (let id = 0; id < GONDOLA_CABINS; id++) {
    const c = cabinAt(g, now, id);
    if (c.stop === i && c.doors >= DOOR_PASS) return id;
  }
  return null;
}

/** Choose a ride only when the start and destination are nearest to opposite exits. */
export function gondolaMapRoute(gondola: Gondola, origin: Point, destination: Point) {
  const closest = (point: Point): 0 | 1 => {
    const [a, b] = gondola.stops.map(({ exit }) => Math.hypot(exit.x - point.x, exit.z - point.z));
    return a! <= b! ? 0 : 1;
  };
  const from = closest(origin);
  const to = closest(destination);
  if (from === to) return null;
  const points = from === 0 ? gondola.poles : [...gondola.poles].reverse();
  return { from, to, points, start: gondola.stops[from].exit, end: gondola.stops[to].exit };
}
