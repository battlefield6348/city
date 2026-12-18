import { spellBook } from './spellBook';
import { describe, expect, it } from 'vitest';
import { circleStroke, spiralStroke, starStroke, triangleStroke } from './recognizer';
import { densify } from './testStrokes';
import { castOf, cityReach, slashRange, inkStep, INK_MAX_POINTS, MAX_SPELLS, packSpell, parseSpells, pickStarTargets, chargePower, SPELL_KINDS, pushVector, shieldEntry, spellRadius, spellSize, starStep } from './wandSpell';

const scaled = (pts: { x: number; y: number }[]) => densify(pts.map((p) => ({ x: 300 + p.x * 150, y: 300 + p.y * 150 })), 4);

describe('畫筆', () => {
  it('從畫面中央累加位移、夾在畫面內、太近不記', () => {
    const pen = { x: 50, y: 50 };
    const pts = [{ ...pen }];
    inkStep(pts, 1, 0, 100, 100, pen);
    expect(pts).toHaveLength(1); // 1 像素太近
    inkStep(pts, 1, 0, 100, 100, pen);
    expect(pts).toHaveLength(2);
    inkStep(pts, 500, -500, 100, 100, pen);
    expect(pts[pts.length - 1]).toEqual({ x: 100, y: 0 });
  });
  it('最多 INK_MAX_POINTS 點', () => {
    const pen = { x: 0, y: 0 };
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < INK_MAX_POINTS + 50; i++) inkStep(pts, i % 2 ? 5 : -5, 0, 1000, 1000, pen);
    expect(pts.length).toBe(INK_MAX_POINTS);
  });
});

describe('放開右鍵放什麼', () => {
  it('幾乎沒動是光彈', () => {
    expect(castOf([{ x: 10, y: 10 }, { x: 12, y: 11 }])).toEqual({ kind: 'tap', stroke: [] });
  });
  it('圓、三角照辨識並帶正規化的形狀；星是召喚、不帶形狀', () => {
    expect(castOf(scaled(circleStroke(0, 1, 24))).kind).toBe('circle');
    const tri = castOf(scaled(triangleStroke(0, 1)));
    expect(tri.kind).toBe('triangle');
    expect(tri.stroke.length).toBeGreaterThan(2);
    expect(Math.max(...tri.stroke.map((p) => Math.abs(p.x)))).toBeLessThanOrEqual(1);
    const star = castOf(scaled(starStroke(0, 1)));
    expect(star.kind).toBe('star');
    expect(star.stroke.length).toBeGreaterThan(2);
  });
  it('由外往內的螺旋是黑洞', () => {
    const c = castOf(scaled(spiralStroke(2.5, 1, false)));
    expect(c.kind).toBe('blackHole');
    expect(c).not.toHaveProperty('power');
  });
  it('亂畫認不出來是 none，照樣有形狀', () => {
    const pts = densify([{ x: 0, y: 0 }, { x: 80, y: 10 }, { x: 10, y: 60 }, { x: 90, y: 90 }, { x: 0, y: 95 }, { x: 60, y: 20 }], 3);
    const c = castOf(pts);
    if (c.kind === 'none') expect(c.stroke.length).toBeGreaterThan(2);
  });
});

describe('左鍵蓄力決定威力', () => {
  it('法陣大小只影響辨識，不產生威力', () => {
    const pts = scaled(triangleStroke(0, 1));
    for (const scale of [0.5, 2]) {
      const c = castOf(pts.map(({x,y}) => ({ x: x * scale, y: y * scale })));
      expect(c.kind).toBe('triangle');
      expect(c).not.toHaveProperty('power');
    }
  });
  it('飛出去的大小與範圍跟著威力變大，光彈不變', () => {
    expect(spellSize('triangle', 1)).toBeGreaterThan(spellSize('triangle', 0) * 3);
    expect(spellSize('tap', 1)).toBe(spellSize('tap', 0));
    expect(spellRadius('triangle', 0)).toBeCloseTo(0.7);
    expect(spellRadius('triangle', 1)).toBeCloseTo(2.6);
    expect(spellRadius('circle', 2)).toBeCloseTo(4); // 超過 1 夾回 1
    expect(spellRadius('tap', 1)).toBe(0);
  });
  it('攻擊範圍照大小一路到整座城；畫滿時打在角落也蓋得到對角', () => {
    const city = { width: 60, depth: 40 };
    const r = [0, 0.25, 0.5, 0.75].map((p) => spellRadius('triangle', p, cityReach(city, { x: 0, z: 0 }, p)));
    expect(r[1]! - r[0]!).toBeCloseTo(r[3]! - r[2]!); // 等比例
    const at = { x: 30, z: 20 };
    expect(spellRadius('zigzag', 1, cityReach(city, at, 1))).toBeGreaterThanOrEqual(Math.hypot(60, 40));
    expect(spellRadius('heart', 1, 100)).toBeCloseTo(4); // 治癒不是攻擊，不放大
    expect(slashRange(0, 50)).toBe(8);
    expect(slashRange(1, 50)).toBe(50);
  });
});

describe('招式', () => {
  it('小星由近到遠各追一人、射程外不追', () => {
    const at = { x: 0, y: 0, z: 0 };
    const t = [{ x: 5, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }];
    expect(pickStarTargets(at, t, 5, 6)).toEqual([1, 3, 0]);
    expect(pickStarTargets(at, t, 2, 6)).toEqual([1, 3]);
  });
  it('小星往目標飛、夠近算到了', () => {
    const r = starStep({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 0.1, 9);
    expect(r.arrived).toBe(false);
    expect(r.pos.x).toBeCloseTo(0.9);
    expect(starStep(r.pos, { x: 1, y: 0, z: 0 }, 0.1, 9).arrived).toBe(true);
  });
  it('推飛沿光束水平方向；垂直打下來改從打中點往外', () => {
    expect(pushVector({ x: 0, y: -0.2, z: 1 }, { x: 0, y: 0, z: 0 }, { x: 0, z: 0 }, 2)).toEqual({ x: 0, z: 2 });
    const v = pushVector({ x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 0 }, { x: -1, z: 0 }, 2);
    expect(v.x).toBeCloseTo(-2);
  });
});

describe('同步封包', () => {
  it('打包解開後形狀一樣、座標取兩位小數', () => {
    const { kind, stroke } = castOf(scaled(starStroke(1, -1)));
    const wire = packSpell(kind, { x: 1.234, y: 2, z: 3 }, { x: 4, y: 5, z: 6.789 }, stroke, 0.456);
    const [s] = parseSpells({ sp: [wire] });
    expect(s!.kind).toBe('star');
    expect(s!.power).toBe(0.46);
    expect(s!.from.x).toBe(1.23);
    expect(s!.to.z).toBe(6.79);
    expect(s!.stroke).toHaveLength(stroke.length);
    s!.stroke.forEach((p, i) => expect(Math.abs(p.x - stroke[i]!.x)).toBeLessThan(0.001));
  });
  it('螺旋（回血）不帶形狀、帶威力', () => {
    const [s] = parseSpells({ sp: [packSpell('spiral', { x: 1, y: 0, z: 2 }, { x: 1, y: 0, z: 2 }, [{ x: 0, y: 0 }, { x: 1, y: 1 }], 1)] });
    expect(s).toMatchObject({ kind: 'spiral', stroke: [], power: 1 });
  });
  it('光彈不帶形狀', () => {
    const [s] = parseSpells({ sp: [packSpell('tap', { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }, [])] });
    expect(s).toMatchObject({ kind: 'tap', stroke: [] });
  });
  it('壞資料不收、最多 MAX_SPELLS 發', () => {
    const ok = packSpell('tap', { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }, []);
    expect(parseSpells({ sp: [[99, 0, 0, 0, 0, 0, 0, 0], [1.5, 0, 0, 0, 0, 0, 0, 0], [0, NaN, 0, 0, 0, 0, 0, 0], [2, 0, 0, 0, 0, 0, 0, 0, 5], [0, 0, 0, 0, 0, 0, 0]] })).toEqual([]);
    expect(parseSpells({ sp: [ok, ok, ok, ok] })).toHaveLength(MAX_SPELLS);
    expect(parseSpells(null)).toEqual([]);
  });
});

describe('護盾攔截點', () => {
  const c = { x: 0, y: 0, z: 0 };
  it('正面射過來停在泡泡表面', () => {
    const p = shieldEntry({ x: -5, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, c, 1)!;
    expect(p.x).toBeCloseTo(-1);
    expect(p.y).toBeCloseTo(0);
  });
  it('從旁邊飛過、還沒飛到、從裡面出發都不算', () => {
    expect(shieldEntry({ x: -5, y: 2, z: 0 }, { x: 5, y: 2, z: 0 }, c, 1)).toBeNull();
    expect(shieldEntry({ x: -5, y: 0, z: 0 }, { x: -3, y: 0, z: 0 }, c, 1)).toBeNull();
    expect(shieldEntry({ x: 0.2, y: 0, z: 0 }, { x: 5, y: 0, z: 0 }, c, 1)).toBeNull();
  });
  it('擦過邊緣也攔', () => {
    const p = shieldEntry({ x: -5, y: 0.9, z: 0 }, { x: 5, y: 0.9, z: 0 }, c, 1)!;
    expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(1);
    expect(p.x).toBeLessThan(0);
  });
});

describe('魔法傷害', () => {
  it('只取左鍵蓄力時間，4 秒封頂', async () => {
    const { spellDamage } = await import('./wandSpell');
    expect([0, 2, 4, 8].map(chargePower).map(spellDamage)).toEqual([20, 60, 100, 100]);
  });
});

describe('施放扣魔力', () => {
  it('範圍越大扣越多，滿魔力一定放得出整座城', async () => {
    const { spellCost, SPELL_COST_MIN, SPELL_COST_MAX, HEAL_COST_MAX, MANA_MAX } = await import('./wandSpell');
    for (const kind of ['line', 'circle', 'zigzag', 'triangle', 'diamond', 'spiral', 'slash'] as const) {
      expect(spellCost(kind, 0)).toBe(SPELL_COST_MIN);
      expect(spellCost(kind, 0.6)).toBeGreaterThan(spellCost(kind, 0.3));
      expect(spellCost(kind, 1)).toBe(SPELL_COST_MAX);
    }
    expect(SPELL_COST_MAX).toBeLessThanOrEqual(MANA_MAX);
    expect(spellCost('heart', 1)).toBe(HEAL_COST_MAX);
  });
  it('沒有範圍的扣最少；光彈、變回、護盾、傳送施放時不扣', async () => {
    const { spellCost, SPELL_COST_MIN } = await import('./wandSpell');
    for (const kind of ['none', 'cee', 'star'] as const) expect(spellCost(kind, 1)).toBe(SPELL_COST_MIN);
    for (const kind of ['tap', 'uncee', 'shield', 'infinity'] as const) expect(spellCost(kind, 1)).toBe(0);
  });
});

describe('魔力與星光轟炸', () => {
  it('護盾擋下照傷害扣', async () => {
    const { shieldCost } = await import('./wandSpell');
    expect(shieldCost(100)).toBe(4 * shieldCost(25));
    expect(shieldCost(25)).toBe(25);
    expect(shieldCost(0)).toBe(1);
  });
});


it.each(spellBook.filter(page => page.points.length))('魔法書 $kind 的示範能施放該招', ({ points, kind }) => {
  expect(castOf(points).kind).toBe(kind);
});

it('W 可反向畫，單圈保留光明，兩個轉向都要向內繞才能施放黑洞', () => {
  const w = [{ x: 0, y: 0 }, { x: 45, y: 115 }, { x: 92, y: 18 }, { x: 142, y: 120 }, { x: 185, y: 8 }];
  expect(castOf(densify(w, 10)).kind).toBe('repulse');
  expect(castOf(densify(w.reverse(), 10)).kind).toBe('repulse');
  for (const dir of [1, -1] as const) {
    expect(castOf(circleStroke(0, dir)).kind).toBe('circle');
    expect(castOf(spiralStroke(2.5, dir, false)).kind).toBe('blackHole');
    expect(castOf(spiralStroke(2.5, dir, true)).kind).toBe('none');
  }
});

it('所有招式都能同步威力，保留斬擊角度與護盾攔截結果', () => {
  const a = { x: 1, y: 0, z: 0 }, b = { x: 0, y: 1, z: 0 };
  for (const kind of SPELL_KINDS) {
    const wire = packSpell(kind, a, b, [a, b], 0.65, kind === 'slash' ? [a, b] : 2);
    const [shot] = parseSpells({ sp: [wire] });
    expect(shot).toMatchObject({ kind, power: 0.65, ...(kind === 'slash' ? { blade: [a, b] } : { block: 2 }) });
  }
  expect(parseSpells({ sp: [packSpell('slash', a, b, [a,b], 1, [{...a,x:10}, b])] })).toEqual([]);
});

it('星陣同步施放時的個人色，保留前導零、筆畫和護盾判定', () => {
  const { stroke } = castOf(scaled(starStroke(1, -1)));
  const pos = { x: 0, y: 0, z: 0 };
  const wire = packSpell('star', pos, pos, stroke, 1, 2, '#0012ab');
  expect(parseSpells({ sp: [wire] })[0]).toMatchObject({ color: '#0012ab', block: 2, stroke: expect.any(Array) });
  wire[wire.length - 2] = 0x1000000;
  expect(parseSpells({ sp: [wire] })).toEqual([]);
});
