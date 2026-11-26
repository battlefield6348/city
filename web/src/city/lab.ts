// 市郊高級實驗室（S193，純函式）：郊區一塊地，前面廣場與接外環的路、後面一棟白色實驗室，門朝外環；
// 走到門口按 E 在城市畫面上打開實驗室課程（`@/lab/LabCourse.vue`）。位置由 `suburbs.ts` 的 `suburbsFor` 決定。
import type { SubRoad } from './suburbs';
import type { Box, Point } from './walk';

export const LAB_W = 22; // 整塊地沿外環的寬
export const LAB_D = 26; // 整塊地往外的深
export const LAB_HALL = { w: 14, d: 9, h: 2.6 }; // 主建築（約 50 × 33 公尺、兩層樓高）
const HALL_FRONT = 11.5; // 主建築前牆離這塊地前緣多遠（前面是廣場）
export const LAB_DOOR_REACH = 1.6; // 門口多近可以按 E
const ROAD_W = 2.2; // 同郊區公路

export interface Lab {
  area: Point[]; // 整塊地（外環外側的矩形，世界座標）
  box: Box; // 同 area 的外框
  center: Point; // 主建築中心（模型放這裡）
  hall: Box; // 主建築外框（擋人擋車）
  door: Point; // 門口外側一點（按 E 的位置）
  rotY: number; // 模型 rotation.y：模型的 +z（正門）朝外環
  road: SubRoad; // 外環接到廣場的路
}

type Q = (u: number, s: number) => Point;
const rect = (a: Point, b: Point): Box => ({ minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) });

/** Q(u, s)：u 沿外環、s 從外環中心線往外；s0 是這塊地的前緣。 */
export function labAt(Q: Q, s0: number): Lab {
  const o = Q(0, 0), o1 = Q(0, 1);
  const out = { x: o1.x - o.x, z: o1.z - o.z };
  const area = [Q(-LAB_W / 2, s0), Q(LAB_W / 2, s0), Q(LAB_W / 2, s0 + LAB_D), Q(-LAB_W / 2, s0 + LAB_D)];
  const front = s0 + HALL_FRONT;
  return {
    area,
    box: rect(area[0]!, area[2]!),
    center: Q(0, front + LAB_HALL.d / 2),
    hall: rect(Q(-LAB_HALL.w / 2, front), Q(LAB_HALL.w / 2, front + LAB_HALL.d)),
    door: Q(0, front - 0.7),
    rotY: Math.atan2(-out.x, -out.z),
    road: { pts: [o, Q(0, s0 + 6)].map((p) => ({ ...p, y: 0 })), w: ROAD_W },
  };
}

export const onLab = (l: Lab | null, p: Point, m = 0) => !!l && p.x >= l.box.minX - m && p.x <= l.box.maxX + m && p.z >= l.box.minZ - m && p.z <= l.box.maxZ + m;

/** 擋人、擋車、拉近鏡頭的方框：都只有主建築（進不去，門口按 E 開課程）。 */
export function labBoxes(l: Lab | null, radius: number): Box[] {
  if (!l) return [];
  const b = l.hall;
  return [{ minX: b.minX - radius, maxX: b.maxX + radius, minZ: b.minZ - radius, maxZ: b.maxZ + radius }];
}

export const atLabDoor = (l: Lab | null, p: Point) => !!l && Math.hypot(p.x - l.door.x, p.z - l.door.z) <= LAB_DOOR_REACH;
