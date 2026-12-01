import { describe, expect, it } from 'vitest';
import { HORDE_INNER, HORDE_SNAP, HORDE_SPACE, inCone, swarmStep } from './pigHorde';

const herd = (n: number) => Array.from({ length: n }, (_, i) => ({ x: i * 0.1, z: -3, heading: 0, moving: false }));
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('pigHorde', () => {
  it('整群圍在玩家四周，不擠成一團也不排成一列', () => {
    const fs = herd(12), me = { x: 5, z: 5 };
    for (let i = 0; i < 400; i++) swarmStep(fs, me, i * 0.05, 0.05);
    for (const f of fs) expect(dist(f, me)).toBeGreaterThan(HORDE_INNER * 0.6);
    for (const f of fs) expect(dist(f, me)).toBeLessThan(3.5);
    for (const a of fs) for (const b of fs) if (a !== b) expect(dist(a, b)).toBeGreaterThan(HORDE_SPACE * 0.6);
    // 四面八方都有豬（四個象限都有）
    const quad = new Set(fs.map((f) => `${f.x > me.x}${f.z > me.z}`));
    expect(quad.size).toBe(4);
  });
  it('玩家走遠就跟上，太遠直接跳過去', () => {
    const fs = herd(3);
    swarmStep(fs, { x: HORDE_SNAP + 20, z: 0 }, 0, 0.05);
    for (const f of fs) expect(dist(f, { x: HORDE_SNAP + 20, z: 0 })).toBeLessThan(3);
  });
  it('噴毒錐形：正前方算、背後不算', () => {
    expect(inCone({ x: 0, z: 0 }, 0, { x: 0, z: 2 }, 3.4, 0.68)).toBe(true);
    expect(inCone({ x: 0, z: 0 }, 0, { x: 0, z: -2 }, 3.4, 0.68)).toBe(false);
    expect(inCone({ x: 0, z: 0 }, 0, { x: 0, z: 4 }, 3.4, 0.68)).toBe(false);
  });
});
