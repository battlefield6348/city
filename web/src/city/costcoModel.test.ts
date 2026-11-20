import { describe, expect, it } from 'vitest';

import { homeRgbColor } from './costcoModel';

describe('住家遊戲室模型', () => {
  it('RGB 燈會隨時間循環且回到同一色相', () => {
    const start = homeRgbColor(0);
    const later = homeRgbColor(2);
    const looped = homeRgbColor(8);

    expect(start.getHex()).not.toBe(later.getHex());
    expect(looped.getHex()).toBe(start.getHex());
  });
});
