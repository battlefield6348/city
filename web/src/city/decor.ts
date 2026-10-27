import { CELL, PADDING, type CityLayout } from './layout';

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

// 擺放時當成的半寬：縮放後的樹冠、花台大小（原始半寬 × 縮放，取整一點）
export const DECOR_RADIUS: Record<DecorKind, number> = { 'tree-large': 0.3, 'tree-small': 0.25, planter: 0.3 };

// 街區邊緣這一圈留給人行道緣（寬 0.6）、路燈（離邊緣約 0.25）、紅綠燈（約 0.3），裝飾不能伸進來
export const EDGE_CLEARANCE = 0.6;
// 留白帶的中線：人行道緣內側（0.6）到建築格子（PADDING）之間
const STRIP = (EDGE_CLEARANCE + PADDING) / 2;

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
    const add = (kind: DecorKind, x: number, z: number) => {
      // 轉向只是讓同款不要整排一模一樣
      spots.push({ kind, x, z, rotY: ((i * 3) % 4) * (Math.PI / 2) });
      i++;
    };
    const strip = () => STRIP_KINDS[i % STRIP_KINDS.length]!;

    // 北、南兩條留白帶：每條格線一個（含兩端）
    for (let k = 0; k <= cols; k++) {
      const x = d.x + PADDING + k * CELL;
      add(strip(), x, d.z + STRIP);
      add(strip(), x, d.z + d.depth - STRIP);
    }
    // 西、東兩條：兩端跟北、南那兩條的端點太近，跳過
    for (let k = 1; k < rows; k++) {
      const z = d.z + PADDING + k * CELL;
      add(strip(), d.x + STRIP, z);
      add(strip(), d.x + d.width - STRIP, z);
    }
    // 沒有建築的空格（最後一排沒排滿、空街區）
    for (let c = d.buildingCount; c < cols * rows; c++) {
      const x = d.x + PADDING + (c % cols) * CELL + CELL / 2;
      const z = d.z + PADDING + Math.floor(c / cols) * CELL + CELL / 2;
      add('tree-large', x, z);
    }
  }
  return spots;
}
