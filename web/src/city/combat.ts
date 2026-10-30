// 攻擊（S35，純函式，不碰 Three.js）：血量、回血、出拳打到誰、驗證別人送來的打擊。
// 打中由出手的一方判定、送「打中誰、用什麼武器」；扣多少血由被打的人照武器自己算（對方送不了任意傷害），
// 血量與倒地也由被打的人自己決定（跟 S33 被車撞死一樣，位置與狀態由自己的分頁決定）。

import type { Point } from './walk';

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
