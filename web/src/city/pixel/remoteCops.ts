import type { PoliceView } from '../police';
/** 各玩家警察使用獨立命名；保留舊版無編號人物的畫面，倒地則與本機一致不畫。 */
export function remoteCops(peers: Iterable<readonly [number, { view: PoliceView }]>) {
  return [...peers].flatMap(([owner, p]) => p.view.cops.flatMap((c, index) => c.pose === 'down' ? [] : [{ ...c, id: `cop:${owner}:${c.id >= 0 ? c.id : `legacy-${index}`}` }]));
}
