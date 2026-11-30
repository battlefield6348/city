// 城市畫面用 2D 還是 3D（S125，給會 3D 暈的人）：存在這台瀏覽器，只影響自己的畫面
// S213 多了 retro（Retro 2.5D，只有 play.ts 的 RETRO 開著才用得到，CityView 判斷；遷移完成後取代 2d）
export type CityView = '2d' | '3d' | 'retro';
const KEY = 'iini.city.view';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const local = (): Store | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function loadView(store: Store | null = local()): CityView {
  try {
    const v = store?.getItem(KEY);
    return v === '2d' || v === 'retro' ? v : '3d';
  } catch {
    return '3d';
  }
}

export function saveView(v: CityView, store: Store | null = local()) {
  try {
    store?.setItem(KEY, v);
  } catch {
    // 無痕模式寫不進去就只在這次有效
  }
}
