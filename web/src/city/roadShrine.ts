// 神社千本鳥居參道（S50-3）：純函式；場景依 pts 鋪路，這裡只給碰撞與裝飾位置。
import type { CampusCtx, CampusRoad } from './campusRoads';
import type { Point, Box } from './walk';

export interface ShrineSpot extends Point {
  heading: number; // 本地 +z 沿參道往平台
}

export interface ShrineDecor {
  torii: ShrineSpot[];
  lanterns: ShrineSpot[];
}

export const SHRINE_ROAD_W = 1.5;
export const TORII_STEP = 1.2;
export const TORII_PILLAR_OFFSET = 1.0;
export const TORII_PILLAR_HALF = 0.09;

export function roadShrine(c: CampusCtx, _w: number): CampusRoad {
  const w = SHRINE_ROAD_W;
  const amplitude = Math.min(2.4, Math.max(0, c.halfW - 2 - w / 2));
  // 兩個完整週期使車從門口到平台前連續穿過四個左右彎，端點仍接在園區中線。
  const uAt = (s: number) => amplitude * Math.sin((4 * Math.PI * s) / c.len);
  const tangentAt = (s: number) => {
    const du = amplitude * (4 * Math.PI / c.len) * Math.cos((4 * Math.PI * s) / c.len);
    const a = c.Q(uAt(s), s);
    const b = c.Q(uAt(s) + du, s + 1);
    const size = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: (b.x - a.x) / size, z: (b.z - a.z) / size };
  };
  const n = Math.max(2, Math.ceil(c.len / 0.25));
  const pts = Array.from({ length: n + 1 }, (_, k) => ({ ...c.Q(uAt((c.len * k) / n), (c.len * k) / n), y: 0 }));
  const props: Box[] = [];
  const decor: ShrineDecor = { torii: [], lanterns: [] };
  const box = (p: Point, half: number) => ({ minX: p.x - half, maxX: p.x + half, minZ: p.z - half, maxZ: p.z + half });
  const spot = (s: number): ShrineSpot => {
    const t = tangentAt(s);
    return { ...c.Q(uAt(s), s), heading: Math.atan2(t.x, t.z) };
  };
  const sides = (center: ShrineSpot, offset: number, half: number, collect?: ShrineSpot[]) => {
    const nx = Math.cos(center.heading), nz = -Math.sin(center.heading);
    for (const side of [-1, 1]) {
      const p = { x: center.x + side * offset * nx, z: center.z + side * offset * nz, heading: center.heading };
      collect?.push(p);
      props.push(box(p, half));
    }
  };
  // 留出門口與平台前各一段，鳥居每約 1.2 一座；兩根柱子各有碰撞方框。
  for (let s = 1.2; s <= c.len - 1.2 + 1e-6; s += TORII_STEP) {
    const p = spot(s);
    decor.torii.push(p);
    sides(p, TORII_PILLAR_OFFSET, TORII_PILLAR_HALF);
  }
  for (let s = 3.6; s <= c.len - 2 + 1e-6; s += 4.8) sides(spot(s), 2.0, 0.12, decor.lanterns);
  return { pts, w, props, decor: { shrine: decor } };
}
