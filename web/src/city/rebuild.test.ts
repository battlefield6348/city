import { describe, expect, it } from 'vitest';
import { cumulative, isGrand, land, parseRebuilds, perfection, relative, swingAt } from './rebuild';

describe('rebuild', () => {
  it('落點：吸附、留下、太歪', () => {
    expect(land([0.1, 0], [0.14, 0])).toEqual({ pos: [0.1, 0], perfect: true });
    expect(land([0, 0], [0.2, 0])).toEqual({ pos: [0.2, 0], perfect: false });
    expect(land([0, 0], [0.31, 0])).toBeNull(); // 單層
    expect(land([0.3, 0], [0.55, 0])).toBeNull(); // 累積
  });
  it('完美度', () => {
    expect(perfection([[0, 0], [0.05, 0]])).toBe(1);
    expect(perfection([[0, 0], [0.175, 0]])).toBeCloseTo(0.75);
    expect(isGrand([[0, 0], [0.06, 0]])).toBe(true);
    expect(isGrand([[0.2, 0], [0, 0]])).toBe(false);
  });
  it('累積與相對互換', () => {
    const rel: [number, number][] = [[0.1, 0], [0, -0.2], [-0.05, 0.1]];
    expect(relative(cumulative(rel)).map(([x, z]) => [+x.toFixed(6), +z.toFixed(6)])).toEqual(rel);
  });
  it('擺幅有上限', () => {
    for (let t = 0; t < 5; t += 0.07) expect(Math.abs(swingAt(40, t))).toBeLessThanOrEqual(0.55);
  });
  it('壞資料略過', () => {
    const m = parseRebuilds([{ key: 'IINI-1', offsets: [[0, 0]], builder: 'a', updated_at: '2026-11-25T00:00:00Z' }, { key: 'IINI-2', offsets: [[0, 'x']] }, null]);
    expect([...m.keys()]).toEqual(['IINI-1']);
  });
});
