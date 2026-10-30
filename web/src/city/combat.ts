// 攻擊（S35，純函式，不碰 Three.js）：血量、回血、出拳打到誰、驗證別人送來的打擊。
// 打中由出手的一方判定、送「打中誰、用什麼武器」；扣多少血由被打的人照武器自己算（對方送不了任意傷害），
// 血量與倒地也由被打的人自己決定（跟 S33 被車撞死一樣，位置與狀態由自己的分頁決定）。

import type { CityLayout } from './layout';
import { DOOR_DIR, doorSide } from './model';
import { blockers, propBlockers, type Point } from './walk';

export const MAX_HP = 100;
const REGEN_DELAY = 5; // 多久沒受傷開始回血（秒）
const REGEN_RATE = 10; // 每秒回多少
export const PUNCH_RANGE = 0.55; // 拳頭打得到多遠（約 2 公尺，從兩人中心算）
const PUNCH_ARC = Math.cos(Math.PI / 3); // 面前左右各 60 度內
export const MAX_HITS = 4; // 一則訊息最多送、收幾個打擊
const HIT_BURST = 2; // 同一人同一種武器一口氣最多收幾下

// 近戰（拳頭、小刀）人人都有、不用撿；槍與手榴彈要撿或照設定發，有彈匣與備彈
export type Weapon = 'punch' | 'knife' | Gun;
/** 拿在手上看得到的（拳頭以外）。 */
export type HeldKind = Exclude<Weapon, 'punch'>;
/** 是槍（含手榴彈，有彈匣與備彈），不是近戰。 */
export const isGun = (w: Weapon): w is Gun => w !== 'punch' && w !== 'knife';
/** 會爆炸的（範圍傷害、炸車、擊落直升機）。 */
export const isExplosive = (w: Weapon) => w === 'rocket' || w === 'grenade';
export interface Hit {
  to: number; // 打中誰（連線編號）
  w: Weapon;
  t?: number; // 打的是他開的車的輪胎（S35 爆胎，位元同 carTire）；不扣血
}

// 每種武器：一下扣多少血、多久能再出手（秒）、射程（單位；1 單位約 3.75 公尺）
export const WEAPONS: Record<Weapon, { damage: number; cooldown: number; range: number }> = {
  punch: { damage: 20, cooldown: 0.5, range: PUNCH_RANGE },
  knife: { damage: 50, cooldown: 0.6, range: 0.65 }, // 兩刀倒地（S35，使用者要求），比拳頭遠一點
  pistol: { damage: 34, cooldown: 0.35, range: 30 }, // 3 槍倒地
  rifle: { damage: 25, cooldown: 0.1, range: 50 }, // 4 槍，按住連發
  sniper: { damage: 100, cooldown: 1.5, range: 120 }, // 1 槍，右鍵開鏡
  rocket: { damage: 100, cooldown: 1, range: 80 }, // 打到的地方爆炸，BLAST_RADIUS 內的人都倒地
  grenade: { damage: 100, cooldown: 0.6, range: 0 } // 丟出去 GRENADE_FUSE 秒後爆炸（S35，使用者要求），同火箭
};
export const BLAST_RADIUS = 0.8; // 火箭爆炸半徑（約 3 公尺）

/** 別人狀態裡的爆炸位置 `bm: [[x, y, z], …]`（S35 火箭，畫爆炸動畫用；不可信，最多 MAX_HITS 個、座標要是合理的數字）。 */
export function parseBooms(data: unknown): Vec3[] {
  const list = (data as { bm?: unknown } | null)?.bm;
  if (!Array.isArray(list)) return [];
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000;
  return list
    .slice(0, MAX_HITS)
    .filter((b): b is [number, number, number] => Array.isArray(b) && b.length === 3 && b.every(ok))
    .map(([x, y, z]) => ({ x, y, z }));
}

/** 爆炸波及的人：離爆炸點水平 BLAST_RADIUS 內。 */
export function blastTargets(at: Point, people: (Point & { id: number })[]): number[] {
  return people.filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < BLAST_RADIUS).map((p) => p.id);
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
export function parseHits(data: unknown, me: number): Weapon[] {
  const hits = (data as { hit?: unknown } | null)?.hit;
  if (!Array.isArray(hits)) return [];
  const out: Weapon[] = [];
  for (const h of hits.slice(0, MAX_HITS)) {
    const { to, w, t } = (h ?? {}) as { to?: unknown; w?: unknown; t?: unknown };
    if (to === me && isWeapon(w) && t === undefined) out.push(w);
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

export type Gun = 'pistol' | 'rifle' | 'sniper' | 'rocket' | 'grenade';
export const GUNS: Gun[] = ['pistol', 'rifle', 'sniper', 'rocket', 'grenade'];
export const GUN_LABELS: Record<Gun, string> = { pistol: '手槍', rifle: '步槍', sniper: '狙擊槍', rocket: '火箭筒', grenade: '手榴彈' };
export const WEAPON_LABELS: Record<Weapon, string> = { punch: '拳頭', knife: '小刀', ...GUN_LABELS };
// 一個彈匣幾發；手榴彈一次拿一顆在手上，丟完 RELOAD 秒拿下一顆（「備彈」是身上其他的）
export const MAG: Record<Gun, number> = { pistol: 12, rifle: 30, sniper: 5, rocket: 1, grenade: 1 };
export const PICKUP: Record<Gun, number> = { ...MAG, grenade: 3 }; // 撿到一個有幾發（沒有同種的話先裝滿彈匣、其餘當備彈）
export const RELOAD: Record<Gun, number> = { pistol: 1.2, rifle: 1.8, sniper: 2.5, rocket: 3, grenade: 0.6 }; // 換彈匣要幾秒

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

/** 走進城市的基礎配備：每把槍彈匣、備彈幾發，手上拿哪一把。 */
export interface Loadout {
  weapon: Weapon;
  guns: Partial<Record<Gun, { ammo: number; reserve: number }>>;
}
export const DEFAULT_LOADOUT: Loadout = { weapon: 'rifle', guns: { pistol: { ammo: 12, reserve: 12 }, rifle: { ammo: 30, reserve: 30 } } };
const MAX_RESERVE = 999;

/**
 * 設定檔 city-config.json 的 starter（S35，使用者要用設定檔調，不改程式）：不認得的槍跳過，
 * 彈匣夾到 MAG、備彈夾到 0～MAX_RESERVE，手上那把沒發就拿第一把（都沒有是拳頭）；整份壞掉或沒有 starter 回 DEFAULT_LOADOUT。
 */
export function parseLoadout(data: unknown): Loadout {
  const s = (data as { starter?: unknown } | null)?.starter as { weapon?: unknown; guns?: unknown } | undefined;
  if (!s || typeof s.guns !== 'object' || s.guns === null) return DEFAULT_LOADOUT;
  const guns: Loadout['guns'] = {};
  const int = (n: unknown, max: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(max, Math.floor(n))) : 0);
  for (const g of GUNS) {
    const v = (s.guns as Record<string, { ammo?: unknown; reserve?: unknown } | undefined>)[g];
    if (!v || typeof v !== 'object') continue;
    const ammo = int(v.ammo, MAG[g]);
    const reserve = int(v.reserve, MAX_RESERVE);
    if (ammo + reserve > 0) guns[g] = { ammo, reserve };
  }
  const first = GUNS.find((g) => guns[g]) ?? 'punch';
  const weapon = s.weapon === 'punch' || s.weapon === 'knife' || (GUNS.includes(s.weapon as Gun) && guns[s.weapon as Gun]) ? (s.weapon as Weapon) : first;
  return { weapon, guns };
}

/** 換彈匣：從備彈補到彈匣滿，回傳 [彈匣, 備彈]。 */
export function reload(gun: Gun, loaded: number, reserve: number): [number, number] {
  const n = Math.min(MAG[gun] - loaded, reserve);
  return [loaded + n, reserve - n];
}
export const PICK_RANGE = 0.4; // 走到藏槍點多近撿得到
export const GUN_RESPAWN = 60; // 被撿走多久再出現（秒，電腦時間；使用者決定先撿先贏）
const BEHIND = 0.2; // 藏在建築背面離牆多遠
export const SPOT_GAP = 10; // 藏槍點彼此至少隔多遠（約 37 公尺；使用者：不要走幾步就撿到下一把）
// 第幾個藏槍點放哪種：前三個各一把，之後手槍最多、步槍其次，狙擊槍只有一把（使用者決定）
// 火箭筒（S35，使用者要求）只有一把、放第四個點：很小的城市只有三個點時沒有
// 手榴彈（S35）放第六個點
const SPOT_ORDER: Gun[] = ['pistol', 'rifle', 'sniper', 'rocket', 'rifle', 'grenade', 'pistol', 'rifle', 'pistol'];

export interface GunSpot extends Point {
  gun: Gun;
}

/**
 * 藏槍點（S35-2）：依單號挑幾棟建築，放在它背面（門的反方向，通常不靠馬路）外面一點，被建築或物體擋住、
 * 離已經挑的點不到 SPOT_GAP 就跳過（不夠就少放幾個）；種類照 SPOT_ORDER。每個分頁算出來一樣，誰撿走由車流主機決定。
 */
export function gunSpots(layout: CityLayout): GunSpot[] {
  const boxes = [...blockers(layout, 0.05), ...propBlockers(layout, 0.05)];
  const districts = new Map(layout.districts.map((d) => [d.key, d]));
  const list = layout.buildings.filter((b) => b.floors > 0).sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  const want = Math.min(9, Math.max(3, Math.round(list.length / 10)));
  const spots: GunSpot[] = [];
  // 先每隔幾棟挑一棟（散開），隔太近被跳過不夠的話再從頭依序補
  const stride = Math.max(1, Math.floor(list.length / want));
  const order = [...list.filter((_, k) => k % stride === 0), ...list.filter((_, k) => k % stride !== 0)];
  for (const b of order) {
    if (spots.length >= want) break;
    const d = districts.get(b.districtKey)!;
    const door = DOOR_DIR[doorSide(b, d)];
    const reach = b.size / 2 + BEHIND;
    const p = { x: b.x - door.x * reach, z: b.z - door.z * reach };
    const inDistrict = p.x > d.x && p.x < d.x + d.width && p.z > d.z && p.z < d.z + d.depth;
    if (!inDistrict || boxes.some((o) => p.x > o.minX && p.x < o.maxX && p.z > o.minZ && p.z < o.maxZ)) continue;
    if (spots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < SPOT_GAP)) continue;
    spots.push({ ...p, gun: SPOT_ORDER[spots.length]! });
  }
  return spots;
}

/** 走到哪個藏槍點旁邊（PICK_RANGE 內最近、available 的），沒有回 null。 */
export function nearSpot(p: Point, spots: GunSpot[], available: (i: number) => boolean): number | null {
  let best: number | null = null;
  let bestDist = PICK_RANGE;
  spots.forEach((s, i) => {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < bestDist && available(i)) [best, bestDist] = [i, d];
  });
  return best;
}

export interface Pickup {
  until: number; // 電腦時間（秒）這之後再出現
  by: number; // 誰撿走的（連線編號；主機自己一個人時是 0）
}

/** 主機狀態裡的被撿走清單 `gp: [[點, until, by]]`（不可信）；沒帶 gp 回 null（不是主機送的或舊版）。 */
export function parsePickups(data: unknown, count: number): Map<number, Pickup> | null {
  const gp = (data as { gp?: unknown } | null)?.gp;
  if (!Array.isArray(gp)) return null;
  const out = new Map<number, Pickup>();
  for (const row of gp.slice(0, count)) {
    if (!Array.isArray(row)) continue;
    const [i, until, by] = row as unknown[];
    if (Number.isInteger(i) && (i as number) >= 0 && (i as number) < count && typeof until === 'number' && Number.isFinite(until) && Number.isInteger(by)) {
      out.set(i as number, { until, by: by as number });
    }
  }
  return out;
}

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
export const WHEEL_SLOTS: Weapon[] = ['punch', 'knife', 'pistol', 'rifle', 'sniper', 'rocket', 'grenade']; // 從正上方順時針平均排一圈

/** 第 i 格在選盤上的角度（弧度，0 正上方、順時針為正）。 */
export const wheelAngle = (i: number) => (i * 2 * Math.PI) / WHEEL_SLOTS.length;

/** 換槍選盤（S35-3）：打開後滑鼠累計移動（dx 往右、dy 往下為正）指向哪一格。 */
export function wheelSlot(dx: number, dy: number): Weapon | null {
  if (Math.hypot(dx, dy) < WHEEL_DEAD) return null;
  const n = WHEEL_SLOTS.length;
  const k = Math.round(Math.atan2(dx, -dy) / ((2 * Math.PI) / n));
  return WHEEL_SLOTS[(k + n) % n]!;
}

type Vec3 = { x: number; y: number; z: number };
const CAR_HALF_LEN = 0.6; // 車身長約 1.2、寬約 0.6、高約 0.4（射擊回饋判斷打到車用）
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
export function rayCar(eye: Vec3, dir: Vec3, car: { x: number; z: number; heading: number }): number | null {
  // 換到車的座標：a 沿車頭、b 沿車的左邊（跟 drive.ts 一樣：車頭 (sin h, cos h)、左 (cos h, −sin h)）
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const local = (x: number, z: number) => ({ x: x * fx + z * fz, z: x * fz - z * fx });
  const e = local(eye.x - car.x, eye.z - car.z);
  const d = local(dir.x, dir.z);
  const hit = rayBox({ x: e.x, y: eye.y, z: e.z }, { x: d.x, y: dir.y, z: d.z }, { minX: -CAR_HALF_LEN, maxX: CAR_HALF_LEN, minZ: -CAR_HALF_W, maxZ: CAR_HALF_W }, CAR_TOP);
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
