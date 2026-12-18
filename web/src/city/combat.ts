// 攻擊（S35，純函式，不碰 Three.js）：血量、回血、出拳打到誰、驗證別人送來的打擊。
// 打中由出手的一方判定、送「打中誰、用什麼武器」；扣多少血由被打的人照武器自己算（對方送不了任意傷害），
// 血量與倒地也由被打的人自己決定（跟 S33 被車撞死一樣，位置與狀態由自己的分頁決定）。

import type { Point } from './walk';

export const MAX_HP = 100;
const REGEN_DELAY = 5; // 多久沒受傷開始回血（秒）
const REGEN_RATE = 10; // 每秒回多少
export const PUNCH_RANGE = 0.55; // 拳頭打得到多遠（約 2 公尺，從兩人中心算）
const PUNCH_ARC = Math.cos(Math.PI / 3); // 面前左右各 60 度內
export const MAX_HITS = 4; // 一則訊息最多送、收幾個打擊
const HIT_BURST = 2; // 同一人同一種武器一口氣最多收幾下

// 七種武器人人一直都有（S73）；槍與手榴彈有彈匣、備彈無限，打空要換彈匣
export type Weapon = 'punch' | 'knife' | Gun;
/** 拿在手上看得到的（拳頭以外）。 */
export type HeldKind = Exclude<Weapon, 'punch'>;
/** 是槍（含手榴彈，有彈匣），不是近戰。 */
export const isGun = (w: Weapon): w is Gun => w !== 'punch' && w !== 'knife';
/** 會爆炸的（範圍傷害、炸車、擊落直升機）。 */
export const isExplosive = (w: Weapon) => w === 'rocket' || w === 'grenade';
/** 打得爛載具的（S74）：爆炸物，加上火神機砲（子彈先在開槍的人那邊累積，夠了才打爆，見 `wearDown`）。 */
export const breaksVehicles = (w: Weapon) => isExplosive(w) || w === 'minigun';
// 爆炸是什麼炸的（擊殺通知用；2026-11-25 使用者：所有爆炸、怪獸殺人都顯示火箭筒）：傷害照 w（火箭）算，死法照這個寫
export const BLAST_CAUSES = ['beam', 'titan', 'shell', 'missile', 'blast', 'spell-lightning', 'spell-fire', 'spell-water', 'spell-barrage', 'spell-slash', 'spell-direct', 'spell-push', 'spell-light', 'spell-frost', 'spell-wind', 'spell-void', 'spell-repulse'] as const;
export type BlastCause = (typeof BLAST_CAUSES)[number];
const isBlastCause = (k: unknown): k is BlastCause => typeof k === 'string' && (BLAST_CAUSES as readonly string[]).includes(k);

export interface Hit {
  to: number; // 打中誰（連線編號）
  w: Weapon;
  k?: BlastCause; // 爆炸的死法（沒有就是武器本身）
  t?: number; // 打的是他開的車的輪胎（S35 爆胎，位元同 carTire）；不扣血
  cop?: 1; // 是追他的警用直升機的飛彈（S73）：收到的人照樣受傷，擊殺通知沒有兇手
  d?: number; // 魔法爆炸（spell-*）照蓄力算的傷害；別的不收
}

// 每種武器：一下扣多少血、多久能再出手（秒）、射程（單位；1 單位約 3.75 公尺）
export const WEAPONS: Record<Weapon, { damage: number; cooldown: number; range: number }> = {
  punch: { damage: 20, cooldown: 0.5, range: PUNCH_RANGE },
  knife: { damage: 50, cooldown: 0.6, range: 0.65 }, // 兩刀倒地（S35，使用者要求），比拳頭遠一點
  pistol: { damage: 34, cooldown: 0.35, range: 30 }, // 3 槍倒地
  rifle: { damage: 25, cooldown: 0.1, range: 50 }, // 4 槍，按住連發
  sniper: { damage: 100, cooldown: 1.5, range: 120 }, // 1 槍，右鍵開鏡
  rocket: { damage: 100, cooldown: 1, range: 80 }, // 打到的地方爆炸，BLAST_RADIUS 內的人都倒地
  grenade: { damage: 100, cooldown: 0.6, range: 0 }, // 丟出去 GRENADE_FUSE 秒後爆炸（S35，使用者要求），同火箭
  minigun: { damage: 15, cooldown: 0.05, range: 60 } // 火神機砲（S74，使用者要求）：按住每秒 20 發、不用換彈匣，子彈連打夠多發打爆車與直升機、飛機（`VEHICLE_HP`）
};
export const BLAST_RADIUS = 0.8; // 火箭爆炸半徑（約 3 公尺）

// 載具耐打（S74，使用者：火神機砲不該一發打爆）：車 10 發、直升機飛機 20 發（每秒 20 發，約 0.5／1 秒）
export const VEHICLE_HP = { car: 150, air: 300 };
export const WEAR_RESET = 5; // 停火幾秒沒再打到，累積的傷害歸零
export type Wear = Map<unknown, { dmg: number; at: number }>;
/** 打到某台載具一發：累積傷害，到 `hp` 就回 true（並清掉這台的紀錄）；順便丟掉太久沒打的。 */
export function wearDown(wear: Wear, key: unknown, hp: number, dmg: number, now: number): boolean {
  for (const [k, w] of wear) if (now - w.at > WEAR_RESET) wear.delete(k);
  const dmgSoFar = (wear.get(key)?.dmg ?? 0) + dmg;
  if (dmgSoFar >= hp) {
    wear.delete(key);
    return true;
  }
  wear.set(key, { dmg: dmgSoFar, at: now });
  return false;
}

/** 別人狀態裡的爆炸位置 `bm: [[x, y, z], …]`（S35 火箭，畫爆炸動畫用；不可信，最多 MAX_HITS 個、座標要是合理的數字）。 */
/** 別人防空砲的空爆位置（狀態的 `ab`，2026-11-17）：只畫黑煙，傷害由開砲的人自己算；不可信，最多 `MAX_AIR_BURSTS` 個。 */
export const MAX_AIR_BURSTS = 12;
export function parseAirBursts(data: unknown): Vec3[] {
  const list = (data as { ab?: unknown } | null)?.ab;
  if (!Array.isArray(list)) return [];
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000;
  return list
    .slice(0, MAX_AIR_BURSTS)
    .filter((b): b is [number, number, number] => Array.isArray(b) && b.length === 3 && b.every(ok))
    .map(([x, y, z]) => ({ x, y, z }));
}

export function parseBooms(data: unknown): Vec3[] {
  const list = (data as { bm?: unknown } | null)?.bm;
  if (!Array.isArray(list)) return [];
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000;
  return list
    .slice(0, MAX_HITS)
    .filter((b): b is [number, number, number] => Array.isArray(b) && b.length === 3 && b.every(ok))
    .map(([x, y, z]) => ({ x, y, z }));
}

/** 飛行中的火箭、手榴彈（S35，使用者問別人看不看得到彈道）：火箭是起點與終點、手榴彈是起點與初速，別人照著畫一份（只有畫面）。 */
export type Shot = { kind: 'rocket' | 'shell' | 'bullet'; from: Vec3; to: Vec3 } | { kind: 'grenade'; from: Vec3; vel: Vec3 };
export type ShotWire = [kind: 0 | 1 | 2 | 3, x: number, y: number, z: number, a: number, b: number, c: number];

/** 別人狀態裡的 `sh: [[0 火箭／1 手榴彈／2 坦克砲彈（S128）／3 子彈曳光彈（S206）；舊分頁不認得的種類照樣跳過, 起點 xyz, 終點或初速 xyz], …]`（不可信，最多 MAX_HITS 個、數字要合理）。 */
/** 這一則要送的彈道：火箭、手榴彈、砲彈排前面，子彈只用剩下的名額（S206：火神機砲連發會把火箭擠掉；少畫幾發子彈沒關係）。 */
export function capShots(list: ShotWire[]): ShotWire[] {
  return [...list.filter((s) => s[0] !== 3), ...list.filter((s) => s[0] === 3)].slice(0, MAX_HITS);
}

export function parseShots(data: unknown): Shot[] {
  const list = (data as { sh?: unknown } | null)?.sh;
  if (!Array.isArray(list)) return [];
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000;
  const out: Shot[] = [];
  for (const s of list.slice(0, MAX_HITS)) {
    if (!Array.isArray(s) || s.length !== 7 || ![0, 1, 2, 3].includes(s[0]) || !s.slice(1).every(ok)) continue;
    const [k, x, y, z, a, b, c] = s as number[];
    const from = { x: x!, y: y!, z: z! };
    if (k === 0 || k === 2 || k === 3) out.push({ kind: k === 3 ? 'bullet' : k === 2 ? 'shell' : 'rocket', from, to: { x: a!, y: b!, z: c! } });
    // 手榴彈的初速要合理（丟出去約 5～6），太大的當壞資料
    else if (Math.hypot(a!, b!, c!) < 20) out.push({ kind: 'grenade', from, vel: { x: a!, y: b!, z: c! } });
  }
  return out;
}

/** 爆炸波及的人：離爆炸點水平 BLAST_RADIUS 內。 */
export function blastTargets(at: Point, people: (Point & { id: number })[], r = BLAST_RADIUS): number[] {
  return people.filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < r).map((p) => p.id);
}

const isWeapon = (w: unknown): w is Weapon => typeof w === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, w);

/** 被 weapon 打一下之後的血量（到 0 為止）。 */
export function hurt(hp: number, weapon: Weapon): number {
  return Math.max(0, hp - WEAPONS[weapon].damage);
}

/** 回血：sinceHit 秒沒受傷才開始，回到滿為止；倒地（0）不回。 */
export function regen(hp: number, sinceHit: number, dt: number): number {
  if (hp <= 0 || sinceHit < REGEN_DELAY) return hp;
  return Math.min(MAX_HP, hp + REGEN_RATE * dt);
}

/** 近戰打到誰：面前 range（拳頭 PUNCH_RANGE、小刀照 WEAPONS）內、左右各 60 度內最近的那個人；facing 是單位向量。 */
export function punchTarget(me: Point, facing: Point, others: (Point & { id: number })[], range = PUNCH_RANGE): number | null {
  let best: number | null = null;
  let bestDist = range;
  for (const o of others) {
    const dx = o.x - me.x;
    const dz = o.z - me.z;
    const d = Math.hypot(dx, dz);
    if (d >= bestDist || d < 1e-6) continue;
    if ((dx * facing.x + dz * facing.z) / d < PUNCH_ARC) continue;
    [best, bestDist] = [o.id, d];
  }
  return best;
}

/** 別人狀態裡打給自己（連線編號 me）的打擊，只留認得的武器、最多 MAX_HITS 個。 */
export function parseHits(data: unknown, me: number, wand = false): { w: Weapon; cop: boolean; how?: BlastCause; damage?: number }[] {
  const hits = (data as { hit?: unknown } | null)?.hit;
  if (!Array.isArray(hits)) return [];
  const out: { w: Weapon; cop: boolean; how?: BlastCause; damage?: number }[] = [];
  for (const h of hits.slice(0, MAX_HITS)) {
    const { to, w, t, cop, k, d } = (h ?? {}) as { to?: unknown; w?: unknown; t?: unknown; cop?: unknown; k?: unknown; d?: unknown };
    if (to !== me || !isWeapon(w) || t !== undefined) continue;
    const direct = wand && w === 'pistol' && k === 'spell-direct';
    const how = direct ? 'spell-direct' : isExplosive(w) && isBlastCause(k) && k !== 'spell-direct' ? k : undefined;
    // 魔法傷害由送的人算、不可信：魔杖直擊限魔法城，其他照爆炸武器上限
    const damage = how?.startsWith('spell-') && typeof d === 'number' && Number.isFinite(d) ? Math.min(direct ? MAX_HP : WEAPONS[w].damage, Math.max(1, Math.round(d))) : undefined;
    out.push({ w, cop: cop === 1 && isExplosive(w), ...(how ? { how } : {}), ...(damage !== undefined ? { damage } : {}) }); // 警察只有火箭
  }
  return out;
}

/** 別人射爆自己開的車的哪些輪胎（位元合起來）。 */
export function parseTires(data: unknown, me: number): number {
  const hits = (data as { hit?: unknown } | null)?.hit;
  if (!Array.isArray(hits)) return 0;
  let out = 0;
  for (const h of hits.slice(0, MAX_HITS)) {
    const { to, t } = (h ?? {}) as { to?: unknown; t?: unknown };
    if (to === me && Number.isInteger(t) && (t as number) > 0 && (t as number) < 16) out |= t as number;
  }
  return out;
}

export interface HitBudget {
  at: number; // 上次算的時間
  left: number; // 還能收幾下
}

/**
 * 同一人同一種武器的出手頻率上限：一口氣最多 HIT_BURST 下，之後每過一個冷卻補一下。
 * 用額度不用「跟上一下的間隔」：每 0.1 秒一則訊息時兩發步槍會在同一則、網路抖動也會讓兩則擠在一起，看間隔會丟掉（審查抓到）。
 */
export function allowHit(budget: HitBudget | undefined, now: number, weapon: Weapon): { ok: boolean; budget: HitBudget } {
  const left = budget ? Math.min(HIT_BURST, budget.left + (now - budget.at) / WEAPONS[weapon].cooldown) : HIT_BURST;
  // 1e-9：(10.1 − 10) / 0.1 會算成 0.999…
  return left >= 1 - 1e-9 ? { ok: true, budget: { at: now, left: Math.max(0, left - 1) } } : { ok: false, budget: { at: now, left } };
}

export type Gun = 'pistol' | 'rifle' | 'sniper' | 'rocket' | 'grenade' | 'minigun';
export const GUNS: Gun[] = ['pistol', 'rifle', 'sniper', 'rocket', 'grenade', 'minigun'];
export const GUN_LABELS: Record<Gun, string> = { pistol: '手槍', rifle: '步槍', sniper: '狙擊槍', rocket: '火箭筒', grenade: '手榴彈', minigun: '火神機砲' };
export const WEAPON_LABELS: Record<Weapon, string> = { punch: '拳頭', knife: '小刀', ...GUN_LABELS };
// 一個彈匣幾發；手榴彈一次拿一顆在手上，丟完 RELOAD 秒拿下一顆
export const MAG: Record<Gun, number> = { pistol: 12, rifle: 30, sniper: 5, rocket: 1, grenade: 1, minigun: Infinity }; // 火神機砲沒有彈匣（S74：打不空、不用換）
export const RELOAD: Record<Gun, number> = { pistol: 1.2, rifle: 1.8, sniper: 2.5, rocket: 3, grenade: 0.6, minigun: 0 }; // 換彈匣要幾秒

/**
 * 換彈匣動畫（p 是進度 0～1）：槍往側邊翻、往下沉（頭尾慢、中間最大），
 * 彈匣 0.1～0.4 往下掉出去、0.4～0.6 不見、0.6～0.85 新的推回去；mag 是彈匣掉出去多少（0 在槍裡、1 掉到底）。
 */
export function reloadPose(p: number): { tilt: number; mag: number; magVisible: boolean } {
  const ease = (t: number) => Math.min(1, Math.max(0, t)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, t)));
  const tilt = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
  if (p < 0.4) return { tilt, mag: ease((p - 0.1) / 0.3), magVisible: true };
  if (p < 0.6) return { tilt, mag: 1, magVisible: false };
  return { tilt, mag: 1 - ease((p - 0.6) / 0.25), magVisible: true };
}

export const PICK_RANGE = 0.4; // 走到東西（補血零食）多近撿得到
const BODY_RADIUS = 0.12; // 身體當成站著的圓柱：半徑、高（跟角色 AVATAR_HEIGHT 一樣）
const BODY_HEIGHT = 0.47;

/**
 * 開槍打到誰（S35-3）：從 eye 沿 dir（準心方向）的射線，最先碰到的人（站著的圓柱，腳在 y）；
 * 超過 range 或比 wall（射線先碰到建築的距離）遠的不算。沒打到回 null。
 */
export function shotTarget(
  eye: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  people: { id: number; x: number; y: number; z: number }[],
  range: number,
  wall: number
): number | null {
  const len = Math.hypot(dir.x, dir.y, dir.z);
  const h2 = dir.x * dir.x + dir.z * dir.z;
  if (len < 1e-9 || h2 < 1e-9) return null;
  let best: number | null = null;
  let bestDist = Math.min(range, wall);
  for (const p of people) {
    // 射線離這個人的中心線水平最近的地方
    const t = ((p.x - eye.x) * dir.x + (p.z - eye.z) * dir.z) / h2;
    if (t <= 0) continue;
    if (Math.hypot(eye.x + dir.x * t - p.x, eye.z + dir.z * t - p.z) > BODY_RADIUS) continue;
    const y = eye.y + dir.y * t;
    if (y < p.y || y > p.y + BODY_HEIGHT) continue;
    const dist = t * len;
    if (dist < bestDist) [best, bestDist] = [p.id, dist];
  }
  return best;
}

const WHEEL_DEAD = 20; // 選盤：滑鼠離中心這麼近（像素）不選
export const WHEEL_SLOTS: Weapon[] = ['punch', 'knife', 'pistol', 'rifle', 'minigun', 'sniper', 'rocket', 'grenade']; // 從正上方順時針平均排一圈

/** 選盤上的一格：武器，或立體機動裝置（S197：調查兵團角色才有，選了就是鉤索加雙刀）。 */
export type WheelPick = Weapon | 'odm';
export const ODM_LABEL = '立體機動裝置';
/** 這次選盤有哪幾格：調查兵團角色多一格立體機動裝置（排在最後）；巨人城（S233，`titan`）只有立體機動裝置；魔法城（S229 `CityTheme.wand`）只有魔杖（內部是手槍）。 */
export const wheelSlots = (odm: boolean, titan = false, wand = false): WheelPick[] => {
  if (titan) return ['odm'];
  if (wand) return ['pistol'];
  return odm ? [...WHEEL_SLOTS, 'odm'] : WHEEL_SLOTS;
};

/** 第 i 格在選盤上的角度（弧度，0 正上方、順時針為正），n 是總格數。 */
export const wheelAngle = (i: number, n = WHEEL_SLOTS.length) => (i * 2 * Math.PI) / n;

/** 換槍選盤（S35-3）：打開後滑鼠累計移動（dx 往右、dy 往下為正）指向哪一格。 */
export function wheelSlot(dx: number, dy: number, slots: WheelPick[] = WHEEL_SLOTS): WheelPick | null {
  if (Math.hypot(dx, dy) < WHEEL_DEAD) return null;
  const n = slots.length;
  const k = Math.round(Math.atan2(dx, -dy) / ((2 * Math.PI) / n));
  return slots[(k + n) % n]!;
}

type Vec3 = { x: number; y: number; z: number };
const CAR_HALF_LEN = 0.6; // 汽車車身長約 1.2、寬約 0.6、高約 0.4（射擊回饋判斷打到車用；同 drive.ts 的 CAR_BODY）
const CAR_HALF_W = 0.3;
const CAR_TOP = 0.4;

/** 射線碰到方盒（box 的水平範圍、高從地面到 top）的距離與那一面朝外的方向；沒碰到回 null。dir 不用是單位向量。 */
export function rayBox(eye: Vec3, dir: Vec3, box: { minX: number; maxX: number; minZ: number; maxZ: number }, top: number): { dist: number; normal: Vec3 } | null {
  let near = 0;
  let far = Infinity;
  let normal: Vec3 = { x: 0, y: 1, z: 0 };
  const axes: [keyof Vec3, number, number][] = [['x', box.minX, box.maxX], ['y', 0, top], ['z', box.minZ, box.maxZ]];
  for (const [k, lo, hi] of axes) {
    const o = eye[k];
    const d = dir[k];
    if (Math.abs(d) < 1e-12) {
      if (o < lo || o > hi) return null;
      continue;
    }
    let t1 = (lo - o) / d;
    let t2 = (hi - o) / d;
    let sign = -1; // 從 lo 那面進來，朝外是負方向
    if (t1 > t2) [t1, t2, sign] = [t2, t1, 1];
    if (t1 > near) {
      near = t1;
      normal = { x: 0, y: 0, z: 0, [k]: sign };
    }
    far = Math.min(far, t2);
    if (near > far) return null;
  }
  if (near <= 0) return null; // 起點在盒子裡或盒子在背後
  return { dist: near * Math.hypot(dir.x, dir.y, dir.z), normal };
}

/** 射線碰到車身（以 car 中心、朝 heading 的長方體）的距離；沒碰到回 null。 */
export function rayCar(eye: Vec3, dir: Vec3, car: { x: number; z: number; heading: number; body?: { len: number; w: number } }): number | null {
  // 換到車的座標：a 沿車頭、b 沿車的左邊（跟 drive.ts 一樣：車頭 (sin h, cos h)、左 (cos h, −sin h)）
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const local = (x: number, z: number) => ({ x: x * fx + z * fz, z: x * fz - z * fx });
  const e = local(eye.x - car.x, eye.z - car.z);
  const d = local(dir.x, dir.z);
  const { len, w } = car.body ?? { len: CAR_HALF_LEN, w: CAR_HALF_W }; // 摩托車（S43）比較短、窄
  const hit = rayBox({ x: e.x, y: eye.y, z: e.z }, { x: d.x, y: dir.y, z: d.z }, { minX: -len, maxX: len, minZ: -w, maxZ: w }, CAR_TOP);
  return hit?.dist ?? null;
}

const TIRE_TOP = 0.13; // 打在車身這個高度以下才算輪胎
const AXLE = 0.4; // 前後輪各離車身中心多遠
const TIRE_HALF = 0.14; // 輪胎沿車頭方向的半長

/** 射中車的那一點是哪個輪胎（S35 爆胎）：位元 1 左前、2 右前、4 左後、8 右後，不是輪胎回 0。dist 是 rayCar 的距離、dir 要是單位向量。 */
export function carTire(eye: Vec3, dir: Vec3, dist: number, car: { x: number; z: number; heading: number }): number {
  const x = eye.x + dir.x * dist - car.x;
  const z = eye.z + dir.z * dist - car.z;
  if (eye.y + dir.y * dist > TIRE_TOP) return 0;
  const a = x * Math.sin(car.heading) + z * Math.cos(car.heading); // 沿車頭
  const b = x * Math.cos(car.heading) - z * Math.sin(car.heading); // 往左
  if (Math.abs(Math.abs(a) - AXLE) > TIRE_HALF) return 0;
  return (a > 0 ? 1 : 4) * (b > 0 ? 1 : 2);
}

/** 往下打碰到地面（y = 0）的距離；水平或往上回 null。 */
export function rayGround(eye: Vec3, dir: Vec3): number | null {
  if (dir.y >= 0) return null;
  return (-eye.y / dir.y) * Math.hypot(dir.x, dir.y, dir.z);
}
