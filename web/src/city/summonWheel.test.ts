import { describe, expect, it } from 'vitest';

import { RANDOM_CARS, SUMMON_SLOTS, randomCar, summonAngle, summonSlot, summonSlots } from './summonWheel';

describe('叫車輪盤（S144）', () => {
  it('中間不選；往每一格的角度拖就選到那一格', () => {
    expect(summonSlot(3, -4)).toBeNull();
    SUMMON_SLOTS.forEach((s, i) => {
      const a = summonAngle(i);
      expect(summonSlot(Math.sin(a) * 100, -Math.cos(a) * 100)).toBe(s.kind);
    });
  });
  it('隨機私家車只從一般車款挑，頭尾都挑得到', () => {
    expect(randomCar(() => 0)).toBe(RANDOM_CARS[0]);
    expect(randomCar(() => 0.9999)).toBe(RANDOM_CARS[RANDOM_CARS.length - 1]);
    expect(randomCar(() => 1)).toBe(RANDOM_CARS[RANDOM_CARS.length - 1]);
  });
});

describe('巨人城的叫車輪盤（S233）', () => {
  it('只有馬，不管是不是調查兵團角色；其他城市不變', () => {
    expect(summonSlots(false, true).map((s) => s.kind)).toEqual(['horse']);
    expect(summonSlots(true, true).map((s) => s.kind)).toEqual(['horse']);
    expect(summonSlot(0, -50, summonSlots(false, true))).toBe('horse');
    expect(summonSlots(false, false)).toBe(SUMMON_SLOTS);
  });
});

it('魔法城只顯示飛天掃把，角色資格不會加回馬匹', () => {
  for (const scout of [false, true]) {
    expect(summonSlots(scout, false, false, false, true).map((slot) => slot.kind)).toEqual(['broom']);
  }
});
