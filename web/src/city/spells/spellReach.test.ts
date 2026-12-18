import { expect, it, vi } from 'vitest';
import { CityScene } from '../CityScene';
import { cityRuntime, setCityTheme } from '../cityRuntime';
import { CITY_THEMES } from '../cityThemes';
import { HURT_RADIUS, RADIUS, type SpellKind } from './wandSpell';

// 2026-12-18 使用者：只有神羅天征的傷害範圍能到整座城，其他招照 RADIUS 上限
it('蓄滿時只有神羅天征打人的範圍是全城，其他招停在 RADIUS 上限', () => {
  const city = Object.assign(Object.create(CityScene.prototype), { layout: { width: 400, depth: 400 } });
  const kinds: SpellKind[] = ['line', 'circle', 'zigzag', 'triangle', 'water', 'diamond', 'spiral', 'blackHole'];
  for (const k of kinds) {
    expect(city.reachOf(k, 1, { x: 0, z: 0 })).toBeGreaterThan(RADIUS[k]![1]); // 破壞建築照舊放大
    expect(city.hurtOf(k, 1, { x: 0, z: 0 })).toBe((HURT_RADIUS[k] ?? RADIUS[k])![1]);
  }
  expect(city.hurtOf('water', 1, { x: 0, z: 0 })).toBeLessThan(RADIUS.water![1]); // 水球比畫面範圍小（2026-12-18 使用者）
  expect(city.hurtOf('triangle', 1, { x: 0, z: 0 })).toBeLessThan(RADIUS.triangle![1]); // 火球同樣
  expect(city.hurtOf('repulse', 1, { x: 0, z: 0 })).toBe(city.reachOf('repulse', 1, { x: 0, z: 0 }));
});

it('魔法城星光轟炸的目標包含騎掃帚（heli 模式）的人，不含倒地的', () => {
  const prev = cityRuntime.theme;
  setCityTheme(CITY_THEMES.magic);
  try {
    const peer = (mode: string, pose = 'idle') => ({ state: { mode, pose, jump: 0, level: null }, shown: { x: 1, z: 2 }, lift: 3, kaiju: null });
    const city = Object.assign(Object.create(CityScene.prototype), {
      peers: new Map([[1, peer('walk')], [2, peer('heli')], [3, peer('heli', 'die')]]),
      world: { groundAt: () => 0 },
    });
    expect(city.barragePlayers().map((p: { id: number }) => p.id)).toEqual([1, 2]);
    expect(city.barragePlayers()[1]).toMatchObject({ x: 1, z: 2, y: 3 });
  } finally { setCityTheme(prev); }
});

// 2026-12-18 使用者：護盾被打像無敵、不扣魔力——自己護盾擋下的警察、衛兵子彈原本把扣血（copHurt → absorb）整個丟掉
it('自己護盾擋下的子彈照跑原本的打擊，護盾才會扣魔力', async () => {
  const THREE = await import('three');
  const ward = vi.fn(), land = vi.fn();
  const at = new THREE.Vector3(0, 1, 0);
  const city = Object.assign(Object.create(CityScene.prototype), {
    spellFx: { ward }, shieldHit: () => ({ at, dir: new THREE.Vector3(1, 0, 0), owner: -1 }),
  });
  city.addTracer(at.clone(), new THREE.Vector3(5, 1, 0), land); // 截在起點（長度 0）：當場落地
  expect(ward).toHaveBeenCalled();
  expect(land).toHaveBeenCalledOnce();
});
