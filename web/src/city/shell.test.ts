import { describe, expect, it } from 'vitest';
import { aimShell, shellAt, SHELL_SEA_Y } from './shell';
import { sandAt, type Beach } from './beach';
const b = { out: { x: 0, z: 1 }, sand: 0, shore: 12 } as Beach;
describe('艦砲彈道', () => {
  it('起點與落點正確，中途拋起，超時停在落點', () => {
    const arc = aimShell({ x: 0, y: 1, z: 35 }, 0, 35, b);
    expect(shellAt(arc, 0)).toEqual(arc.from);
    expect(shellAt(arc, arc.seconds).y).toBeCloseTo(SHELL_SEA_Y);
    expect(shellAt(arc, arc.seconds / 2).y).toBeGreaterThan(10);
    expect(shellAt(arc, arc.seconds + 10).z).toBe(arc.to.z);
  });
  it('朝陸地最大仰角也只到沙灘內緣，四種海岸方向一致', () => {
    for (const out of [{x:0,z:1},{x:0,z:-1},{x:1,z:0},{x:-1,z:0}]) {
      const beach = { ...b, out };
      const arc = aimShell({ x: out.x * 35, z: out.z * 35, y: 1 }, Math.atan2(-out.x, -out.z), 65, beach);
      expect(arc.clamped).toBe(true);
      const u = -arc.to.x * out.z + arc.to.z * out.x;
      expect(arc.to.x * out.x + arc.to.z * out.z).toBeGreaterThanOrEqual(sandAt(beach, u));
      expect(shellAt(arc, arc.seconds).y).toBeCloseTo(arc.to.y);
    }
  });
});
