import { describe, expect, it } from 'vitest';
import { SeaCombat } from './seaCombat';

describe('艦砲落點視角', () => {
  it('切到落點視角時保留上一格瞄準，仍可發射', () => {
    const from = { x: 1, y: 2, z: 3 };
    const combat = Object.create(SeaCombat.prototype) as SeaCombat;
    Object.assign(combat as unknown as Record<string, unknown>, {
      active: true,
      farView: true,
      cooldown: 0,
      from,
      beach: {},
      marker: { visible: false },
      path: { visible: false },
      hud: { style: { display: '' } },
      shots: [],
      splashes: []
    });
    combat.step(0, null);
    expect((combat as unknown as { from: typeof from | null }).from).toEqual(from);
  });
});
