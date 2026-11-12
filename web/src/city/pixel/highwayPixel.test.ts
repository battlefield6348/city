import { describe, expect, it } from 'vitest';
import { highwayFor, ringOffset, type Highway } from '../highway';
import { layoutCity } from '../layout';
import type { IssueSummary } from '@/api/issues';
import { cumulative, ringLine, ringPillars, stripVerts } from './highwayPixel';

describe('ringLine', () => {
  it('頭尾同一點、每一點都在環線中心線上', () => {
    const pts = ringLine(40, 30, 8, 0.5);
    expect(pts[0]).toEqual(pts[pts.length - 1]);
    const hw = { hx: 40, hz: 30 } as Highway;
    for (const p of pts) expect(Math.abs(ringOffset(hw, p))).toBeLessThan(1e-6);
  });
  it('取樣間距不超過 step、總長等於圓角矩形周長', () => {
    const pts = ringLine(40, 30, 8, 0.5);
    for (let k = 1; k < pts.length; k++) expect(Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.z - pts[k - 1]!.z)).toBeLessThanOrEqual(0.5 + 1e-9);
    const s = cumulative(pts);
    const len = s[s.length - 1]!;
    const exact = 4 * (40 - 8) + 4 * (30 - 8) + 2 * Math.PI * 8;
    expect(len).toBeGreaterThan(exact - 0.1);
    expect(len).toBeLessThan(exact + 1e-6);
  });
});

describe('stripVerts', () => {
  it('每點左右各一個頂點，寬度照 width，高度照 ys，v 照累積長度', () => {
    const pts = [{ x: 0, z: 0 }, { x: 0, z: 2 }, { x: 0, z: 4 }];
    const { pos, uv } = stripVerts(pts, [1, 1.5, 2], 3, 2);
    expect(pos.length).toBe(18);
    expect(Math.abs(pos[0]! - pos[3]!)).toBeCloseTo(3);
    expect(pos[1]).toBe(1);
    expect(pos[16]).toBe(2);
    expect(uv[9]).toBeCloseTo(2); // 第 3 點：長 4 ÷ 週期 2
  });
});

describe('ringPillars', () => {
  it('都在環線中心線上、彼此至少隔約 5', () => {
    const issues = Array.from({ length: 160 }, (_, i) => ({
      key: `I-${i}`, title: '', type: i % 8 === 0 ? 'epic' : 'task', status: 'To Do', priority: 'Medium', story_points: 3,
      parent_key: i % 8 === 0 ? null : `I-${i - (i % 8)}`, children_total: 0, children_done: 0, assignee_id: null
    })) as unknown as IssueSummary[];
    const hw = highwayFor(layoutCity(issues));
    expect(hw).not.toBeNull();
    const ps = ringPillars(hw!);
    expect(ps.length).toBeGreaterThan(10);
    for (const p of ps) expect(Math.abs(ringOffset(hw!, p))).toBeLessThan(0.01);
    for (let k = 1; k < ps.length; k++) expect(Math.hypot(ps[k]!.x - ps[k - 1]!.x, ps[k]!.z - ps[k - 1]!.z)).toBeGreaterThan(4.5);
  });
});
