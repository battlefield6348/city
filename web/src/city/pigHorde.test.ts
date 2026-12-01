import { describe, expect, it } from 'vitest';
import { followStep, HORDE_GAP, HORDE_SNAP, inCone } from './pigHorde';

describe('pigHorde', () => {
  it('跟到離前一隻 HORDE_GAP 停下，不會越過', () => {
    const f = { x: 0, z: 0, heading: 0, moving: false };
    for (let i = 0; i < 200; i++) followStep(f, { x: 0, z: 5 }, 0.05);
    expect(5 - f.z).toBeGreaterThanOrEqual(HORDE_GAP - 1e-6);
    expect(5 - f.z).toBeLessThan(HORDE_GAP + 0.05);
    followStep(f, { x: 0, z: 5 }, 0.05);
    expect(f.moving).toBe(false);
  });
  it('落後太遠直接跳到後面', () => {
    const f = followStep({ x: 0, z: 0, heading: 0, moving: false }, { x: HORDE_SNAP + 5, z: 0 }, 0.05);
    expect(f.x).toBeCloseTo(HORDE_SNAP + 5 - HORDE_GAP);
  });
  it('噴毒錐形：正前方算、背後不算', () => {
    expect(inCone({ x: 0, z: 0 }, 0, { x: 0, z: 2 }, 3.4, 0.68)).toBe(true);
    expect(inCone({ x: 0, z: 0 }, 0, { x: 0, z: -2 }, 3.4, 0.68)).toBe(false);
    expect(inCone({ x: 0, z: 0 }, 0, { x: 0, z: 4 }, 3.4, 0.68)).toBe(false);
  });
});
