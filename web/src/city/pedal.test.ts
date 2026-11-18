import { describe, expect, it } from 'vitest';
import { crankStep, PEDAL_MAX, PEDAL_RATE } from './pedal';

describe('踩踏板（S158）', () => {
  it('越快踩越快、倒退也踩、停著不踩、有上限', () => {
    expect(crankStep(0, 0.1)).toBe(0);
    expect(crankStep(1, 0.1)).toBeCloseTo(PEDAL_RATE * 0.1);
    expect(crankStep(2, 0.1)).toBeGreaterThan(crankStep(1, 0.1));
    expect(crankStep(-1, 0.1)).toBeCloseTo(crankStep(1, 0.1));
    expect(crankStep(100, 1)).toBe(PEDAL_MAX);
  });
});

describe('滑板車踢腳（S158）', () => {
  it('加速中才踢、前半段往後擺後半段踩板；停著或快到極速不踢', async () => {
    const { kickAngle, KICK_PERIOD, KICK_BACK } = await import('./pedal');
    expect(kickAngle(KICK_PERIOD / 4, 0, 1.6)).toBe(0);
    expect(kickAngle(KICK_PERIOD / 4, 1.55, 1.6)).toBe(0);
    expect(kickAngle(KICK_PERIOD / 4, 0.8, 1.6)).toBeCloseTo(KICK_BACK);
    expect(kickAngle(KICK_PERIOD * 0.75, 0.8, 1.6)).toBe(0);
  });
});
