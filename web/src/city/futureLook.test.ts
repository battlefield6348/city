import { describe, expect, it } from 'vitest';
import { lowerQuality, SLOW_FPS, SLOW_SECONDS, slowStep } from './futureLook';

describe('自動降畫質', () => {
  it('連續慢才累計，快一秒或不在走路就歸零', () => {
    let slow = 0;
    for (let i = 0; i < SLOW_SECONDS; i++) slow = slowStep(slow, SLOW_FPS - 1, true);
    expect(slow).toBe(SLOW_SECONDS);
    expect(slowStep(slow, SLOW_FPS, true)).toBe(0);
    expect(slowStep(slow, 5, false)).toBe(0);
  });
  it('一次降一級，低畫質不再降', () => {
    expect(lowerQuality('high')).toBe('standard');
    expect(lowerQuality('standard')).toBe('low');
    expect(lowerQuality('low')).toBeNull();
  });
});
