import { describe, expect, it } from 'vitest';
import { levelOf, newBeat, stepBeat } from './tabBeat';

describe('stepBeat', () => {
  it('安靜一陣子後低音突然變大算一拍，太近的不重複算、太小聲不算', () => {
    let s = newBeat();
    for (let t = 0; t < 2; t += 1 / 60) s = stepBeat(s, 0.2, 0.2, t);
    expect(levelOf(s, 2).pulse).toBeLessThan(0.01);
    s = stepBeat(s, 0.8, 0.5, 2);
    expect(s.last).toBe(2);
    expect(levelOf(s, 2).pulse).toBeCloseTo(1);
    s = stepBeat(s, 0.9, 0.5, 2.1); // 隔不到 0.22 秒
    expect(s.last).toBe(2);
    let q = newBeat();
    for (let t = 0; t < 2; t += 1 / 60) q = stepBeat(q, 0.05, 0.05, t);
    q = stepBeat(q, 0.25, 0.1, 2); // 比平常大很多但還是太小聲
    expect(q.last).toBe(-Infinity);
  });
});
