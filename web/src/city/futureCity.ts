// AI 城建築系列的挑選（S227，純函式，不碰 Three.js）：哪幾棟工單建築換成八系列模組、每棟哪一系列。
// 模型怎麼畫在 futureBuildings.ts。預設整個市區都換（使用者 2026-12-03 決定），?future=block 只換代表街廓（P1 驗收對照）。
import type { CityLayout } from './layout';

export const SERIES = ['streamline', 'cantilever', 'modular', 'forest', 'twin', 'mall', 'faceted', 'works'] as const;
export type Series = (typeof SERIES)[number];
export const SERIES_LABELS: Record<Series, string> = {
  streamline: '流線玻璃科技大樓',
  cantilever: '非對稱懸挑大樓',
  modular: '巨型模組化住宅',
  forest: '垂直森林',
  twin: '雙塔空橋',
  mall: '複合商業',
  faceted: '切角幾何大樓',
  works: '復古工業研究所'
};

export function seriesRng(seed: number) {
  let h = (seed * 2654435761) >>> 0 || 1;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function keySeed(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 這個樓高放得下哪些系列：低樓不放雙塔與流線塔，高樓不放廠房；點數多半在 8 以內，高樓系列從 6 層起才看得到 */
export function seriesFor(floors: number): Series[] {
  if (floors <= 3) return ['works', 'mall', 'modular', 'cantilever'];
  if (floors <= 5) return ['modular', 'forest', 'cantilever', 'mall', 'faceted', 'works'];
  return ['streamline', 'twin', 'faceted', 'forest', 'cantilever', 'modular'];
}

export function pickSeries(floors: number, seed: number): Series {
  const list = seriesFor(floors);
  return list[Math.floor(seriesRng(seed)() * list.length)]!;
}

export type FutureScope = 'block' | 'all';

/**
 * 換成系列模組的工單建築（單號 → 系列）：只換已完工的（Done 整棟蓋好）；藍圖、空地、skip（單棟換模樣本）照原樣。
 * block：離市政廣場最近、至少三棟完工的那個街區；all：整座城。兩種都照 balanced 挑。
 */
export function futureBuildings(layout: Pick<CityLayout, 'buildings' | 'districts'>, scope: FutureScope, skip?: string): Map<string, Series> {
  const out = new Map<string, Series>();
  const done = layout.buildings.filter((b) => b.stage === 'done' && b.builtFloors > 0 && b.key !== skip);
  if (scope === 'all') return balanced(done);
  const civic = layout.districts.find((d) => d.civic);
  const cx = civic ? civic.x + civic.width / 2 : 0;
  const cz = civic ? civic.z + civic.depth / 2 : 0;
  const ranked = layout.districts
    .filter((d) => !d.civic)
    .map((d) => ({ d, list: done.filter((b) => b.districtKey === d.key), dist: Math.hypot(d.x + d.width / 2 - cx, d.z + d.depth / 2 - cz) }))
    .filter((x) => x.list.length >= 3)
    .sort((a, b) => a.dist - b.dist);
  return ranked[0] ? balanced(ranked[0].list) : out;
}

/** 照單號依序挑樓高放得下、目前用得最少的系列（同數照單號雜湊），一條街、一座城都看得到各種輪廓；高樓少時流線、雙塔才不會整城都沒有 */
function balanced(list: CityLayout['buildings']): Map<string, Series> {
  const out = new Map<string, Series>();
  const used = new Map<Series, number>();
  // 高樓先挑：能放的系列最少，不先挑會被矮樓把用量墊高
  for (const b of [...list].sort((a, c) => c.builtFloors - a.builtFloors || a.key.localeCompare(c.key))) {
    const seed = keySeed(b.key);
    const s = [...seriesFor(b.builtFloors)].sort((a, c) => (used.get(a) ?? 0) - (used.get(c) ?? 0) || ((seed >> SERIES.indexOf(a)) & 1) - ((seed >> SERIES.indexOf(c)) & 1))[0]!;
    used.set(s, (used.get(s) ?? 0) + 1);
    out.set(b.key, s);
  }
  return out;
}
