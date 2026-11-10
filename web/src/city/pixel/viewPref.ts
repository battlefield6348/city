// 城市畫面用 2D 還是 3D（S121，給會 3D 暈的人）：存在這台瀏覽器，只影響自己的畫面
export type CityView = '2d' | '3d';
const KEY = 'iini.city.view';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const local = (): Store | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function loadView(store: Store | null = local()): CityView {
  try {
    return store?.getItem(KEY) === '2d' ? '2d' : '3d';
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
