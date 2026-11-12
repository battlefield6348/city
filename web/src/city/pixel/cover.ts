// 2D 時哪些 3D 物件被像素城市整個蓋住（S125 效能）：底層 3D 世界不用畫它們。
// 量過（swiftshader，858 張單、城中心）：底層照畫時繪圖每格 15.7 ms、1417 個 draw call；城裡的不畫降到 5.3 ms、313 個
import type { BakeArea } from './bake';

/** 外框（世界座標 x、z）整個落在像素地面烤的範圍裡 */
export function coveredBy(box: { min: { x: number; z: number }; max: { x: number; z: number } }, area: BakeArea) {
  return box.min.x >= area.x && box.max.x <= area.x + area.width && box.min.z >= area.z && box.max.z <= area.z + area.depth;
}

/** 像素地面四角投影到畫面（NDC）後有沒有蓋滿整個畫面：2D 是正上方看下來，地面（y = 0）在畫面上是正的矩形，斜俯視只推高處 */
export function fillsView(corners: { x: number; y: number }[]) {
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  return Math.min(...xs) <= -1 && Math.max(...xs) >= 1 && Math.min(...ys) <= -1 && Math.max(...ys) >= 1;
}
