// Retro 的滾輪縮放（S215，使用者要求視線範圍能自己縮放）：純函式，zoom.test.ts。
// 縮放就是改畫面高（看得到幾個世界單位），一格乘或除 ZOOM_STEP，記在這台瀏覽器（只影響自己的畫面）。
import { DEFAULT_RETRO } from './camera';

export const ZOOM_RANGE = [8, 48] as const;
export const ZOOM_STEP = 1.15;
const KEY = 'iini.city.retroZoom';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const local = (): Store | null => (typeof localStorage === 'undefined' ? null : localStorage);

/** 滾一格：dir 正的是拉遠（看更多）、負的是拉近；夾在 ZOOM_RANGE 裡，小數兩位 */
export function zoomStep(height: number, dir: number): number {
  const h = height * ZOOM_STEP ** Math.sign(dir);
  return Math.round(Math.min(ZOOM_RANGE[1], Math.max(ZOOM_RANGE[0], h)) * 100) / 100;
}

/** 上次的縮放；沒存過、壞掉或讀不到是預設畫面高 */
export function loadZoom(store: Store | null = local()): number {
  try {
    const n = Number(store?.getItem(KEY));
    return Number.isFinite(n) && n >= ZOOM_RANGE[0] && n <= ZOOM_RANGE[1] ? n : DEFAULT_RETRO.height;
  } catch {
    return DEFAULT_RETRO.height;
  }
}

export function saveZoom(height: number, store: Store | null = local()) {
  try {
    store?.setItem(KEY, String(height));
  } catch {
    // 無痕模式寫不進去就只在這次有效
  }
}
