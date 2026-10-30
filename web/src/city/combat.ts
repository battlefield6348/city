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
const MAX_HITS = 4; // 一則訊息最多收幾個打擊
const JITTER = 0.6; // 出手頻率容許比冷卻快多少（網路抖動會讓兩則擠在一起）

export type Weapon = 'punch';

// 每種武器：一下扣多少血、多久能再出手（秒）
export const WEAPONS: Record<Weapon, { damage: number; cooldown: number }> = {
  punch: { damage: 20, cooldown: 0.5 }
};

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

/** 出拳打到誰：面前 PUNCH_RANGE 內、左右各 60 度內最近的那個人；facing 是單位向量。 */
export function punchTarget(me: Point, facing: Point, others: (Point & { id: number })[]): number | null {
  let best: number | null = null;
  let bestDist = PUNCH_RANGE;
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
    const { to, w } = (h ?? {}) as { to?: unknown; w?: unknown };
    if (to === me && isWeapon(w)) out.push(w);
  }
  return out;
}

/** 同一人同一種武器上次打中在 last 秒，now 這次算不算（比冷卻快太多的不算）。 */
export function allowHit(last: number | undefined, now: number, weapon: Weapon): boolean {
  return last === undefined || now - last >= WEAPONS[weapon].cooldown * JITTER;
}

export type Gun = 'pistol' | 'rifle' | 'sniper';
export const GUNS: Gun[] = ['pistol', 'rifle', 'sniper'];
export const GUN_LABELS: Record<Gun, string> = { pistol: '手槍', rifle: '步槍', sniper: '狙擊槍' };
export const MAG: Record<Gun, number> = { pistol: 12, rifle: 30, sniper: 5 }; // 撿到一把有幾發
export const PICK_RANGE = 0.4; // 走到藏槍點多近撿得到
export const GUN_RESPAWN = 60; // 被撿走多久再出現（秒，電腦時間；使用者決定先撿先贏）
const BEHIND = 0.2; // 藏在建築背面離牆多遠

export interface GunSpot extends Point {
  gun: Gun;
}

/**
 * 藏槍點（S35-2）：依單號挑幾棟建築，放在它背面（門的反方向，通常不靠馬路）外面一點，被建築或物體擋住就跳過；
 * 種類照順序輪流。每個分頁算出來一樣，誰撿走由車流主機決定。
 */
export function gunSpots(layout: CityLayout): GunSpot[] {
  const boxes = [...blockers(layout, 0.05), ...propBlockers(layout, 0.05)];
  const districts = new Map(layout.districts.map((d) => [d.key, d]));
  const list = layout.buildings.filter((b) => b.floors > 0).sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  const want = Math.min(9, Math.max(3, Math.round(list.length / 10)));
  const spots: GunSpot[] = [];
  for (let k = 0; k < list.length && spots.length < want; k += Math.max(1, Math.floor(list.length / want))) {
    const b = list[k]!;
    const d = districts.get(b.districtKey)!;
    const door = DOOR_DIR[doorSide(b, d)];
    const reach = b.size / 2 + BEHIND;
    const p = { x: b.x - door.x * reach, z: b.z - door.z * reach };
    const inDistrict = p.x > d.x && p.x < d.x + d.width && p.z > d.z && p.z < d.z + d.depth;
    if (!inDistrict || boxes.some((o) => p.x > o.minX && p.x < o.maxX && p.z > o.minZ && p.z < o.maxZ)) continue;
    spots.push({ ...p, gun: GUNS[spots.length % GUNS.length]! });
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
