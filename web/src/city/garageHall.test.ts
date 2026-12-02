import { describe, expect, it } from 'vitest';
import { HALL, HALL_LIFT, HALL_SLOTS, HALL_TURNTABLE, LIFT_COME, LIFT_DEPTH, LIFT_GO, fromHall, hallBounds, hallLiftPose, inHall, liftAt, onHallLift, onTurntable } from './garageHall';
import { carBox, carsOverlap } from './drive';
import { OFFICE } from './office';

describe('地下車庫展廳（S222）', () => {
  it('跟 OFFICE、砲塔室離很遠，彼此看不到', () => {
    expect(Math.hypot(HALL.center.x - OFFICE.center.x, HALL.center.z - OFFICE.center.z)).toBeGreaterThan(200);
    expect(Math.hypot(HALL.center.x, HALL.center.z)).toBeGreaterThan(200);
  });

  it('車位整台都在展廳裡、不壓升降平台與轉盤、彼此不重疊', () => {
    const area = hallBounds(0);
    const poses = HALL_SLOTS.filter((s) => !s.turntable).map((s) => ({ ...fromHall(s), heading: s.heading }));
    for (const p of poses) {
      const b = carBox(p, 0);
      expect(b.minX).toBeGreaterThan(area.minX);
      expect(b.maxX).toBeLessThan(area.maxX);
      expect(b.minZ).toBeGreaterThan(area.minZ);
      expect(b.maxZ).toBeLessThan(area.maxZ);
      expect(onHallLift(p, 0.6)).toBe(false);
      const q = { x: p.x - HALL.center.x, z: p.z - HALL.center.z };
      expect(Math.hypot(q.x - HALL_TURNTABLE.x, q.z - HALL_TURNTABLE.z)).toBeGreaterThan(HALL_TURNTABLE.r + 0.6);
    }
    for (let i = 0; i < poses.length; i++) for (let j = i + 1; j < poses.length; j++) expect(carsOverlap(poses[i]!, poses[j]!)).toBe(false);
  });

  it('轉盤上停一台展示車（2026-12-01 使用者：看起來不像轉盤），車轉一整圈都在盤面裡、碰不到別的車位', () => {
    const t = HALL_SLOTS.filter((s) => s.turntable);
    expect(t).toHaveLength(1);
    const c = fromHall(t[0]!);
    expect(onTurntable(c)).toBe(true);
    expect(Math.hypot(0.6, 0.3)).toBeLessThan(HALL_TURNTABLE.r);
    for (const s of HALL_SLOTS.filter((x) => !x.turntable))
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) expect(carsOverlap({ ...c, heading: a }, { ...fromHall(s), heading: s.heading })).toBe(false);
  });

  it('升降平台在展廳北牆邊、放得下一台車，到了開出來車頭朝展廳', () => {
    const p = hallLiftPose();
    expect(inHall(p)).toBe(true);
    expect(onHallLift(p)).toBe(true);
    expect(HALL_LIFT.maxZ - HALL_LIFT.minZ).toBeGreaterThan(1.2);
    expect(HALL_LIFT.maxX - HALL_LIFT.minX).toBeGreaterThan(0.6);
    expect(Math.cos(p.heading)).toBeGreaterThan(0.9); // 朝 +z（南，展廳裡面）
    expect(onTurntable({ x: HALL.center.x + HALL_TURNTABLE.x, z: HALL.center.z + HALL_TURNTABLE.z })).toBe(true);
  });

  it('升降時間軸：往下先在地面沉、換邊從天花板降到地板；往上反過來；連續、最後到位', () => {
    const down = (t: number) => liftAt('down', t)!;
    expect(down(0)).toEqual({ side: 'ground', dy: -0 });
    expect(down(LIFT_GO - 1e-6).dy).toBeCloseTo(-LIFT_DEPTH, 3);
    expect(down(LIFT_GO).side).toBe('hall');
    expect(down(LIFT_GO).dy).toBeCloseTo(HALL.h, 5);
    expect(down(LIFT_GO + LIFT_COME - 1e-6).dy).toBeCloseTo(0, 3);
    expect(liftAt('down', LIFT_GO + LIFT_COME)).toBeNull();
    const up = (t: number) => liftAt('up', t)!;
    expect(up(0)).toEqual({ side: 'hall', dy: 0 });
    expect(up(LIFT_GO).side).toBe('ground');
    expect(up(LIFT_GO).dy).toBeCloseTo(-LIFT_DEPTH, 5);
    expect(up(LIFT_GO + LIFT_COME - 1e-6).dy).toBeCloseTo(0, 3);
    // 同一邊裡每一小步變化不大（不會突然跳）
    for (const dir of ['down', 'up'] as const)
      for (let t = 0; t < LIFT_GO + LIFT_COME - 0.02; t += 0.01) {
        const a = liftAt(dir, t)!, b = liftAt(dir, t + 0.01)!;
        if (a.side === b.side) expect(Math.abs(a.dy - b.dy)).toBeLessThan(0.02);
      }
  });
});
