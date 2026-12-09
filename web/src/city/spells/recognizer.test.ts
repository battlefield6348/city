import { describe, expect, it } from 'vitest';
import { circleStroke, isTap, recognize, SCORE_THRESHOLD, spiralStroke, starStroke, type SpellShape } from './recognizer';
import { distort, rng, scribble, shapeMakers as makers } from './testStrokes';

const N = 60;

function rate(shape: SpellShape, seed: number): number {
  const r = rng(seed);
  let ok = 0;
  for (let i = 0; i < N; i++) {
    if (recognize(distort(makers[shape](r), r)).shape === shape) ok++;
  }
  return ok / N;
}

describe('recognize', () => {
  for (const shape of Object.keys(makers) as SpellShape[]) {
    it(`認得加雜訊、旋轉、縮放的${shape}`, () => {
      expect(rate(shape, 7 + shape.length)).toBeGreaterThanOrEqual(0.9);
    });
  }

  it('螺旋與圓不互相認錯（圓多畫半圈也還是圓）', () => {
    const r = rng(41);
    for (let i = 0; i < N; i++) {
      const c = circleStroke(r() * 360, r() < 0.5 ? 1 : -1, 36);
      expect(recognize(distort([...c, ...c.slice(1, 10)], r)).shape).not.toBe('spiral');
      expect(recognize(distort(spiralStroke(2 + r(), r() < 0.5 ? 1 : -1, r() < 0.5, 48), r)).shape).not.toBe('circle');
    }
  });

  it('分數在 0～1、認得出來時不低於門檻', () => {
    const r = rng(3);
    const res = recognize(distort(starStroke(0, 1), r));
    expect(res.shape).toBe('star');
    expect(res.score).toBeGreaterThanOrEqual(SCORE_THRESHOLD);
    expect(res.score).toBeLessThanOrEqual(1);
  });

  it('直線方向不拘：往左、往上都是 line', () => {
    expect(recognize([{ x: 300, y: 10 }, { x: 200, y: 12 }, { x: 100, y: 11 }]).shape).toBe('line');
    expect(recognize([{ x: 50, y: 400 }, { x: 52, y: 250 }, { x: 51, y: 100 }]).shape).toBe('line');
  });

  it('亂畫大多認不出來', () => {
    const r = rng(99);
    let nulls = 0;
    const total = 200;
    for (let i = 0; i < total; i++) if (recognize(scribble(r)).shape === null) nulls++;
    expect(nulls / total).toBeGreaterThanOrEqual(0.8);
  });

  it('點一下回 null', () => {
    expect(recognize([{ x: 10, y: 10 }]).shape).toBeNull();
    expect(recognize([]).shape).toBeNull();
  });
});

describe('isTap', () => {
  it('點太少或太短是點一下', () => {
    expect(isTap([])).toBe(true);
    expect(isTap([{ x: 1, y: 1 }, { x: 2, y: 2 }])).toBe(true);
    expect(isTap([{ x: 0, y: 0 }, { x: 3, y: 2 }, { x: 5, y: 4 }, { x: 6, y: 3 }])).toBe(true);
  });
  it('正常一筆不是點一下', () => {
    expect(isTap([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }])).toBe(false);
  });
});
