import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import type { IssueSummary } from '@/api/issues';
import { seriesGeometry } from './futureBuildings';
import { futureBuildings, pickSeries, SERIES, seriesFor } from './futureCity';
import { FUTURE_VEHICLES, futureVehicle } from './futureVehicles';
import { layoutCity } from './layout';

let n = 0;
const issue = (type: IssueSummary['type'], status: IssueSummary['status'], parent: string | null, points: number | null = null): IssueSummary => ({
  key: `IINI-${++n}`, type, status, priority: 'medium', summary: `單 ${n}`, parent_key: parent, assignee_id: null, reporter_id: null, labels: [],
  due_date: null, sprint_id: null, story_points: points, children_total: 0, children_done: 0,
  created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null
});
function city() {
  n = 0;
  const list = [issue('epic', 'in_progress', null), issue('epic', 'in_progress', null)];
  for (let i = 0; i < 40; i++) list.push(issue('story', i % 4 ? 'done' : 'todo', `IINI-${1 + (i % 2)}`, 1 + ((i * 7) % 15)));
  return layoutCity(list);
}

describe('futureBuildings', () => {
  const layout = city();

  it('代表街廓：只換同一個街區、已完工的建築，跳過單棟樣本', () => {
    const skip = layout.buildings.find((b) => b.stage === 'done' && b.builtFloors > 0)!.key;
    const map = futureBuildings(layout, 'block', skip);
    expect(map.size).toBeGreaterThanOrEqual(3);
    const picked = layout.buildings.filter((b) => map.has(b.key));
    expect(new Set(picked.map((b) => b.districtKey)).size).toBe(1);
    expect(picked.every((b) => b.stage === 'done' && b.builtFloors > 0)).toBe(true);
    expect(map.has(skip)).toBe(false);
  });

  it('系列照樓高挑，同街區盡量不重複', () => {
    const map = futureBuildings(layout, 'block');
    for (const b of layout.buildings) {
      const s = map.get(b.key);
      if (s) expect(seriesFor(b.builtFloors)).toContain(s);
    }
    expect(new Set(map.values()).size).toBeGreaterThanOrEqual(Math.min(3, map.size));
  });

  it('整城預覽：每棟完工建築都換、同一座城算出來一樣', () => {
    const all = futureBuildings(layout, 'all');
    expect(all.size).toBe(layout.buildings.filter((b) => b.stage === 'done' && b.builtFloors > 0).length);
    expect(futureBuildings(layout, 'all')).toEqual(all);
  });

  it('pickSeries 低樓不放雙塔與流線塔', () => {
    for (let s = 0; s < 50; s++) expect(['twin', 'streamline']).not.toContain(pickSeries(2, s));
  });
});

describe('seriesGeometry', () => {
  // 占地 1.8 是地塊 2 的九成：雨棚、陽台、招牌可以伸出占地，但不出地塊；屋頂設備與塔冠最多高出 1.2 或樓高兩成
  it.each(SERIES)('%s 不超出地塊、屋頂設備不過高、牆與窗都有', (series) => {
    for (const floors of [2, 6, 14]) {
      const h = floors * 0.8;
      const geo = seriesGeometry(series, { w: 1.8, d: 1.8, h, seed: 7, floor: 0.8 });
      expect(geo.solid).not.toBeNull();
      for (const g of [geo.solid, geo.glass, geo.glow]) {
        if (!g) continue;
        g.computeBoundingBox();
        const box = g.boundingBox!;
        expect(box.min.x).toBeGreaterThanOrEqual(-1);
        expect(box.max.x).toBeLessThanOrEqual(1);
        expect(box.min.z).toBeGreaterThanOrEqual(-1);
        expect(box.max.z).toBeLessThanOrEqual(1);
        expect(box.min.y).toBeGreaterThanOrEqual(-0.01);
        expect(box.max.y).toBeLessThanOrEqual(h + Math.max(1.2, h * 0.2));
        expect(g.getAttribute('color')).toBeDefined();
      }
    }
  });
});

describe('futureVehicle', () => {
  it.each(Object.keys(FUTURE_VEHICLES))('%s 有車身、玻璃、四個以上輪子', (name) => {
    const parts = futureVehicle(name)!;
    expect(parts.some((p) => p.name.startsWith('body'))).toBe(true);
    expect(parts.some((p) => /glass/.test(p.mat))).toBe(true);
    expect(parts.filter((p) => p.name.startsWith('wheel')).length).toBeGreaterThanOrEqual(4);
    const box = new THREE.Box3();
    for (const p of parts) {
      p.geo.computeBoundingBox();
      box.union(p.geo.boundingBox!);
    }
    expect(box.max.z - box.min.z).toBeGreaterThan(box.max.x - box.min.x);
  });

  it('不在對照表的車款照原本模型', () => {
    expect(futureVehicle('ambulance')).toBeNull();
  });
});
