import type { Building, District } from './layout';

// 建築的整棟模型挑選：純函式，不碰 Three.js。蓋好的樓層用 Kenney City Kit Suburban（住宅）／
// Commercial（大樓、摩天樓）的整棟模型，依蓋好的層數挑層數最接近的一款，高度縮放到剛好等於蓋好層數 × 層高，
// 上面再由場景接藍圖樓層。窗戶排數不等於子任務數，只有高度對得上（使用者 2026-10-27 決定）。

export const FLOOR_HEIGHT = 0.8; // 一層約 3 公尺（1 單位 ≈ 3.75 公尺）

export type Side = 'n' | 'e' | 's' | 'w';
// 每一面往外的方向（n 是 −z）
export const DOOR_DIR: Record<Side, { x: number; z: number }> = { n: { x: 0, z: -1 }, s: { x: 0, z: 1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } };
export type Kit = 'suburban' | 'commercial';

// 模型表：原始尺寸是下載後解析 glb 量到的（半寬、半深、高），floors 是看高度估的層數
// （Commercial 一層約 0.4；Suburban 高 0.95 以下是平房）。
// Suburban 只收斜屋頂的款：類型色換在屋頂的綠色格上，平頂的 type-p、q 換了也看不出類型
// roof 是人站上去的高度（S36 頂樓跳傘）：Commercial 是平屋頂的面（比 height 低：女兒牆、屋頂上的機房、塔樓），
// Suburban 是斜屋頂的平均高度（屋頂面積加權）；都是解析 glb 量的
export const MODELS: Record<string, { kit: Kit; floors: number; halfX: number; halfZ: number; height: number; roof: number }> = {
  'building-type-a': { kit: 'suburban', floors: 1, halfX: 0.65, halfZ: 0.514, height: 0.834, roof: 0.586 },
  'building-type-g': { kit: 'suburban', floors: 1, halfX: 0.725, halfZ: 0.589, height: 0.768, roof: 0.571 },
  'building-type-h': { kit: 'suburban', floors: 1, halfX: 0.65, halfZ: 0.458, height: 0.737, roof: 0.567 },
  'building-type-i': { kit: 'suburban', floors: 1, halfX: 0.643, halfZ: 0.514, height: 0.737, roof: 0.545 },
  'building-type-m': { kit: 'suburban', floors: 1, halfX: 0.714, halfZ: 0.714, height: 0.737, roof: 0.553 },
  'building-type-b': { kit: 'suburban', floors: 2, halfX: 0.914, halfZ: 0.57, height: 1.138, roof: 0.778 },
  'building-type-c': { kit: 'suburban', floors: 2, halfX: 0.643, halfZ: 0.514, height: 1.034, roof: 0.716 },
  'building-type-d': { kit: 'suburban', floors: 2, halfX: 0.878, halfZ: 0.514, height: 1.238, roof: 0.956 },
  'building-type-e': { kit: 'suburban', floors: 2, halfX: 0.65, halfZ: 0.514, height: 1.138, roof: 0.951 },
  'building-type-f': { kit: 'suburban', floors: 2, halfX: 0.714, halfZ: 0.703, height: 1.138, roof: 0.954 },
  'building-type-j': { kit: 'suburban', floors: 2, halfX: 0.685, halfZ: 0.458, height: 1.038, roof: 0.707 },
  'building-type-k': { kit: 'suburban', floors: 2, halfX: 0.46, halfZ: 0.51, height: 1.15, roof: 0.961 },
  'building-type-n': { kit: 'suburban', floors: 2, halfX: 0.892, halfZ: 0.689, height: 1.138, roof: 0.759 },
  'building-type-o': { kit: 'suburban', floors: 2, halfX: 0.635, halfZ: 0.514, height: 1.138, roof: 0.937 },
  'building-type-r': { kit: 'suburban', floors: 2, halfX: 0.514, halfZ: 0.51, height: 1.141, roof: 0.957 },
  'building-type-s': { kit: 'suburban', floors: 2, halfX: 0.703, halfZ: 0.543, height: 1.138, roof: 0.836 },
  'building-type-t': { kit: 'suburban', floors: 2, halfX: 0.664, halfZ: 0.703, height: 1.156, roof: 0.884 },
  'building-type-u': { kit: 'suburban', floors: 2, halfX: 0.714, halfZ: 0.543, height: 1.138, roof: 0.933 },
  'building-c': { kit: 'commercial', floors: 2, halfX: 0.442, halfZ: 0.545, height: 0.893, roof: 0.8 },
  'building-e': { kit: 'commercial', floors: 2, halfX: 0.82, halfZ: 0.504, height: 0.893, roof: 0.8 },
  'building-a': { kit: 'commercial', floors: 3, halfX: 0.442, halfZ: 0.47, height: 1.293, roof: 1.2 },
  'building-b': { kit: 'commercial', floors: 3, halfX: 0.485, halfZ: 0.47, height: 1.293, roof: 1.2 },
  'building-d': { kit: 'commercial', floors: 3, halfX: 0.42, halfZ: 0.45, height: 1.293, roof: 0.8 },
  'building-h': { kit: 'commercial', floors: 3, halfX: 0.442, halfZ: 0.504, height: 1.293, roof: 1.2 },
  'building-k': { kit: 'commercial', floors: 3, halfX: 1.042, halfZ: 0.471, height: 1.47, roof: 1.2 },
  'building-f': { kit: 'commercial', floors: 4, halfX: 0.42, halfZ: 0.515, height: 1.693, roof: 1.6 },
  'building-g': { kit: 'commercial', floors: 4, halfX: 0.485, halfZ: 0.461, height: 1.693, roof: 1.6 },
  'building-i': { kit: 'commercial', floors: 4, halfX: 0.62, halfZ: 0.651, height: 1.68, roof: 1.6 },
  'building-j': { kit: 'commercial', floors: 4, halfX: 1.042, halfZ: 0.67, height: 1.693, roof: 1.6 },
  'building-l': { kit: 'commercial', floors: 5, halfX: 0.685, halfZ: 0.701, height: 2.27, roof: 2.0 },
  'building-n': { kit: 'commercial', floors: 6, halfX: 1.16, halfZ: 0.91, height: 2.48, roof: 2.0 },
  'building-skyscraper-a': { kit: 'commercial', floors: 7, halfX: 0.68, halfZ: 0.68, height: 2.88, roof: 2.8 },
  'building-m': { kit: 'commercial', floors: 8, halfX: 0.62, halfZ: 0.621, height: 3.15, roof: 2.4 },
  'building-skyscraper-c': { kit: 'commercial', floors: 10, halfX: 0.64, halfZ: 0.694, height: 4.08, roof: 3.6 },
  'building-skyscraper-e': { kit: 'commercial', floors: 10, halfX: 0.648, halfZ: 0.621, height: 4.08, roof: 4.0 },
  'building-skyscraper-b': { kit: 'commercial', floors: 11, halfX: 0.68, halfZ: 0.68, height: 4.48, roof: 4.4 },
  'building-skyscraper-d': { kit: 'commercial', floors: 13, halfX: 0.64, halfZ: 0.694, height: 5.47, roof: 5.2 }
};

// 模型正面（店面、門廊、遮雨棚）是 −z，+z 是沒窗的背面（S21 審查抓到，並排截圖確認過）；
// rotY 讓正面朝門那一面（−z 轉 θ 後是 (−sin θ, −cos θ)）
const ROT: Record<Side, number> = { s: Math.PI, e: -Math.PI / 2, n: 0, w: Math.PI / 2 };

export interface ModelPlacement {
  model: string;
  rotY: number;
  // 對原始模型的縮放：水平等比（較長的一邊等於占地），垂直讓高度剛好等於蓋好層數 × 層高
  sx: number;
  sy: number;
  sz: number;
  // 比模型原本多疊幾層標準層（見 STACKS；不疊是 0）
  extra: number;
}

// 疊樓（2026-11-04 使用者回報 50 個子任務的大樓只是把模型拉長、很怪，要一層一層加上去）：
// 這幾款摩天樓中段是重複的標準層，原始座標 [cut − period, cut) 是其中一層（解析 glb 頂點高度量的）。
// 蓋好的層數超過最高那款時改疊：cut 以下照原樣、往上插 extra 層標準層、cut 以上整段往上移 extra × period
export const STACKS: Record<string, { cut: number; period: number }> = {
  'building-skyscraper-a': { cut: 1.42, period: 0.347 },
  'building-skyscraper-b': { cut: 1.42, period: 0.347 },
  'building-skyscraper-d': { cut: 1.623, period: 0.355 }
};
const MAX_FLOORS = Math.max(...Object.values(MODELS).map((m) => m.floors));

/** 模型（含疊上去的標準層）在原始座標裡的高與屋頂面高。 */
export function stackedSize(p: ModelPlacement): { height: number; roof: number } {
  const m = MODELS[p.model]!;
  const add = p.extra * (STACKS[p.model]?.period ?? 0);
  return { height: m.height + add, roof: m.roof + add };
}

const NAMES = Object.keys(MODELS);
const URBAN = NAMES.filter((n) => MODELS[n]!.kit === 'commercial');
// 只用大樓與摩天樓（S225 賽博龐克主題：斜屋頂的住宅不像未來都市）。場景建城前由 setCityTheme 設，換城市整頁重新載入
let urbanOnly = false;
export function setUrbanOnly(on: boolean) {
  urbanOnly = on;
}
const keyNumber = (key: string) => Number(key.slice(key.indexOf('-') + 1)) || 0;

// 還沒蓋好任何一層回 null（空地、鷹架、純藍圖）
export function pickModel(b: Building, door: Side): ModelPlacement | null {
  if (b.builtFloors <= 0) return null;
  // 層數最接近的那幾款，依單號輪流；比最高那款還高就從能疊的幾款輪流，差的層數疊標準層
  const names = urbanOnly ? URBAN : NAMES;
  const dist = (n: string) => Math.abs(MODELS[n]!.floors - b.builtFloors);
  const best = Math.min(...names.map(dist));
  const candidates = b.builtFloors > MAX_FLOORS ? Object.keys(STACKS) : names.filter((n) => dist(n) === best);
  const model = candidates[keyNumber(b.key) % candidates.length]!;
  const m = MODELS[model]!;
  const s = b.size / (2 * Math.max(m.halfX, m.halfZ));
  const p = { model, rotY: ROT[door], sx: s, sy: 1, sz: s, extra: STACKS[model] ? Math.max(0, b.builtFloors - m.floors) : 0 };
  p.sy = (b.builtFloors * FLOOR_HEIGHT) / stackedSize(p).height;
  return p;
}

// 門開在離街區外緣最近的那一面（街區外圈是人行道與道路）；一樣近時依 s、e、n、w 的順序
export function doorSide(b: Building, d: District): Side {
  const dist: [Side, number][] = [
    ['s', d.z + d.depth - b.z],
    ['e', d.x + d.width - b.x],
    ['n', b.z - d.z],
    ['w', b.x - d.x]
  ];
  return dist.reduce((best, cur) => (cur[1] < best[1] ? cur : best))[0];
}
