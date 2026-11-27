import { describe, expect, it } from 'vitest';
import { duelCommands, numpad, recognize } from './moves';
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
  const g = createDuel([false, false]);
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
