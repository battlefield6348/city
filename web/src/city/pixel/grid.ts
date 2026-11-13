import type { Building, Stage } from '../layout';
import { FLOOR_HEIGHT } from '../model';

// 2D 像素城市（S125）的純計算；素材是 Kenney RPG Urban Pack 的 tilemap_packed.png（27 欄 × 18 列、每格 16px、無間隔）
export const PX = 16; // 1 世界單位畫幾個像素（縮放 1 倍時）
export const SHEET = { cols: 27, rows: 18, tile: 16 };
export const ZOOMS = [0.25, 0.5, 1, 2, 3, 4];
// 斜俯視（3/4 視角）：高 1 單位的東西在畫面上往上（北）畫 OBLIQUE 單位，建築露出南面牆；地面不變形。
// （往東斜、地上長影子試過，使用者看了覺得更怪：房子歪成平行四邊形、影子像污漬，已拿掉）
export const OBLIQUE = 0.6;
export const WALK_DEFAULT_ZOOM = 2; // 走進城市時人物放大，仍可用滾輪縮回原範圍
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
const CHAR_COL = { down: 1, up: 2, right: 3, left: 0 } as const;
export function charTile(char: number, f: Facing, frame: 0 | 1 | 2): { tile: number; flip: boolean } {
  const c = ((char % 6) + 6) % 6;
  return { tile: (c * 3 + frame) * SHEET.cols + 23 + CHAR_COL[f], flip: false };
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
export const TILE = { grass: 28, pavement: 36, asphalt: 440, crosswalk: 405, dash: 433, tree: 232, barrier: 248, sign: 334 };

const FULL_HEIGHT = 3; // 這個高度（世界單位，約 4 層）以內照比例畫
const TALL_GAIN = 1.2;

/**
 * 2D 裡高度畫多高（世界單位）：FULL_HEIGHT 以內照真實高度，超過的部分開根號壓縮——50 層照比例畫會變成橫跨三個街區的長條、
 * 看不出是一棟樓（使用者回報），壓縮後大約是矮樓的 3～4 倍高。建築、人、車、飛機都用這一個，停在屋頂的直升機才會在屋頂上。
 */
export function drawnHeight(h: number) {
  return h <= FULL_HEIGHT ? h : FULL_HEIGHT + Math.sqrt(h - FULL_HEIGHT) * TALL_GAIN;
}

/** 2D 建築畫多高：全部樓層（含還沒蓋的）× FLOOR_HEIGHT，再壓縮。 */
export const buildingHeight = (b: Building) => drawnHeight(b.floors * FLOOR_HEIGHT);

/** 一棟在畫面上蓋住的範圍（換算回地面座標）：占地往北多出牆面＋屋頂那一段。front 是占地南緣（排前後用）。 */
export function buildingBox(b: Building) {
  const half = b.size / 2;
  return { minX: b.x - half, maxX: b.x + half, minZ: b.z - half - OBLIQUE * buildingHeight(b), maxZ: b.z + half, front: b.z + half };
}

/** 游標（地面座標）點到哪一棟：疊在一起時取最南（畫在最前面）的；skip 是要穿過去的單號（篩選掉的）。 */
export function buildingAt(list: Building[], x: number, z: number, skip?: Set<string>): Building | null {
  let best: Building | null = null;
  for (const b of list) {
    if (skip?.has(b.key)) continue;
    const r = buildingBox(b);
    if (x < r.minX || x > r.maxX || z < r.minZ || z > r.maxZ) continue;
    if (!best || b.z > best.z) best = b;
  }
  return best;
}

/** 畫出來的那一點（地面座標）：畫的高度 y（已經照地形壓縮過，見 CityScene.pixelY）往北挪。 */
export const shown = (p: { x: number; z: number }, y: number) => ({ x: p.x, z: p.z - OBLIQUE * y });

/**
 * 2D 裡一個東西畫在多高：地形（山、郊區平台）照真實高度——底層 3D 的路面就是照真實高度斜過去的，人車要對得上（使用者回報山路上的車開在草上）；
 * 高出地形的部分（屋頂、飛機）才壓縮，跟 2D 的建築一樣。terrain 是那一點的地形高（不含高架、屋頂）。
 */
export const pixelY = (terrain: number, y: number) => terrain + drawnHeight(Math.max(0, y - terrain));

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
