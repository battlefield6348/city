// 飛機撞樓倒塌（S63，使用者要求；純函式）：只是畫面效果，不改單的資料。
// 倒下 COLLAPSE_FALL 秒壓成瓦礫，瓦礫留 RUBBLE_SECONDS 秒，再花 REBUILD_SECONDS 秒原地長回來；之後還能再撞。
import type { Point } from './walk';

export const COLLAPSE_FALL = 2.5;
export const RUBBLE_SECONDS = 60;
export const REBUILD_SECONDS = 3;
export const COLLAPSE_TOTAL = COLLAPSE_FALL + RUBBLE_SECONDS + REBUILD_SECONDS;
export const RUBBLE = 0.06; // 瓦礫剩原本高度的幾成
const MAX_TILT = 0.12; // 倒到一半往一邊歪多少（弧度）

// 旁邊的人：貼著牆（離占地 CRUSH_REACH 內）壓死，HURT_REACH 內被砸到扣 COLLAPSE_DAMAGE
export const CRUSH_REACH = 0.4;
export const HURT_REACH = 1.5;
export const COLLAPSE_DAMAGE = 40;
export const MAX_COLLAPSES = 2; // 一則訊息最多幾棟

/** 倒塌到第 age 秒的樣子：squash 是垂直縮放（1 原狀），tilt 是歪的角度；倒完重建好回 null。 */
export function collapseShape(age: number): { squash: number; tilt: number } | null {
  if (age < 0 || age >= COLLAPSE_TOTAL) return null;
  if (age < COLLAPSE_FALL) {
    const p = age / COLLAPSE_FALL;
    return { squash: 1 - (1 - RUBBLE) * p * p, tilt: MAX_TILT * Math.sin(p * Math.PI) }; // 先慢後快，像撐不住垮下來
  }
  const back = age - COLLAPSE_FALL - RUBBLE_SECONDS;
  if (back < 0) return { squash: RUBBLE, tilt: 0 };
  const p = back / REBUILD_SECONDS;
  return { squash: RUBBLE + (1 - RUBBLE) * (1 - (1 - p) * (1 - p)), tilt: 0 };
}

/** 人在 p（占地中心 b、邊長 size）旁邊被砸到：'dead' 壓死、數字是扣血、0 沒事。 */
export function crushDamage(b: Point & { size: number }, p: Point): 'dead' | number {
  const dx = Math.max(0, Math.abs(p.x - b.x) - b.size / 2);
  const dz = Math.max(0, Math.abs(p.z - b.z) - b.size / 2);
  const d = Math.hypot(dx, dz);
  if (d < CRUSH_REACH) return 'dead';
  return d < HURT_REACH ? COLLAPSE_DAMAGE : 0;
}

/** 別人狀態裡的 cl（倒塌的建築單號）：不可信，只收是字串、在 known 裡的，最多 MAX_COLLAPSES 個。 */
export function parseCollapses(data: unknown, known: (key: string) => boolean): string[] {
  const cl = (data as { cl?: unknown } | null)?.cl;
  if (!Array.isArray(cl)) return [];
  return cl.slice(0, MAX_COLLAPSES).filter((k): k is string => typeof k === 'string' && known(k));
}
