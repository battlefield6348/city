import { describe, expect, it } from 'vitest';

import { beachBoxes, beachProps, beachY, nearLounger, sandAt, sandOf, SEA_DROP, SHORE_WIGGLE, shoreAt, shoreOf, slopeAt, type Beach } from './beach';

const beachOf = (out: { x: number; z: number }): Beach => {
  const shore = 120;
  return { side: out.z > 0 ? 's' : 'e', out, sand: shore - 18, shore, ...beachProps({ out, shore, sand: shore - 18 }, -80, 80) };
};

describe('沙灘的躺椅（S132）', () => {
  for (const out of [{ x: 0, z: 1 }, { x: 1, z: 0 }]) {
    const b = beachOf(out);
    const d = (p: { x: number; z: number }) => p.x * out.x + p.z * out.z;
    it(`往海 ${JSON.stringify(out)}：躺椅成對、在沙灘上、面向海；救生員塔在兩端`, () => {
      expect(b.loungers.length).toBe(b.umbrellas.length * 2);
      expect(b.umbrellas.length).toBe(2); // 兩組（使用者要少一點）
      for (const l of b.loungers) {
        expect(d(l)).toBeLessThan(shoreOf(b, l) - 3); // 坡的上段（往下看得到海）
        expect(l.y).toBeCloseTo(beachY(b, l)!); // 放在沙上
        expect(l.pitch).toBeGreaterThan(0); // 順著坡往海那邊低
        expect(d(l)).toBeGreaterThan(b.sand);
        expect(Math.sin(l.heading)).toBeCloseTo(out.x);
        expect(Math.cos(l.heading)).toBeCloseTo(out.z);
      }
      expect(b.towers.length).toBe(2);
      for (const t of b.towers) expect(d(t)).toBeLessThan(shoreOf(b, t));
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

describe('海岸線是彎的（S132）', () => {
  it('沿岸起伏在 SHORE_WIGGLE 內、真的有進有退、相鄰平滑', () => {
    const b = { shore: 100 };
    const vals = Array.from({ length: 400 }, (_, i) => shoreAt(b, i - 200));
    expect(Math.max(...vals) - 100).toBeLessThanOrEqual(SHORE_WIGGLE);
    expect(100 - Math.min(...vals)).toBeLessThanOrEqual(SHORE_WIGGLE);
    expect(Math.max(...vals) - Math.min(...vals)).toBeGreaterThan(SHORE_WIGGLE);
    vals.slice(1).forEach((v, i) => expect(Math.abs(v - vals[i]!)).toBeLessThan(0.3));
  });
});

describe('沙灘往海的坡（S132）', () => {
  it('內緣 0、海岸線 −SEA_DROP、往海一路往下而且連續，靠海那段平緩', () => {
    const b = { sand: 100, shore: 118, out: { x: 0, z: 1 } };
    for (const u of [-50, -7, 0, 13, 40]) {
      const s0 = 100 + 0; // sandAt 只往海那邊彎
      expect(slopeAt(b, u, s0 - 1)).toBeNull(); // 內緣以內是草地
      let prev = 0;
      for (let d = sandOf(b, { x: -u, z: 0 }) ; d < 130; d += 0.25) {
        const y = slopeAt(b, u, d)!;
        expect(y).toBeLessThanOrEqual(prev + 1e-9);
        expect(prev - y).toBeLessThan(0.1); // 0.25 一步最多掉 0.1（坡度 40% 以內）
        prev = y;
      }
      expect(slopeAt(b, u, shoreAt(b, u))).toBeCloseTo(-SEA_DROP);
      const near = slopeAt(b, u, shoreAt(b, u) - 1)!;
      expect(near + SEA_DROP).toBeLessThan(0.05); // 浪漫上來的地方幾乎是平的（水面高 0.06 蓋得過去）
    }
  });
});
describe('草地與沙灘的銜接（2026-11-17）', () => {
  it('沙灘內緣不會比草地邊（b.sand）還靠陸地：草地是平的，鋪過內緣就蓋在下坡的沙上', () => {
    const b = { sand: 40, shore: 60 } as Beach;
    for (let u = -500; u <= 500; u += 0.7) {
      expect(sandAt(b, u)).toBeGreaterThanOrEqual(b.sand);
      expect(slopeAt(b, u, b.sand - 0.01)).toBeNull();
    }
  });
});
