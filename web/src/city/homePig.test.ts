import { describe, expect, it } from 'vitest';
import { homeAt } from './costco';
import { createHomePig, nearHomePig, petHomePig, PIG_ANGRY_THRESHOLD, PIG_PET_WINDOW, stepHomePig } from './homePig';
import type { District } from './layout';

const stubDistricts: District[] = [{ key: 'A', name: 'A', status: null, x: 0, z: 0, width: 10, depth: 10, buildingCount: 1 }];

describe('homePig (S198 Zark)', () => {
  it('spawns Zark on 1F and walks toward the TV cushion when TV is watching', () => {
    const home = homeAt(stubDistricts)!;
    const pig = createHomePig(home);
    expect(pig.name).toBe('Zark');

    for (let i = 0; i < 60; i++) stepHomePig(pig, 0.2, { tvWatching: true });
    expect(pig.state).toBe('watch_tv');
    expect(pig.moving).toBe(false);
    expect(Math.hypot(pig.x - pig.tvSpot.x, pig.z - pig.tvSpot.z)).toBeLessThan(0.06);
  });

  it('autonomously eats at the food bowl, sleeps, and plays', () => {
    const home = homeAt(stubDistricts)!;
    const pig = createHomePig(home);

    // Force eat (roll < 0.22)
    pig.timer = 0.05;
    stepHomePig(pig, 0.1, { tvWatching: false, rng: () => 0.1 });
    expect(pig.state).toBe('eat');

    // Walk all the way to the bowl
    for (let i = 0; i < 80; i++) stepHomePig(pig, 0.2, { tvWatching: false, rng: () => 0.3 });
    expect(Math.hypot(pig.x - pig.bowlSpot.x, pig.z - pig.bowlSpot.z)).toBeLessThan(0.06);
    expect(pig.state).toBe('sleep');
  });

  it('reacts happily to pets, gets angry when bothered too often, and calms down later', () => {
    const home = homeAt(stubDistricts)!;
    const pig = createHomePig(home);
    const player = { x: pig.x + 0.3, z: pig.z + 0.3 };

    for (let i = 1; i < PIG_ANGRY_THRESHOLD; i++) {
      const r = petHomePig(pig, player);
      expect(r.reaction).toBe('happy');
      expect(pig.state).toBe('happy');
      stepHomePig(pig, 0.5, { tvWatching: false });
    }

    // 4th pet inside window triggers angry state
    const angry = petHomePig(pig, player);
    expect(angry.reaction).toBe('angry');
    expect(pig.state).toBe('angry');
    expect(pig.bubble).toBe('💢');
    expect(angry.message).toContain('生氣');

    // Wait out angry timer & pet window
    for (let i = 0; i < 80; i++) stepHomePig(pig, 0.2, { tvWatching: false, rng: () => 0.8 });
    expect(pig.state).not.toBe('angry');
    expect(pig.clock).toBeGreaterThan(PIG_PET_WINDOW);

    const calmAgain = petHomePig(pig, player);
    expect(calmAgain.reaction).toBe('happy');
  });

  it('detects nearHomePig only on 1F', () => {
    const home = homeAt(stubDistricts)!;
    const pig = createHomePig(home);
    const nearPos = { x: home.center.x + pig.x + 0.2, z: home.center.z + pig.z };
    expect(nearHomePig(home, pig, nearPos, 0)).toBe(true);
    expect(nearHomePig(home, pig, nearPos, 0.88)).toBe(false);
  });
});
