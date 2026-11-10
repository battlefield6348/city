import type { Building, Stage } from '../layout';
import { FLOOR_HEIGHT } from '../model';

// 2D 像素城市（S121）的純計算；素材是 Kenney RPG Urban Pack 的 tilemap_packed.png（27 欄 × 18 列、每格 16px、無間隔）
export const PX = 16; // 1 世界單位畫幾個像素（縮放 1 倍時）
export const SHEET = { cols: 27, rows: 18, tile: 16 };
export const ZOOMS = [0.25, 0.5, 1, 2, 3, 4];
// 斜俯視（3/4 視角）：高 1 單位的東西在畫面上往上（北）畫 OBLIQUE 單位；地面不變形
export const OBLIQUE = 0.6;
export const WALK_MIN_ZOOM = 1; // 走路、開車最少 1 倍；¼、½ 只有俯瞰能用

/** 縮放往上（1）或往下（−1）一級，停在 min 以上。 */
export function stepZoom(zoom: number, dir: 1 | -1, min = ZOOMS[0]!): number {
  const levels = ZOOMS.filter((z) => z >= min);
  if (zoom < levels[0]!) return levels[0]!; // 從俯瞰的 ½ 走進城市：直接拉到最低那級
  const i = levels.findIndex((z) => z >= zoom);
  const at = i < 0 ? levels.length - 1 : i;
  return levels[Math.min(levels.length - 1, Math.max(0, at + dir))]!;
}

/** 世界座標對齊到螢幕整數像素，像素不會一半粗一半細。 */
export function snap(v: number, zoom: number) {
  const k = PX * zoom;
  return Math.round(v * k) / k;
}

export type Facing = 'down' | 'up' | 'left' | 'right';

/** 移動量換四方向（北是 −z，畫面上方）；幾乎沒動維持原本的。 */
export function facing(dx: number, dz: number, prev: Facing): Facing {
  if (Math.hypot(dx, dz) < 1e-3) return prev;
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 'right' : 'left';
  return dz < 0 ? 'up' : 'down';
}

// 人物：6 個，各佔右邊 4 欄（23～26：前、前（另一款）、後、側）× 3 列（站、走 1、走 2）；另一側用側面左右翻
const CHAR_COL = { down: 0, up: 2, right: 3, left: 3 } as const;
export function charTile(char: number, f: Facing, frame: 0 | 1 | 2): { tile: number; flip: boolean } {
  const c = ((char % 6) + 6) % 6;
  return { tile: (c * 3 + frame) * SHEET.cols + 23 + CHAR_COL[f], flip: f === 'left' };
}

// 屋頂 3×3 拼圖（上、中、下三排的格號）；中間那排、那欄重複鋪到任何大小
export type RoofSet = 'gray' | 'beige' | 'blue' | 'red' | 'orange';
export const ROOFS: Record<RoofSet, number[][]> = {
  gray: [[8, 9, 10], [35, 36, 37], [62, 63, 64]],
  beige: [[89, 90, 91], [116, 117, 118], [143, 144, 145]],
  blue: [[170, 171, 172], [197, 198, 199], [224, 225, 226]],
  red: [[17, 18, 19], [71, 72, 73], [98, 99, 100]],
  orange: [[125, 126, 127], [179, 180, 181], [206, 207, 208]]
};
export const ROOF_OF: Record<Stage, RoofSet> = { lot: 'orange', scaffold: 'beige', construction: 'red', review: 'blue', done: 'gray' };

// 其他用到的格
export const TILE = { grass: 28, pavement: 36, asphalt: 440, crosswalk: 405, dash: 433, tree: 259, barrier: 248, sign: 334 };

/** 2D 建築的高度（世界單位）：全部樓層（含還沒蓋好的藍圖樓層），跟 3D 的樓層高一樣。 */
export const buildingHeight = (b: Building) => b.floors * FLOOR_HEIGHT;

/**
 * 游標（地面座標）點到哪一棟：斜俯視時建築在畫面上是占地往北多出一段牆面＋屋頂，那一段也算。
 * 疊在一起時取最南（畫在最前面）的；skip 是要穿過去的單號（篩選掉的）。
 */
export function buildingAt(list: Building[], x: number, z: number, skip?: Set<string>): Building | null {
  let best: Building | null = null;
  for (const b of list) {
    if (skip?.has(b.key)) continue;
    const half = b.size / 2;
    if (Math.abs(x - b.x) > half || z > b.z + half || z < b.z - half - OBLIQUE * buildingHeight(b)) continue;
    if (!best || b.z > best.z) best = b;
  }
  return best;
}

// 車（第 2 段）：素材裡 1×2 格、從上面看、車頭朝上的四款（上半格、下半格是同一欄上下兩列）
export const CAR_SPRITES = { yellowA: 395, redA: 449, yellowB: 398, redB: 452 } as const;
// 3D 的車款（drive.ts 的 CAR_MODELS 順序：sedan、taxi、suv、van、hatchback-sports、police、delivery、supercar）對應到哪一款；摩托車另外畫
const BY_VARIANT = [CAR_SPRITES.redA, CAR_SPRITES.yellowA, CAR_SPRITES.redB, CAR_SPRITES.yellowB, CAR_SPRITES.redA, CAR_SPRITES.yellowB, CAR_SPRITES.yellowB, CAR_SPRITES.redB];
export function carSprite(variant: number): number {
  return BY_VARIANT[((variant % BY_VARIANT.length) + BY_VARIANT.length) % BY_VARIANT.length]!;
}

/** 車頭方向對齊到 steps 個方向（像素圖任意角度旋轉會糊，16 方向轉彎還算順）。heading 同 3D：0 朝 +z（畫面下方）。 */
export function snapHeading(heading: number, steps = 16) {
  const k = (Math.PI * 2) / steps;
  return Math.round(heading / k) * k;
}
