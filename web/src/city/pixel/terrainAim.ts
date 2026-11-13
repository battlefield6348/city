import { OBLIQUE } from './grid';
type Point3 = { x: number; y: number; z: number };
type Height = (p: { x: number; z: number }) => number;

/** 從高處往下找游標真正碰到的山面。畫面 z = 世界 z − OBLIQUE × 顯示高度。 */
export function pixelSurfacePoint(cursor: { x: number; z: number }, height: Height, top = 64, bottom = -16): Point3 {
  const at = (y: number) => ({ x: cursor.x, z: cursor.z + OBLIQUE * y });
  let previous = top;
  for (let y = top; y >= bottom; y -= 0.5) {
    if (height(at(y)) >= y) {
      let lo = y, hi = previous;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (height(at(mid)) >= mid) lo = mid; else hi = mid;
      }
      const hit = at((lo + hi) / 2);
      return { ...hit, y: height(hit) };
    }
    previous = y;
  }
  const hit = at(bottom);
  return { ...hit, y: height(hit) };
}

/** 射線停在第一個山面／路面，不再穿過 27 單位高的八卦山、延伸到 y=0。dir 必須正規化。 */
export function rayTerrain(from: Point3, dir: Point3, range: number, height: Height): number | null {
  const above = (t: number) => from.y + dir.y * t - height({ x: from.x + dir.x * t, z: from.z + dir.z * t });
  if (above(0) <= 0) return 0;
  let previous = 0;
  for (let t = 0.5; previous < range; t += 0.5) {
    const end = Math.min(t, range);
    if (above(end) <= 0) {
      let lo = previous, hi = end;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (above(mid) > 0) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    }
    previous = end;
  }
  return null;
}
