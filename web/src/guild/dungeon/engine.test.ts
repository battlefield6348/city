import { describe, expect, it } from 'vitest';
import { advanceFloor, createRun, cycleWeapon, findNearbyDoor, recordRunResult, stepDungeon } from './engine';
import type { DungeonInput } from './types';

const IDLE: DungeonInput = {
  forward: 0,
  strafe: 0,
  turn: 0,
  attack: false,
  interact: false,
  selectWeapon: null,
};

describe('dungeon engine', () => {
  const heroes = [{ id: 7, name: '陳大文', sprite: 'Samurai' }];

  it('starts with only sword and staff unlocked, and unlocks crossbow on chest pickup', () => {
    const run = createRun(heroes, 777, { bestFloor: 1, bestKills: 0 });
    expect(run.player.unlockedWeapons).toEqual({
      sword: true,
      staff: true,
      crossbow: false,
      grimoire: false,
    });

    // 嘗試切換未解鎖武器應無效
    stepDungeon(run, { ...IDLE, selectWeapon: 'crossbow' }, 0.016);
    expect(run.player.weapon).toBe('staff');

    // 把玩家移到散射弩寶箱上
    const chest = run.map.pickups.find((p) => p.kind === 'chest_crossbow')!;
    expect(chest).toBeTruthy();
    run.player.x = chest.x;
    run.player.y = chest.y;
    stepDungeon(run, IDLE, 0.016);

    expect(chest.collected).toBe(true);
    expect(run.player.unlockedWeapons.crossbow).toBe(true);
    expect(run.player.weapon).toBe('crossbow');

    cycleWeapon(run, 1);
    expect(run.player.weapon).toBe('sword');
  });

  it('defeating a Fallen Hero elite increments kills, drops loot, and posts easter-egg message', () => {
    const run = createRun(heroes, 555, { bestFloor: 1, bestKills: 0 });
    const elite = run.map.enemies.find((e) => e.elite)!;
    expect(elite).toBeTruthy();

    // 放到玩家面前並用短劍擊敗
    elite.x = run.player.x + Math.cos(run.player.angle) * 1.1;
    elite.y = run.player.y + Math.sin(run.player.angle) * 1.1;
    elite.hp = 10;
    run.player.weapon = 'sword';

    const pickupsBefore = run.map.pickups.length;
    stepDungeon(run, { ...IDLE, attack: true }, 0.016);

    expect(elite.dead).toBe(true);
    expect(run.kills).toBe(1);
    expect(run.record.bestKills).toBe(1);
    expect(run.map.pickups.length).toBeGreaterThan(pickupsBefore);
    expect(run.messages.some((m) => m.text.includes('陳大文'))).toBe(true);
  });

  it('advancing floor increments floor number and updates bestFloor record', () => {
    const run = createRun(heroes, 888, { bestFloor: 1, bestKills: 0 });
    advanceFloor(run);
    expect(run.floor).toBe(2);
    expect(run.record.bestFloor).toBe(2);
  });

  it('detects nearby closed door for prompt & E interaction, and records run history', () => {
    const run = createRun(heroes, 777, { bestFloor: 1, bestKills: 0 });
    const door = run.map.doors[0];
    if (door) {
      run.player.x = door.x + 0.5;
      run.player.y = door.y + 1.3;
      run.player.angle = -Math.PI / 2;
      expect(findNearbyDoor(run)).toBe(door);
      stepDungeon(run, { ...IDLE, interact: true }, 0.016);
      expect(door.opening).toBe(true);
    }

    run.kills = 4;
    run.time = 45;
    const saved = recordRunResult(run, 'Zark', 'died');
    expect(saved.bestKills).toBeGreaterThanOrEqual(4);
    expect(saved.history?.[0]?.playerName).toBe('Zark');
    expect(saved.history?.[0]?.outcome).toBe('died');
  });
});
