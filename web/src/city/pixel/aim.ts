import { grenadeLaunch } from '../grenadeCharge';

type P3 = { x: number; y: number; z: number };

const AIR_PICK = 1.2; // 游標離空中的東西（直升機）多近算指著它（世界單位）

/** 2D 開槍瞄哪一點（S121 第 3 段）：游標指著空中的東西就瞄它的中心，不然照 from 的高度（胸口）平射到游標。 */
export function aimPoint(from: P3, cursor: { x: number; z: number }, air: P3[]): P3 {
  return air.find((a) => Math.hypot(a.x - cursor.x, a.z - cursor.z) <= AIR_PICK) ?? { x: cursor.x, y: from.y, z: cursor.z };
}

/** 2D 丟手榴彈的初速：落點是游標（dx、dz 是到游標的水平距離），蓄力（power）只決定最遠丟得到哪；同高度落地。 */
export function lob(dx: number, dz: number, power: number, gravity: number): P3 {
  const { speed, up } = grenadeLaunch(power);
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: 0, y: up, z: 0 };
  const h = Math.min(speed, d / ((2 * up) / gravity));
  return { x: (dx / d) * h, y: up, z: (dz / d) * h };
}
