// 渡海到其他城市（S249，純函式）：新人村碼頭的售票處、目的地清單、船出港的位置。
import type { Point } from './walk';
import { PIER_RAMP, pierWorld, type Pier } from './pier';

export const FERRY_REACH = 1.2; // 站在售票處這麼近按 E
export const SAIL_SECONDS = 10; // 船出港多久後換城（整頁重新載入）
const SAIL_FROM = 4; // 船從碼頭尖端再往海多遠出發（停著的郵輪、快艇在尖端兩側）
const SAIL_ACCEL = 1.2; // 出港加速度（每秒平方）
const SAIL_TOP = 9; // 最快多快

/** 售票處：棧板上、斜坡剛爬上來那裡的中線（停著的船都靠海上那頭，這裡不會先跳出上船提示）。 */
export function ferryDesk(p: Pier): Point {
  return pierWorld(p, PIER_RAMP + 0.5, 0);
}

export function nearFerry(p: Pier, q: Point): boolean {
  const d = ferryDesk(p);
  return Math.hypot(q.x - d.x, q.z - d.z) < FERRY_REACH;
}

/** 目的地：預設城市（id 0）加每個團隊的城市，排除自己現在這座（team null 是預設城市）。 */
export function ferryCities(teams: readonly { id: number; name: string }[], team: number | null): { id: number; name: string }[] {
  return [{ id: 0, name: '預設城市' }, ...teams.map((t) => ({ id: t.id, name: `${t.name}城市` }))].filter((c) => c.id !== (team ?? 0));
}

/** 出港 t 秒時船在哪：從碼頭尖端外直直往海開，先加速到 SAIL_TOP 再等速。 */
export function sailPose(p: Pier, t: number): Point & { heading: number; speed: number } {
  const tt = Math.max(0, t);
  const reach = SAIL_TOP / SAIL_ACCEL; // 幾秒加速到最快
  const s = tt < reach ? 0.5 * SAIL_ACCEL * tt * tt : 0.5 * SAIL_TOP * reach + SAIL_TOP * (tt - reach);
  return { ...pierWorld(p, p.len + SAIL_FROM + s, 0), heading: p.heading, speed: Math.min(SAIL_TOP, SAIL_ACCEL * tt) };
}
