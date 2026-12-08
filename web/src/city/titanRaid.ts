// S232 巨人攻城（純函式）：巨人城每 3～6 分鐘從牆外森林來一波巨人（每波 1～3 隻，同時最多 MAX_RAID_TITANS 隻），
// 各自走向最近的城門、打城門扣耐久，破了就進城挑最近的工單大樓拆；城門破了 GATE_REPAIR 秒自己修好；
// 每隻待 TITAN_LIFE 秒就走回城門離場，被砍倒（hitRaidTitan）倒地 DOWN_SECONDS 秒後收掉。
// 亂數照 Raid 裡記的種子往下推，同一個種子、同一串 step 算出同一個結果（車流主機算，別人照它畫）。
import { TITAN_WALK } from './kaiju';
import type { TitanWall } from './titanWall';
import type { Point } from './walk';

export const WAVE_MIN = 180; // 兩波之間最少幾秒
export const WAVE_MAX = 360;
export const WAVE_SIZE = 3; // 一波最多幾隻（最少 1）
export const MAX_RAID_TITANS = 4; // 同時最多幾隻（倒地的不算）
export const GATE_HP = 60; // 城門耐久：一隻巨人約打 1 分鐘
export const GATE_DPS = 1; // 每隻巨人每秒扣多少
export const GATE_HIT_EVERY = 1.5; // 每隻巨人每幾秒發一次 gateHit（畫面震、碎石）
export const GATE_REPAIR = 180; // 城門破了幾秒後修好
export const TITAN_LIFE = 240; // 每隻待幾秒就離場
export const DOWN_SECONDS = 12; // 倒地幾秒後收掉
export const SIEGE_STAND = 3; // 打城門時站在門外多遠
export const ENTER_DEPTH = 5; // 進城後先走到門內多深
export const LEAVE_OUT = 26; // 離場走到門外多遠才消失
export const SMASH_REACH = 5; // 離大樓多近開始拆
export const SMASH_EVERY = 6; // 拆完一棟後停幾秒再找下一棟
const ARRIVE = 0.5;
export const SPREAD = 3; // 同一座門的巨人照編號往兩旁錯開（−1、0、+1 格），不疊在一起

export type RaidPhase = 'march' | 'siege' | 'enter' | 'inside' | 'leave' | 'down';
export interface RaidTitan extends Point {
  id: number;
  heading: number; // 0 朝 +z
  gate: number; // 走向哪座城門（wall.gates 的索引）
  phase: RaidPhase;
  target: string | null; // 進城後要拆的那棟
  smashed: string[]; // 這隻拆過的（不再挑）
  age: number; // 登場幾秒
  cd: number; // 打城門、拆樓的冷卻
  downFor: number;
  outside: boolean; // 離場時已經走出城門
}
export interface RaidGate {
  hp: number;
  broken: number | null; // 什麼時候（Raid.t）破的；完好是 null
}
export interface Raid {
  t: number; // 開始後幾秒
  rng: number; // 亂數狀態（mulberry32）
  nextWave: number; // 再幾秒來下一波
  titans: RaidTitan[];
  gates: RaidGate[];
  nextId: number;
}
export interface RaidWorld {
  wall: TitanWall;
  spawns: Point[]; // 森林裡的出生點（raidSpawns）
  targets: { key: string; x: number; z: number }[]; // 還站著、可以拆的工單大樓
}
export type RaidEvent =
  | { kind: 'spawn'; id: number; x: number; z: number }
  | { kind: 'gateHit'; gate: number; hp: number }
  | { kind: 'gateBroken'; gate: number }
  | { kind: 'gateRepaired'; gate: number }
  | { kind: 'smash'; id: number; key: string }
  | { kind: 'gone'; id: number };

function rand(r: Raid): number {
  let t = (r.rng = (r.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const waveGap = (r: Raid) => WAVE_MIN + rand(r) * (WAVE_MAX - WAVE_MIN);

export function createRaid(seed: number, gates = 4): Raid {
  const r: Raid = { t: 0, rng: seed | 0, nextWave: 0, titans: [], gates: Array.from({ length: gates }, () => ({ hp: GATE_HP, broken: null })), nextId: 1 };
  r.nextWave = waveGap(r);
  return r;
}

/** 森林裡的出生點：牆中心線往外 depth 那一圈，每邊每 8 單位一個（城門正前方那段不放，免得生在路上） */
export function raidSpawns(wall: TitanWall, depth: number): Point[] {
  const l = wall.line;
  const out: Point[] = [];
  const along = (a: number, b: number) => {
    const n = Math.max(1, Math.floor((b - a) / 8));
    return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  };
  const clear = (p: Point) => wall.gates.every((g) => Math.hypot(p.x - g.at.x, p.z - g.at.z) > depth + 6);
  for (const x of along(l.minX - depth, l.maxX + depth)) out.push({ x, z: l.minZ - depth }, { x, z: l.maxZ + depth });
  for (const z of along(l.minZ, l.maxZ)) out.push({ x: l.minX - depth, z }, { x: l.maxX + depth, z });
  return out.filter(clear);
}

const insideWall = (w: TitanWall, p: Point) => p.x > w.line.minX && p.x < w.line.maxX && p.z > w.line.minZ && p.z < w.line.maxZ;

function nearestGate(w: TitanWall, p: Point) {
  let best = 0;
  w.gates.forEach((g, i) => {
    const b = w.gates[best]!;
    if (Math.hypot(p.x - g.at.x, p.z - g.at.z) < Math.hypot(p.x - b.at.x, p.z - b.at.z)) best = i;
  });
  return best;
}

/** 城門 g 往外 depth（負的是往城裡）、沿門左右 off 的那一點（off 照 out 轉 90 度） */
function gateSpot(g: TitanWall['gates'][number], depth: number, off: number): Point {
  return { x: g.at.x + g.out.x * depth - g.out.z * off, z: g.at.z + g.out.z * depth + g.out.x * off };
}

/** 往 to 走一步，回傳到了沒 */
function walk(t: RaidTitan, to: Point, dt: number): boolean {
  const dx = to.x - t.x;
  const dz = to.z - t.z;
  const d = Math.hypot(dx, dz);
  if (d <= ARRIVE) return true;
  const step = Math.min(TITAN_WALK * dt, d);
  t.x += (dx / d) * step;
  t.z += (dz / d) * step;
  t.heading = Math.atan2(dx, dz);
  return d - step <= ARRIVE;
}

function spawnWave(r: Raid, w: RaidWorld, ev: RaidEvent[]) {
  const alive = r.titans.filter((t) => t.phase !== 'down').length;
  const n = Math.min(1 + Math.floor(rand(r) * WAVE_SIZE), MAX_RAID_TITANS - alive);
  for (let i = 0; i < n && w.spawns.length; i++) {
    const p = w.spawns[Math.floor(rand(r) * w.spawns.length)]!;
    const gate = nearestGate(w.wall, p);
    const g = w.wall.gates[gate]!;
    const t: RaidTitan = { id: r.nextId++, x: p.x, z: p.z, heading: Math.atan2(g.at.x - p.x, g.at.z - p.z), gate, phase: 'march', target: null, smashed: [], age: 0, cd: 0, downFor: 0, outside: false };
    r.titans.push(t);
    ev.push({ kind: 'spawn', id: t.id, x: t.x, z: t.z });
  }
}

/** 往前走 dt 秒；回傳這一步發生的事（場景照它畫、拆樓、播聲音） */
export function stepRaid(r: Raid, dt: number, w: RaidWorld): RaidEvent[] {
  const ev: RaidEvent[] = [];
  r.t += dt;
  if ((r.nextWave -= dt) <= 0) {
    spawnWave(r, w, ev);
    r.nextWave = waveGap(r);
  }
  r.gates.forEach((g, i) => {
    if (g.broken !== null && r.t - g.broken >= GATE_REPAIR) {
      g.broken = null;
      g.hp = GATE_HP;
      ev.push({ kind: 'gateRepaired', gate: i });
    }
  });
  const gone = new Set<number>();
  for (const t of r.titans) {
    t.age += dt;
    t.cd = Math.max(0, t.cd - dt);
    if (t.phase === 'down') {
      if ((t.downFor += dt) >= DOWN_SECONDS) gone.add(t.id);
      continue;
    }
    if (t.age >= TITAN_LIFE && t.phase !== 'leave') {
      t.phase = 'leave';
      t.gate = nearestGate(w.wall, t);
      t.outside = !insideWall(w.wall, t);
    }
    const g = w.wall.gates[t.gate]!;
    const gate = r.gates[t.gate]!;
    const off = ((t.id % 3) - 1) * SPREAD; // 沿門的左右
    switch (t.phase) {
      case 'march':
        if (walk(t, gateSpot(g, SIEGE_STAND, off), dt)) t.phase = 'siege';
        break;
      case 'siege':
        if (gate.broken !== null) {
          t.phase = 'enter';
          break;
        }
        t.heading = Math.atan2(g.at.x - t.x, g.at.z - t.z);
        gate.hp = Math.max(0, gate.hp - GATE_DPS * dt);
        if (t.cd <= 0) {
          t.cd = GATE_HIT_EVERY;
          ev.push({ kind: 'gateHit', gate: t.gate, hp: gate.hp });
        }
        if (gate.hp <= 0) {
          gate.broken = r.t;
          ev.push({ kind: 'gateBroken', gate: t.gate });
          t.phase = 'enter';
        }
        break;
      case 'enter':
        if (walk(t, gateSpot(g, -ENTER_DEPTH, off), dt)) t.phase = 'inside';
        break;
      case 'inside': {
        if (t.target && !w.targets.some((b) => b.key === t.target)) t.target = null;
        if (!t.target && t.cd <= 0) {
          let best: RaidWorld['targets'][number] | null = null;
          for (const b of w.targets) if (!t.smashed.includes(b.key) && (!best || Math.hypot(b.x - t.x, b.z - t.z) < Math.hypot(best.x - t.x, best.z - t.z))) best = b;
          t.target = best?.key ?? null;
        }
        const b = w.targets.find((q) => q.key === t.target);
        if (!b) break;
        if (Math.hypot(b.x - t.x, b.z - t.z) <= SMASH_REACH) {
          ev.push({ kind: 'smash', id: t.id, key: b.key });
          t.smashed.push(b.key);
          t.target = null;
          t.cd = SMASH_EVERY;
        } else walk(t, b, dt);
        break;
      }
      case 'leave':
        if (!t.outside) {
          if (walk(t, g.at, dt)) t.outside = true;
        } else if (walk(t, gateSpot(g, LEAVE_OUT, 0), dt)) gone.add(t.id);
        break;
    }
  }
  if (gone.size) {
    r.titans = r.titans.filter((t) => !gone.has(t.id));
    for (const id of gone) ev.push({ kind: 'gone', id });
  }
  return ev;
}

/** 砍倒一隻（砍後頸，距離由砍的人那邊量）；已經倒了或找不到回 false */
export function hitRaidTitan(r: Raid, id: number): boolean {
  const t = r.titans.find((q) => q.id === id);
  if (!t || t.phase === 'down') return false;
  t.phase = 'down';
  t.downFor = 0;
  return true;
}

// ── 線上格式（S232-2）：車流主機每 0.1 秒帶 rd，別人照它畫巨人與城門 ──
export const RAID_PHASES: readonly RaidPhase[] = ['march', 'siege', 'enter', 'inside', 'leave', 'down'];
export interface RaidView {
  titans: { id: number; x: number; z: number; heading: number; phase: RaidPhase }[];
  gates: number[]; // 城門耐久；0 是破了
}
export interface RaidWire {
  g: number[];
  s: number[][]; // [編號, x, z, 朝向, 階段 RAID_PHASES 的索引]
}

export function packRaid(r: Raid): RaidWire {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    g: r.gates.map((g) => (g.broken !== null ? 0 : Math.max(1, Math.ceil(g.hp)))),
    s: r.titans.map((t) => [t.id, r2(t.x), r2(t.z), r2(t.heading), RAID_PHASES.indexOf(t.phase)]),
  };
}

/** 別人送的不可信：城門數要對、數字有限、編號正整數不重複、最多 MAX_RAID_TITANS 隻站著加同樣多隻倒地；壞掉整包 null */
export function parseRaid(data: unknown, gates: number): RaidView | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as { g?: unknown; s?: unknown };
  if (!Array.isArray(d.g) || d.g.length !== gates || !Array.isArray(d.s) || d.s.length > MAX_RAID_TITANS * 2) return null;
  if (!d.g.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= GATE_HP)) return null;
  const titans: RaidView['titans'] = [];
  const ids = new Set<number>();
  for (const t of d.s) {
    if (!Array.isArray(t) || t.length !== 5 || !t.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
    const [id, x, z, heading, ph] = t as number[];
    if (!Number.isInteger(id) || id! <= 0 || id! > 1e9 || ids.has(id!) || Math.abs(x!) > 5000 || Math.abs(z!) > 5000 || !Number.isInteger(ph) || ph! < 0 || ph! >= RAID_PHASES.length) return null;
    ids.add(id!);
    titans.push({ id: id!, x: x!, z: z!, heading: heading!, phase: RAID_PHASES[ph!]! });
  }
  return { titans, gates: d.g as number[] };
}

/** 換主機時新主機照最後收到的樣子接著算（目標、拆過哪些、登場多久不知道：當成剛到這個階段；走哪座門照最近的重找）。
 *  minId 是自己看過的最大編號：城外剛好沒巨人時編號才不會從 1 重來（別人照編號判斷新一波、敲鐘） */
export function raidFromView(v: RaidView, seed: number, wall: TitanWall, minId = 0): Raid {
  const r = createRaid(seed, v.gates.length);
  r.gates = v.gates.map((hp) => (hp <= 0 ? { hp: 0, broken: 0 } : { hp, broken: null }));
  r.titans = v.titans.map((t) => ({ ...t, gate: nearestGate(wall, t), target: null, smashed: [], age: t.phase === 'leave' ? TITAN_LIFE : 0, cd: 0, downFor: 0, outside: t.phase === 'leave' && !insideWall(wall, t) }));
  r.nextId = Math.max(minId, ...v.titans.map((t) => t.id)) + 1;
  return r;
}

// 場景裡每隻巨人是一位假的在線怪獸（同 S129 的電腦怪獸），編號往下避開 npcKaijuId（−1000 − 連線編號）
const RAID_ID_BASE = -1_000_000;
export const raidPeerId = (id: number) => RAID_ID_BASE - id;
export const raidOfPeer = (peer: number): number | null => (peer <= RAID_ID_BASE ? RAID_ID_BASE - peer : null);
