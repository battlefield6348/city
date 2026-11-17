import { describe, expect, it } from 'vitest';
import { aimAt, aimShell, shellAt, SHELL_SEA_Y, WARSHIP_SHELL_SPEED } from './shell';
import type { Point } from './walk';
// 海在 z > 12（海面），往 −z 是陸地（高 0）
const floor = (p: Point) => (p.z > 12 ? SHELL_SEA_Y : 0);
describe('艦砲彈道（S146 起打得到陸地）', () => {
  it('起點與落點正確，中途拋起，超時停在落點', () => {
    const arc = aimShell({ x: 0, y: 1, z: 35 }, 0, 35, floor);
    expect(shellAt(arc, 0)).toEqual(arc.from);
    expect(shellAt(arc, arc.seconds).y).toBeCloseTo(SHELL_SEA_Y, 2);
    expect(shellAt(arc, arc.seconds / 2).y).toBeGreaterThan(10);
    expect(shellAt(arc, arc.seconds + 10).z).toBeCloseTo(arc.to.z);
  });
  it('朝陸地打：落在沙灘內緣以內的陸地上（不再被夾在沙灘）', () => {
    const arc = aimShell({ x: 0, y: 1, z: 35 }, Math.PI, 20, floor);
    expect(arc.to.z).toBeLessThan(0);
    expect(arc.to.y).toBeCloseTo(0, 2);
  });
  it('彈道碰到山先炸在山上', () => {
    // z −10 以後是高 20 的山壁：沒有山會落在 z 約 −41，有山就炸在山壁上
    const arc = aimShell({ x: 0, y: 1, z: 35 }, Math.PI, 20, (p) => (p.z > 12 ? SHELL_SEA_Y : p.z > -10 ? 0 : 20));
    expect(arc.to.z).toBeGreaterThan(-10.5);
    expect(arc.to.z).toBeLessThan(-9.5);
  });
  it('準心對到海面哪裡，自動算的仰角就落在那裡；太遠停在最遠', () => {
    const from = { x: 0, y: 1, z: 40 };
    for (const t of [{ x: 0, z: 60 }, { x: 30, z: 90 }, { x: -50, z: 120 }]) {
      const a = aimAt(from, t), arc = aimShell(from, a.heading, a.elevation, floor);
      expect(Math.hypot(arc.to.x - t.x, arc.to.z - t.z)).toBeLessThan(0.5);
    }
    const far = aimAt(from, { x: 0, z: 2000 });
    expect(far.elevation).toBeCloseTo(45, 3);
  });
  it('準心後方有高牆時先打中牆，不會為了越牆落到目標後方', () => {
    const from = { x: 0, y: 1, z: 40 }, target = { x: 0, z: -5 };
    const wall = (p: Point) => p.z <= 0 && p.z >= -2 ? 5 : SHELL_SEA_Y;
    const a = aimAt(from, target), arc = aimShell(from, a.heading, a.elevation, wall);
    expect(arc.to.z).toBeGreaterThanOrEqual(-2.1);
    expect(arc.to.z).toBeLessThanOrEqual(0.1);
  });
  it('軍艦主砲射得比小船遠很多，而且瞄得到遠處', () => {
    const from = { x: 0, y: 2, z: 0 }, sea = () => SHELL_SEA_Y;
    const boat = aimShell(from, 0, 45, sea).distance, ship = aimShell(from, 0, 45, sea, WARSHIP_SHELL_SPEED).distance;
    expect(ship).toBeGreaterThan(boat * 3);
    const aim = aimAt(from, { x: 0, z: 300 }, WARSHIP_SHELL_SPEED);
    expect(aimShell(from, aim.heading, aim.elevation, sea, WARSHIP_SHELL_SPEED).distance).toBeCloseTo(300, 0);
  });
});
