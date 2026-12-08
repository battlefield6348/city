import { describe, expect, it } from 'vitest';
import { BANNER_OUT, MEDIEVAL_PARTS, TOWER_FROM, WALL_OUT, medievalPlan, medievalShape } from './medievalCity';

// 一層牆的高度是 1 個模組；照牆的 y 數有幾層
const wallLevels = (floors: number, key: string) =>
  new Set(medievalPlan(floors, key).parts.filter((p) => p.name.startsWith('wall')).map((p) => p.y)).size;

describe('medievalPlan', () => {
  it('層數照點數：每層一圈牆，屋頂在最上面', () => {
    for (const floors of [1, 2, 3, 6, 7, 13, 40]) {
      const plan = medievalPlan(floors, 'IINI-12');
      expect(wallLevels(floors, 'IINI-12')).toBe(floors);
      const top = Math.max(...plan.parts.filter((p) => p.name.startsWith('wall')).map((p) => p.y));
      expect(top).toBe(floors - 1);
      expect(plan.parts.some((p) => p.name.startsWith('roof') && p.y === floors)).toBe(true);
    }
  });

  it('同一單號挑到同一組零件，換單號會換外觀', () => {
    expect(medievalPlan(3, 'IINI-7')).toEqual(medievalPlan(3, 'IINI-7'));
    const looks = new Set(Array.from({ length: 30 }, (_, i) => medievalShape(3, `IINI-${i}`)));
    expect(looks.size).toBeGreaterThan(1);
  });

  it('六層以內是房子（一樓石牆有門、上層木構）、超過改石塔', () => {
    const house = medievalPlan(3, 'IINI-3');
    expect(house.kind).toBe('house');
    expect(house.parts.filter((p) => p.y === 0 && p.name.includes('door'))).toHaveLength(1);
    expect(house.parts.filter((p) => p.y === 0 && p.name.startsWith('wall-wood'))).toHaveLength(0);
    expect(house.parts.filter((p) => p.y === 1 && p.name.startsWith('wall')).every((p) => p.name.startsWith('wall-wood'))).toBe(true);
    expect(medievalPlan(TOWER_FROM - 1, 'IINI-3').kind).toBe('house');
    const tower = medievalPlan(TOWER_FROM, 'IINI-3');
    expect(tower.kind).toBe('tower');
    expect(tower.parts.some((p) => p.name === 'roof-high-point')).toBe(true);
  });

  it('門在正面（−z）、旗幟在正面牆外；只用登記的零件', () => {
    for (const floors of [1, 4, 9]) {
      const plan = medievalPlan(floors, 'IINI-88');
      const door = plan.parts.find((p) => p.name.includes('door'))!;
      expect(door.z).toBeLessThan(0);
      expect(plan.banner.z - BANNER_OUT).toBeLessThan(-WALL_OUT); // 旗面在正面牆外，不被牆蓋住
      expect(plan.banner.y).toBeLessThan(floors);
      for (const p of plan.parts) expect(MEDIEVAL_PARTS).toContain(p.name);
    }
  });
});
