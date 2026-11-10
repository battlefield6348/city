import { grenadeLaunch } from '../grenadeCharge';
import { OBLIQUE } from './grid';

type P3 = { x: number; y: number; z: number };

/** 2D 打得到的一個目標：at 是要打的那一點（世界座標），kind 決定它在畫面上的圖有多大。 */
export interface AimTarget { at: P3; kind: 'person' | 'car' | 'air'; ground?: number } // ground：人、車腳下的高度（站在高架上要往北畫）

// 圖在地面座標上蓋住的範圍（相對「腳下／中心」；斜俯視再整個往北挪 OBLIQUE × 高度）：
// 人的圖腳踩在位置上、身體往北一格；車、飛機以中心為準
const BOX = { person: { w: 0.5, n: 1, s: 0.1 }, car: { w: 0.8, n: 0.8, s: 0.8 }, air: { w: 1.5, n: 1.5, s: 1.5 } } as const;

/** 游標在哪個目標的圖上（重疊時取最南、畫在最前面的）；都不在是 null。 */
export function targetAt(cursor: { x: number; z: number }, list: AimTarget[]): AimTarget | null {
  let best: AimTarget | null = null;
  for (const t of list) {
    const b = BOX[t.kind];
    const z = t.at.z - OBLIQUE * (t.kind === 'air' ? t.at.y : (t.ground ?? 0));
    if (Math.abs(cursor.x - t.at.x) > b.w || cursor.z < z - b.n || cursor.z > z + b.s) continue;
    if (!best || t.at.z > best.at.z) best = t;
  }
  return best;
}

/**
 * 2D 開槍瞄哪一點（S121 第 3 段）：游標落在誰的圖上就打他的實際位置（使用者回報：明明瞄在人上卻打不到——
 * 人的圖畫在腳的北邊一格，照游標打會從他北邊擦過去）；都沒有就照 from 的高度（胸口）平射到游標。
 */
export function aimPoint(from: P3, cursor: { x: number; z: number }, list: AimTarget[]): P3 {
  return targetAt(cursor, list)?.at ?? { x: cursor.x, y: from.y, z: cursor.z };
}

/** 2D 丟手榴彈的初速：落點是游標（dx、dz 是到游標的水平距離），蓄力（power）只決定最遠丟得到哪；同高度落地。 */
export function lob(dx: number, dz: number, power: number, gravity: number): P3 {
  const { speed, up } = grenadeLaunch(power);
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: 0, y: up, z: 0 };
  const h = Math.min(speed, d / ((2 * up) / gravity));
  return { x: (dx / d) * h, y: up, z: (dz / d) * h };
}
