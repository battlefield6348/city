import { describe, expect, it } from 'vitest';
import { atmosphereAt } from '../atmosphere';
import { seaGlow } from './seaPixel';

const out = { x: 0, z: 1 }; // 海在 +z
const glowAt = (minute: number) => {
  const a = atmosphereAt(minute, { sunsetToward: out });
  return seaGlow(a.bodies.sun, a.night, out);
};

describe('seaGlow（2D 海面日落，S138）', () => {
  it('黃昏（18:20，太陽剛落到海那邊）海上偏暖、有閃光帶', () => {
    const g = glowAt(1100);
    expect(g.warm).toBeGreaterThan(0.1);
    expect(g.glitter).toBeGreaterThan(0.3);
  });

  it('正午只有一點點閃光、沒有暖色、不暗', () => {
    const g = glowAt(720);
    expect(g.warm).toBe(0);
    expect(g.dark).toBe(0);
    expect(g.glitter).toBeLessThan(0.15);
  });

  it('深夜海比較暗、沒有暖色和閃光', () => {
    const g = glowAt(0);
    expect(g.warm).toBe(0);
    expect(g.glitter).toBe(0);
    expect(g.dark).toBeGreaterThan(0.3);
  });

  it('日出在陸地那邊：海上不畫往太陽的閃光帶', () => {
    expect(glowAt(370).glitter).toBe(0);
  });
});
