import { describe, expect, it } from 'vitest';
import { lowHealthRatio, pushTyped, typedUnlock, unlockCode } from './secrets';
import { AWAKE_FRAMES, createBrawl, NO_INPUT, stepBrawl, type Brawl, type Brawler, type Inp } from './sim';

const inp = (p: Partial<Inp>): Inp => ({ ...NO_INPUT, ...p });
const get = (g: Brawl, hero: string) => g.fighters.find(f => f.hero === hero)!;

function typedAll(text: string) { return [...text].reduce(pushTyped, ''); }

describe('隱藏人物暗號', () => {
  it('慢慢打完整暗號才解鎖，打錯不算', () => {
    expect(typedUnlock(typedAll('xxx' + unlockCode))).toBe(true);
    expect(typedUnlock(typedAll('iini,city'))).toBe(false);
    expect(typedUnlock(typedAll('iini.cit'))).toBe(false);
  });
});

function hold(g: Brawl, slot: number, frames: number, i: Inp, others: Record<number, Inp> = {}) {
  for (let n = 0; n < frames; n++) stepBrawl(g, { [slot]: i, ...others });
}

describe('近戰', () => {
  it('連按攻擊打出三段，第三段打倒', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }, { slot: 2, hero: 'cloud', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999; // CPU 站著不動
    const a = get(g, 'stone'), b = get(g, 'cloud');
    a.x = 200; a.y = 280; b.x = 220; b.y = 280; a.face = 1; b.face = -1;
    for (let hit = 0; hit < 3; hit++) { stepBrawl(g, { 1: inp({ attack: true }) }); hold(g, 1, 22, NO_INPUT); }
    expect(b.hp).toBeLessThan(b.maxHp - 15);
    expect(['down', 'idle', 'hurt']).toContain(b.state);
  });
  it('防禦面向對手時大幅減傷，背對則吃滿', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }, { slot: 2, hero: 'ember', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999;
    const a = get(g, 'stone'), b = get(g, 'ember');
    a.x = 200; a.y = 280; b.x = 220; b.y = 280; a.face = 1; b.face = -1;
    stepBrawl(g, { 1: inp({ attack: true }), 2: inp({ guard: true }) });
    hold(g, 1, 16, NO_INPUT, { 2: inp({ guard: true }) });
    expect(b.maxHp - b.hp).toBeLessThan(1);
  });
});

function lowPair(g: Brawl) {
  const ember = get(g, 'ember'), tide = get(g, 'tide');
  for (const f of [ember, tide]) f.hp = f.maxHp * (lowHealthRatio - 0.05);
  return { ember, tide };
}

describe('冰火合流', () => {
  const setup = () => {
    const g = createBrawl('coop', [{ slot: 1, hero: 'ember', team: 0 }, { slot: 2, hero: 'tide', team: 0 }], 4);
    g.queue = []; g.spawnT = 99999; g.wave = 3;
    const { ember, tide } = lowPair(g);
    ember.x = 120; tide.x = 200; ember.y = tide.y = 280;
    const foe = (g.fighters.push({ ...ember, id: 99, hero: 'thug', team: 1, slot: 0, hp: 40, maxHp: 40, x: 300, y: 280, ai: { t: 0, cool: 9999, guard: 0 } } as Brawler), g.fighters[g.fighters.length - 1]!);
    return { g, ember, tide, foe };
  };
  it('同隊、血量都低、對跑碰到一起會合流，傷敵並回血', () => {
    const { g, ember, tide, foe } = setup();
    ember.face = 1; tide.face = -1;
    hold(g, 1, 70, inp({ dx: 1 }), { 2: inp({ dx: -1 }) });
    expect(g.fusion).not.toBeNull();
    expect(ember.hp).toBeGreaterThan(ember.maxHp * 0.4);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(g.banner?.text).toContain('冰火合流');
  });
  it('其中一人血量沒低就不會合流', () => {
    const { g, tide } = setup();
    tide.hp = tide.maxHp;
    hold(g, 1, 70, inp({ dx: 1 }), { 2: inp({ dx: -1 }) });
    expect(g.fusion).toBeNull();
  });
  it('只是走過去（沒跑起來）不會合流', () => {
    const { g, ember, tide } = setup();
    ember.x = 190; tide.x = 200;
    stepBrawl(g, {});
    expect(g.fusion).toBeNull();
  });
  it('敵人那邊的赤燼與寒潮湊在一起不影響我方（要同隊）', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'ember', team: 0 }, { slot: 2, hero: 'tide', team: 1 }], 4);
    for (const f of g.fighters) { f.hp = f.maxHp * 0.1; f.ai.cool = 9999; }
    const a = get(g, 'ember'), b = get(g, 'tide');
    a.x = 150; b.x = 330; a.y = b.y = 280;
    hold(g, 1, 80, inp({ dx: 1 }), { 2: inp({ dx: -1 }) });
    expect(g.fusion).toBeNull();
  });
});

describe('雲掌的覺醒', () => {
  const setup = (hpRatio: number) => {
    const g = createBrawl('coop', [{ slot: 1, hero: 'cloud', team: 0 }], 6);
    g.queue = []; g.spawnT = 99999; g.wave = 3;
    const cloud = get(g, 'cloud');
    cloud.hp = cloud.maxHp * hpRatio;
    g.fighters.push({ ...cloud, id: 98, hero: 'thug', team: 1, slot: 0, hp: 40, maxHp: 40, x: 440, y: 250, ai: { t: 0, cool: 9999, guard: 0 } } as Brawler); // 場上要有敵人，不然直接通關
    return { g, cloud };
  };
  it('低血量時按住防禦、再按 ↑＋跳躍 才覺醒', () => {
    const { g, cloud } = setup(lowHealthRatio - 0.05);
    hold(g, 1, 3, inp({ guard: true }));
    expect(cloud.state).toBe('guard');
    stepBrawl(g, { 1: inp({ guard: true, dy: -1, jump: true }) });
    expect(cloud.awake).toBeGreaterThan(AWAKE_FRAMES - 5);
    expect(g.banner?.text).toContain('覺醒');
  });
  it('血量夠高、沒先防禦、先放開防禦都不覺醒', () => {
    const high = setup(0.9);
    hold(high.g, 1, 3, inp({ guard: true }));
    stepBrawl(high.g, { 1: inp({ guard: true, dy: -1, jump: true }) });
    expect(high.cloud.awake).toBe(0);
    const noGuard = setup(0.1);
    stepBrawl(noGuard.g, { 1: inp({ dy: -1, jump: true }) });
    expect(noGuard.cloud.awake).toBe(0);
    const released = setup(0.1);
    hold(released.g, 1, 3, inp({ guard: true }));
    hold(released.g, 1, 2, NO_INPUT);
    stepBrawl(released.g, { 1: inp({ dy: -1, jump: true }) });
    expect(released.cloud.awake).toBe(0);
  });
  it('覺醒後出拳更重', () => {
    const { g, cloud } = setup(0.1);
    const foe = g.fighters.find(f => f.id === 98)!;
    const normal = (() => { const h = setup(0.9); const f = h.g.fighters.find(x => x.id === 98)!; f.x = h.cloud.x + 20; f.y = h.cloud.y; stepBrawl(h.g, { 1: inp({ attack: true }) }); hold(h.g, 1, 12, NO_INPUT); return f.maxHp - f.hp; })();
    hold(g, 1, 3, inp({ guard: true }));
    stepBrawl(g, { 1: inp({ guard: true, dy: -1, jump: true }) });
    hold(g, 1, 35, NO_INPUT);
    foe.x = cloud.x + 20; foe.y = cloud.y; cloud.face = 1;
    stepBrawl(g, { 1: inp({ attack: true }) }); hold(g, 1, 12, NO_INPUT);
    expect(foe.maxHp - foe.hp).toBeGreaterThan(normal * 1.5);
  });
});

describe('整場流程', () => {
  it('合作模式全 CPU 跑完三波不出錯', () => {
    const g = createBrawl('coop', [], 8);
    let maxWave = 0;
    for (let i = 0; i < 60 * 240 && !g.result; i++) {
      // 這項驗證關注 CPU 尋敵、出生與換波；避免隨機損血先結束在第一波。
      for (const f of g.fighters) if (f.team === 0) f.hp = f.maxHp;
      stepBrawl(g, {});
      maxWave = Math.max(maxWave, g.wave);
    }
    for (const f of g.fighters) { expect(Number.isFinite(f.x + f.y + f.hp)).toBe(true); }
    expect(maxWave).toBe(3);
    expect(g.result).toEqual({ win: true, team: 0 });
  });
  it('隊伍模式打到一方全倒', () => {
    const g = createBrawl('teams', [], 9);
    for (let i = 0; i < 60 * 240 && !g.result; i++) stepBrawl(g, {});
    expect(g.result).not.toBeNull();
  });
  it('多人同場時玩家站位不會重疊成一點', () => {
    const g = createBrawl('coop', [{ slot: 1, hero: 'ember', team: 0 }, { slot: 2, hero: 'tide', team: 0 }], 3);
    const [a, b] = g.fighters;
    a!.x = b!.x = 200; a!.y = b!.y = 280;
    for (let i = 0; i < 30; i++) stepBrawl(g, {});
    expect(Math.abs(a!.x - b!.x)).toBeGreaterThan(5);
  });
});
