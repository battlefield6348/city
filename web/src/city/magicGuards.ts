// S229 魔法衛兵（2026-12-08 使用者）：魔法城的警察改成穿長袍的衛兵，徒步、從傳送光圈現身、施法打人。
// 純函式：人數、現身地點；AI、血量、倒地、同步照警察（police.ts 的 Cop、copThink、packPolice）

export interface GuardPoint { x: number; z: number }

export const GUARDS_PER_STAR = 2; // 1 星 2 個、2 星 4 個、3 星 6 個
export const GUARD_SPAWN_EVERY = 1.2; // 不夠人時隔幾秒補一個（一個一個冒出來，不是一次全部）
export const GUARD_SPAWN_MIN = 6; // 現身離你多遠（視線外優先）
export const GUARD_SPAWN_MAX = 12;
export const GUARD_PORTAL_SECONDS = 1.4; // 傳送光圈留多久
export const MUSOU_CHARGE = 5;
export const MUSOU_SECONDS = 8;
// 守護靈衝鋒：按住左鍵每 MUSOU_OWL_INTERVAL 放一隻，自己追最近的魔法兵、撞倒一個轉向 MUSOU_OWL_CHAIN 內下一個，每個打 MUSOU_OWL_DAMAGE（一般魔法兵一下倒）
export const MUSOU_OWL_INTERVAL = 0.6;
export const MUSOU_OWL_RANGE = 30; // 一隻總共飛多遠（追著轉彎會比直線多）
export const MUSOU_OWL_CHAIN = 10;
export const MUSOU_OWL_SPEED = 16;
export const MUSOU_OWL_RADIUS = 1.1;
export const MUSOU_OWL_DAMAGE = 100;

export const GUARD_CAST_INTERVAL = 1.9;
export const GUARD_HIT_RADIUS = 0.27;
export const guardHitChance = (distance: number, riding: boolean) =>
  Math.max(0.1, Math.min(0.45, 0.48 - distance * 0.028 - (riding ? 0.08 : 0)));

export const GUARD_BOLT = '#9fdcff'; // 衛兵的光彈顏色（藍白；玩家的光彈是金色）
export const GUARD_TRIES = 24;

export const guardsFor = (stars: number) => Math.max(0, Math.min(3, stars)) * GUARDS_PER_STAR;

/**
 * 找一個現身點：離 target GUARD_SPAWN_MIN～MAX、ok 通過（站得住），看不到你的（hidden）優先；
 * 試 GUARD_TRIES 次都看得到就退回第一個站得住的，都站不住回 null。
 */
export function guardSpawnSpot(target: GuardPoint, rng: () => number, ok: (p: GuardPoint) => boolean, hidden: (p: GuardPoint) => boolean): GuardPoint | null {
  let fallback: GuardPoint | null = null;
  for (let i = 0; i < GUARD_TRIES; i++) {
    const a = rng() * Math.PI * 2;
    const r = GUARD_SPAWN_MIN + rng() * (GUARD_SPAWN_MAX - GUARD_SPAWN_MIN);
    const p = { x: target.x + Math.cos(a) * r, z: target.z + Math.sin(a) * r };
    if (!ok(p)) continue;
    if (hidden(p)) return p;
    fallback ??= p;
  }
  return fallback;
}
