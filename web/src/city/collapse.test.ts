import { describe, expect, it } from 'vitest';

import { COLLAPSE_DAMAGE, COLLAPSE_FALL, COLLAPSE_TOTAL, RUBBLE, RUBBLE_SECONDS, collapseShape, crushDamage, parseCollapses } from './collapse';

describe('collapseShape', () => {
  it('從原狀壓成瓦礫、停著、再長回原狀，結束回 null', () => {
    expect(collapseShape(0)).toEqual({ squash: 1, tilt: 0 });
    const mid = collapseShape(COLLAPSE_FALL / 2)!;
    expect(mid.squash).toBeLessThan(1);
    expect(mid.tilt).toBeGreaterThan(0);
    expect(collapseShape(COLLAPSE_FALL + 1)).toEqual({ squash: RUBBLE, tilt: 0 });
    expect(collapseShape(COLLAPSE_FALL + RUBBLE_SECONDS - 0.01)!.squash).toBe(RUBBLE);
    expect(collapseShape(COLLAPSE_TOTAL - 0.01)!.squash).toBeCloseTo(1, 3);
    expect(collapseShape(COLLAPSE_TOTAL)).toBeNull();
    expect(collapseShape(-1)).toBeNull();
  });

  it('一路單調：倒的時候只會越來越矮，重建時只會越來越高', () => {
    let prev = 2;
    for (let t = 0; t <= COLLAPSE_FALL + 1; t += 0.05) {
      const s = collapseShape(t)!.squash;
      expect(s).toBeLessThanOrEqual(prev + 1e-9);
      prev = s;
    }
    for (let t = COLLAPSE_FALL + RUBBLE_SECONDS; t < COLLAPSE_TOTAL; t += 0.05) {
      const s = collapseShape(t)!.squash;
      expect(s).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = s;
    }
  });
});

describe('crushDamage', () => {
  const b = { x: 0, z: 0, size: 2 };
  it('貼著牆壓死、近的扣血、遠的沒事', () => {
    expect(crushDamage(b, { x: 1.2, z: 0 })).toBe('dead');
    expect(crushDamage(b, { x: 2, z: 0 })).toBe(COLLAPSE_DAMAGE);
    expect(crushDamage(b, { x: 1.25, z: 1.25 })).toBe('dead'); // 斜角照到角落的距離
    expect(crushDamage(b, { x: 3, z: 0 })).toBe(0);
  });
});

describe('parseCollapses', () => {
  const known = (k: string) => k.startsWith('IINI-');
  it('只收認得的單號字串，最多兩個', () => {
    expect(parseCollapses({ cl: ['IINI-1', 3, 'x', 'IINI-2'] }, known)).toEqual(['IINI-1']);
    expect(parseCollapses({ cl: ['IINI-1', 'IINI-2', 'IINI-3'] }, known)).toEqual(['IINI-1', 'IINI-2']);
    expect(parseCollapses({ cl: 'IINI-1' }, known)).toEqual([]);
    expect(parseCollapses(null, known)).toEqual([]);
  });
});
