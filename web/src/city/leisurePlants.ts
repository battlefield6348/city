// 八卦山的松樹與岩石、溫泉的竹叢擺在哪（S125，從 leisureModel.ts 抽出來的純函式）：3D 照這份種模型，2D 照同一份畫像素樹（pixel/treesPixel.ts）
import type { LeisureSite, LeisureLayout } from './leisure';
import { CAFE, CAFE_D, CAFE_VIEW, cafeLocal } from './cafe';
import { mountainGround, mountainRoadDistance, SUMMIT_R } from './mountain';
import type { Point } from './walk';

/** 山上一棵樹（或一塊岩石）：y 是地形高、s 是大小倍率、r 是轉向。 */
export interface MountainPlant { x: number; z: number; y: number; s: number; r: number }

/** 針葉林與岩石：固定種子撒點，避開路面兩側、山腳（太低）與山頂平台；每棵隔 2.6 以上，約 7% 是岩石。 */
export function mountainPlantSpots(layout: LeisureLayout): { pines: MountainPlant[]; rocks: MountainPlant[] } {
  const hill = layout.hill, b = layout.mountain;
  let seed = 7;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const pines: MountainPlant[] = [];
  const rocks: MountainPlant[] = [];
  for (let tries = 0; tries < 6000 && pines.length < 420; tries++) {
    const p = { x: b.minX + (b.maxX - b.minX) * rand(), z: b.minZ + (b.maxZ - b.minZ) * rand() };
    const y = mountainGround(hill, p) ?? 0;
    if (y < 0.4 || mountainRoadDistance(hill, p) < 3.4) continue;
    if (Math.hypot(p.x - hill.summit.x, p.z - hill.summit.z) < SUMMIT_R + 2) continue;
    // 景觀咖啡廳（S133）：山頂走過去的步道那一條（含步道往旁邊繞的那側）不種；咖啡廳前面與兩側一大片也不種（使用者：前面的樹擋到海）
    const q = cafeLocal(layout.cafe, p);
    if (q.f > -(CAFE.from + 9) && q.f < 0 && Math.abs(q.s) < CAFE.W / 2 + 2) continue;
    if (q.f >= 0 && q.f < CAFE_D + CAFE.terrace + CAFE_VIEW && Math.abs(q.s) < CAFE.W / 2 + CAFE_VIEW / 2) continue;
    if (pines.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 2.6)) continue;
    const item = { ...p, y, s: 0.8 + rand() * 0.6, r: rand() * Math.PI * 2 };
    if (rand() < 0.07) rocks.push(item); else pines.push(item);
  }
  return { pines, rocks };
}

export const SPRING_BAMBOO = 90;

/** 溫泉外圍的密竹（溫泉群組的本地座標，入口方向留缺口）：第 i 叢的位置。entrance 是入口方向（弧度）。 */
export function springBambooRing(entrance: number): Point[] {
  return Array.from({ length: SPRING_BAMBOO }, (_, i) => {
    const a = entrance + 0.22 + i / SPRING_BAMBOO * (Math.PI * 2 - 0.44);
    const r = 12.5 + (i % 3) * 1.3;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  });
}

/** 溫泉入口方向（leisureModel 畫溫泉時用的同一個角度）。 */
export const springEntrance = (s: LeisureSite) => Math.atan2(s.entry.z - s.center.z, s.entry.x - s.center.x);

/** 溫泉密竹的世界座標：本地座標照溫泉群組的轉向（rotY，同 three 的 rotation.y）轉、再移到中心。 */
export function springBambooWorld(s: LeisureSite): Point[] {
  const t = s.rotY ?? 0, c = Math.cos(t), n = Math.sin(t);
  return springBambooRing(springEntrance(s)).map(p => ({ x: s.center.x + p.x * c + p.z * n, z: s.center.z - p.x * n + p.z * c }));
}
