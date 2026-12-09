import { WEAPONS, type Weapon } from './combat';
import { CAR, type DriveInput, type DriveState, type Handling, BRAKE } from './drive';
import type { Point } from './walk';
import { packJets, parseJets, type JetView, type JetWire, type PoliceJet } from './policeJets';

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
// 頂著車流的車超過 JAM_SECONDS 就有 GHOST_SECONDS 可以穿過車流（撞開只推得動幾公分，被撞的車停在原地變成牆，瀏覽器實測整排卡在路口）
export const JAM_SECONDS = 0.5; // 比 STUCK_SECONDS 短：先穿過去，不要先倒車
export const GHOST_SECONDS = 2;
export const PATROLS = 2; // 城裡固定幾台警車（使用者決定：不管有沒有通緝都這幾台，比較不吃效能）
/** 幾顆星要幾台警車追：1 星 1 台、2 星以上 PATROLS 台（3 星另外加直升機）。 */
// 警車比你快（使用者要求追得上）：極速約時速 130（汽車 100、摩托車 110）、起步快一些
export const POLICE_CAR: Handling = { ...CAR, top: 9.6 }; // 警車跟玩家同一套加速（2026-11-06 使用者要求：0 到 120 約 1 秒、之後一直加速越快越慢，沒有極速）；top 只是爆胎上限的基準

export const cruisersFor = (stars: number) => Math.max(0, Math.min(PATROLS, stars));

export interface Cruiser {
  id: number;
  state: DriveState;
  stuck: number; // 卡住了多久
  reverse: number; // 還要倒車多久
  burnt: boolean; // 被炸爛（不能開、裡面的人陣亡）
  jam?: number; // 頂著車流的車多久了
  ghost?: number; // 還有幾秒可以穿過車流的車（鳴笛讓路）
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
  elite?: boolean; // 浮空運兵艇放下來的高級武裝警察（car 是 ELITE_CAR）
  drop?: number; // 還在往下降：離地多高
}

// 高級武裝警察（2026-12-02 使用者：賽博龐克城市的直升機改成浮空載具，不發火箭、直接放四個高級武裝警察從天而降）
export const ELITE_CAR = -1; // 不屬於任何警車（車爛了一樣一直徒步追）
export const ELITE_CREW = 4;
export const ELITE_HP = COP_HP * 3;
export const DROP_SPEED = 3; // 每秒降多少

/** 運兵艇在 (x, z) 離地 drop 放下一隊：四個人排成方陣，編號從 id 起 */
export function eliteSquad(id: number, x: number, z: number, drop: number): Cop[] {
  return Array.from({ length: ELITE_CREW }, (_, i) => ({ id: id + i, car: ELITE_CAR, x: x + (i % 2 ? 0.5 : -0.5), z: z + (i < 2 ? 0.5 : -0.5), heading: 0, hp: ELITE_HP, state: 'run' as const, t: 0, elite: true, drop }));
}

/** 往下降一格，回傳這格是不是剛落地 */
export function stepDrop(cop: Cop, dt: number): boolean {
  if (!cop.drop) return false;
  cop.drop = Math.max(0, cop.drop - DROP_SPEED * dt);
  return cop.drop === 0;
}

const angleTo = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * 警車追人的油門與方向盤：朝目標轉（差越多轉越滿），目標在後面就倒車掉頭；
 * 卡住時倒車、方向盤反打一陣子；brake 為 true（目標在走路、快到了）時開到 SLOW_DOWN 內就收油門煞車。
 */
export function chaseInput(c: Cruiser, target: Point, brake: boolean, corner = false): DriveInput {
  const s = c.state;
  const diff = wrap(angleTo(s, target) - s.heading);
  // drive 的 steer +1 是往左（車頭往 +x 偏、heading 變大）
  const steer = Math.max(-1, Math.min(1, diff * 2));
  if (c.reverse > 0) return { throttle: -1, steer: -steer };
  const dist = Math.hypot(target.x - s.x, target.z - s.z);
  // 快到了：太快就煞，還沒到 DISMOUNT 就慢慢靠過去，到了停下來（停了警察才下車）
  if (brake && dist < SLOW_DOWN) return { throttle: s.speed > 1.8 ? -1 : dist > DISMOUNT ? 1 : s.speed > 0.2 ? -1 : 0, steer };
  if (Math.abs(diff) > 2.4 && dist < 6) return { throttle: -1, steer };
  // corner：快到路口了（呼叫的人照離路口 CORNER_RANGE 內判斷）：進路口前先減到 CORNER_SPEED，不然轉彎甩出去撞上路口轉角的紅綠燈桿（模擬抓到）
  if (corner && s.speed > CORNER_SPEED) return { throttle: -1, steer };
  // 要大轉彎時先減速：全速轉彎半徑約 6，路口轉彎會甩出去撞紅綠燈桿、路燈，離路點太近會一直繞圈（模擬抓到）
  return { throttle: Math.abs(diff) > TURN_SLOW && s.speed > TURN_SPEED ? -1 : 1, steer };
}

const TURN_SLOW = 0.5; // 車頭跟要去的方向差超過這麼多（弧度）
const TURN_SPEED = 3; // 就減速到這個速度以下
export const CORNER_RANGE = 5; // 離路口這麼近（再加上從現在車速煞到 CORNER_SPEED 要的距離，見 cornerRange）
const CORNER_SPEED = 4; // 就減到這個速度以下
/** 離路口多近要開始減速：CORNER_RANGE 加煞車距離（2026-11-06 起警車沒有極速，開很快時 5 單位煞不住、衝過路口）。 */
export const cornerRange = (speed: number) => CORNER_RANGE + Math.max(0, speed * speed - CORNER_SPEED * CORNER_SPEED) / (2 * BRAKE);
const LANE_AHEAD = 1.2; // 靠右開時瞄車道上多前面（2 太遠：轉出路口後要 3 單位才併進車道，路口後 4 單位的橫貫線橋墩照樣撞上，瀏覽器實測）

type Seg = { x1: number; z1: number; x2: number; z2: number };

const ARRIVE = 2; // 離路口這麼近算到了，改開往下一個

/** p 投影到最近那段路：哪一段、投影點。 */
function nearestSeg(roads: Seg[], p: Point): { r: Seg; q: Point } | null {
  let best: { r: Seg; q: Point } | null = null;
  let bestD = Infinity;
  for (const r of roads) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const t = Math.max(0, Math.min(1, ((p.x - r.x1) * dx + (p.z - r.z1) * dz) / (dx * dx + dz * dz || 1)));
    const q = { x: r.x1 + dx * t, z: r.z1 + dz * t };
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < bestD) [best, bestD] = [{ r, q }, d];
  }
  return best;
}

/** p 在路網上最近的點；沒有路回 p。 */
export const onRoad = (roads: Seg[], p: Point): Point => nearestSeg(roads, p)?.q ?? p;

/**
 * 下一個要開去的點（final：是最後那個點、不是路口；along：要沿著哪段路開過去，那段的起點，給 laneAim 靠右用），一律沿路開（S56；原本看得到你、看得到路口就直線開，視線只看建築，
 * 整台切過街區被樹、路燈、花台卡住，線上大城市警車一直到不了）：
 * 目標是你最近那條路上離你最近的點（站在人行道上就停在旁邊的路上）；警車跟它在同一段路上就直接開過去，
 * 不然從目標那段的兩頭往回 Dijkstra（路口就幾十個），挑警車這段兩頭裡「到那頭＋沿路到目標」最短的那頭開過去，
 * 已經到了（ARRIVE 內，或是上次回傳的 passed）就開往它的下一個路口，呼叫的人把回傳的 passed 記著下次帶進來。開過路口後往回那頭一定比較遠，不會在兩個路口間來回。
 * shortcut: 路網只有城裡的路，在高架、郊區被追時開到城裡離你最近的路上
 */
export function waypoint(from: Point, target: Point, roads: Seg[], passed: Point | null = null): { p: Point; final: boolean; along?: Point; passed?: Point } {
  const g = nearestSeg(roads, target);
  const c = nearestSeg(roads, from);
  const end = { p: g?.q ?? target, final: true };
  if (!g || !c || g.r === c.r) return end;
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
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.z - q.z);
  // 目標那段的兩頭是起點（沒有 next：到了就直接開去目標）
  const dist = new Map<string, number>([
    [key(g.r.x1, g.r.z1), far({ x: g.r.x1, z: g.r.z1 }, g.q)],
    [key(g.r.x2, g.r.z2), far({ x: g.r.x2, z: g.r.z2 }, g.q)]
  ]);
  const next = new Map<string, string>();
  const open = new Set(dist.keys());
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
  let best: string | null = null;
  let cost = Infinity;
  for (const k of [key(c.r.x1, c.r.z1), key(c.r.x2, c.r.z2)]) {
    const v = far(from, nodes.get(k)!) + (dist.get(k) ?? Infinity);
    if (v < cost) [best, cost] = [k, v];
  }
  if (best === null || cost === Infinity) return end; // 不相連
  const bestP = nodes.get(best)!;
  // 到過的路口不再回頭找它（靠右開的車離路口中心本來就差 0.75，轉彎時一下進 ARRIVE 一下出去，目標來回換、車原地前後抖，瀏覽器實測抓到）
  if (far(from, bestP) > ARRIVE && !(passed && far(passed, bestP) < 1e-6)) {
    const other = key(c.r.x1, c.r.z1) === best ? { x: c.r.x2, z: c.r.z2 } : { x: c.r.x1, z: c.r.z1 };
    return { p: bestP, final: false, along: other };
  }
  const n = next.get(best);
  return n === undefined ? { ...end, passed: bestP } : { p: nodes.get(n)!, final: false, along: bestP, passed: bestP };
}

/**
 * 沿 along→p 這段路靠右開要瞄哪：車投影到往右偏 LANE_OFFSET 的那條線上、再往前 LANE_AHEAD（不超過終點）。
 * 原本照「車到路點」的方向偏，車本來就在那條線上，等於沒偏，轉出路口後沿路中心線撞上橫貫線立在分隔島下的橋墩（瀏覽器實測卡住）。
 */
export function laneAim(car: Point, p: Point, along: Point, offset: number): Point {
  const len = Math.hypot(p.x - along.x, p.z - along.z) || 1;
  const dx = (p.x - along.x) / len;
  const dz = (p.z - along.z) / len;
  // 右手邊是 (−dz, dx)（同車流的車道）
  const ox = along.x - dz * offset;
  const oz = along.z + dx * offset;
  const t = Math.min(len, (car.x - ox) * dx + (car.z - oz) * dz + LANE_AHEAD);
  return { x: ox + dx * t, z: oz + dz * t };
}

/**
 * 從 a 到 b 這條線（兩側各留 pad）有沒有碰到任何方框：警車看得到這條路是空的就直接開過去（S56，使用者要求追捕時跟玩家一樣能離開路面）。
 * 每個方框長大 pad 後用 slab 法判斷線段有沒有穿過。
 */
export function lineClear(a: Point, b: Point, boxes: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[], pad: number): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const [lx, hx, lz, hz] = [Math.min(a.x, b.x) - pad, Math.max(a.x, b.x) + pad, Math.min(a.z, b.z) - pad, Math.max(a.z, b.z) + pad];
  for (const box of boxes) {
    if (box.maxX < lx || box.minX > hx || box.maxZ < lz || box.minZ > hz) continue;
    let t0 = 0;
    let t1 = 1;
    for (const [o, d, lo, hi] of [[a.x, dx, box.minX - pad, box.maxX + pad], [a.z, dz, box.minZ - pad, box.maxZ + pad]] as const) {
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) t0 = 2;
        continue;
      }
      const u = (lo - o) / d;
      const v = (hi - o) / d;
      t0 = Math.max(t0, Math.min(u, v));
      t1 = Math.min(t1, Math.max(u, v));
    }
    if (t0 <= t1) return false;
  }
  return true;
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
export function copThink(cop: Cop, target: Point | null, onFoot: boolean, car: Point, canSee: boolean, dt: number, interval = FIRE_EVERY): { run: Point | null; fire: boolean } {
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
    if (cop.state !== 'aim') cop.t = interval * 0.5; // 剛停下來先瞄一下
    cop.state = 'aim';
    cop.t -= dt;
    if (cop.t > 0) return { run: null, fire: false };
    cop.t = interval;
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

/** 新警車出現的位置：候選點（路口、路上）裡離你 SPAWN_MIN～SPAWN_MAX 的隨機一個，都沒有就挑最接近這個範圍的（小城市全太近挑最遠；你在高架、郊區全太遠挑最近，原本挑最遠會從城市另一頭開過來）。 */
export function spawnSpot(candidates: Point[], player: Point, rand: () => number): Point | null {
  if (!candidates.length) return null;
  const d = (p: Point) => Math.hypot(p.x - player.x, p.z - player.z);
  const ok = candidates.filter((p) => d(p) >= SPAWN_MIN && d(p) <= SPAWN_MAX);
  if (ok.length) return ok[Math.floor(rand() * ok.length)]!;
  const off = (p: Point) => Math.max(SPAWN_MIN - d(p), d(p) - SPAWN_MAX);
  return candidates.reduce((a, b) => (off(b) < off(a) ? b : a));
}

// ---- 多人同步（S56-4）：被通緝的人把他的警察放進狀態的 po，別人照著畫；警車擋別人、別人打得到（2026-11-03，打中送 ph 給他） ----

const COP_POSES = ['run', 'aim', 'down'] as const;
export type CopPose = (typeof COP_POSES)[number];
export interface PoliceView {
  cars: { id: number; x: number; z: number; heading: number; burnt: boolean }[]; // id：舊版沒送是 -1（打不到）
  cops: { id: number; x: number; z: number; heading: number; pose: CopPose; drop?: number }[]; // drop：還在往下降的離地高度（高級武裝警察）
  heli: { x: number; y: number; z: number; heading: number; wreck: boolean } | null;
  jets: JetView[]; // S179 警方戰鬥機
}
export interface PoliceWire {
  c: [number, number, number, 0 | 1, number][];
  p: ([number, number, number, number, number] | [number, number, number, number, number, number])[]; // 第 6 個是往下降的高度，只有降落中才送
  h?: [number, number, number, number, 0 | 1];
  j?: JetWire[]; // S179，見 policeJets.ts
}
const MAX_WIRE_CARS = 6; // 3 台在追、3 台爛車還沒收
const MAX_WIRE_COPS = 12;
const MAX_COORD = 10000;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function packPolice(cars: Cruiser[], cops: Cop[], heli: { x: number; y: number; z: number; heading: number; wreck: number | null } | null, jets: PoliceJet[] = []): PoliceWire {
  // 超過上限就截（還在追的、站著的排前面）：爛車、倒地的人留一陣子才收，3 星打得兇時會超過，超過的話別人整包不收、警察全不見（審查抓到）
  const w: PoliceWire = {
    c: [...cars].sort((a, b) => Number(a.burnt) - Number(b.burnt)).slice(0, MAX_WIRE_CARS).map((c) => [r2(c.state.x), r2(c.state.z), r2(c.state.heading), c.burnt ? 1 : 0, c.id]),
    p: cops
      .filter((c) => c.state !== 'aboard')
      .sort((a, b) => Number(a.state === 'down') - Number(b.state === 'down'))
      .slice(0, MAX_WIRE_COPS)
      .map((c): PoliceWire['p'][number] => {
        const row = [r2(c.x), r2(c.z), r2(c.heading), c.state === 'down' ? 2 : c.state === 'aim' ? 1 : 0, c.id] as const;
        return c.drop ? [...row, r2(c.drop)] : [...row];
      })
  };
  if (heli) w.h = [r2(heli.x), r2(heli.y), r2(heli.z), r2(heli.heading), heli.wreck === null ? 0 : 1];
  if (jets.length) w.j = packJets(jets);
  return w;
}

/** 別人送的 po（不可信）：數字都要是有限數、在範圍內，數量有上限；壞掉整包 null。 */
export function parsePolice(data: unknown): PoliceView | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as { c?: unknown; p?: unknown; h?: unknown; j?: unknown };
  const ok = (a: unknown, len: number): a is number[] => Array.isArray(a) && a.length === len && a.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < MAX_COORD);
  if (!Array.isArray(d.c) || !Array.isArray(d.p) || d.c.length > MAX_WIRE_CARS || d.p.length > MAX_WIRE_COPS) return null;
  const row = (x: unknown) => ok(x, 4) || ok(x, 5); // 第 5 個是編號（2026-11-03 加，舊版沒有）
  if (!d.c.every(row) || !d.p.every((x) => row(x) || ok(x, 6))) return null;
  if (d.h !== undefined && !ok(d.h, 5)) return null;
  const jets = parseJets(d.j);
  if (!jets) return null;
  const h = d.h as number[] | undefined;
  return {
    cars: (d.c as number[][]).map(([x, z, heading, b, id]) => ({ id: id ?? -1, x: x!, z: z!, heading: heading!, burnt: b === 1 })),
    cops: (d.p as number[][]).map(([x, z, heading, p, id, drop]) => ({ id: id ?? -1, x: x!, z: z!, heading: heading!, pose: COP_POSES[p === 2 ? 2 : p === 1 ? 1 : 0], drop: Math.max(0, Math.min(60, drop ?? 0)) })),
    heli: h ? { x: h[0]!, y: h[1]!, z: h[2]!, heading: h[3]!, wreck: h[4] === 1 } : null,
    jets
  };
}

// 打到別人的警察（2026-11-03 使用者要求別人可以幫忙打）：送給警察的主人（那個被通緝的人），由他扣血、炸車、擊落；
// w 是 'car' 時是開車撞倒
export interface PoliceHit {
  to: number; // 警察的主人（連線編號）
  k: 'cop' | 'car' | 'heli' | 'army' | 'jet';
  i: number; // 警察、警車的編號（直升機只有一架，0）；army 是變身時軍隊的單位編號（2026-11-12 打下電腦開的戰鬥機，to 是變身的人）；jet 是警方戰鬥機的編號（S179）
  w: Weapon | 'car';
}
const MAX_POLICE_HITS = 8;
const HIT_KINDS = ['cop', 'car', 'heli', 'army', 'jet'] as const;

/** 別人送來的 ph（不可信）：只留打給 me 的、格式對的。 */
export function parsePoliceHits(data: unknown, me: number): Omit<PoliceHit, 'to'>[] {
  const list = (data as { ph?: unknown } | null)?.ph;
  if (!Array.isArray(list)) return [];
  const out: Omit<PoliceHit, 'to'>[] = [];
  for (const h of list.slice(0, MAX_POLICE_HITS)) {
    const { to, k, i, w } = (h ?? {}) as Record<string, unknown>;
    const weapon = w === 'car' || (typeof w === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, w));
    if (to === me && HIT_KINDS.includes(k as PoliceHit['k']) && Number.isInteger(i) && weapon) out.push({ k: k as PoliceHit['k'], i: i as number, w: w as PoliceHit['w'] });
  }
  return out;
}
