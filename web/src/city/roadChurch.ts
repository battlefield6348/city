// 教堂林蔭大道與噴水池圓環（S50-5）：園區局部座標的 S 彎、閉合圓環與平台接道
import type { CampusCtx, CampusRoad } from './campusRoads';
import type { RoadPt } from './suburbs';
import type { Box, Point } from './walk';

const RING_R = 4.6; // 圓環路面中心線半徑
const RING_STEPS = 48;
const TREE_OFFSET = 2.35; // 從 S 彎中心線到樹幹，車可從樹間穿行但切彎會撞樹
const TREE_RADIUS = 0.22;
const BASIN_RADIUS = 1.45;

export function roadChurch(c: CampusCtx, w: number): CampusRoad {
  const ringS = c.len - 7.3;
  const entryS = ringS - RING_R;
  const bend = (s: number) => 3.2 * Math.sin((2 * Math.PI * s) / entryS);
  const slope = (s: number) => (3.2 * 2 * Math.PI / entryS) * Math.cos((2 * Math.PI * s) / entryS);
  const at = (u: number, s: number): RoadPt => ({ ...c.Q(u, s), y: 0 });
  const approach = Array.from({ length: 41 }, (_, i) => {
    const s = (entryS * i) / 40;
    return at(bend(s), s);
  });
  const ring = Array.from({ length: RING_STEPS }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / RING_STEPS;
    return at(RING_R * Math.cos(a), ringS + RING_R * Math.sin(a));
  });
  ring[0] = { ...approach[approach.length - 1]! };
  ring.push({ ...ring[0]! }); // 同一座標收尾，路面真正閉合
  const connector = [{ ...ring[RING_STEPS / 2]! }, at(0, c.len)];
  const fountain = c.Q(0, ringS);
  const roads = [{ pts: approach, w }, { pts: ring, w }, { pts: connector, w }];
  const distance = (p: Point, a: Point, b: Point) => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
  };
  const clear = (p: Point) => roads.every((r) => r.pts.slice(1).every((b, i) => distance(p, r.pts[i]!, b) > r.w / 2 + TREE_RADIUS + 0.12));
  const trees: Point[] = [];
  for (let s = 3; s < entryS - 2.5; s += 2.8) {
    const d = slope(s);
    const n = Math.hypot(1, d);
    for (const side of [-1, 1]) {
      const u = bend(s) + (side * TREE_OFFSET) / n;
      const along = s - (side * TREE_OFFSET * d) / n;
      const p = c.Q(u, along);
      if (Math.abs(u) + TREE_RADIUS < c.halfW - 2 && clear(p)) trees.push(p);
    }
  }
  const box = (p: Point, r: number): Box => ({ minX: p.x - r, maxX: p.x + r, minZ: p.z - r, maxZ: p.z + r });
  return {
    pts: approach,
    w,
    more: [{ pts: ring, w }, { pts: connector, w }],
    props: [box(fountain, BASIN_RADIUS), ...trees.map((p) => box(p, TREE_RADIUS))],
    decor: { churchTrees: trees, churchFountain: fountain, churchGrassRadius: RING_R - w / 2 }
  };
}
