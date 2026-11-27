import { describe, expect, it } from 'vitest';
import { lowHealthRatio, pushTyped, typedUnlock, unlockCode } from './secrets';
import { AWAKE_FRAMES, MAX_ON_FIELD, FUSE_FRAMES, MP_MAX, createBrawl, NO_INPUT, stepBrawl, type Brawl, type Brawler, type Inp } from './sim';
import { SKILLS, STICK_BONUS, THROW } from './skills';
import { heroes, baseRoster } from './heroes';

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
  it('連打三拳對方暈眩，第四下變重拳打倒', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }, { slot: 2, hero: 'cloud', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999; // CPU 站著不動
    const a = get(g, 'stone'), b = get(g, 'cloud');
    a.x = 200; a.y = 280; b.x = 220; b.y = 280; a.face = 1; b.face = -1;
    for (let hit = 0; hit < 3; hit++) { stepBrawl(g, { 1: inp({ attack: true }) }); hold(g, 1, 22, NO_INPUT); }
    expect(b.state).toBe('dizzy');
    stepBrawl(g, { 1: inp({ attack: true }) });
    expect(a.atk).toBe('a3');
    hold(g, 1, 14, NO_INPUT);
    expect(b.state).toBe('down');
    expect(b.hp).toBeLessThan(b.maxHp - 15);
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

/** 小朋友齊打交的指令：依序按 防 → 方向 → 攻擊／跳（每個鍵一格）。 */
function command(g: Brawl, slot: number, dir: '>' | '^' | 'v', key: 'A' | 'J', others: Record<number, Inp> = {}) {
  const f = g.fighters.find(x => x.slot === slot)!;
  stepBrawl(g, { ...others, [slot]: inp({ guard: true }) });
  stepBrawl(g, { ...others, [slot]: inp(dir === '>' ? { dx: f.face } : { dy: dir === '^' ? -1 : 1 }) });
  stepBrawl(g, { ...others, [slot]: inp(key === 'A' ? { attack: true } : { jump: true }) });
}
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
    const foe = (g.fighters.push({ ...ember, id: 99, hero: 'thug', team: 1, slot: 0, hp: 300, maxHp: 300, x: 300, y: 280, ai: { t: 0, cool: 9999, guard: 0 } } as Brawler), g.fighters[g.fighters.length - 1]!);
    return { g, ember, tide, foe };
  };
  it('同隊、血量都低、對跑碰到一起會合流：生成元素融合者，傷敵', () => {
    const { g, ember, tide, foe } = setup();
    ember.face = 1; tide.face = -1;
    hold(g, 1, 70, inp({ dx: 1, run: true }), { 2: inp({ dx: -1, run: true }) });
    expect(g.fusion).not.toBeNull();
    const fz = get(g, 'fusion');
    expect(fz).toBeDefined();
    expect(fz.hp).toBeGreaterThan(fz.maxHp * 0.6);
    expect(fz.maxHp).toBe(heroes.fusion.hp);
    expect(ember.merged && tide.merged).toBe(true);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(g.banner?.text).toContain('冰火合流');
  });
  it('控制權：兩人裡編號小的玩家操作融合者，另一位暫時不能動', () => {
    const { g, ember, tide } = setup();
    ember.face = 1; tide.face = -1;
    hold(g, 1, 70, inp({ dx: 1, run: true }), { 2: inp({ dx: -1, run: true }) });
    const fz = get(g, 'fusion');
    expect(fz.slot).toBe(1);
    const x0 = fz.x, tx = tide.x;
    hold(g, 1, 120, inp({ dx: 1, run: true }), { 2: inp({ dx: -1, run: true }) });
    expect(fz.x).toBeGreaterThan(x0 + 10);
    expect(tide.x).toBe(tx);
  });
  it('時間到拆回兩人，帶著融合者的血量比例；融合者被打倒則兩人 15% 血量震出', () => {
    const a = setup();
    a.ember.face = 1; a.tide.face = -1;
    hold(a.g, 1, 70, inp({ dx: 1, run: true }), { 2: inp({ dx: -1, run: true }) });
    const fz = get(a.g, 'fusion');
    fz.fuse = 2; fz.hp = fz.maxHp * 0.5;
    hold(a.g, 1, 14, NO_INPUT);
    expect(a.g.fighters.includes(fz)).toBe(false);
    expect(a.ember.merged || a.tide.merged).toBe(false);
    expect(a.ember.hp / a.ember.maxHp).toBeCloseTo(0.5, 1);
    const b = setup();
    b.ember.face = 1; b.tide.face = -1;
    hold(b.g, 1, 70, inp({ dx: 1, run: true }), { 2: inp({ dx: -1, run: true }) });
    const fz2 = get(b.g, 'fusion');
    fz2.invuln = 0; fz2.hp = 0;
    hold(b.g, 1, 14, NO_INPUT);
    expect(b.ember.merged).toBe(false);
    expect(b.ember.hp / b.ember.maxHp).toBeCloseTo(0.15, 2);
    expect(FUSE_FRAMES).toBeGreaterThan(600);
  });
  it('其中一人血量沒低就不會合流', () => {
    const { g, tide } = setup();
    tide.hp = tide.maxHp;
    hold(g, 1, 70, inp({ dx: 1, run: true }), { 2: inp({ dx: -1, run: true }) });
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
    hold(g, 1, 80, inp({ dx: 1, run: true }), { 2: inp({ dx: -1, run: true }) });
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
  it('低血量時依序按 防 ↑ 跳 才覺醒', () => {
    const { g, cloud } = setup(lowHealthRatio - 0.05);
    command(g, 1, '^', 'J');
    expect(cloud.awake).toBeGreaterThan(AWAKE_FRAMES - 5);
    expect(g.banner?.text).toContain('覺醒');
  });
  it('血量夠高、沒先按防禦、指令按太慢都不覺醒', () => {
    const high = setup(0.9);
    command(high.g, 1, '^', 'J');
    expect(high.cloud.awake).toBe(0);
    const noGuard = setup(0.1);
    stepBrawl(noGuard.g, { 1: inp({ dy: -1, jump: true }) });
    expect(noGuard.cloud.awake).toBe(0);
    const released = setup(0.1);
    stepBrawl(released.g, { 1: inp({ guard: true }) });
    hold(released.g, 1, 30, NO_INPUT);
    stepBrawl(released.g, { 1: inp({ dy: -1 }) });
    stepBrawl(released.g, { 1: inp({ jump: true }) });
    expect(released.cloud.awake).toBe(0);
  });
  it('覺醒後出拳更重', () => {
    const { g, cloud } = setup(0.1);
    const foe = g.fighters.find(f => f.id === 98)!;
    const normal = (() => { const h = setup(0.9); const f = h.g.fighters.find(x => x.id === 98)!; f.x = h.cloud.x + 20; f.y = h.cloud.y; stepBrawl(h.g, { 1: inp({ attack: true }) }); hold(h.g, 1, 12, NO_INPUT); return f.maxHp - f.hp; })();
    command(g, 1, '^', 'J');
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

describe('音效與特效事件', () => {
  it('暈眩後的重拳會留下爆擊閃光與重擊音效，並震動畫面', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }, { slot: 2, hero: 'cloud', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999;
    const a = get(g, 'stone'), b = get(g, 'cloud');
    a.x = 200; a.y = 280; b.x = 220; b.y = 280; a.face = 1; b.face = -1;
    const sounds = new Set<string>(), fx = new Set<string>();
    for (let hit = 0; hit < 4; hit++) {
      stepBrawl(g, { 1: inp({ attack: true }) });
      for (let n = 0; n < 22; n++) { stepBrawl(g, { 1: NO_INPUT }); g.events.forEach(e => sounds.add(e)); g.fx.forEach(e => fx.add(e.name)); g.events.length = 0; g.fx.length = 0; }
    }
    expect(sounds.has('swing')).toBe(true);
    expect(sounds.has('hit-heavy')).toBe(true);
    expect(fx.has('impacts-crit-hit')).toBe(true);
  });
});

describe('攻擊距離對得上畫面', () => {
  const swing = (hero: 'ember', gap: number, dy = 0) => {
    const g = createBrawl('teams', [{ slot: 1, hero, team: 0 }, { slot: 2, hero: 'cloud', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999;
    const a = g.fighters.find(f => f.slot === 1)!, b = get(g, 'cloud');
    a.x = 150; a.y = 280; b.x = 150 + gap; b.y = 280 + dy; a.face = 1; b.face = -1;
    stepBrawl(g, { 1: inp({ attack: true }) });
    hold(g, 1, 20, NO_INPUT);
    return b.hp < b.maxHp;
  };
  it('劍光伸到的距離（畫面上約 90）打得到，超過就打不到', () => {
    expect(swing('ember', 80)).toBe(true);
    expect(swing('ember', 120)).toBe(false);
  });
  it('站同一排（上下差 12）打得到，差太多打不到', () => {
    expect(swing('ember', 40, 12)).toBe(true);
    expect(swing('ember', 40, 30)).toBe(false);
  });
});

describe('輸入緩衝', () => {
  it('收招時按的攻擊，一能動就出，不會被吃掉', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'ember', team: 0 }, { slot: 2, hero: 'cloud', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999;
    const a = get(g, 'ember'), b = get(g, 'cloud');
    a.x = 60; a.y = 280; b.x = 440; b.y = 330; // 離得遠，只看出招
    let swings = 0;
    const press = (n: number) => { for (let i = 0; i < n; i++) { stepBrawl(g, { 1: inp({ attack: i === 0 }) }); if (g.events.some(e => e.startsWith('swing'))) swings++; g.events.length = 0; } };
    press(1);           // a1 出手
    press(2);
    expect(swings).toBe(1);
    for (let i = 0; i < 16; i++) { stepBrawl(g, { 1: NO_INPUT }); if (g.events.some(e => e.startsWith('swing'))) swings++; g.events.length = 0; }
    expect(swings).toBeLessThanOrEqual(2);
  });
});

/** 兩個人面對面站著，CPU 不動。 */
function duel(a: string, b: string, gap = 60) {
  const g = createBrawl('teams', [{ slot: 1, hero: a as never, team: 0 }, { slot: 2, hero: b as never, team: 1 }], 2);
  g.fighters = g.fighters.filter(f => f.slot > 0); // 只留這兩個人，電腦隊友不來亂
  for (const f of g.fighters) f.ai.cool = 9999;
  const x = g.fighters.find(f => f.slot === 1)!, y = g.fighters.find(f => f.slot === 2)!;
  x.x = 150; x.y = 280; y.x = 150 + gap; y.y = 280; x.face = 1; y.face = -1; x.mp = MP_MAX;
  return { g, x, y };
}
const castA = (g: Brawl, frames = 60) => { command(g, 1, '>', 'A'); hold(g, 1, frames, NO_INPUT); };
const castB = (g: Brawl, frames = 60) => { command(g, 1, 'v', 'A'); hold(g, 1, frames, NO_INPUT); };

describe('技能（依序按 防 → 前 → 攻擊；防 → ↑/↓ → 攻擊 是技能 B）', () => {
  it('每位可選英雄都有兩個技能，而且彼此不同', () => {
    const names = new Set<string>();
    for (const id of [...baseRoster, 'mist', 'awake', 'fusion'] as const) {
      const s = SKILLS[id]!;
      expect(s).toBeDefined();
      names.add(s.a.name); names.add(s.b.name);
    }
    expect(names.size).toBe(14);
  });
  it('火球：花技力、飛出去打中遠處的敵人並燒傷', () => {
    const { g, x, y } = duel('ember', 'cloud', 160);
    castA(g);
    expect(x.mp).toBeLessThan(MP_MAX - 10);
    expect(y.hp).toBeLessThan(y.maxHp - 5);
  });
  it('技力不夠就放不出來，變成單純防禦', () => {
    const { g, x, y } = duel('ember', 'cloud', 160);
    x.mp = 5;
    command(g, 1, '>', 'A');
    expect(y.hp).toBe(y.maxHp);
    expect(g.projs.length).toBe(0);
    expect(x.state).toBe('guard');
  });
  it('防禦面向的敵人能擋下火球', () => {
    const { g, y } = duel('ember', 'cloud', 160);
    command(g, 1, '>', 'A', { 2: inp({ guard: true }) });
    hold(g, 1, 60, NO_INPUT, { 2: inp({ guard: true }) });
    expect(y.maxHp - y.hp).toBeLessThan(2);
  });
  it('冰柱：從前方地面炸出來，把站在那裡的敵人擊倒', () => {
    const { g, y } = duel('tide', 'stone', 74);
    castA(g);
    expect(y.hp).toBeLessThan(y.maxHp - 8);
    expect(['down', 'idle', 'hurt']).toContain(y.state);
  });
  it('冰柱打不到站在旁邊（景深不同排）的敵人', () => {
    const { g, y } = duel('tide', 'stone', 74);
    y.y = 330;
    castA(g);
    expect(y.hp).toBe(y.maxHp);
  });
  it('凍結：附近的敵人被凍住一陣子動不了，之後恢復', () => {
    const { g, y } = duel('tide', 'stone', 40);
    command(g, 1, 'v', 'A');
    hold(g, 1, 12, NO_INPUT);
    expect(y.state).toBe('frozen');
    const x0 = y.x;
    hold(g, 1, 20, NO_INPUT, { 2: inp({ dx: 1 }) });
    expect(y.x).toBe(x0);
    hold(g, 1, 90, NO_INPUT);
    expect(y.state).not.toBe('frozen');
  });
  it('旋風斬：前後的敵人都被打到', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'cloud', team: 0 }, { slot: 2, hero: 'stone', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999;
    const a = get(g, 'cloud'), front = get(g, 'stone');
    const back = { ...front, id: 77, slot: 0, x: 120, y: 280, hp: 140, face: 1 } as Brawler;
    g.fighters.push(back);
    a.x = 160; a.y = 280; a.face = 1; a.mp = MP_MAX; front.x = 200; front.y = 280;
    castB(g, 50);
    expect(front.hp).toBeLessThan(front.maxHp);
    expect(back.hp).toBeLessThan(back.maxHp);
  });
  it('升龍拳：近距離擊倒敵人；氣功波一發重擊', () => {
    const near = duel('stone', 'cloud', 40);
    castB(near.g);
    expect(near.y.hp).toBeLessThan(near.y.maxHp - 8);
    const far = duel('stone', 'cloud', 150);
    castA(far.g, 110);
    expect(far.y.hp).toBeLessThan(far.y.maxHp - 8);
  });
  it('瞬步斬：瞬間繞到敵人身後打人', () => {
    const { g, x, y } = duel('mist', 'stone', 160);
    castB(g, 30);
    expect(y.hp).toBeLessThan(y.maxHp);
    expect(x.x).toBeGreaterThan(y.x - 40);
  });
  it('技力會慢慢回復，上限 100', () => {
    const { g, x } = duel('ember', 'cloud', 300);
    x.mp = 10;
    hold(g, 1, 300, NO_INPUT);
    expect(x.mp).toBeGreaterThan(25);
    expect(x.mp).toBeLessThanOrEqual(MP_MAX);
  });
  it('CPU 英雄會在距離對的時候放技能', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }, { slot: 0 as never, hero: 'ember', team: 1 }], 5);
    const cpu = get(g, 'ember'), me = get(g, 'stone');
    me.x = 60; me.y = 280; cpu.x = 260; cpu.y = 280; cpu.mp = MP_MAX; cpu.ai.cool = 0;
    let cast = false;
    for (let i = 0; i < 400 && !cast; i++) { stepBrawl(g, {}); cast = g.projs.length > 0 || g.events.includes('fireball'); me.hp = me.maxHp; }
    expect(cast).toBe(true);
  });
});

describe('覺醒戰士', () => {
  it('覺醒後換成「覺醒雲掌」形態和另一套技能，結束後變回雲掌', () => {
    const g = createBrawl('coop', [{ slot: 1, hero: 'cloud', team: 0 }], 6);
    g.queue = []; g.spawnT = 99999; g.wave = 3;
    const cloud = get(g, 'cloud');
    cloud.hp = cloud.maxHp * (lowHealthRatio - 0.05);
    g.fighters.push({ ...cloud, id: 98, hero: 'thug', team: 1, slot: 0, hp: 40, maxHp: 40, x: 440, y: 250, ai: { t: 0, cool: 9999, guard: 0 } } as Brawler);
    command(g, 1, '^', 'J');
    expect(cloud.hero).toBe('awake');
    expect(cloud.mp).toBe(MP_MAX);
    expect(SKILLS.awake!.a.name).not.toBe(SKILLS.cloud!.a.name);
    cloud.awake = 2;
    hold(g, 1, 4, NO_INPUT);
    expect(cloud.hero).toBe('cloud');
    expect(AWAKE_FRAMES).toBeGreaterThan(0);
  });
});

describe('道具', () => {
  const room = () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }, { slot: 2, hero: 'cloud', team: 1 }], 2);
    g.fighters = g.fighters.filter(f => f.slot > 0);
    for (const f of g.fighters) f.ai.cool = 9999;
    const a = get(g, 'stone'), b = get(g, 'cloud');
    a.x = 150; a.y = 280; a.face = 1; b.x = 150 + 60; b.y = 280; b.face = -1;
    return { g, a, b };
  };
  const drop = (g: Brawl, kind: 'stick' | 'rock' | 'bun' | 'tonic', x: number, y = 280) => {
    const it = { id: 900 + g.items.length, kind, x, y, z: 0, vz: 0, owner: null, dur: kind === 'stick' ? STICK_BONUS.durability : 1 };
    g.items.push(it);
    return it;
  };
  it('道具會定時從天上掉下來，場上同時最多 3 個', () => {
    const g = createBrawl('coop', [], 3);
    for (let i = 0; i < 60 * 60; i++) { g.fighters.forEach(f => { f.hp = f.maxHp; }); stepBrawl(g, {}); }
    expect(g.items.filter(i => i.owner === null).length).toBeLessThanOrEqual(3);
    expect(g.nextId).toBeGreaterThan(5);
  });
  it('站在木棍上按攻擊會撿起來；拿著打人傷害與距離都加成', () => {
    const plain = room();
    stepBrawl(plain.g, { 1: inp({ attack: true }) }); hold(plain.g, 1, 20, NO_INPUT);
    const base = plain.b.maxHp - plain.b.hp;
    const { g, a, b } = room();
    const stick = drop(g, 'stick', 150);
    stepBrawl(g, { 1: inp({ attack: true }) });
    expect(a.held).toBe(stick);
    expect(stick.owner).toBe(a.id);
    hold(g, 1, 20, NO_INPUT);
    stepBrawl(g, { 1: inp({ attack: true }) }); hold(g, 1, 20, NO_INPUT);
    expect(b.maxHp - b.hp).toBeGreaterThan(base * 1.3);
    expect(stick.dur).toBe(STICK_BONUS.durability - 1);
  });
  it('木棍打滿耐久就斷掉', () => {
    const { g, a } = room();
    const stick = drop(g, 'stick', 150);
    stepBrawl(g, { 1: inp({ attack: true }) }); hold(g, 1, 20, NO_INPUT);
    stick.dur = 1;
    g.fighters.find(f => f.slot === 2)!.invuln = 0;
    stepBrawl(g, { 1: inp({ attack: true }) }); hold(g, 1, 20, NO_INPUT);
    expect(a.held).toBeNull();
    expect(g.items).not.toContain(stick);
  });
  it('拿著石頭按攻擊會丟出去，打中敵人，石頭就沒了', () => {
    const { g, a, b } = room();
    b.x = 260;
    drop(g, 'rock', 150);
    stepBrawl(g, { 1: inp({ attack: true }) });
    expect(a.held?.kind).toBe('rock');
    hold(g, 1, 20, NO_INPUT);
    stepBrawl(g, { 1: inp({ attack: true }) });
    hold(g, 1, 60, NO_INPUT);
    expect(b.hp).toBeLessThan(b.maxHp);
    expect(a.held).toBeNull();
    expect(g.items.length).toBe(0);
    expect(THROW.kind).toBe('throw');
  });
  it('肉包回血、藥水回技力，撿起來立刻用掉', () => {
    const { g, a } = room();
    a.hp = 30; a.mp = 0;
    drop(g, 'bun', 150);
    stepBrawl(g, { 1: inp({ attack: true }) });
    expect(a.hp).toBeCloseTo(30 + a.maxHp * 0.35, 3);
    hold(g, 1, 20, NO_INPUT);
    drop(g, 'tonic', 150);
    stepBrawl(g, { 1: inp({ attack: true }) });
    expect(a.mp).toBeGreaterThan(55);
    expect(g.items.length).toBe(0);
  });
  it('離道具太遠撿不到，被打到會把手上的東西掉在地上', () => {
    const { g, a, b } = room();
    drop(g, 'stick', 300, 280);
    stepBrawl(g, { 1: inp({ attack: true }) });
    expect(a.held).toBeNull();
    const stick = drop(g, 'stick', 150);
    hold(g, 1, 20, NO_INPUT);
    stepBrawl(g, { 1: inp({ attack: true }) });
    expect(a.held).toBe(stick);
    hold(g, 1, 20, NO_INPUT);
    b.x = a.x + 30; b.face = -1; b.ai.cool = 0;
    stepBrawl(g, { 2: inp({ attack: true }) });
    hold(g, 2, 25, NO_INPUT);
    expect(a.held).toBeNull();
    expect(stick.owner).toBeNull();
  });
});


describe('模式與同場人數', () => {
  const run = (g: Brawl, frames: number) => { for (let n = 0; n < frames && !g.result; n++) stepBrawl(g, {}); };
  it('隊伍對戰四對四，同場 8 人', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }], 3, 4);
    expect(g.fighters.filter(f => f.team === 0)).toHaveLength(4);
    expect(g.fighters.filter(f => f.team === 1)).toHaveLength(4);
  });
  it('自由混戰 8 人各自一隊，打到只剩一人分出勝負', () => {
    const g = createBrawl('ffa', [{ slot: 1, hero: 'cloud', team: 0 }, { slot: 2, hero: 'ember', team: 1 }], 4);
    expect(g.fighters).toHaveLength(MAX_ON_FIELD);
    expect(new Set(g.fighters.map(f => f.team)).size).toBe(MAX_ON_FIELD);
    for (const f of g.fighters.slice(1)) f.hp = 0;
    run(g, 5);
    expect(g.result).toEqual({ win: true, team: g.fighters[0]!.team });
  });
  it('自由混戰玩家全倒就結束，不用看電腦打完', () => {
    const g = createBrawl('ffa', [{ slot: 1, hero: 'cloud', team: 0 }], 4);
    get(g, 'cloud').hp = 0;
    run(g, 5);
    expect(g.result?.win).toBe(false);
  });
  it('單人挑戰一次只上一個對手，打完換下一場並回一點血', () => {
    const g = createBrawl('solo', [{ slot: 1, hero: 'stone', team: 0 }], 5);
    expect(g.waves.length).toBe(baseRoster.length);
    run(g, 400);
    expect(g.fighters.filter(f => f.team === 1 && !f.dead).length).toBeLessThanOrEqual(1);
    const me = get(g, 'stone');
    for (const f of g.fighters) if (f.team === 1) f.hp = 0;
    me.hp = 10; me.ai.cool = 9999;
    for (let n = 0; n < 200 && g.wave < 2; n++) stepBrawl(g, {});
    expect(g.wave).toBe(2);
    expect(me.hp).toBeGreaterThan(10);
  });
  it('練習：木樁不還手、打倒會站回來，玩家血技一直滿，不會結束', () => {
    const g = createBrawl('practice', [{ slot: 1, hero: 'ember', team: 0 }], 6);
    const me = get(g, 'ember'), dummy = get(g, 'thug');
    me.x = dummy.x - 30; me.y = dummy.y; me.face = 1; me.mp = 0;
    dummy.hp = 1;
    for (let n = 0; n < 4; n++) { stepBrawl(g, { 1: inp({ attack: true }) }); for (let k = 0; k < 22; k++) stepBrawl(g, {}); }
    for (let n = 0; n < 200; n++) stepBrawl(g, {});
    expect(g.result).toBeNull();
    expect(me.hp).toBe(me.maxHp);
    expect(me.mp).toBe(MP_MAX);
    const back = g.fighters.find(f => f.team === 1)!;
    expect(back.dead).toBe(false);
    expect(back.hp).toBe(back.maxHp);
  });
  it('合作闖關敵我合計不超過 8 人', () => {
    const g = createBrawl('coop', [{ slot: 1, hero: 'ember', team: 0 }], 7);
    g.waves = [Array(12).fill('thug')]; g.queue = [...g.waves[0]!];
    let most = 0;
    for (let n = 0; n < 1500; n++) { for (const f of g.fighters) f.invuln = 1e9; stepBrawl(g, {}); most = Math.max(most, g.fighters.filter(f => !f.dead && !f.merged).length); }
    expect(most).toBe(MAX_ON_FIELD);
  });
});

describe('小朋友齊打交操作', () => {
  const pair = () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }, { slot: 2, hero: 'cloud', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999;
    const a = get(g, 'stone'), b = get(g, 'cloud');
    a.x = 200; a.y = 280; b.x = 220; b.y = 280; a.face = 1; b.face = -1;
    return { g, a, b };
  };
  it('連按兩下方向起跑，放開也繼續跑，按反方向煞車', () => {
    const { g, a, b } = pair();
    b.x = 600;
    hold(g, 1, 20, inp({ dx: 1 }));
    expect(a.state).toBe('walk');
    hold(g, 1, 20, NO_INPUT);
    stepBrawl(g, { 1: inp({ dx: 1 }) });
    stepBrawl(g, { 1: NO_INPUT });
    stepBrawl(g, { 1: inp({ dx: 1 }) });
    hold(g, 1, 3, inp({ dx: 1 }));
    expect(a.state).toBe('run');
    hold(g, 1, 10, NO_INPUT);
    expect(a.state).toBe('run');
    stepBrawl(g, { 1: inp({ dx: -1 }) });
    expect(a.state).not.toBe('run');
  });
  it('跑步中按攻擊是衝刺攻擊', () => {
    const { g, a, b } = pair();
    b.x = 600;
    hold(g, 1, 4, inp({ dx: 1, run: true }));
    stepBrawl(g, { 1: inp({ attack: true }) });
    expect(a.atk).toBe('dash');
  });
  it('走向暈眩的人會抓住，連打後方向＋攻擊摔出去，撞倒後面的人', () => {
    const g = createBrawl('teams', [{ slot: 1, hero: 'stone', team: 0 }, { slot: 2, hero: 'cloud', team: 1 }, { slot: 3, hero: 'ember', team: 1 }], 2);
    for (const f of g.fighters) f.ai.cool = 9999;
    const a = get(g, 'stone'), b = get(g, 'cloud'), c = g.fighters.find(f => f.slot === 3)!;
    a.x = 200; a.y = 280; b.x = 230; b.y = 280; c.x = 120; c.y = 280; a.face = 1; b.face = -1;
    b.state = 'dizzy'; b.t = 0; b.fall = 56;
    hold(g, 1, 6, inp({ dx: 1 }));
    expect(a.state).toBe('grab');
    expect(b.state).toBe('grabbed');
    const hp0 = b.hp;
    stepBrawl(g, { 1: inp({ attack: true }) }); stepBrawl(g, { 1: NO_INPUT });
    expect(b.hp).toBeLessThan(hp0);
    stepBrawl(g, { 1: inp({ dx: -1, attack: true }) });
    expect(b.state).toBe('down');
    expect(b.vx).toBeLessThan(0);
    hold(g, 1, 40, NO_INPUT);
    expect(c.hp).toBeLessThan(c.maxHp);
    expect(b.hp).toBeLessThan(hp0 - 10);
  });
});
