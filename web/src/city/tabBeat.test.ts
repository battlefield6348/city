import { describe, expect, it } from 'vitest';
import { levelOf, newBeat, stepBeat } from './tabBeat';

describe('stepBeat', () => {
  it('128 BPM 的大鼓（低音能量一拍一跳、底下有貝斯）：每拍都抓到、不多抓', () => {
    let s = newBeat();
    let beats = 0;
    const period = 60 / 128;
    for (let f = 0; f < 60 * 10; f++) {
      const t = f / 60;
      const sinceKick = t % period;
      const bass = 0.002 + (sinceKick < 0.06 ? 0.02 : 0) + 0.0005 * Math.sin(t * 37); // 鼓的能量約大 10 倍
      const last = s.last;
      s = stepBeat(s, bass, 0.2, t);
      if (s.last !== last) beats++;
    }
    expect(beats).toBeGreaterThanOrEqual(21);
    expect(beats).toBeLessThanOrEqual(23); // 10 秒 22 下鼓；剛開始平均還沒建立可能多抓一下
  });

  it('一直很大聲但沒有起伏不算拍、太小聲不算', () => {
    let s = newBeat();
    for (let t = 0; t < 3; t += 1 / 60) s = stepBeat(s, 0.01, 0.3, t);
    const before = s.last;
    for (let t = 3; t < 6; t += 1 / 60) s = stepBeat(s, 0.01, 0.3, t);
    expect(s.last).toBe(before);
    let q = newBeat();
    for (let t = 0; t < 2; t += 1 / 60) q = stepBeat(q, t % 0.5 < 0.05 ? 1e-4 : 1e-6, 0.01, t);
    expect(q.last).toBe(-Infinity);
  });

  it('音量照最近的峰值正規化，剛打到拍子 pulse 是 1', () => {
    let s = newBeat();
    for (let t = 0; t < 2; t += 1 / 60) s = stepBeat(s, 0.002, 0.1, t);
    expect(s.energy).toBeGreaterThan(0.9);
    s = stepBeat(s, 0.05, 0.1, 2);
    expect(levelOf(s, 2).pulse).toBeCloseTo(1);
  });
});
