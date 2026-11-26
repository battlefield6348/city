import { describe, expect, it } from 'vitest';
import { SCOUT_DEAD_KEEP, SCOUT_LIFT, blastScouts, hookPoint, spawnScouts, stepScout, type TitanFrame } from './scouts';

const titan: TitanFrame = { x: 0, y: 0, z: 0, height: 13, radius: 2.2 };
const seeded = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const spots = [{ x: 15, y: 6, z: 0 }, { x: -12, y: 8, z: 10 }];

describe('鉤索兵', () => {
  it('從玩家身邊冒出來，飛一陣子後在巨人與建築之間、不掉到地上、不穿進巨人身體', () => {
    const rand = seeded(7);
    const list = spawnScouts({ x: 30, y: 0, z: 0 }, titan, 6, 1, rand);
    for (const s of list) expect(Math.hypot(s.pos.x - 30, s.pos.z)).toBeLessThan(3.5);
    const kinds = new Set<string>();
    for (let i = 0; i < 600; i++) for (const s of list) {
      stepScout(s, titan, spots, 0, 1 / 30, rand);
      kinds.add(s.hook?.titan ? 'titan' : 'building');
      if (i > 300) {
        expect(s.pos.y).toBeGreaterThanOrEqual(SCOUT_LIFT - 1e-9);
        expect(Math.hypot(s.pos.x, s.pos.z)).toBeGreaterThanOrEqual(titan.radius * 0.9 - 1e-6);
        expect(Math.hypot(s.pos.x, s.pos.z)).toBeLessThan(40);
      }
    }
    expect(kinds).toEqual(new Set(['titan', 'building'])); // 兩種釘點都去過
  });

  it('巨人身上的釘點跟著巨人走', () => {
    const [s] = spawnScouts({ x: 5, y: 0, z: 0 }, titan, 1, 1, seeded(3));
    s!.hook = { titan: true, ang: 0, h: 0.5 };
    expect(hookPoint(s!, { ...titan, x: 10 })).toEqual({ x: 12.2, y: 6.5, z: 0 });
  });

  it('爆炸範圍內的倒下、往外彈、掉到地上；範圍外的照飛', () => {
    const rand = seeded(11);
    const list = spawnScouts({ x: 0, y: 0, z: 8 }, titan, 2, 1, rand);
    list[1]!.pos = { x: 50, y: 5, z: 0 };
    expect(blastScouts(list, { x: 0, y: 0, z: 0 }, 20)).toBe(1);
    expect(list[0]!.dead).toBe(0);
    expect(list[0]!.vel.z).toBeGreaterThan(0);
    expect(list[1]!.dead).toBeNull();
    for (let i = 0; i < 200; i++) stepScout(list[0]!, titan, spots, 0, 1 / 30, rand);
    expect(list[0]!.pos.y).toBe(0);
    expect(list[0]!.dead!).toBeGreaterThan(SCOUT_DEAD_KEEP);
    expect(blastScouts(list, { x: 0, y: 0, z: 0 }, 20)).toBe(0); // 已經死的不重算
  });
});
