import { describe, expect, it } from 'vitest';
import { seaSurfaceAt, SEA_SURFACE_Y } from './seaSurface';
import { beachWorld, shoreAt } from './beach';

describe('swimmer wave height', () => {
  const beach = { out: { x: 0, z: 1 }, shore: 20 };
  it('stays flat at the shoreline and far beyond the swell region', () => {
    expect(seaSurfaceAt(beach, beachWorld(beach, 0, shoreAt(beach, 0)), 5)).toBeCloseTo(SEA_SURFACE_Y);
    expect(seaSurfaceAt(beach, beachWorld(beach, 0, shoreAt(beach, 0)+100), 5)).toBeCloseTo(SEA_SURFACE_Y);
  });
  it('bobs continuously with the same 10000-second wrapping as the water shader', () => {
    const p = beachWorld(beach, 3, shoreAt(beach, 3)+35);
    const ys = Array.from({length: 100}, (_,i) => seaSurfaceAt(beach,p,i/10));
    expect(Math.max(...ys)-Math.min(...ys)).toBeGreaterThan(0.1);
    expect(seaSurfaceAt(beach,p,10002)).toBeCloseTo(seaSurfaceAt(beach,p,2));
    expect(Math.abs(seaSurfaceAt(beach,p,2.001)-seaSurfaceAt(beach,p,2))).toBeLessThan(0.005);
  });
});
