import { describe, expect, it } from 'vitest';
import { applyUpgrade, BASE, CAP, hit, isBoss, rng, rollDrop, rollUpgrades, specialPower, stageSpawns, wiped, zeroHp } from './rules';

const fixed = (v: number) => () => v;

describe('brawl rules', () => {
  it('升級：Boss 段加倍、移速與絕招強化有上限', () => {
    expect(applyUpgrade(BASE, 'hp', false).maxHp).toBe(120);
    expect(applyUpgrade(BASE, 'hp', true).maxHp).toBe(140);
    expect(applyUpgrade(BASE, 'atk', true).atk).toBeCloseTo(1.3);
    let s = BASE;
    for (let i = 0; i < 9; i++) s = applyUpgrade(s, 'speed', true);
    expect(s.speed).toBe(CAP.speed);
    for (let i = 0; i < 9; i++) s = applyUpgrade(s, 'special', false);
    expect(s.special).toBe(CAP.special);
  });

  it('三選一不重複，已滿的不抽', () => {
    const r = rng(7);
    for (let i = 0; i < 50; i++) {
      const u = rollUpgrades(BASE, r);
      expect(u).toHaveLength(3);
      expect(new Set(u).size).toBe(3);
    }
    const full = { ...BASE, speed: CAP.speed, special: CAP.special };
    expect(rollUpgrades(full, r).sort()).toEqual(['atk', 'hp']);
  });

  it('掉落：固定機率、Boss 必掉', () => {
    expect(rollDrop('minion', fixed(0.09))).not.toBeNull();
    expect(rollDrop('minion', fixed(0.1))).toBeNull();
    expect(rollDrop('barrel', fixed(0.14))).not.toBeNull();
    expect(rollDrop('boss', fixed(0.99))).not.toBeNull();
  });

  it('友軍傷害 30%、最少 1', () => {
    expect(hit(20, 1, false)).toBe(20);
    expect(hit(20, 1, true)).toBe(6);
    expect(hit(1, 1, true)).toBe(1);
  });

  it('絕招強化：護盾加持續時間、其他加範圍與傷害', () => {
    expect(specialPower('fire', 1).damage).toBe(60);
    expect(specialPower('shield', 0.5).seconds).toBe(6);
    // 分支：雷閃傷害比落雷大、落雷範圍比雷閃的衝刺距離廣；治癒補血
    expect(specialPower('thunder', 0, 0).damage).toBeGreaterThan(specialPower('thunder', 0, 1).damage * 2);
    expect(specialPower('thunder', 0, 1).range).toBeGreaterThan(specialPower('thunder', 0, 0).range);
    expect(specialPower('shield', 0, 1).heal).toBeGreaterThan(0);
  });

  it('倒地第三次變幽靈、沒人站著就結算', () => {
    expect(zeroHp(0)).toBe('down');
    expect(zeroHp(1)).toBe('down');
    expect(zeroHp(2)).toBe('ghost');
    expect(wiped(['down'])).toBe(true);
    expect(wiped(['ghost', 'down'])).toBe(true);
    expect(wiped(['ghost', 'up'])).toBe(false);
  });

  it('每段敵人：照人數加、有上限、Boss 段多一隻 Boss', () => {
    const r = rng(1);
    expect(stageSpawns(1, 1, r)).toHaveLength(3);
    expect(stageSpawns(1, 1, r).every((s) => s.kind === 'grunt')).toBe(true);
    expect(stageSpawns(1, 3, r)).toHaveLength(6);
    expect(stageSpawns(41, 1, r)).toHaveLength(12);
    const boss = stageSpawns(5, 1, r);
    expect(isBoss(5)).toBe(true);
    expect(boss.filter((s) => s.kind === 'boss')).toHaveLength(1);
    expect(stageSpawns(2, 2, r)[0]!.hp).toBeGreaterThan(stageSpawns(2, 1, r)[0]!.hp);
  });
});
