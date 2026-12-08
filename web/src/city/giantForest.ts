// S229 巨人城牆外的巨木森林（純函式）：牆外到外環之間撒巨木，避開所有郊區道路；
// 樹比城牆高，樹幹擋人擋車，樹幹與樹冠都是鉤索釘點（場景畫成 InstancedMesh）。
import { roadDist, SUB_ROAD_W, type Suburbs } from './suburbs';
import { WALL_T, type TitanWall } from './titanWall';
import type { Box, Point } from './walk';

export const TREE_GAP = 6.5; // 撒點的格距（再加抖動）
export const TRUNK_R_MIN = 0.8;
export const TRUNK_R_MAX = 1.3;
const WALL_CLEAR = 2; // 牆腳留一圈走得過去
const ROAD_CLEAR = 1.5; // 路邊留一點
const TREE_CLEAR = 2; // 兩棵樹幹之間至少多寬

export interface GiantTree extends Point {
  r: number; // 樹幹半徑
  h: number; // 樹頂高
  crown: number; // 樹冠半徑
  crownY: number; // 樹冠底
}

// mulberry32：同樣的種子同樣的森林
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function giantTrees(wall: TitanWall, s: Suburbs, seed: number): GiantTree[] {
  const ring = s.roads[0]!.pts; // 外環
  const rb = { minX: Math.min(...ring.map((p) => p.x)), maxX: Math.max(...ring.map((p) => p.x)), minZ: Math.min(...ring.map((p) => p.z)), maxZ: Math.max(...ring.map((p) => p.z)) };
  const l = wall.line;
  const rand = rng(seed);
  const out: GiantTree[] = [];
  for (let x = rb.minX + TREE_GAP / 2; x < rb.maxX; x += TREE_GAP) {
    for (let z = rb.minZ + TREE_GAP / 2; z < rb.maxZ; z += TREE_GAP) {
      const p = { x: x + (rand() - 0.5) * TREE_GAP * 0.7, z: z + (rand() - 0.5) * TREE_GAP * 0.7 };
      const r = TRUNK_R_MIN + rand() * (TRUNK_R_MAX - TRUNK_R_MIN);
      const h = 16 + rand() * 9;
      const w = WALL_T / 2 + WALL_CLEAR + r;
      if (p.x > l.minX - w && p.x < l.maxX + w && p.z > l.minZ - w && p.z < l.maxZ + w) continue; // 牆內與牆腳
      if (p.x < rb.minX || p.x > rb.maxX || p.z < rb.minZ || p.z > rb.maxZ) continue;
      if (s.roads.some((rd) => roadDist(rd.pts, p) < SUB_ROAD_W / 2 + ROAD_CLEAR + r)) continue;
      if (out.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r + r + TREE_CLEAR)) continue;
      out.push({ ...p, r, h, crown: 3.5 + rand() * 2.5, crownY: h * (0.5 + rand() * 0.12) });
    }
  }
  return out;
}

/** 擋人擋車的樹幹方框（加 radius） */
export function treeBoxes(trees: GiantTree[], radius: number): Box[] {
  return trees.map((t) => ({ minX: t.x - t.r - radius, maxX: t.x + t.r + radius, minZ: t.z - t.r - radius, maxZ: t.z + t.r + radius }));
}
