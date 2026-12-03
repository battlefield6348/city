import { describe, expect, it } from 'vitest';
import { CYBER_LABELS, SEEK_STICK, SMART_CHEST, heatUp, seekStep, smartAim } from './cyberArms';
import { WEAPON_LABELS } from './combat';

describe('cyberArms', () => {
  it('每種武器都有賽博龐克名稱', () => {
    expect(Object.keys(CYBER_LABELS).sort()).toEqual(Object.keys(WEAPON_LABELS).sort());
  });

  it('智慧步槍挑準心附近角度最小的、錐外與射程外不算', () => {
    const o = { x: 0, y: 1, z: 0 };
    const dir = { x: 0, y: 0, z: 1 };
    const near = { x: 0.5, y: 1 - SMART_CHEST, z: 10 }; // 約 3°
    const wide = { x: 5, y: 1 - SMART_CHEST, z: 10 }; // 約 27°
    const far = { x: 0, y: 1 - SMART_CHEST, z: 100 };
    expect(smartAim(o, dir, [wide, near, far], 50)).toEqual({ x: 0.5, y: 1, z: 10 });
    expect(smartAim(o, dir, [wide, far], 50)).toBeNull();
  });

  it('加特林約 40 發過熱、過熱後歸零', () => {
    let h = 0;
    let n = 0;
    for (; n < 100; n++) {
      const r = heatUp(h);
      h = r.heat;
      if (r.overheated) break;
    }
    expect(n).toBeGreaterThan(30);
    expect(n).toBeLessThan(50);
    expect(h).toBe(0);
  });

  it('智慧榴彈往最近的目標加速、貼上就爆', () => {
    const vel = { x: 0, y: 0, z: 0 };
    expect(seekStep({ x: 0, y: 0, z: 0 }, vel, [{ x: 3, y: -SMART_CHEST, z: 0 }], 0.1)).toBe(false);
    expect(vel.x).toBeGreaterThan(0);
    expect(seekStep({ x: 3 - SEEK_STICK / 2, y: 0, z: 0 }, vel, [{ x: 3, y: -SMART_CHEST, z: 0 }], 0.1)).toBe(true);
    const still = { x: 1, y: 0, z: 0 };
    expect(seekStep({ x: 0, y: 0, z: 0 }, still, [{ x: 50, y: 0, z: 0 }], 0.1)).toBe(false);
    expect(still).toEqual({ x: 1, y: 0, z: 0 });
  });
});
