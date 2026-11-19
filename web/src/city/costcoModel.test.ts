import { describe, expect, it } from 'vitest';

import { homeExteriorScale, homeRgbColor } from './costcoModel';

describe('住家遊戲室模型', () => {
  it('RGB 燈會隨時間循環且回到同一色相', () => {
    const start = homeRgbColor(0);
    const later = homeRgbColor(2);
    const looped = homeRgbColor(8);

    expect(start.getHex()).not.toBe(later.getHex());
    expect(looped.getHex()).toBe(start.getHex());
  });

  it('外觀模型維持等比並完整落在碰撞占地內', () => {
    expect(homeExteriorScale({ x: 20, y: 7.5, z: 19.2 }, 6.4, 1.86, 4.8)).toBeCloseTo(0.248, 3);
    expect(homeExteriorScale({ x: 5.27, y: 3.96, z: 7.95 }, 1.55, 1.22, 2.5)).toBeCloseTo(0.294, 3);
  });
});
