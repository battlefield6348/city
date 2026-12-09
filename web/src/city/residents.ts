import { AVATARS } from './avatars';
import type { CityLayout } from './layout';
import { type Box, moveWithin, type Point } from './walk';

// 城市居民（S53，純函式，不碰 Three.js）：平常沿出生街區的人行道繞圈走，附近有武力動作就往遠離的方向跑，
// 跑完回到最近的人行道；被打倒後倒地一陣子消失，主機再補一個。多人時由主機跑、跟車流一起廣播（packResidents）。

export const RESIDENT_MODELS = AVATARS.length; // 模型種類＝玩家能選的角色（使用者 2026-11-02 要求跟玩家同一套），場景照 AVATARS 的順序載入
export const RES_INSET = 0.45; // 走的那一圈離街區邊緣多遠：路燈在 0.25、樹在約 1.05，走在中間不會穿過去
export const RES_WALK = 0.3; // 走路速度（約時速 4 公里）
export const RES_RUN = 1.4; // 逃跑速度（約時速 19 公里）
export const RES_RADIUS = 0.15;
export const FLEE_SECONDS = 8;
export const DOWN_SECONDS = 10; // 倒地多久後消失
export const RESPAWN_SECONDS = 20; // 消失後多久補一個（只有主機補）
export const SPAWN_AWAY = 10; // 補人時離玩家至少多遠
export const MAX_RESIDENTS = 30;
const MIN_RESIDENTS = 8;
const PER_BUILDINGS = 3;
const PAUSE_CHANCE = 0.3; // 走到轉角停一下的機率
const TURN_CHANCE = 0.15; // 走到轉角回頭的機率
const PAUSE_MIN = 1;
const PAUSE_MAX = 3;

/** 嚇人的事件：在 (x, z)，半徑 r 內的居民會逃。 */
export interface Threat extends Point {
  r: number;
}
// 各種武力動作嚇到的範圍（設計文件 S53）
export const SCARE = { shot: 12, blast: 20, melee: 4, down: 8, crash: 6 } as const;

export const RESIDENT_STATES = ['walk', 'idle', 'flee', 'back', 'down'] as const;
export type ResidentState = (typeof RESIDENT_STATES)[number];

export interface Resident {
  id: number;
  model: number;
  loop: number; // 走哪個街區那一圈（layout.districts 的索引）
  s: number; // 沿那一圈走到哪（從左上角順時針算的距離）
  dir: 1 | -1;
  x: number;
  z: number;
  heading: number; // 0 朝 +z，同車與角色
  state: ResidentState;
  t: number; // 這個狀態還剩幾秒（walk、back 沒用到）
  fx: number; // 逃跑的方向（單位向量）
  fz: number;
}

interface Loop {
  x0: number;
  z0: number;
  w: number;
  d: number;
  len: number;
}

export interface Residents {
  list: Resident[];
  loops: Loop[];
  nextId: number;
  seed: number;
  target: number; // 該有幾個人（residentCount）
  respawn: number[]; // 主機還要補幾個、各自還剩幾秒
}

function rng(r: Residents) {
  r.seed = (r.seed * 1664525 + 1013904223) >>> 0;
  return r.seed / 2 ** 32;
}

function loopsOf(layout: CityLayout): Loop[] {
  return layout.districts.map((d) => {
    const w = Math.max(d.width - 2 * RES_INSET, 0.1);
    const dd = Math.max(d.depth - 2 * RES_INSET, 0.1);
    return { x0: d.x + RES_INSET, z0: d.z + RES_INSET, w, d: dd, len: 2 * (w + dd) };
  });
}

/** 那一圈上 s 的位置、第幾邊（0 上 1 右 2 下 3 左，順時針），以及往 dir 走時面對的方向。 */
export function onLoop(l: Loop, s: number, dir: 1 | -1): { x: number; z: number; side: number; heading: number } {
  const t = ((s % l.len) + l.len) % l.len;
  let x: number, z: number, side: number, dx: number, dz: number;
  if (t < l.w) [x, z, side, dx, dz] = [l.x0 + t, l.z0, 0, 1, 0];
  else if (t < l.w + l.d) [x, z, side, dx, dz] = [l.x0 + l.w, l.z0 + t - l.w, 1, 0, 1];
  else if (t < 2 * l.w + l.d) [x, z, side, dx, dz] = [l.x0 + l.w - (t - l.w - l.d), l.z0 + l.d, 2, -1, 0];
  else [x, z, side, dx, dz] = [l.x0, l.z0 + l.d - (t - 2 * l.w - l.d), 3, 0, -1];
  return { x, z, side, heading: Math.atan2(dx * dir, dz * dir) };
}

/** 離 p 最近的那一圈與位置（回到人行道、補人用）。 */
export function nearestOnLoops(loops: Loop[], p: Point): { loop: number; s: number; x: number; z: number } {
  let best = { loop: 0, s: 0, x: p.x, z: p.z };
  let bestD = Infinity;
  loops.forEach((l, i) => {
    const x = Math.min(Math.max(p.x, l.x0), l.x0 + l.w);
    const z = Math.min(Math.max(p.z, l.z0), l.z0 + l.d);
    // 在那一圈裡面就貼到最近的邊
    const sides = [
      { s: x - l.x0, x, z: l.z0, d: z - l.z0 },
      { s: l.w + (z - l.z0), x: l.x0 + l.w, z, d: l.x0 + l.w - x },
      { s: l.w + l.d + (l.x0 + l.w - x), x, z: l.z0 + l.d, d: l.z0 + l.d - z },
      { s: 2 * l.w + l.d + (l.z0 + l.d - z), x: l.x0, z, d: x - l.x0 }
    ].sort((a, b) => a.d - b.d);
    const q = sides[0]!;
    const dist = Math.hypot(q.x - p.x, q.z - p.z);
    if (dist < bestD) [bestD, best] = [dist, { loop: i, s: q.s, x: q.x, z: q.z }];
  });
  return best;
}

export function residentCount(layout: CityLayout) {
  return Math.min(MAX_RESIDENTS, Math.max(MIN_RESIDENTS, Math.round(layout.buildings.length / PER_BUILDINGS)));
}

function spawn(r: Residents, model: number, players: Point[]): Resident | null {
  if (!r.loops.length) return null;
  // 照各圈長度挑（大街區人多），離玩家太近就重挑幾次
  const total = r.loops.reduce((a, l) => a + l.len, 0);
  let pick = { loop: 0, s: 0 };
  for (let tries = 0; tries < 8; tries++) {
    let u = rng(r) * total;
    const loop = Math.max(0, r.loops.findIndex((l) => (u -= l.len) < 0));
    pick = { loop, s: rng(r) * r.loops[loop]!.len };
    const at = onLoop(r.loops[loop]!, pick.s, 1);
    if (players.every((p) => Math.hypot(p.x - at.x, p.z - at.z) >= SPAWN_AWAY)) break;
  }
  const dir: 1 | -1 = rng(r) < 0.5 ? 1 : -1;
  const at = onLoop(r.loops[pick.loop]!, pick.s, dir);
  return { id: r.nextId++, model, loop: pick.loop, s: pick.s, dir, x: at.x, z: at.z, heading: at.heading, state: 'walk', t: 0, fx: 0, fz: 0 };
}

/** 依佈局建居民（模型輪流）；同種子同結果。 */
export function createResidents(layout: CityLayout, seed: number, players: Point[] = []): Residents {
  const r: Residents = { list: [], loops: loopsOf(layout), nextId: 1, seed, target: residentCount(layout), respawn: [] };
  for (let i = 0; i < r.target; i++) {
    const p = spawn(r, i % RESIDENT_MODELS, players);
    if (p) r.list.push(p);
  }
  return r;
}

/** 路網或街區變了重建時：人留在原地，改成走回最近的人行道（編號、模型不變）。 */
export function relayoutResidents(r: Residents, layout: CityLayout): Residents {
  const loops = loopsOf(layout);
  const list = r.list.map((p) => (p.state === 'walk' || p.state === 'idle' ? { ...p, state: 'back' as const } : { ...p }));
  for (const p of list) if (p.loop >= loops.length) p.loop = 0;
  return { ...r, loops, list, target: residentCount(layout) };
}

/** 範圍內還站著的居民開始逃（往遠離事件的方向）；回傳嚇到幾個。 */
export function scare(r: Residents, threats: Threat[]): number {
  let n = 0;
  for (const p of r.list) {
    if (p.state === 'down') continue;
    for (const th of threats) {
      const dx = p.x - th.x;
      const dz = p.z - th.z;
      const d = Math.hypot(dx, dz);
      if (d > th.r) continue;
      // 正好在事件上就照現在面對的方向跑
      const [fx, fz] = d > 1e-6 ? [dx / d, dz / d] : [Math.sin(p.heading), Math.cos(p.heading)];
      Object.assign(p, { state: 'flee', t: FLEE_SECONDS, fx, fz, heading: Math.atan2(fx, fz) });
      n++;
      break;
    }
  }
  return n;
}

/** 打倒一個居民；回傳附近該被嚇到的事件（倒地本身也嚇人），已經倒了或找不到回 null。 */
export function knockDown(r: Residents, id: number): Threat | null {
  const p = r.list.find((q) => q.id === id);
  if (!p || p.state === 'down') return null;
  Object.assign(p, { state: 'down', t: DOWN_SECONDS });
  return { x: p.x, z: p.z, r: SCARE.down };
}

/**
 * 每格：走路沿圈走（轉角有時停、有時回頭）、逃跑往 (fx, fz) 跑（建築擋住沿牆滑）、跑完走回最近的人行道、倒地倒數。
 * host 才會移除倒完的與補人（不是主機等主機的那包）。boxes 是擋人的方框（已加半徑），bounds 是能走的範圍。
 */
export function stepResidents(r: Residents, dt: number, boxes: readonly Box[], bounds: Box, host: boolean, players: Point[] = []) {
  for (const p of r.list) {
    const loop = r.loops[p.loop];
    if (p.state === 'down') {
      p.t -= dt;
      continue;
    }
    if (p.state === 'idle') {
      p.t -= dt;
      if (p.t <= 0) p.state = 'walk';
      continue;
    }
    if (p.state === 'flee') {
      const to = moveWithin(p, p.fx * RES_RUN * dt, p.fz * RES_RUN * dt, boxes, bounds);
      // 被擋住（沿牆也走不動）就轉 90 度換個方向跑
      if (Math.hypot(to.x - p.x, to.z - p.z) < RES_RUN * dt * 0.2) [p.fx, p.fz] = [-p.fz, p.fx];
      Object.assign(p, to, { heading: Math.atan2(p.fx, p.fz) });
      p.t -= dt;
      if (p.t <= 0) p.state = 'back';
      continue;
    }
    if (p.state === 'back' || !loop) {
      const near = nearestOnLoops(r.loops, p);
      const dx = near.x - p.x;
      const dz = near.z - p.z;
      const d = Math.hypot(dx, dz);
      const step = RES_WALK * dt;
      if (d <= step) {
        Object.assign(p, { x: near.x, z: near.z, loop: near.loop, s: near.s, state: 'walk' });
        continue;
      }
      let to = moveWithin(p, (dx / d) * step, (dz / d) * step, boxes, bounds);
      // 被建築擋住（直直走不過去）就往旁邊繞
      if (Math.hypot(to.x - p.x, to.z - p.z) < step * 0.2) to = moveWithin(p, (-dz / d) * step, (dx / d) * step, boxes, bounds);
      const [mx, mz] = [to.x - p.x, to.z - p.z];
      Object.assign(p, to, { heading: mx || mz ? Math.atan2(mx, mz) : Math.atan2(dx, dz) });
      continue;
    }
    // walk：走過轉角時決定要不要停、要不要回頭
    const before = onLoop(loop, p.s, p.dir).side;
    p.s = (((p.s + p.dir * RES_WALK * dt) % loop.len) + loop.len) % loop.len;
    const at = onLoop(loop, p.s, p.dir);
    if (at.side !== before) {
      const u = rng(r);
      if (u < TURN_CHANCE) p.dir = p.dir === 1 ? -1 : 1;
      else if (u < TURN_CHANCE + PAUSE_CHANCE) Object.assign(p, { state: 'idle', t: PAUSE_MIN + rng(r) * (PAUSE_MAX - PAUSE_MIN) });
    }
    Object.assign(p, { x: at.x, z: at.z, heading: onLoop(loop, p.s, p.dir).heading });
  }
  if (!host) return;
  // 倒完的移掉；人數不夠就排補人（剛接手的主機不知道前一個主機排了什麼，照差幾個補），時間到在離玩家遠一點的人行道補一個（模型照少的那種）
  r.list = r.list.filter((p) => !(p.state === 'down' && p.t <= 0));
  r.respawn = r.respawn.map((t) => t - dt);
  while (r.list.length + r.respawn.length < r.target) r.respawn.push(RESPAWN_SECONDS);
  while (r.respawn.length && r.respawn[0]! <= 0) {
    r.respawn.shift();
    const counts = Array.from({ length: RESIDENT_MODELS }, (_, m) => r.list.filter((p) => p.model === m).length);
    const p = spawn(r, counts.indexOf(Math.min(...counts)), players);
    if (p) r.list.push(p);
  }
}

// ---- 線上格式：主機跟車流一起廣播 rs ----

export type ResidentWire = [number, number, number, number, 1 | -1, number, number, number, number, number, number, number];
// [id, model, loop, s, dir, x, z, heading, state, t, fx, fz]

const r2 = (n: number) => Math.round(n * 100) / 100;

export function packResidents(r: Residents): ResidentWire[] {
  return r.list.map((p) => [p.id, p.model, p.loop, r2(p.s), p.dir, r2(p.x), r2(p.z), r2(p.heading), RESIDENT_STATES.indexOf(p.state), r2(p.t), r2(p.fx), r2(p.fz)]);
}

/** 照主機的 rs 整份換掉（壞資料不換、回 false）；編號接著最大的，換自己當主機時補的人才不會撞號。 */
export function applyResidents(r: Residents, data: unknown): boolean {
  const list = unpackResidents(data, r);
  if (!list) return false;
  r.list = list;
  r.nextId = Math.max(r.nextId, ...list.map((p) => p.id + 1));
  return true;
}

/** 驗過主機的 rs 才整份換掉（別的分頁送的不可信）：數字都要是有限數、模型與狀態與街區要在範圍內、編號不重複，否則 null。 */
export function unpackResidents(data: unknown, r: Residents): Resident[] | null {
  if (!Array.isArray(data) || data.length > MAX_RESIDENTS * 2) return null;
  const ids = new Set<number>();
  const list: Resident[] = [];
  for (const w of data) {
    if (!Array.isArray(w) || w.length !== 12 || !w.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
    const [id, model, loop, s, dir, x, z, heading, state, t, fx, fz] = w as number[];
    if (!Number.isInteger(id) || ids.has(id!) || !Number.isInteger(model) || model! < 0 || model! >= RESIDENT_MODELS) return null;
    // 街區數兩邊可能一時對不上（載入中、只有一邊重排了）：街區不在範圍的那個人改成走回最近的人行道，不整包丟掉
    if (!Number.isInteger(loop) || loop! < 0 || (dir !== 1 && dir !== -1)) return null;
    if (!Number.isInteger(state) || state! < 0 || state! >= RESIDENT_STATES.length) return null;
    ids.add(id!);
    let st = RESIDENT_STATES[state!]!;
    const known = loop! < r.loops.length;
    if (!known && (st === 'walk' || st === 'idle')) st = 'back';
    list.push({ id: id!, model: model!, loop: known ? loop! : 0, s: s!, dir, x: x!, z: z!, heading: heading!, state: st, t: t!, fx: fx!, fz: fz! });
  }
  return list;
}
