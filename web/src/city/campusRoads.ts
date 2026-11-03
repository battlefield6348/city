// 進園區的路（S50，使用者要前往聖地的路各有變化、不要都一樣）：外環的園區門口到聖地平台前那一段，每座一個產生函式，
// 各自在 road<聖地>.ts（純函式，不碰 Three.js）；畫裝飾在 campusDecor.ts。山寺的髮夾彎在 suburbs.ts（S38 就有）。
import type { RoadPt } from './suburbs';
import type { Box, Point } from './walk';

/** 園區的局部座標：u 是沿外環方向的偏移（園區中線為 0）、s 是從門口（外環）往外的距離；`Q(u, s)` 換到世界座標。 */
export interface CampusCtx {
  Q: (u: number, s: number) => Point; // u 沿外環方向的偏移、s 從門口往外
  len: number; // 門口到平台前緣（路的終點）多遠
  halfW: number; // 園區半寬
}

export interface CampusRoad {
  pts: RoadPt[]; // 門口到平台前緣的路面中心線（帶高度，平地是 0）
  w: number; // 路寬
  more?: { pts: RoadPt[]; w: number }[]; // 分岔或圓環的其他路面
  props: Box[]; // 擋人擋車的東西（例如鳥居的柱子），世界座標
  decor: Record<string, unknown>; // 給 campusDecor 畫的資料（各聖地自己定格式）
}

/** 預設：一條直路。 */
export function straightRoad(c: CampusCtx, w: number): CampusRoad {
  const n = Math.max(2, Math.ceil(c.len / 2));
  return { pts: Array.from({ length: n + 1 }, (_, k) => ({ ...c.Q(0, (c.len * k) / n), y: 0 })), w, props: [], decor: {} };
}
