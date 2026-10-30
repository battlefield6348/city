import { describe, expect, it } from 'vitest';

import { MAX_HP, PUNCH_RANGE, WEAPONS, allowHit, hurt, parseHits, punchTarget, regen } from './combat';

describe('血量', () => {
  it('拳頭一拳 20，5 拳倒地（到 0 為止）', () => {
    let hp = MAX_HP;
    for (let i = 0; i < 4; i++) hp = hurt(hp, 'punch');
    expect(hp).toBe(20);
    expect(hurt(hp, 'punch')).toBe(0);
    expect(hurt(0, 'punch')).toBe(0);
  });

  it('5 秒沒受傷後慢慢回血，回到滿為止', () => {
    expect(regen(40, 3, 1)).toBe(40);
    expect(regen(40, 6, 1)).toBe(50);
    expect(regen(95, 10, 1)).toBe(MAX_HP);
    expect(regen(0, 10, 1)).toBe(0); // 倒地了不回
  });
});

describe('punchTarget', () => {
  const me = { x: 0, z: 0 };
  const facing = { x: 0, z: 1 };

  it('打面前範圍內最近的那個人', () => {
    const others = [
      { id: 1, x: 0, z: PUNCH_RANGE * 0.9 },
      { id: 2, x: 0.1, z: PUNCH_RANGE * 0.5 }
    ];
    expect(punchTarget(me, facing, others)).toBe(2);
  });

  it('背後、太遠、側邊超過 60 度的打不到', () => {
    expect(punchTarget(me, facing, [{ id: 1, x: 0, z: -0.3 }])).toBeNull();
    expect(punchTarget(me, facing, [{ id: 1, x: 0, z: PUNCH_RANGE + 0.1 }])).toBeNull();
    expect(punchTarget(me, facing, [{ id: 1, x: 0.4, z: 0.1 }])).toBeNull();
    expect(punchTarget(me, facing, [])).toBeNull();
  });
});

describe('parseHits（別人送的打擊，不可信）', () => {
  it('只收打給自己的、武器認得的', () => {
    expect(parseHits({ hit: [{ to: 7, w: 'punch' }, { to: 8, w: 'punch' }] }, 7)).toEqual(['punch']);
    expect(parseHits({ hit: [{ to: 7, w: 'laser' }, { to: '7', w: 'punch' }] }, 7)).toEqual([]);
    expect(parseHits({}, 7)).toEqual([]);
    expect(parseHits({ hit: 'x' }, 7)).toEqual([]);
    // 一則最多收 4 個
    expect(parseHits({ hit: Array(10).fill({ to: 7, w: 'punch' }) }, 7)).toHaveLength(4);
  });
});

describe('allowHit（出手頻率上限）', () => {
  it('同一人同一種武器不能比冷卻時間快太多（容許一點網路抖動）', () => {
    const cd = WEAPONS.punch.cooldown;
    expect(allowHit(undefined, 10, 'punch')).toBe(true);
    expect(allowHit(10, 10 + cd, 'punch')).toBe(true);
    expect(allowHit(10, 10 + cd * 0.3, 'punch')).toBe(false);
  });
});
