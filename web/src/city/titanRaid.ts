// S232 巨人攻城（純函式）：巨人城每 3～6 分鐘從牆外森林來一波巨人（每波 1～3 隻，同時最多 MAX_RAID_TITANS 隻），
// 各自走向最近的城門、打城門扣耐久，破了就進城挑最近的工單大樓拆；城門破了 GATE_REPAIR 秒自己修好；
// 每隻待 TITAN_LIFE 秒就走回城門離場，被砍倒（hitRaidTitan）倒地 DOWN_SECONDS 秒後收掉。
// 亂數照 Raid 裡記的種子往下推，同一個種子、同一串 step 算出同一個結果（車流主機算，別人照它畫）。
// S233 攻擊玩家：玩家靠近就停下蓄力，蓄滿蒸氣爆發（腳下一圈）或拍打（蓄力開始時玩家站的那一點）；拆樓也算一次攻擊。
// 主機決定什麼時候出手、打哪裡（Raid.attacks 帶流水號，跟著 rd 送），打到誰由每個人自己照自己的位置判斷（raidAttackHits）；
// 踩踏不經主機，每個人照畫出來的巨人自己算（stompedBy）。
// S234 森林小巨人：RaidWorld.forest 有給才有，SMALL_MIN～SMALL_MAX 隻在出生點附近亂晃、不進城，看到牆外的玩家會追過去拍
// （沒有蒸氣爆發，傷害由場景照 small 減半），倒了收掉、SMALL_RESPAWN 秒後別處補；不佔攻城的 MAX_RAID_TITANS 名額。
// S234 城門：平常關著，openRaidGate（門口按 E）開 GATE_OPEN 秒自己關，有人站在門洞裡就等他走開；攻城巨人在門外時開不了。
import { KAIJU_HEIGHT, TITAN_WALK } from './kaiju';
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
export const VENT_R = 7; // 蒸氣爆發的半徑（約 26 公尺）
export const VENT_NEAR = 5.5; // 玩家離巨人這麼近才蓄蒸氣
export const VENT_TOP = KAIJU_HEIGHT + 2; // 蒸氣往上打到多高（盪到頸後的人也會被噴）
export const VENT_WINDUP = 2; // 蓄力幾秒（全身冒蒸氣，給人逃）
export const VENT_EVERY = 12; // 爆發後幾秒才能再蓄
export const STRIKE_REACH = 12; // 玩家在這麼遠以內會被拍
export const STRIKE_TOP = KAIJU_HEIGHT; // 手搆得到多高
export const STRIKE_R = 2; // 拍下去打到的半徑
export const STRIKE_WINDUP = 1.5; // 舉手幾秒（落點畫紅圈，跑得開）
export const STRIKE_EVERY = 5;
export const SMASH_HURT_R = 3; // 拆樓時那棟旁邊多近的人被蒸氣噴到
export const STOMP_R = 2; // 走路時離巨人這麼近、在地上的人被踩
export const ATTACK_KEEP = 1; // 出手後留在 rd 裡幾秒（每 0.1 秒送一次，晚一兩包也收得到）
export const SMALL_MIN = 4; // 森林小巨人同時幾隻（S234；照種子挑一個數字，之後一直補到這麼多）
export const SMALL_MAX = 6;
export const SMALL_SCALE = 0.5; // 小巨人的大小（畫、手搆得到多高、踩人範圍都照它縮）
export const SMALL_RESPAWN = 60; // 收掉後幾秒在別處補一隻
export const SMALL_REACH = STRIKE_REACH * SMALL_SCALE; // 離玩家這麼近才拍（再遠就追）
export const ROAM_R = 6; // 在出生點附近多遠以內亂晃
export const CHASE_LEASH = 14; // 離出生點超過這麼遠就不追了
const WALL_KEEP = 3; // 小巨人離牆中心線至少多遠（不貼牆、不進城）
export const GATE_OPEN = 8; // 城門按 E 開幾秒
const GATE_GUARD = SIEGE_STAND + SPREAD + 2; // 攻城巨人在門外這麼近時開不了門

export type RaidPhase = 'march' | 'siege' | 'enter' | 'inside' | 'leave' | 'down' | 'roam'; // roam：森林小巨人（S234）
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
  windup: RaidWindup | null; // 蓄力中（不走、不打門）
  ventCd: number;
  strikeCd: number;
  small?: boolean; // 森林小巨人（S234）
  home?: Point; // 小巨人的出生點（在附近晃、追太遠就回來）
  roamTo?: Point | null;
  rest?: number; // 晃到了停幾秒
}
export type RaidAttackKind = 'vent' | 'strike' | 'smash';
export const RAID_ATTACKS: readonly RaidAttackKind[] = ['vent', 'strike', 'smash'];
export interface RaidWindup {
  kind: 'vent' | 'strike';
  left: number; // 還要蓄幾秒
  x: number; // 打哪裡（蒸氣是巨人腳下、拍打是蓄力開始時玩家站的那一點）
  y: number; // 離地多高
  z: number;
}
export interface RaidAttack {
  seq: number; // 流水號（每個人照它判斷是不是新的一下）
  id: number; // 哪隻巨人
  kind: RaidAttackKind;
  x: number;
  y: number;
  z: number;
}
export interface RaidGate {
  hp: number;
  broken: number | null; // 什麼時候（Raid.t）破的；完好是 null
  open: number; // 開著還剩幾秒，0 是關著（S234）
}
export interface Raid {
  t: number; // 開始後幾秒
  rng: number; // 亂數狀態（mulberry32）
  nextWave: number; // 再幾秒來下一波
  titans: RaidTitan[];
  gates: RaidGate[];
  nextId: number;
  attacks: (RaidAttack & { ttl: number })[]; // 最近 ATTACK_KEEP 秒出手的
  nextSeq: number;
  smallTarget: number; // 森林小巨人要維持幾隻（0 是還沒挑；第一次給 forest 才挑，不動到沒有森林時的亂數順序）
  smallCd: number; // 再幾秒補小巨人
}
export interface RaidWorld {
  wall: TitanWall;
  spawns: Point[]; // 森林裡的出生點（raidSpawns）
  targets: { key: string; x: number; z: number }[]; // 還站著、可以拆的工單大樓
  players?: (Point & { y: number })[]; // 城裡走路、盪鉤索、騎馬的玩家（y 離地多高）
  forest?: Point[]; // 森林小巨人的出生點（S234，沒給就沒有小巨人）
}
export type RaidEvent =
  | { kind: 'spawn'; id: number; x: number; z: number }
  | { kind: 'gateHit'; gate: number; hp: number }
  | { kind: 'gateBroken'; gate: number }
  | { kind: 'gateRepaired'; gate: number }
  | { kind: 'smash'; id: number; key: string }
  | { kind: 'attack'; attack: RaidAttack }
  | { kind: 'gone'; id: number };

function rand(r: Raid): number {
  let t = (r.rng = (r.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const waveGap = (r: Raid) => WAVE_MIN + rand(r) * (WAVE_MAX - WAVE_MIN);

export function createRaid(seed: number, gates = 4): Raid {
  const r: Raid = { t: 0, rng: seed | 0, nextWave: 0, titans: [], gates: Array.from({ length: gates }, () => ({ hp: GATE_HP, broken: null, open: 0 })), nextId: 1, attacks: [], nextSeq: 1, smallTarget: 0, smallCd: 0 };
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

const insideWall = (w: TitanWall, p: Point, pad = 0) => p.x > w.line.minX - pad && p.x < w.line.maxX + pad && p.z > w.line.minZ - pad && p.z < w.line.maxZ + pad;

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

/** 往 to 走一步，回傳到了沒（speed 是 TITAN_WALK 的幾倍） */
function walk(t: RaidTitan, to: Point, dt: number, speed = 1): boolean {
  const dx = to.x - t.x;
  const dz = to.z - t.z;
  const d = Math.hypot(dx, dz);
  if (d <= ARRIVE) return true;
  const step = Math.min(TITAN_WALK * speed * dt, d);
  t.x += (dx / d) * step;
  t.z += (dz / d) * step;
  t.heading = Math.atan2(dx, dz);
  return d - step <= ARRIVE;
}

function spawnWave(r: Raid, w: RaidWorld, ev: RaidEvent[]) {
  const alive = r.titans.filter((t) => !t.small && t.phase !== 'down').length;
  const n = Math.min(1 + Math.floor(rand(r) * WAVE_SIZE), MAX_RAID_TITANS - alive);
  for (let i = 0; i < n && w.spawns.length; i++) {
    const p = w.spawns[Math.floor(rand(r) * w.spawns.length)]!;
    const gate = nearestGate(w.wall, p);
    const g = w.wall.gates[gate]!;
    const t: RaidTitan = { id: r.nextId++, x: p.x, z: p.z, heading: Math.atan2(g.at.x - p.x, g.at.z - p.z), gate, phase: 'march', target: null, smashed: [], age: 0, cd: 0, downFor: 0, outside: false, windup: null, ventCd: 0, strikeCd: 0 };
    r.titans.push(t);
    ev.push({ kind: 'spawn', id: t.id, x: t.x, z: t.z });
  }
}

/** 森林小巨人補到 smallTarget 隻（S234）：出生點挑離其他巨人最遠的那幾個裡隨機一個，不擠在一起 */
function spawnSmall(r: Raid, forest: Point[]) {
  if (!r.smallTarget) r.smallTarget = SMALL_MIN + Math.floor(rand(r) * (SMALL_MAX - SMALL_MIN + 1));
  r.smallCd = Math.max(0, r.smallCd);
  if (r.smallCd > 0) return;
  const far = (p: Point) => Math.min(...r.titans.map((t) => Math.hypot(t.x - p.x, t.z - p.z))); // 沒有巨人時是 Infinity
  for (let n = r.titans.filter((t) => t.small).length; n < r.smallTarget; n++) {
    const pick = [...forest].sort((a, b) => far(b) - far(a)).slice(0, Math.max(1, Math.ceil(forest.length / 4)));
    const p = pick[Math.floor(rand(r) * pick.length)]!;
    r.titans.push({ id: r.nextId++, x: p.x, z: p.z, heading: rand(r) * Math.PI * 2, gate: 0, phase: 'roam', target: null, smashed: [], age: 0, cd: 0, downFor: 0, outside: true, windup: null, ventCd: 0, strikeCd: 0, small: true, home: { x: p.x, z: p.z }, roamTo: null, rest: 0 });
  }
}

/** 小巨人走一步（S234）：先打（只拍不蒸氣），再追牆外的玩家，不然在出生點附近晃；這一步走到牆邊就退回去 */
function stepSmall(r: Raid, t: RaidTitan, dt: number, w: RaidWorld, ev: RaidEvent[]) {
  if (fight(r, t, dt, (w.players ?? []).filter((p) => !insideWall(w.wall, p)), ev, true)) return; // 城牆比小巨人高，打不到牆裡的人
  const home = t.home ?? t;
  const from = { x: t.x, z: t.z, heading: t.heading };
  const dist = (p: Point) => Math.hypot(p.x - t.x, p.z - t.z);
  let foe: Point | null = null;
  for (const p of w.players ?? []) if (dist(p) <= STRIKE_REACH && !insideWall(w.wall, p) && Math.hypot(p.x - home.x, p.z - home.z) <= CHASE_LEASH && (!foe || dist(p) < dist(foe))) foe = p;
  if (foe) {
    if (dist(foe) > SMALL_REACH * 0.7) walk(t, foe, dt);
    t.roamTo = null;
  } else if ((t.rest = Math.max(0, (t.rest ?? 0) - dt)) <= 0) {
    if (!t.roamTo) {
      const a = rand(r) * Math.PI * 2;
      const d = (Math.hypot(t.x - home.x, t.z - home.z) > ROAM_R ? 0 : rand(r)) * ROAM_R; // 跑遠了先回出生點
      t.roamTo = { x: home.x + Math.sin(a) * d, z: home.z + Math.cos(a) * d };
    }
    if (walk(t, t.roamTo, dt, SMALL_SCALE)) {
      t.roamTo = null;
      t.rest = 2 + rand(r) * 4;
    }
  }
  if (insideWall(w.wall, t, WALL_KEEP)) {
    Object.assign(t, from);
    t.roamTo = null;
  }
}

function attack(r: Raid, ev: RaidEvent[], id: number, kind: RaidAttackKind, at: { x: number; y: number; z: number }) {
  const a: RaidAttack = { seq: r.nextSeq++, id, kind, x: at.x, y: at.y, z: at.z };
  r.attacks.push({ ...a, ttl: ATTACK_KEEP });
  ev.push({ kind: 'attack', attack: a });
}

/** 蓄力中就倒數、蓄滿出手；沒在蓄而且有玩家在範圍裡就開始蓄（優先蒸氣；小巨人只拍、搆得比較近比較低）。回傳 true 是這一步在忙攻擊（不走、不打門） */
function fight(r: Raid, t: RaidTitan, dt: number, players: NonNullable<RaidWorld['players']>, ev: RaidEvent[], small = false): boolean {
  const wu = t.windup;
  if (wu) {
    if ((wu.left -= dt) > 0) return true;
    attack(r, ev, t.id, wu.kind, wu);
    if (wu.kind === 'vent') t.ventCd = VENT_EVERY;
    else t.strikeCd = STRIKE_EVERY;
    t.windup = null;
    return true;
  }
  const dist = (p: Point) => Math.hypot(p.x - t.x, p.z - t.z);
  if (!small && t.ventCd <= 0 && players.some((p) => dist(p) <= VENT_NEAR && p.y <= VENT_TOP)) {
    t.windup = { kind: 'vent', left: VENT_WINDUP, x: t.x, y: 0, z: t.z };
    return true;
  }
  if (t.strikeCd > 0) return false;
  let foe: (typeof players)[number] | null = null;
  const [reach, top] = small ? [SMALL_REACH, STRIKE_TOP * SMALL_SCALE] : [STRIKE_REACH, STRIKE_TOP];
  for (const p of players) if (dist(p) <= reach && p.y <= top && (!foe || dist(p) < dist(foe))) foe = p;
  if (!foe) return false;
  t.windup = { kind: 'strike', left: STRIKE_WINDUP, x: foe.x, y: foe.y, z: foe.z };
  t.heading = Math.atan2(foe.x - t.x, foe.z - t.z);
  return true;
}

/** 往前走 dt 秒；回傳這一步發生的事（場景照它畫、拆樓、播聲音） */
export function stepRaid(r: Raid, dt: number, w: RaidWorld): RaidEvent[] {
  const ev: RaidEvent[] = [];
  r.t += dt;
  r.attacks = r.attacks.filter((a) => (a.ttl -= dt) > 0);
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
    if (g.open > 0 && (g.open -= dt) <= 0) {
      const box = w.wall.gates[i]?.box;
      const inDoor = box && (w.players ?? []).some((p) => p.x > box.minX - 0.5 && p.x < box.maxX + 0.5 && p.z > box.minZ - 0.5 && p.z < box.maxZ + 0.5);
      g.open = inDoor ? 0.5 : 0; // 有人在門洞裡：等他走開再關
    }
  });
  if (w.forest?.length) spawnSmall(r, w.forest);
  r.smallCd -= dt;
  const gone = new Set<number>();
  for (const t of r.titans) {
    t.age += dt;
    t.cd = Math.max(0, t.cd - dt);
    t.ventCd = Math.max(0, t.ventCd - dt);
    t.strikeCd = Math.max(0, t.strikeCd - dt);
    if (t.phase === 'down') {
      if ((t.downFor += dt) >= DOWN_SECONDS) gone.add(t.id);
      continue;
    }
    if (t.small) {
      stepSmall(r, t, dt, w, ev);
      continue;
    }
    if (fight(r, t, dt, w.players ?? [], ev)) continue;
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
        gate.open = 0; // 巨人打過來，門一定關上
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
          attack(r, ev, t.id, 'smash', { x: b.x, y: 0, z: b.z });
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
    if (r.titans.some((t) => t.small && gone.has(t.id))) r.smallCd = SMALL_RESPAWN;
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
  t.windup = null;
  return true;
}

/** 門口按 E 開門（S234）：破了不用開；攻城巨人（不是小巨人、還站著）在門外 GATE_GUARD 內時開不了；開了 GATE_OPEN 秒自己關 */
export function openRaidGate(r: Raid, i: number, wall: TitanWall): boolean {
  const g = wall.gates[i];
  const gate = r.gates[i];
  if (!g || !gate || gate.broken !== null) return false;
  if (r.titans.some((t) => !t.small && t.phase !== 'down' && !insideWall(wall, t) && Math.hypot(t.x - g.at.x, t.z - g.at.z) <= GATE_GUARD)) return false;
  gate.open = GATE_OPEN;
  return true;
}

/** 這一下打不打得到 me（y 是離地多高）：蒸氣是巨人腳下一圈、往上到 VENT_TOP；拆樓是那棟旁邊一圈；拍打是落點附近的球 */
export function raidAttackHits(a: Pick<RaidAttack, 'kind' | 'x' | 'y' | 'z'>, me: Point & { y: number }): boolean {
  const flat = Math.hypot(me.x - a.x, me.z - a.z);
  if (a.kind === 'strike') return Math.hypot(flat, me.y - a.y) <= STRIKE_R;
  return flat <= (a.kind === 'vent' ? VENT_R : SMASH_HURT_R) && me.y <= VENT_TOP;
}

const WALKING: readonly RaidPhase[] = ['march', 'enter', 'inside', 'leave', 'roam'];
/** 踩踏：正在走的巨人（照畫出來的位置）離 me STOMP_R 以內就是牠踩的（小巨人照 SMALL_SCALE 縮），回牠的編號；在打門、倒地的不算 */
export function stompedBy(titans: readonly { id: number; x: number; z: number; phase: RaidPhase; small?: boolean }[], me: Point): number | null {
  return titans.find((t) => WALKING.includes(t.phase) && Math.hypot(t.x - me.x, t.z - me.z) <= STOMP_R * (t.small ? SMALL_SCALE : 1))?.id ?? null;
}

// ── 線上格式（S232-2）：車流主機每 0.1 秒帶 rd，別人照它畫巨人與城門 ──
export const RAID_PHASES: readonly RaidPhase[] = ['march', 'siege', 'enter', 'inside', 'leave', 'down', 'roam']; // 新的只往後加
export interface RaidView {
  titans: { id: number; x: number; z: number; heading: number; phase: RaidPhase; small?: boolean }[];
  gates: number[]; // 城門耐久；0 是破了
  open?: boolean[]; // 哪幾座門開著（S234，舊版沒有當全關）
  windups?: { id: number; kind: RaidWindup['kind']; x: number; z: number }[]; // 蓄力中的（S233，畫預警）
  attacks?: RaidAttack[]; // 最近出手的（S233）
}
export interface RaidWire {
  g: number[];
  s: number[][]; // [編號, x, z, 朝向, 階段 RAID_PHASES 的索引, 小巨人 1（S234，攻城的沒有這欄）]
  o?: number[]; // S234 開著的城門索引
  w?: number[][]; // S233 蓄力中：[編號, 種類 RAID_ATTACKS 的索引, x, z]（舊版沒有）
  a?: number[][]; // S233 剛出手：[流水號, 編號, 種類, x, y, z]
}

export function packRaid(r: Raid): RaidWire {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    g: r.gates.map((g) => (g.broken !== null ? 0 : Math.max(1, Math.ceil(g.hp)))),
    s: r.titans.map((t) => [t.id, r2(t.x), r2(t.z), r2(t.heading), RAID_PHASES.indexOf(t.phase), ...(t.small ? [1] : [])]),
    o: r.gates.flatMap((g, i) => (g.open > 0 && g.broken === null ? [i] : [])),
    w: r.titans.flatMap((t) => (t.windup ? [[t.id, RAID_ATTACKS.indexOf(t.windup.kind), r2(t.windup.x), r2(t.windup.z)]] : [])),
    a: r.attacks.map((a) => [a.seq, a.id, RAID_ATTACKS.indexOf(a.kind), r2(a.x), r2(a.y), r2(a.z)]),
  };
}

// 一列全是有限數字、長度對
const row = (t: unknown, n: number): t is number[] => Array.isArray(t) && t.length === n && t.every((x) => typeof x === 'number' && Number.isFinite(x));
const place = (x: number, z: number) => Math.abs(x) <= 5000 && Math.abs(z) <= 5000;
const kindAt = (k: number) => (Number.isInteger(k) ? RAID_ATTACKS[k] : undefined);

/** 別人送的不可信：城門數要對、數字有限、編號正整數不重複、最多（MAX_RAID_TITANS + SMALL_MAX）× 2 隻；壞掉整包 null */
export function parseRaid(data: unknown, gates: number): Required<RaidView> | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as { g?: unknown; s?: unknown; w?: unknown; a?: unknown; o?: unknown };
  if (!Array.isArray(d.g) || d.g.length !== gates || !Array.isArray(d.s) || d.s.length > (MAX_RAID_TITANS + SMALL_MAX) * 2) return null;
  if (!d.g.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= GATE_HP)) return null;
  const titans: RaidView['titans'] = [];
  const ids = new Set<number>();
  for (const t of d.s) {
    if (!row(t, 5) && !row(t, 6)) return null;
    const [id, x, z, heading, ph, small] = t;
    if (!Number.isInteger(id) || id! <= 0 || id! > 1e9 || ids.has(id!) || Math.abs(x!) > 5000 || Math.abs(z!) > 5000 || !Number.isInteger(ph) || ph! < 0 || ph! >= RAID_PHASES.length) return null;
    ids.add(id!);
    titans.push({ id: id!, x: x!, z: z!, heading: heading!, phase: RAID_PHASES[ph!]!, ...(small === 1 ? { small: true } : {}) });
  }
  const windups: NonNullable<RaidView['windups']> = [];
  if (d.w !== undefined) {
    if (!Array.isArray(d.w) || d.w.length > titans.length) return null;
    for (const q of d.w) {
      if (!row(q, 4)) return null;
      const [id, k, x, z] = q;
      const kind = kindAt(k!);
      if (!ids.has(id!) || (kind !== 'vent' && kind !== 'strike') || !place(x!, z!)) return null;
      windups.push({ id: id!, kind, x: x!, z: z! });
    }
  }
  const attacks: RaidAttack[] = [];
  if (d.a !== undefined) {
    if (!Array.isArray(d.a) || d.a.length > MAX_RAID_TITANS * 4) return null;
    for (const q of d.a) {
      if (!row(q, 6)) return null;
      const [seq, id, k, x, y, z] = q;
      const kind = kindAt(k!);
      if (!Number.isInteger(seq) || seq! <= 0 || seq! > 1e9 || !Number.isInteger(id) || !kind || !place(x!, z!) || Math.abs(y!) > 100) return null;
      attacks.push({ seq: seq!, id: id!, kind, x: x!, y: y!, z: z! });
    }
  }
  const open = Array.from({ length: gates }, () => false);
  if (d.o !== undefined) {
    if (!Array.isArray(d.o) || d.o.length > gates) return null;
    for (const i of d.o) {
      if (!Number.isInteger(i) || i < 0 || i >= gates) return null;
      open[i] = true;
    }
  }
  return { titans, gates: d.g as number[], open, windups, attacks };
}

/** 換主機時新主機照最後收到的樣子接著算（目標、拆過哪些、登場多久不知道：當成剛到這個階段；走哪座門照最近的重找）。
 *  minId 是自己看過的最大編號：城外剛好沒巨人時編號才不會從 1 重來（別人照編號判斷新一波、敲鐘）；
 *  minSeq 是看過的最大攻擊流水號（S233，同理：別人照它判斷是不是新的一下）；蓄力到一半的不接著蓄 */
export function raidFromView(v: RaidView, seed: number, wall: TitanWall, minId = 0, minSeq = 0): Raid {
  const r = createRaid(seed, v.gates.length);
  r.gates = v.gates.map((hp, i) => (hp <= 0 ? { hp: 0, broken: 0, open: 0 } : { hp, broken: null, open: v.open?.[i] ? GATE_OPEN / 2 : 0 }));
  r.titans = v.titans.map((t) => ({ ...t, gate: nearestGate(wall, t), target: null, smashed: [], age: t.phase === 'leave' ? TITAN_LIFE : 0, cd: 0, downFor: 0, outside: t.phase === 'leave' && !insideWall(wall, t), windup: null, ventCd: 0, strikeCd: 0, ...(t.small ? { home: { x: t.x, z: t.z }, roamTo: null, rest: 0 } : {}) }));
  r.nextId = Math.max(minId, ...v.titans.map((t) => t.id)) + 1;
  r.nextSeq = Math.max(minSeq, ...(v.attacks ?? []).map((a) => a.seq)) + 1;
  return r;
}

// 場景裡每隻巨人是一位假的在線怪獸（同 S129 的電腦怪獸），編號往下避開 npcKaijuId（−1000 − 連線編號）
const RAID_ID_BASE = -1_000_000;
export const raidPeerId = (id: number) => RAID_ID_BASE - id;
export const raidOfPeer = (peer: number): number | null => (peer <= RAID_ID_BASE ? RAID_ID_BASE - peer : null);
