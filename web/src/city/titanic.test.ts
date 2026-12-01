import { describe, expect, it } from 'vitest';
import { BREAK_AT, LIGHTS_OUT, TITANIC_END, pieces, titanicPose } from './titanic';

const HALF = 5.3;

describe('titanicPose', () => {
  it('斷裂前：船頭越來越低、船尾翹出水面，兩截接在一起', () => {
    const early = titanicPose(30, HALF);
    const late = titanicPose(BREAK_AT - 1, HALF);
    expect(late.bow.y).toBeGreaterThan(early.bow.y);
    expect(late.stern.y).toBeLessThan(0); // 船尾高過正常吃水
    expect(late.broken).toBe(false);
    // 兩截在斷點接得起來：各自沿傾角推到斷點的位置一樣
    const { cut, bowC, sternC } = pieces(HALF);
    const at = (p: typeof late.bow, c: number): [number, number] => [p.along + (cut - c) * Math.cos(p.tilt), p.y + (cut - c) * Math.sin(p.tilt)];
    const [ba, by] = at(late.bow, bowC);
    const [sa, sy] = at(late.stern, sternC);
    expect(ba).toBeCloseTo(sa, 5);
    expect(by).toBeCloseTo(sy, 5);
  });

  it('斷的那一刻不跳、之後船頭先沉、船尾豎直再沉', () => {
    const before = titanicPose(BREAK_AT - 1e-3, HALF);
    const after = titanicPose(BREAK_AT + 1e-3, HALF);
    expect(after.broken).toBe(true);
    expect(after.bow.y).toBeCloseTo(before.bow.y, 2);
    expect(after.stern.tilt).toBeCloseTo(before.stern.tilt, 2);
    expect(titanicPose(131, HALF).stern.tilt).toBeLessThan(0.1); // 船尾落回接近水平
    expect(titanicPose(150, HALF).stern.tilt).toBeGreaterThan(1.4); // 豎直
    expect(titanicPose(145, HALF).bow.gone).toBe(true);
    expect(titanicPose(150, HALF).stern.gone).toBe(false);
    expect(titanicPose(TITANIC_END, HALF).stern.gone).toBe(true);
  });

  it('引擎停了慢慢停下、熄燈在斷裂前', () => {
    expect(titanicPose(0, HALF).speed).toBe(1);
    expect(titanicPose(20, HALF).speed).toBe(0);
    expect(titanicPose(LIGHTS_OUT - 1, HALF).lightsOn).toBe(true);
    expect(titanicPose(LIGHTS_OUT + 3, HALF).lightsOn).toBe(false);
    expect(LIGHTS_OUT).toBeLessThan(BREAK_AT);
  });
});
