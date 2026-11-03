import type { DriveInput, DriveState } from './drive';
import type { Point } from './walk';

// 警察（S56-2，純函式）：通緝時派警車追你，靠近了警察下車拿手槍追著打，你開車跑遠他們回車上再追。
// 由被通緝的那個人自己的分頁跑（使用者決定），場景負責碰撞、畫面與打擊。

export const CREW = 2; // 一台警車幾名警察
export const COP_HP = 100;
export const SPAWN_MIN = 30; // 新警車出現在離你多遠的路上（視線外）
export const SPAWN_MAX = 45;
export const RESPAWN_SECONDS = 4; // 警車被炸爛、警察被打光後多久補一台
export const DISMOUNT = 9; // 你在走路、警車開到這麼近就停車，警察下車
export const SLOW_DOWN = 16; // 開到這麼近開始煞車（才停得在 DISMOUNT 附近）
export const REMOUNT = 22; // 你開車跑到這麼遠，下了車的警察跑回車上
export const SHOOT_RANGE = 10; // 警察在這距離內停下來開槍
export const COP_RUN = 1.3; // 警察跑步速度（約時速 17 公里）
export const FIRE_EVERY = 1.1; // 每幾秒開一槍
export const SEE_RANGE = 28; // 警察看得到你的距離（還要沒被建築擋住，場景判斷）
export const BOARD_RANGE = 0.9; // 警察跑到車旁多近算上車
const STUCK_SECONDS = 0.8; // 踩著油門卻幾乎沒動多久算卡住
const REVERSE_SECONDS = 1.1; // 卡住後倒車多久

/** 幾顆星派幾台警車。 */
export const cruisersFor = (stars: number) => Math.max(0, Math.min(3, stars));

export interface Cruiser {
  id: number;
  state: DriveState;
  stuck: number; // 卡住了多久
  reverse: number; // 還要倒車多久
  burnt: boolean; // 被炸爛（不能開、裡面的人陣亡）
}

export type CopState = 'aboard' | 'run' | 'aim' | 'return' | 'down';

export interface Cop {
  id: number;
  car: number; // 哪台警車的
  x: number;
  z: number;
  heading: number;
  hp: number;
  state: CopState;
  t: number; // aim：距離下一槍幾秒；down：倒地多久了
}

const angleTo = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * 警車追人的油門與方向盤：朝目標轉（差越多轉越滿），目標在後面就倒車掉頭；
 * 卡住時倒車、方向盤反打一陣子；brake 為 true（目標在走路、快到了）時開到 SLOW_DOWN 內就收油門煞車。
 */
export function chaseInput(c: Cruiser, target: Point, brake: boolean): DriveInput {
  const s = c.state;
  const diff = wrap(angleTo(s, target) - s.heading);
  // drive 的 steer +1 是往左（車頭往 +x 偏、heading 變大）
  const steer = Math.max(-1, Math.min(1, diff * 2));
  if (c.reverse > 0) return { throttle: -1, steer: -steer };
  const dist = Math.hypot(target.x - s.x, target.z - s.z);
  // 快到了：太快就煞，還沒到 DISMOUNT 就慢慢靠過去，到了停下來（停了警察才下車）
  if (brake && dist < SLOW_DOWN) return { throttle: s.speed > 1.8 ? -1 : dist > DISMOUNT ? 1 : s.speed > 0.2 ? -1 : 0, steer };
  return { throttle: Math.abs(diff) > 2.4 && dist < 6 ? -1 : 1, steer };
}

type Seg = { x1: number; z1: number; x2: number; z2: number };

/**
 * 沿路網找路：從目標最近的路口往回算每個路口沿路到目標的距離（Dijkstra，路口就幾十個），
 * 起點挑 see 看得到的路口裡「直線過去＋沿路到目標」最短的，再順著往目標走，回傳要依序經過的路口（2 以內的跳過）。
 * 起點不能只挑最近的路口：剛開過一個路口、離它超過一點，最近的又變回它，車會在兩個路口間來回（瀏覽器實測抓到）。
 * 找不到（沒有路、看不到任何路口、不相連）回空陣列。
 */
export function roadPath(roads: Seg[], from: Point, to: Point, see: (a: Point, b: Point) => boolean = () => true): Point[] {
  const key = (x: number, z: number) => `${x},${z}`;
  const nodes = new Map<string, Point>();
  const adj = new Map<string, { k: string; d: number }[]>();
  for (const r of roads) {
    const a = key(r.x1, r.z1);
    const b = key(r.x2, r.z2);
    nodes.set(a, { x: r.x1, z: r.z1 });
    nodes.set(b, { x: r.x2, z: r.z2 });
    const d = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    adj.set(a, [...(adj.get(a) ?? []), { k: b, d }]);
    adj.set(b, [...(adj.get(b) ?? []), { k: a, d }]);
  }
  if (!nodes.size) return [];
  const near = (p: Point) => Math.hypot(p.x - to.x, p.z - to.z);
  const goal = [...nodes.entries()].reduce((best, e) => (near(e[1]) < near(best[1]) ? e : best))[0];
  // 每個路口沿路到 goal 多遠，next 是往 goal 的下一個路口
  const dist = new Map<string, number>([[goal, 0]]);
  const next = new Map<string, string>();
  const open = new Set([goal]);
  while (open.size) {
    const cur = [...open].reduce((a, b) => (dist.get(b)! < dist.get(a)! ? b : a));
    open.delete(cur);
    for (const { k, d } of adj.get(cur) ?? []) {
      const nd = dist.get(cur)! + d;
      if (nd < (dist.get(k) ?? Infinity)) {
        dist.set(k, nd);
        next.set(k, cur);
        open.add(k);
      }
    }
  }
  let start: string | null = null;
  let best = Infinity;
  for (const [k, p] of nodes) {
    const cost = Math.hypot(p.x - from.x, p.z - from.z) + (dist.get(k) ?? Infinity);
    if (cost < best && see(from, p)) [start, best] = [k, cost];
  }
  if (start === null) return [];
  const path: Point[] = [];
  for (let k: string | undefined = start; k !== undefined; k = next.get(k)) path.push(nodes.get(k)!);
  return path.filter((p, i) => i > 0 || Math.hypot(p.x - from.x, p.z - from.z) > 2);
}

/**
 * 下一個要開去的點：看得到目標就直接開過去；被擋住就沿路網（roadPath）開往路線上第一個路口。
 * shortcut: 路網只有城裡的路，在高架、郊區被追時照直線開
 */
export function waypoint(from: Point, target: Point, roads: Seg[], see: (a: Point, b: Point) => boolean): Point {
  // 只開到你最近那條路上離你最近的點：你站在路上就直接撞過來，站在人行道上就停在旁邊的路上（開上人行道會被路燈、樹卡住，瀏覽器實測抓到）
  const goal = onRoad(roads, target);
  if (see(from, goal)) return goal;
  return roadPath(roads, from, goal, see)[0] ?? goal;
}

/** p 在路網上最近的點（投影到最近的路段）；沒有路回 p。 */
export function onRoad(roads: Seg[], p: Point): Point {
  let best = p;
  let bestD = Infinity;
  for (const r of roads) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p.x - r.x1) * dx + (p.z - r.z1) * dz) / len2));
    const q = { x: r.x1 + dx * t, z: r.z1 + dz * t };
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < bestD) [best, bestD] = [q, d];
  }
  return best;
}

/** 卡住判斷：踩著油門、這一步幾乎沒動，累計超過 STUCK_SECONDS 就開始倒車。回傳新的 stuck／reverse。 */
export function updateStuck(c: Cruiser, input: DriveInput, moved: number, dt: number): Pick<Cruiser, 'stuck' | 'reverse'> {
  if (c.reverse > 0) return { stuck: 0, reverse: Math.max(0, c.reverse - dt) };
  const trying = input.throttle !== 0 && moved < 0.3 * dt;
  const stuck = trying ? c.stuck + dt : 0;
  return stuck > STUCK_SECONDS ? { stuck: 0, reverse: REVERSE_SECONDS } : { stuck, reverse: 0 };
}

/** 開槍打中的機率：越近越準（2 以內約八成五，10 約兩成五）。 */
export const hitChance = (dist: number) => Math.max(0.15, Math.min(0.85, 0.97 - dist * 0.072));

/**
 * 下了車的警察每格要做什麼：target 是你（null 是你不在、例如死了）、onFoot 你在不在走路、car 他那台警車的位置。
 * 回傳往哪個方向跑（單位向量，不跑是 null）與要不要開槍；狀態（aim、return、aboard）直接改在 cop 上。
 */
export function copThink(cop: Cop, target: Point | null, onFoot: boolean, car: Point, canSee: boolean, dt: number): { run: Point | null; fire: boolean } {
  if (cop.state === 'down' || cop.state === 'aboard') return { run: null, fire: false };
  const toCar = Math.hypot(car.x - cop.x, car.z - cop.z);
  const dist = target ? Math.hypot(target.x - cop.x, target.z - cop.z) : Infinity;
  // 你開車跑遠了（或不在了）：回車上
  if (!target || (!onFoot && dist > REMOUNT)) cop.state = 'return';
  else if (cop.state === 'return' && dist < REMOUNT * 0.6) cop.state = 'run';
  if (cop.state === 'return') {
    if (toCar < BOARD_RANGE) {
      cop.state = 'aboard';
      return { run: null, fire: false };
    }
    cop.heading = angleTo(cop, car);
    return { run: { x: (car.x - cop.x) / toCar, z: (car.z - cop.z) / toCar }, fire: false };
  }
  cop.heading = angleTo(cop, target!);
  if (dist <= SHOOT_RANGE && canSee) {
    if (cop.state !== 'aim') cop.t = FIRE_EVERY * 0.5; // 剛停下來先瞄一下
    cop.state = 'aim';
    cop.t -= dt;
    if (cop.t > 0) return { run: null, fire: false };
    cop.t = FIRE_EVERY;
    return { run: null, fire: true };
  }
  cop.state = 'run';
  return { run: { x: (target!.x - cop.x) / dist, z: (target!.z - cop.z) / dist }, fire: false };
}

/** 警察下車：站在車的兩側（左右各一）。 */
export function dismount(cops: Cop[], car: Cruiser) {
  const s = car.state;
  const left = { x: Math.cos(s.heading), z: -Math.sin(s.heading) };
  let side = 1;
  for (const c of cops) {
    if (c.car !== car.id || c.state !== 'aboard') continue;
    Object.assign(c, { x: s.x + left.x * 0.6 * side, z: s.z + left.z * 0.6 * side, heading: s.heading, state: 'run' as const, t: 0 });
    side = -side;
  }
}

/** 新警車出現的位置：候選點（路口、路上）裡離你 SPAWN_MIN～SPAWN_MAX 的隨機一個，都沒有就挑最遠的。 */
export function spawnSpot(candidates: Point[], player: Point, rand: () => number): Point | null {
  if (!candidates.length) return null;
  const d = (p: Point) => Math.hypot(p.x - player.x, p.z - player.z);
  const ok = candidates.filter((p) => d(p) >= SPAWN_MIN && d(p) <= SPAWN_MAX);
  if (ok.length) return ok[Math.floor(rand() * ok.length)]!;
  return candidates.reduce((a, b) => (d(b) > d(a) ? b : a));
}

// ---- 多人同步（S56-4）：被通緝的人把他的警察放進狀態的 po，別人照著畫（只有畫面，不碰撞、不打人） ----

const COP_POSES = ['run', 'aim', 'down'] as const;
export type CopPose = (typeof COP_POSES)[number];
export interface PoliceView {
  cars: { x: number; z: number; heading: number; burnt: boolean }[];
  cops: { x: number; z: number; heading: number; pose: CopPose }[];
  heli: { x: number; y: number; z: number; heading: number; wreck: boolean } | null;
}
export interface PoliceWire {
  c: [number, number, number, 0 | 1][];
  p: [number, number, number, number][];
  h?: [number, number, number, number, 0 | 1];
}
const MAX_WIRE_CARS = 6; // 3 台在追、3 台爛車還沒收
const MAX_WIRE_COPS = 12;
const MAX_COORD = 10000;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function packPolice(cars: Cruiser[], cops: Cop[], heli: { x: number; y: number; z: number; heading: number; wreck: number | null } | null): PoliceWire {
  // 超過上限就截（還在追的、站著的排前面）：爛車、倒地的人留一陣子才收，3 星打得兇時會超過，超過的話別人整包不收、警察全不見（審查抓到）
  const w: PoliceWire = {
    c: [...cars].sort((a, b) => Number(a.burnt) - Number(b.burnt)).slice(0, MAX_WIRE_CARS).map((c) => [r2(c.state.x), r2(c.state.z), r2(c.state.heading), c.burnt ? 1 : 0]),
    p: cops
      .filter((c) => c.state !== 'aboard')
      .sort((a, b) => Number(a.state === 'down') - Number(b.state === 'down'))
      .slice(0, MAX_WIRE_COPS)
      .map((c) => [r2(c.x), r2(c.z), r2(c.heading), c.state === 'down' ? 2 : c.state === 'aim' ? 1 : 0])
  };
  if (heli) w.h = [r2(heli.x), r2(heli.y), r2(heli.z), r2(heli.heading), heli.wreck === null ? 0 : 1];
  return w;
}

/** 別人送的 po（不可信）：數字都要是有限數、在範圍內，數量有上限；壞掉整包 null。 */
export function parsePolice(data: unknown): PoliceView | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as { c?: unknown; p?: unknown; h?: unknown };
  const ok = (a: unknown, len: number): a is number[] => Array.isArray(a) && a.length === len && a.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < MAX_COORD);
  if (!Array.isArray(d.c) || !Array.isArray(d.p) || d.c.length > MAX_WIRE_CARS || d.p.length > MAX_WIRE_COPS) return null;
  if (!d.c.every((x) => ok(x, 4)) || !d.p.every((x) => ok(x, 4))) return null;
  if (d.h !== undefined && !ok(d.h, 5)) return null;
  const h = d.h as number[] | undefined;
  return {
    cars: (d.c as number[][]).map(([x, z, heading, b]) => ({ x: x!, z: z!, heading: heading!, burnt: b === 1 })),
    cops: (d.p as number[][]).map(([x, z, heading, p]) => ({ x: x!, z: z!, heading: heading!, pose: COP_POSES[p === 2 ? 2 : p === 1 ? 1 : 0] })),
    heli: h ? { x: h[0]!, y: h[1]!, z: h[2]!, heading: h[3]!, wreck: h[4] === 1 } : null
  };
}
