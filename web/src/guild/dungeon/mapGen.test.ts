import { describe, expect, it } from 'vitest';
import { bfsReachable, generateFloor } from './mapGen';
import { isWallTile } from './types';

describe('dungeon mapGen', () => {
  const formerHeroes = [
    { id: 10, name: '王小明', sprite: 'Knight' },
    { id: 11, name: '林美美', sprite: 'Princess' },
  ];

  it('guarantees spawn can reach exit and spawns Fallen Hero elites from former accounts', () => {
    for (let floor = 1; floor <= 5; floor++) {
      const { map } = generateFloor({
        floor,
        seed: 12345,
        formerHeroes,
        unlockedWeapons: { sword: true, staff: true, crossbow: floor >= 2, grimoire: floor >= 3 },
      });

      const sx = Math.floor(map.spawn.x);
      const sy = Math.floor(map.spawn.y);
      const ex = Math.floor(map.exit.x);
      const ey = Math.floor(map.exit.y);
      expect(isWallTile(map.grid[sy]![sx]!)).toBe(false);
      expect(isWallTile(map.grid[ey]![ex]!)).toBe(false);

      const reachable = bfsReachable(map.grid, sx, sy);
      expect(reachable.has(`${ex},${ey}`)).toBe(true);

      const elites = map.enemies.filter((e) => e.kind === 'fallen_hero');
      expect(elites.length).toBeGreaterThanOrEqual(1);
      expect(elites.some((e) => e.name.includes('王小明') || e.name.includes('林美美'))).toBe(true);
    }
  });

  it('falls back gracefully when there are no former accounts', () => {
    const { map } = generateFloor({
      floor: 1,
      seed: 99,
      formerHeroes: [],
      unlockedWeapons: { sword: true, staff: true, crossbow: false, grimoire: false },
    });
    const elites = map.enemies.filter((e) => e.kind === 'fallen_hero');
    expect(elites.length).toBeGreaterThanOrEqual(1);
    expect(elites[0]?.sprite).toBeTruthy();
  });

  it('places crossbow unlock chest when locked and grimoire chest on deeper floors', () => {
    const f1 = generateFloor({
      floor: 1,
      seed: 42,
      formerHeroes,
      unlockedWeapons: { sword: true, staff: true, crossbow: false, grimoire: false },
    });
    expect(f1.map.pickups.some((p) => p.kind === 'chest_crossbow')).toBe(true);

    const f2 = generateFloor({
      floor: 2,
      seed: 42,
      formerHeroes,
      unlockedWeapons: { sword: true, staff: true, crossbow: true, grimoire: false },
    });
    expect(f2.map.pickups.some((p) => p.kind === 'chest_grimoire')).toBe(true);
  });
});
