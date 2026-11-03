// 進園道路的裝飾（S50，Three.js）：照聖地分派，資料是 road<聖地>.ts 回傳的 decor。每座各寫自己的函式（S50-2～5 填），
// 畫在 group 裡（placeSuburbs 的郊區群組，dropSuburbs 一起釋放）
import type * as THREE from 'three';

import type { Plaza, SiteKind } from './suburbs';

type Draw = (group: THREE.Group, plaza: Plaza, night: boolean) => void;

const DRAW: Partial<Record<SiteKind, Draw>> = {};

export function drawCampus(group: THREE.Group, plaza: Plaza, night: boolean) {
  DRAW[plaza.kind]?.(group, plaza, night);
}
