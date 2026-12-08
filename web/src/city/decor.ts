import { CELL, PADDING, centerOut, type CityLayout } from './layout';

// 街景裝飾（樹、花台）的擺放：純函式，不碰 Three.js。是環境不是單：不能點、不參與篩選、行走時不擋路。
// 兩種位置：
// - 街區四周的留白帶（人行道緣與建築格子之間）：對齊建築之間的格線，不擋門
// - 街區裡沒有建築的空格：種一棵大樹

export type DecorKind = 'tree-large' | 'tree-small' | 'planter';

// 模型（Kenney City Kit Suburban，CC0）與縮放：原始模型很小（大樹高 0.77、半寬約 0.12），
// 放大到大樹約 7 公尺、小樹約 4 公尺、花台約 1 公尺高（1 單位 ≈ 3.75 公尺）
export const DECOR_MODELS: Record<DecorKind, { file: string; scale: number }> = {
  'tree-large': { file: 'tree-large.glb', scale: 2.5 },
  'tree-small': { file: 'tree-small.glb', scale: 2 },
  planter: { file: 'planter.glb', scale: 1.5 }
};

/** 主題換掉的街景裝飾（S229 魔法學院城）：file 相對 web/public/models/，glow 是會發光那塊（色票裡偏黃的亮色）的發光色 */
export interface DecorModel { file: string; scale: number; glow?: string }

// S229 魔法學院城的行道樹（2026-12-08 使用者：不要圓錐樹，要魔法風）：Quaternius「Tree Light」（CC0，Poly Pizza），
// 紫色歪扭樹幹頂著會發光的黃光球；節點縮放 100 烘進去後高約 3.76（雙球）、2.51（單球），縮到約 2.2、1.5（同 Kenney 大小樹）。花台照舊。
export const MAGIC_DECOR: Record<DecorKind, DecorModel> = {
  'tree-large': { file: 'magic-town/tree-light-double.glb', scale: 0.585, glow: '#ffcf5a' },
  'tree-small': { file: 'magic-town/tree-light.glb', scale: 0.6, glow: '#ffcf5a' },
  planter: { file: 'city-kit-suburban/planter.glb', scale: 1.5 }
};

// 擺放時當成的半寬：縮放後的樹冠、花台大小（原始半寬 × 縮放，取整一點）
export const DECOR_RADIUS: Record<DecorKind, number> = { 'tree-large': 0.3, 'tree-small': 0.25, planter: 0.3 };

// 街區邊緣這一圈留給人行道緣（寬 0.6）、路燈（離邊緣約 0.25）、紅綠燈（約 0.3），裝飾不能伸進來
export const EDGE_CLEARANCE = 0.6;
// 留白帶的中線：人行道緣內側（0.6）到建築格子（PADDING）之間
const STRIP = (EDGE_CLEARANCE + PADDING) / 2;

// 花台模型是長方形（planter.glb 原始 0.2 × 0.15，乘縮放 1.5），rotY 0 時長邊在 x
export const PLANTER_HALF = { long: 0.3, short: 0.225 };
// 留白帶的花台貼著人行道緣、長邊順著街：放中線時跟建築只剩約一個車寬，車過不去
const PLANTER_INSET = EDGE_CLEARANCE + PLANTER_HALF.short;

/** 裝飾占地的半寬（x、z 各自）：花台照轉向是長方形，樹當成正方形。 */
export function decorHalf(s: DecorSpot): { x: number; z: number } {
  if (s.kind !== 'planter') return { x: DECOR_RADIUS[s.kind], z: DECOR_RADIUS[s.kind] };
  const alongZ = Math.round(s.rotY / (Math.PI / 2)) % 2 === 1;
  return alongZ ? { x: PLANTER_HALF.short, z: PLANTER_HALF.long } : { x: PLANTER_HALF.long, z: PLANTER_HALF.short };
}

const STRIP_KINDS: DecorKind[] = ['tree-large', 'tree-small', 'planter', 'tree-small'];

export interface DecorSpot {
  kind: DecorKind;
  x: number;
  z: number;
  rotY: number;
}

export function decorSpots(layout: CityLayout): DecorSpot[] {
  const spots: DecorSpot[] = [];
  for (const d of layout.districts) {
    const cols = Math.round((d.width - PADDING * 2) / CELL);
    const rows = Math.round((d.depth - PADDING * 2) / CELL);
    let i = 0;
    // alongZ：花台長邊順著哪條街（南北兩條順 x、東西兩條順 z）；樹的轉向只是讓同款不要整排一模一樣
    const add = (kind: DecorKind, x: number, z: number, alongZ = false) => {
      const quarter = kind === 'planter' ? (alongZ ? 1 : 0) + (i % 2) * 2 : (i * 3) % 4;
      spots.push({ kind, x, z, rotY: quarter * (Math.PI / 2) });
      i++;
    };
    const inset = (kind: DecorKind) => (kind === 'planter' ? PLANTER_INSET : STRIP);
    const strip = (at: (inset: number) => [number, number], alongZ: boolean) => {
      const kind = STRIP_KINDS[i % STRIP_KINDS.length]!;
      add(kind, ...at(inset(kind)), alongZ);
    };

    // 北、南兩條留白帶：每條格線一個（含兩端）
    for (let k = 0; k <= cols; k++) {
      const x = d.x + PADDING + k * CELL;
      strip((e) => [x, d.z + e], false);
      strip((e) => [x, d.z + d.depth - e], false);
    }
    // 西、東兩條：兩端跟北、南那兩條的端點太近，跳過
    for (let k = 1; k < rows; k++) {
      const z = d.z + PADDING + k * CELL;
      strip((e) => [d.x + e, z], true);
      strip((e) => [d.x + d.width - e, z], true);
    }
    // 沒有建築的空格（建築照 centerOut 從中間往外排，空的是外圈那幾格；空街區整塊）；市政廣場整塊是市政大樓，不種
    if (d.civic) continue;
    for (const [c, r] of centerOut(cols, rows).slice(d.buildingCount)) {
      add('tree-large', d.x + PADDING + c * CELL + CELL / 2, d.z + PADDING + r * CELL + CELL / 2);
    }
  }
  return spots;
}
