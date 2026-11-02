import { describe, expect, it } from 'vitest';

import { BLESS_COOLDOWN, blessLeft, formatLeft } from './blessing';

describe('參拜補血', () => {
  it('沒補過可以補；補過要等 BLESS_COOLDOWN 秒', () => {
    expect(blessLeft(undefined, 1000)).toBe(0);
    expect(blessLeft(1000, 1000)).toBe(BLESS_COOLDOWN);
    expect(blessLeft(1000, 1000 + BLESS_COOLDOWN - 0.5)).toBe(1);
    expect(blessLeft(1000, 1000 + BLESS_COOLDOWN)).toBe(0);
  });

  it('剩餘時間顯示成 m:ss', () => {
    expect(formatLeft(300)).toBe('5:00');
    expect(formatLeft(61.2)).toBe('1:02');
    expect(formatLeft(-3)).toBe('0:00');
  });
});
