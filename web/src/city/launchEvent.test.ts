import { describe, expect, it } from 'vitest';
import { countdownText, LAUNCH_AT, launchPhase } from './launchEvent';

describe('讀取畫面連動活動', () => {
  it('上線前倒數，到 11/19 00:00 就回原本的畫面', () => {
    expect(launchPhase(LAUNCH_AT - 1)).toBe('countdown');
    expect(launchPhase(LAUNCH_AT)).toBeNull();
  });
  it('倒數文字', () => {
    expect(countdownText(3_723_000)).toBe('01:02:03');
    expect(countdownText(2 * 86_400_000 + 5000)).toBe('2 天 00:00:05');
    expect(countdownText(-5)).toBe('00:00:00');
  });
});
