import { describe, expect, it } from 'vitest';
import { duelCommands, numpad, recognize } from './moves';
import { chars, charIds, movesFor } from './chars';
import { createDuel, MAX_HP, NO_INPUT, resetRound, stepDuel, type Duel, type Inp } from './sim';

const frames = (...dirs: number[]) => dirs;

describe('招式辨識', () => {
  it('numpad 依面向換算前後', () => {
    expect(numpad(1, 0, 1)).toBe(6);
    expect(numpad(1, 0, -1)).toBe(4);
    expect(numpad(-1, 1, -1)).toBe(3);
    expect(numpad(0, -1, 1)).toBe(8);
  });
  it('↓↘→＋拳是霓光彈，跳過斜向也算', () => {
    expect(recognize(frames(5, 2, 2, 3, 3, 6, 6), 'punch')?.id).toBe('fireball');
    expect(recognize(frames(2, 2, 6, 6), 'punch')?.id).toBe('fireball');
  });
  it('→↓↘＋拳是升龍閃，最後的斜向不能省', () => {
    expect(recognize(frames(6, 6, 2, 3), 'punch')?.id).toBe('rising');
    expect(recognize(frames(6, 6, 2), 'punch')).toBeNull();
  });
  it('腳鍵才出旋風腿，拳鍵不會', () => {
    expect(recognize(frames(2, 1, 4), 'kick')?.id).toBe('spin');
    expect(recognize(frames(2, 1, 4), 'punch')).toBeNull();
  });
  it('太久以前的輸入、做完放太久都不算', () => {
    expect(recognize([2, 3, 6, ...Array(12).fill(5)], 'punch')).toBeNull();
    expect(recognize([2, ...Array(30).fill(5), 3, 6], 'punch')).toBeNull();
  });
  it('反方向的搖桿不會出招（換邊要對調）', () => {
    expect(recognize(frames(2, 3, 4), 'punch')).toBeNull();
  });
  it('筆記列出每一招', () => {
    expect(duelCommands.map(c => c.name)).toEqual(['霓光彈', '升龍閃', '旋風腿']);
  });
});

function fight(): Duel {
  const g = createDuel([false, false], 7, { chars: ['tasen', 'tasen'] });
  g.phase = 'fight';
  return g;
}
const press = (extra: Partial<Inp>): Inp => ({ ...NO_INPUT, ...extra });

describe('對戰模擬', () => {
  it('拳打中扣血並進入受擊', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340;
    stepDuel(g, [press({ punch: true }), NO_INPUT]);
    for (let i = 0; i < 12; i++) stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.fighters[1].hp).toBeLessThan(MAX_HP);
    expect(g.fighters[1].state === 'hit' || g.fighters[1].state === 'idle').toBe(true);
  });
  it('往後搖桿站防擋住拳，只有蹲著才擋得住下段', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340;
    const back = press({ dx: 1 });
    stepDuel(g, [press({ punch: true }), back]);
    for (let i = 0; i < 12; i++) stepDuel(g, [NO_INPUT, back]);
    expect(g.fighters[1].hp).toBe(MAX_HP);
    const g2 = fight();
    g2.fighters[0].x = 300; g2.fighters[1].x = 340;
    const standBack = press({ dx: 1 });
    stepDuel(g2, [press({ dy: 1, kick: true }), standBack]);
    for (let i = 0; i < 20; i++) stepDuel(g2, [NO_INPUT, standBack]);
    expect(g2.fighters[1].hp).toBeLessThan(MAX_HP);
  });
  it('輸入霓光彈指令會射出飛行物，對手吃到扣血', () => {
    const g = fight();
    g.fighters[0].x = 200; g.fighters[1].x = 460;
    for (const d of [{ dy: 1 }, { dy: 1, dx: 1 }, { dx: 1 }]) stepDuel(g, [press(d), NO_INPUT]);
    stepDuel(g, [press({ dx: 1, punch: true }), NO_INPUT]);
    expect(g.fighters[0].callout?.name).toBe('霓光彈');
    for (let i = 0; i < 90; i++) stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.fighters[1].hp).toBeLessThan(MAX_HP);
  });
  it('兩個 CPU 打完整場，血量與回合數正常', () => {
    const g = createDuel([true, true], 3);
    for (let i = 0; i < 60 * 60 * 6 && g.phase !== 'end'; i++) stepDuel(g, [NO_INPUT, NO_INPUT]);
    for (const f of g.fighters) { expect(Number.isFinite(f.x)).toBe(true); expect(f.hp).toBeGreaterThanOrEqual(0); }
    expect(g.phase).toBe('end');
    expect(g.matchWinner === 0 || g.matchWinner === 1).toBe(true);
  });
  it('換回合會把人拉回起點並保留勝場', () => {
    const g = fight();
    g.fighters[0].rounds = 1; g.fighters[0].hp = 3; g.fighters[0].x = 90;
    resetRound(g);
    expect(g.fighters[0].rounds).toBe(1);
    expect(g.fighters[0].hp).toBe(MAX_HP);
    expect(g.fighters[0].x).toBe(220);
  });
  it('時間到鎖定勝負後，未打完的攻擊不能再改血量', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340;
    g.fighters[0].hp = 49; g.fighters[1].hp = 50;
    g.timer = 1;
    stepDuel(g, [press({ punch: true }), NO_INPUT]);
    expect(g.phase).toBe('ko');
    expect(g.winner).toBe(1);
    const settled = g.fighters.map(f => f.hp);
    for (let i = 0; i < 30; i++) stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.fighters.map(f => f.hp)).toEqual(settled);
  });
});

describe('音效事件', () => {
  it('出拳、命中都會留下音效事件，讓畫面層播', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340;
    g.events.length = 0;
    stepDuel(g, [press({ punch: true }), NO_INPUT]);
    expect(g.events).toContain('swing');
    for (let i = 0; i < 12; i++) stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.events).toContain('hit');
  });
  it('KO 有衝擊波、爆擊閃光與畫面震動', () => {
    const g = fight();
    g.fighters[1].hp = 0;
    stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.phase).toBe('ko');
    expect(g.fx.map(e => e.name)).toEqual(expect.arrayContaining(['impacts-shockwave-ring', 'impacts-crit-hit']));
    expect(g.shake).toBeGreaterThan(0);
  });
  it('開場報回合數、開打喊 Fight，雙方各拿一勝時報最終回合', () => {
    const g = createDuel([false, false], 7, { chars: ['tasen', 'tasen'] });
    const heard: string[] = [];
    for (let i = 0; i < 120; i++) { stepDuel(g, [NO_INPUT, NO_INPUT]); heard.push(...g.events); g.events.length = 0; }
    expect(heard).toEqual(['an-round-1', 'an-fight']);
    g.fighters[0].rounds = 1; g.fighters[1].rounds = 1;
    resetRound(g);
    stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.events).toEqual(['an-final']);
  });
  it('輕拳不出聲、重拳會喊，被重擊的人叫痛，倒地叫聲用角色自己的聲線', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340;
    stepDuel(g, [press({ punch: true, level: 1 }), NO_INPUT]);
    expect(g.events.some(e => e.startsWith('vo-'))).toBe(false);
    const g2 = fight();
    g2.fighters[0].x = 300; g2.fighters[1].x = 340;
    const heard: string[] = [];
    stepDuel(g2, [press({ punch: true, level: 3 }), NO_INPUT]); heard.push(...g2.events);
    for (let i = 0; i < 20; i++) { stepDuel(g2, [NO_INPUT, NO_INPUT]); heard.push(...g2.events); g2.events.length = 0; }
    const v = chars.tasen.voice;
    expect(heard).toEqual(expect.arrayContaining([`vo-${v}-attack`, `vo-${v}-hurt`]));
  });
  it('打到沒血：重擊聲加報幕 K.O.', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340; g.fighters[1].hp = 1;
    const heard: string[] = [];
    stepDuel(g, [press({ punch: true }), NO_INPUT]); heard.push(...g.events);
    for (let i = 0; i < 20 && g.phase !== 'ko'; i++) { g.events.length = 0; stepDuel(g, [NO_INPUT, NO_INPUT]); heard.push(...g.events); }
    expect(g.phase).toBe('ko');
    expect(heard).toEqual(expect.arrayContaining(['ko', 'an-ko']));
  });
  it('時間到報 Time 不放 KO 重擊聲；打完整場對電腦報 You Win', () => {
    const g = fight();
    g.fighters[0].hp = 90; g.timer = 1;
    stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.events).toContain('an-time');
    expect(g.events).not.toContain('ko');
    expect(g.events).not.toContain('an-ko');
    const g2 = createDuel([false, true], 7, { chars: ['tasen', 'tasen'] });
    g2.phase = 'ko'; g2.phaseT = 150; g2.winner = 0; g2.fighters[0].rounds = 2;
    stepDuel(g2, [NO_INPUT, NO_INPUT]);
    expect(g2.events).toEqual(['win', 'an-you-win']);
  });
});

describe('判定對得上畫面', () => {
  it('腳尖伸到的距離（畫面上約 100）要打得到', () => {
    const g = fight();
    g.fighters[0].x = 250; g.fighters[1].x = 250 + 80;
    stepDuel(g, [press({ kick: true }), NO_INPUT]);
    for (let i = 0; i < 16; i++) stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.fighters[1].hp).toBeLessThan(MAX_HP);
  });
  it('蹲著的人身高約 92：站著打胸口的拳照樣打得到', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 345;
    stepDuel(g, [press({ punch: true }), press({ dy: 1 })]);
    for (let i = 0; i < 12; i++) stepDuel(g, [NO_INPUT, press({ dy: 1 })]);
    expect(g.fighters[1].hp).toBeLessThan(MAX_HP);
  });
});

describe('輸入緩衝', () => {
  it('收招最後幾格按的拳不會被吃掉，一能動就出', () => {
    const g = fight();
    g.fighters[0].x = 100; g.fighters[1].x = 560; // 離得遠，只看出招
    stepDuel(g, [press({ punch: true }), NO_INPUT]);
    const total = 4 + 3 + 8; // punch: startup + active + recover
    for (let i = 1; i < total - 3; i++) stepDuel(g, [NO_INPUT, NO_INPUT]);
    g.events.length = 0;
    stepDuel(g, [press({ punch: true }), NO_INPUT]); // 還在收招，被緩衝
    expect(g.events).not.toContain('swing');
    let swung = false;
    for (let i = 0; i < 6; i++) { stepDuel(g, [NO_INPUT, NO_INPUT]); swung ||= g.events.includes('swing'); }
    expect(swung).toBe(true);
  });
  it('緩衝只留約 0.1 秒：太早按的不算', () => {
    const g = fight();
    g.fighters[0].x = 100; g.fighters[1].x = 560;
    stepDuel(g, [press({ punch: true }), NO_INPUT]);
    stepDuel(g, [press({ punch: true }), NO_INPUT]); // 第 2 格就按，離收招還很久
    g.events.length = 0;
    for (let i = 0; i < 25; i++) stepDuel(g, [NO_INPUT, NO_INPUT]);
    expect(g.events).not.toContain('swing');
  });
});

const settle = (g: Duel, n: number, a: Inp = NO_INPUT, b: Inp = NO_INPUT) => { for (let i = 0; i < n; i++) stepDuel(g, [a, b]); };

describe('輕中重拳腳', () => {
  const lvl = (button: 'punch' | 'kick', level: 1 | 2 | 3) => press({ [button]: true, level });
  it('按鍵越重，出招越慢、傷害越高', () => {
    const dmg: number[] = [], startup: number[] = [];
    for (const level of [1, 2, 3] as const) {
      const g = fight();
      g.fighters[0].x = 300; g.fighters[1].x = 340;
      stepDuel(g, [lvl('punch', level), NO_INPUT]);
      startup.push(g.fighters[0].moves[g.fighters[0].move!].startup);
      settle(g, 30);
      dmg.push(MAX_HP - g.fighters[1].hp);
    }
    expect(startup[0]).toBeLessThan(startup[1]!); expect(startup[1]).toBeLessThan(startup[2]!);
    expect(dmg[0]).toBeLessThan(dmg[1]!); expect(dmg[1]).toBeLessThan(dmg[2]!);
  });
  it('重腳距離比輕腳遠，重腳把人打飛', () => {
    const m = movesFor('tasen');
    expect(m.hkick.reach).toBeGreaterThan(m.lkick.reach);
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 300 + 100;
    stepDuel(g, [lvl('kick', 3), NO_INPUT]);
    settle(g, 20);
    expect(g.fighters[1].hp).toBeLessThan(MAX_HP);
    expect(g.fighters[1].launched).toBe(true);
  });
  it('蹲＋拳腳是蹲姿招，跳＋拳腳是空中招', () => {
    const g = fight();
    g.fighters[0].x = 100; g.fighters[1].x = 560;
    stepDuel(g, [press({ dy: 1, punch: true }), NO_INPUT]);
    expect(g.fighters[0].move).toBe('cpunch');
    const g2 = fight();
    g2.fighters[0].x = 100; g2.fighters[1].x = 560;
    stepDuel(g2, [press({ dy: -1 }), NO_INPUT]);
    stepDuel(g2, [press({ kick: true }), NO_INPUT]);
    expect(g2.fighters[0].move).toBe('jkick');
  });
});

describe('投技', () => {
  it('投技打得到防禦中的人，且扣血、倒地', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340;
    const back = press({ dx: 1 });
    stepDuel(g, [press({ grab: true }), back]);
    settle(g, 20, NO_INPUT, back);
    expect(g.fighters[1].hp).toBeLessThan(MAX_HP);
    expect(g.fighters[0].stats.throws).toBe(1);
  });
  it('太遠抓不到', () => {
    const g = fight();
    g.fighters[0].x = 200; g.fighters[1].x = 400;
    stepDuel(g, [press({ grab: true }), NO_INPUT]);
    settle(g, 30);
    expect(g.fighters[1].hp).toBe(MAX_HP);
  });
  it('倒地起身無敵中抓不到', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340;
    g.fighters[1].state = 'down'; g.fighters[1].t = 30;
    stepDuel(g, [press({ grab: true }), NO_INPUT]);
    settle(g, 20);
    expect(g.fighters[1].hp).toBe(MAX_HP);
  });
});

describe('取消與連段', () => {
  it('普通拳打中後，收招中輸入霓光彈指令會取消成必殺技', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 345;
    stepDuel(g, [press({ punch: true }), NO_INPUT]);
    settle(g, 5);
    expect(g.fighters[0].hit).toBe(true);
    for (const d of [{ dy: 1 }, { dy: 1, dx: 1 }, { dx: 1 }]) stepDuel(g, [press(d), NO_INPUT]);
    stepDuel(g, [press({ dx: 1, punch: true, level: 2 }), NO_INPUT]);
    settle(g, 3); // 命中停頓期間按的鍵，停頓一過就接出去
    expect(g.fighters[0].move).toBe('fireball');
  });
  it('連段每多一下傷害打折，最少 4 成', () => {
    const g = fight();
    g.fighters[0].x = 300; g.fighters[1].x = 340;
    const dmg: number[] = [];
    for (let i = 0; i < 5; i++) {
      const before = g.fighters[1].hp;
      g.fighters[0].state = 'idle'; g.fighters[0].move = null; g.fighters[0].t = 0;
      g.fighters[1].state = 'hit'; g.fighters[1].stun = 30; g.fighters[1].airborne = false; g.fighters[1].chain = i;
      g.fighters[1].x = 340; g.fighters[0].x = 300;
      stepDuel(g, [press({ punch: true }), NO_INPUT]); settle(g, 12);
      dmg.push(before - g.fighters[1].hp);
    }
    for (let i = 1; i < dmg.length; i++) expect(dmg[i]!).toBeLessThanOrEqual(dmg[i - 1]!);
    expect(dmg[4]!).toBeGreaterThan(0);
    expect(g.fighters[0].stats.maxCombo).toBeGreaterThanOrEqual(5);
  });
});

describe('角色差異', () => {
  it('每位角色都是自己的圖集（不是換色），招式表、速度與血量也互不相同', () => {
    expect(new Set(charIds.map(id => chars[id].who)).size).toBe(charIds.length);
    expect(new Set(charIds.map(id => JSON.stringify(movesFor(id)))).size).toBe(charIds.length);
    expect(Math.max(...charIds.map(id => chars[id].hp))).toBe(chars.oni.hp);
    expect(Math.max(...charIds.map(id => movesFor(id).throw.reach))).toBe(movesFor('tetsu').throw.reach);
    expect(chars.yan.walk).toBeGreaterThan(chars.gang.walk);
    expect(chars.gang.hp).toBeGreaterThan(chars.yan.hp);
    expect(movesFor('lan').hkick.reach).toBeGreaterThan(movesFor('tasen').hkick.reach);
    expect(movesFor('gang').throw.dmg).toBeGreaterThan(movesFor('tasen').throw.dmg);
  });
  it('每位角色的必殺技指令都放得出各自的招式', () => {
    for (const id of charIds) {
      for (const sp of ['fireball', 'rising', 'spin'] as const) {
        const g = createDuel([false, false], 7, { chars: [id, 'tasen'] });
        g.phase = 'fight'; g.fighters[0].x = 100; g.fighters[1].x = 560;
        stepDuel(g, [{ ...NO_INPUT, punch: true, force: sp }, NO_INPUT]);
        expect(g.fighters[0].move).toBe(chars[id].specials[sp]);
      }
    }
  });
  it('地裂波與連拳是飛行物／連續判定，能打中', () => {
    const g = createDuel([false, false], 7, { chars: ['gang', 'tasen'] });
    g.phase = 'fight'; g.fighters[0].x = 200; g.fighters[1].x = 420;
    stepDuel(g, [{ ...NO_INPUT, punch: true, force: 'fireball' }, NO_INPUT]);
    settle(g, 150);
    expect(g.fighters[1].hp).toBeLessThan(g.fighters[1].maxHp);
    const r = createDuel([false, false], 7, { chars: ['yan', 'tasen'] });
    r.phase = 'fight'; r.fighters[0].x = 300; r.fighters[1].x = 350;
    stepDuel(r, [{ ...NO_INPUT, punch: true, force: 'fireball' }, NO_INPUT]);
    settle(r, 50);
    expect(r.fighters[0].stats.hits).toBeGreaterThanOrEqual(2);
  });
});

describe('練習模式與 CPU 強度', () => {
  it('練習模式不會 KO、不計時，木樁停手後回血', () => {
    const g = createDuel([false, false], 7, { chars: ['tasen', 'tasen'], practice: true });
    g.fighters[1].dummy = true; g.phase = 'fight';
    g.fighters[0].x = 300; g.fighters[1].x = 340; g.fighters[1].hp = 3;
    stepDuel(g, [press({ punch: true, level: 3 }), NO_INPUT]);
    settle(g, 30);
    expect(g.fighters[1].hp).toBeGreaterThanOrEqual(1);
    expect(g.phase).toBe('fight');
    const t = g.timer;
    settle(g, 200);
    expect(g.timer).toBe(t);
    expect(g.fighters[1].hp).toBeGreaterThan(50);
  });
  it('CPU 強度越高，對站著不動的人打出的傷害越多', () => {
    const total = (level: number) => {
      let n = 0;
      for (let seed = 1; seed <= 8; seed++) {
        const g = createDuel([false, true], seed, { chars: ['tasen', 'tasen'], level, practice: true });
        g.phase = 'fight'; g.fighters[0].x = 260; g.fighters[1].x = 330;
        settle(g, 900);
        n += g.fighters[1].stats.dmg;
      }
      return n;
    };
    expect(total(5)).toBeGreaterThan(total(1));
  });
});
