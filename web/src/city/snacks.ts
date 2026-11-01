// 補血零食（S36-6，使用者決定）：不開傘落進樹叢時從落點彈出一樣，掉在地上大家都能撿，先撿先贏（主機決定給誰）；
// 滿血照樣彈、撿到只是沒補到。純函式，不碰 Three.js。
import { MAX_HP } from './combat';
import type { Point } from './walk';

export type Snack = 'soda' | 'boba' | 'noodles' | 'bottle' | 'choco' | 'milk' | 'chips';
export const SNACK_KINDS: Snack[] = ['soda', 'boba', 'noodles', 'bottle', 'choco', 'milk', 'chips']; // 線上用索引，只能往後加
export const TREE_SNACKS: Snack[] = ['soda', 'boba', 'noodles']; // 落進樹叢彈出的
export const VEND_SNACKS: Snack[] = ['soda', 'bottle', 'choco', 'milk', 'chips']; // 販賣機掉的（S37，使用者：只掉罐裝、瓶裝飲料和包裝零食）
export const SNACKS: Record<Snack, { label: string; heal: number }> = {
  soda: { label: '汽水', heal: 20 },
  boba: { label: '珍珠奶茶', heal: 35 },
  noodles: { label: '泡麵', heal: 50 },
  bottle: { label: '瓶裝汽水', heal: 25 },
  choco: { label: '巧克力', heal: 15 },
  milk: { label: '牛奶', heal: 15 },
  chips: { label: '洋芋片', heal: 10 }
};
export const SNACK_LIFE = 30; // 沒人撿多久消失（秒，電腦時間）
export const SNACK_KEEP = 3; // 被撿走後主機還留著廣播幾秒（撿的人才收得到是給他的）
export const MAX_SNACKS = 20; // 地上最多幾個（再多主機不收）

/** 吃了零食的血量，不超過滿血。 */
export const eatSnack = (hp: number, snack: Snack) => Math.min(MAX_HP, hp + SNACKS[snack].heal);

export interface SnackDrop extends Point {
  kind: Snack;
  until: number; // 電腦時間（秒）：沒被撿是消失的時間，被撿走是主機不再廣播的時間
  by: number | null; // 誰撿走的（連線編號；主機一個人時是 0），還在地上是 null
}

/** 主機廣播的零食清單 `sn: [[編號, x, z, 種類, until, by（-1 是還在地上）]]`（不可信）；沒帶 sn 回 null。 */
export function parseSnacks(data: unknown): Map<number, SnackDrop> | null {
  const sn = (data as { sn?: unknown } | null)?.sn;
  if (!Array.isArray(sn)) return null;
  const out = new Map<number, SnackDrop>();
  for (const row of sn.slice(0, MAX_SNACKS)) {
    if (!Array.isArray(row)) continue;
    const [id, x, z, k, until, by] = row as unknown[];
    const kind = SNACK_KINDS[k as number];
    if (!Number.isInteger(id) || !kind || !Number.isInteger(by)) continue;
    if (![x, z, until].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
    out.set(id as number, { x: x as number, z: z as number, kind, until: until as number, by: (by as number) < 0 ? null : (by as number) });
  }
  return out;
}

/** 主機要廣播的清單（parseSnacks 的反向）。 */
export const packSnacks = (drops: Map<number, SnackDrop>): [number, number, number, number, number, number][] =>
  [...drops].map(([id, d]) => [id, Math.round(d.x * 100) / 100, Math.round(d.z * 100) / 100, SNACK_KINDS.indexOf(d.kind), Math.round(d.until * 10) / 10, d.by ?? -1]);
