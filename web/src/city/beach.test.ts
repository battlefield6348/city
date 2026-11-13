import { describe, expect, it } from 'vitest';

import { beachBoxes, beachProps, LOUNGE_FROM_SHORE, nearLounger, type Beach } from './beach';

const beachOf = (out: { x: number; z: number }): Beach => {
  const shore = 120;
  return { side: out.z > 0 ? 's' : 'e', out, sand: shore - 18, shore, ...beachProps({ out, shore }, -80, 80) };
};

describe('沙灘的躺椅（S132）', () => {
  for (const out of [{ x: 0, z: 1 }, { x: 1, z: 0 }]) {
    const b = beachOf(out);
    const d = (p: { x: number; z: number }) => p.x * out.x + p.z * out.z;
    it(`往海 ${JSON.stringify(out)}：躺椅成對、在沙灘上、面向海；救生員塔在兩端`, () => {
      expect(b.loungers.length).toBe(b.umbrellas.length * 2);
      expect(b.loungers.length).toBeGreaterThan(4);
      for (const l of b.loungers) {
        expect(d(l)).toBeCloseTo(b.shore - LOUNGE_FROM_SHORE);
        expect(d(l)).toBeGreaterThan(b.sand);
        expect(Math.sin(l.heading)).toBeCloseTo(out.x);
        expect(Math.cos(l.heading)).toBeCloseTo(out.z);
      }
      expect(b.towers.length).toBe(2);
      for (const t of b.towers) expect(d(t)).toBeLessThan(b.shore);
    });
    it(`往海 ${JSON.stringify(out)}：躺椅只擋車、救生員塔都擋；有人躺的不能再躺`, () => {
      expect(beachBoxes(b, 0, 'walk').length).toBe(2);
      expect(beachBoxes(b, 0, 'drive').length).toBe(2 + b.loungers.length + b.umbrellas.length);
      const l = b.loungers[3]!;
      const beside = { x: l.x - out.x * 0.4, z: l.z - out.z * 0.4 };
      expect(nearLounger(b, beside)).toEqual(l);
      expect(nearLounger(b, beside, [{ x: l.x, z: l.z }])).not.toEqual(l); // 有人躺著就換旁邊那張（或沒有）
      expect(nearLounger(b, { x: l.x - out.x * 3, z: l.z - out.z * 3 })).toBeNull(); // 太遠
    });
  }
});
