import { describe, expect, it, vi } from 'vitest';
import { CityScene } from './CityScene';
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

describe('軍艦彈藥限制', () => {
  const scene = (active: boolean) => {
    const fire = vi.fn(() => true), flash = vi.fn(), crime = vi.fn();
    const city = Object.create(CityScene.prototype) as CityScene;
    Object.assign(city as unknown as Record<string, unknown>, {
      warship: {},
      boating: {},
      seaCombat: { active, fire },
      warshipAmmo: () => 0,
      flashWarshipHud: flash,
      crime,
      warshipReq: { fire: 0 },
      ammoHold: null
    });
    return { city, fire, flash, crime };
  };

  it('開快艇時不套用軍艦的一發彈藥限制', () => {
    const { city, fire, flash, crime } = scene(false);
    (city as unknown as { fireCannon(): void }).fireCannon();
    expect(fire).toHaveBeenCalledOnce();
    expect(crime).toHaveBeenCalledWith('seaAttack');
    expect(flash).not.toHaveBeenCalled();
  });

  it('操作軍艦砲塔且沒有砲彈時仍會擋下', () => {
    const { city, fire, flash } = scene(true);
    (city as unknown as { fireCannon(): void }).fireCannon();
    expect(fire).not.toHaveBeenCalled();
    expect(flash).toHaveBeenCalledOnce();
  });
});
