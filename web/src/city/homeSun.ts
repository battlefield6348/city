// 陽光照進住家（2026-11-27 使用者：住家要有陽光照進來的感覺，豬會找室內陽光處躺著曬太陽；純函式）：
// 照遊戲裡的太陽方向，把南面玻璃（通往泳池的折疊門、上方挑高玻璃、電視東側那扇）沿光線投到一樓地板，
// 得到地上的光斑多邊形（裁在屋內範圍）；豬曬太陽的位置取最大那塊光斑的中心。座標都是住家本地（房子中心為原點）。
import { HOME_D, HOME_EAST, HOME_H, HOME_POOL_DOOR, HOME_STORY, HOME_W } from './costco';
import type { Point } from './walk';

export const SUN_FLOOR_Y = 0.045; // 光斑貼在一樓地板（地板面 0.04）上一點
/** 南面玻璃（z = 南牆面）：x 範圍、玻璃上下緣高。 */
export const SUN_WINDOWS: ReadonlyArray<{ x0: number; x1: number; y0: number; y1: number }> = [
  { x0: HOME_POOL_DOOR.x0, x1: HOME_POOL_DOOR.x1, y0: 0.05, y1: HOME_STORY - 0.04 }, // 折疊門（關著也是玻璃）
  { x0: -1.3, x1: -0.3, y0: HOME_STORY, y1: HOME_H - 0.05 }, // 上方挑高玻璃
  { x0: 1.65, x1: 2.85, y0: 0.05, y1: HOME_H - 0.05 }, // 電視東側那扇
];
const WALL_Z = HOME_D / 2 - 0.09; // 南牆內側
// 一樓室內範圍（光斑裁在這裡面；北牆、東西牆內側往內一點）
const ROOM = { x0: -HOME_W / 2 + 0.1, x1: HOME_W / 2 + HOME_EAST - 0.1, z0: -HOME_D / 2 + 0.1, z1: WALL_Z };

export type Poly = Point[];

/**
 * 光斑：light 是光線前進的方向（從太陽射下來，y 要往下、z 要往北才照得進南面玻璃）。
 * 回傳跟 SUN_WINDOWS 一一對應的地上多邊形（已裁在屋內；那扇照不進來是空陣列）。
 */
export function sunPatches(light: { x: number; y: number; z: number }): Poly[] {
  if (light.y > -0.05 || light.z > -0.05) return SUN_WINDOWS.map(() => []); // 太陽太低或在北邊：照不進南面玻璃
  const project = (x: number, y: number): Point => {
    const t = (SUN_FLOOR_Y - y) / light.y;
    return { x: x + light.x * t, z: WALL_Z + light.z * t };
  };
  return SUN_WINDOWS.map((w) => {
    const clipped = clipRect([project(w.x0, w.y0), project(w.x1, w.y0), project(w.x1, w.y1), project(w.x0, w.y1)], ROOM);
    return clipped.length >= 3 && area(clipped) > 0.02 ? clipped : [];
  });
}

/** 多邊形面積（取絕對值）。 */
export function area(p: Poly): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    s += a.x * b.z - b.x * a.z;
  }
  return Math.abs(s) / 2;
}

/** 豬曬太陽的地方：最大那塊光斑的頂點平均（凸多邊形，平均點一定在裡面），沒有光斑回 null。 */
export function sunnySpot(patches: Poly[]): Point | null {
  let best: Poly | null = null;
  for (const p of patches) if (p.length && (!best || area(p) > area(best))) best = p;
  if (!best) return null;
  return { x: best.reduce((s, q) => s + q.x, 0) / best.length, z: best.reduce((s, q) => s + q.z, 0) / best.length };
}

// Sutherland–Hodgman：凸多邊形裁到軸對齊方框裡
function clipRect(poly: Poly, r: { x0: number; x1: number; z0: number; z1: number }): Poly {
  const edges: Array<[(p: Point) => number]> = [[(p) => p.x - r.x0], [(p) => r.x1 - p.x], [(p) => p.z - r.z0], [(p) => r.z1 - p.z]];
  let out = poly;
  for (const [inside] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[i]!;
      const b = input[(i + 1) % input.length]!;
      const da = inside(a);
      const db = inside(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      }
    }
    if (!out.length) return out;
  }
  return out;
}
