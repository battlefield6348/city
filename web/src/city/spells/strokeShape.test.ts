import { describe, expect, it } from 'vitest';
import { circleStroke } from './recognizer';
import { decodeStroke, encodeStroke, MAX_SHAPE_POINTS, normalizeStroke, toLinePositions, toSegmentPositions } from './strokeShape';
import { distort, rng } from './testStrokes';

describe('normalizeStroke', () => {
  const r = rng(5);
  const raw = distort(circleStroke(0, 1, 60), r, { noise: 3 });
  const pts = normalizeStroke(raw);

  it('點數 ≤ 64、重心附近、最大邊長 1', () => {
    expect(pts.length).toBeLessThanOrEqual(MAX_SHAPE_POINTS);
    expect(pts.length).toBeGreaterThan(8);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    expect(Math.max(w, h)).toBeCloseTo(1, 1);
    // 原始點的重心在原點；減點後外框中心也該在原點附近
    expect(Math.abs((Math.max(...xs) + Math.min(...xs)) / 2)).toBeLessThan(0.1);
    expect(Math.abs((Math.max(...ys) + Math.min(...ys)) / 2)).toBeLessThan(0.1);
  });

  it('保留頭尾', () => {
    const big = normalizeStroke([{ x: 0, y: 0 }, { x: 5, y: 1 }, { x: 10, y: 0 }]);
    expect(big[0]).toEqual({ x: -0.5, y: expect.closeTo(-1 / 30, 5) });
    expect(big[big.length - 1]!.x).toBeCloseTo(0.5, 5);
  });

  it('空陣列回空陣列', () => {
    expect(normalizeStroke([])).toEqual([]);
  });
});

describe('toLinePositions / toSegmentPositions', () => {
  it('乘上大小、y 翻成往上、z=0', () => {
    const pos = toLinePositions([{ x: 0.5, y: 0.25 }, { x: -0.5, y: -0.25 }], 2);
    expect(Array.from(pos)).toEqual([1, -0.5, 0, -1, 0.5, 0]);
  });
  it('線段每段兩端點', () => {
    const pos = toSegmentPositions([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], 1);
    expect(pos.length).toBe(12);
    expect(Array.from(pos.slice(6))).toEqual([1, -0, 0, 1, -1, 0]);
  });
});

describe('encodeStroke / decodeStroke', () => {
  it('往返誤差 ≤ 0.0005、全是整數', () => {
    const pts = normalizeStroke(distort(circleStroke(30, -1, 60), rng(8)));
    const enc = encodeStroke(pts);
    expect(enc.every(Number.isInteger)).toBe(true);
    const dec = decodeStroke(enc);
    expect(dec.length).toBe(pts.length);
    dec.forEach((p, i) => {
      expect(Math.abs(p.x - pts[i]!.x)).toBeLessThanOrEqual(0.0005);
      expect(Math.abs(p.y - pts[i]!.y)).toBeLessThanOrEqual(0.0005);
    });
  });
  it('壞封包不炸：奇數長度、非數字都丟掉', () => {
    expect(decodeStroke([1, 2, 3])).toEqual([{ x: 0.001, y: 0.002 }]);
    expect(decodeStroke([Number.NaN, 1, 4, 5] as number[])).toEqual([{ x: 0.004, y: 0.005 }]);
    expect(decodeStroke(null as unknown as number[])).toEqual([]);
  });
});
