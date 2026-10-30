import type { Building } from './layout';
import type { Point } from './walk';

// 小地圖（S33）：以人為中心、跟著轉（面對的方向在正上方），像素座標以地圖中心為原點、y 往下

export const MAP_RADIUS_WALK = 40; // 走路時看多遠（世界單位，約 150 公尺）
export const MAP_RADIUS_DRIVE = 60;

export interface MapView {
  x: number;
  z: number;
  // 面對的方向（0 是 +z，跟 drive.ts 的 heading 一樣）
  heading: number;
  // 每個世界單位幾像素
  scale: number;
}

/** 世界 (x, z) 換成地圖像素的仿射矩陣，順序同 canvas `setTransform(a, b, c, d, e, f)`。 */
export function mapMatrix(v: MapView): [number, number, number, number, number, number] {
  // 前方 (sin h, cos h) 朝上；右手邊 (-cos h, sin h) 朝右
  const s = Math.sin(v.heading) * v.scale;
  const c = Math.cos(v.heading) * v.scale;
  const a = -c;
  const b = -s;
  const cc = s;
  const d = -c;
  return [a, b, cc, d, -(a * v.x + cc * v.z), -(b * v.x + d * v.z)];
}

export function toMap(p: Point, v: MapView): { x: number; y: number } {
  const [a, b, c, d, e, f] = mapMatrix(v);
  return { x: a * p.x + c * p.z + e, y: b * p.x + d * p.z + f };
}

/** 超出半徑的點貼到圓周上；angle 是從中心看過去的方向（0 正上方、順時針為正）。在範圍內回 null。 */
export function toEdge(m: { x: number; y: number }, radius: number): { x: number; y: number; angle: number } | null {
  const len = Math.hypot(m.x, m.y);
  if (len <= radius) return null;
  return { x: (m.x / len) * radius, y: (m.y / len) * radius, angle: Math.atan2(m.x, -m.y) };
}

/** 地圖像素（中心為原點）換回世界座標，`toMap` 的反函數。 */
export function fromMap(m: { x: number; y: number }, v: MapView): Point {
  const [a, b, c, d, e, f] = mapMatrix(v);
  const det = a * d - b * c;
  const x = m.x - e;
  const y = m.y - f;
  return { x: (d * x - c * y) / det, z: (a * y - b * x) / det };
}

/** 全螢幕地圖：以原點為中心的 width × depth 範圍縮到剛好塞進 w × h（四周留 margin），上方固定是 −z。 */
export function fitView(area: { width: number; depth: number }, w: number, h: number, margin: number): MapView {
  const scale = Math.min((w - margin * 2) / Math.max(area.width, 1), (h - margin * 2) / Math.max(area.depth, 1));
  return { x: 0, z: 0, heading: Math.PI, scale };
}

/** 世界座標落在哪棟的占地裡；都不在回 null。 */
export function buildingAt(p: Point, buildings: Building[]): Building | null {
  return buildings.find((b) => Math.abs(p.x - b.x) <= b.size / 2 && Math.abs(p.z - b.z) <= b.size / 2) ?? null;
}
