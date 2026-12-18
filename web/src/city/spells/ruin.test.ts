import { describe, expect, it } from 'vitest';
import { castOf, cityReach, packSpell, parseSpells, pushDist, pushVector, chargePower, spellCost, spellRadius } from './wandSpell';
import { BLAST_SLIDE, BURN_SECONDS, cutHeight, fells, markKey, nextRuin, overrides, packRuins, parseRuins, planeOf, RESTORE_SECONDS, ruinEpoch, ruinSeconds, ruinShape, RUIN_STYLES, slashHits, slashOf, standing, type Ruin, type RuinMark } from './ruin';

const unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };

describe('破壞規則', () => {
  it('每招第一下各有各的樣子，光彈不會一下就倒', () => {
    expect(['line', 'circle', 'zigzag', 'triangle', 'diamond', 'spiral', 'slash'].map((k) => nextRuin(k as never, null))).toEqual(['lean', 'sink', 'bolt', 'burn', 'ice', 'shred', 'cut']);
    expect(nextRuin('tap', null)).toBeNull();
  });
  it('連段：冰封再打就碎、推歪再打就倒、斬剩的再打就垮；倒了的不再變', () => {
    expect(nextRuin('tap', 'ice')).toBe('shatter');
    expect(nextRuin('line', 'lean')).toBe('topple');
    expect(nextRuin('tap', 'lean')).toBeNull();
    expect(nextRuin('slash', 'cut')).toBe('crumble');
    expect(nextRuin('zigzag', 'crumble')).toBeNull();
    expect(nextRuin('zigzag', 'burn')).toBeNull();
  });
  it('每種樣子動完就停住；火燒完才垮', () => {
    for (const s of RUIN_STYLES) expect(ruinShape(s, ruinSeconds(s) + 1)).toEqual(ruinShape(s, ruinSeconds(s) + 500));
    expect(standing('burn', BURN_SECONDS - 0.1)).toBe(true);
    expect(standing('burn', BURN_SECONDS + 0.1)).toBe(false);
    expect(ruinShape('burn', 999).squash).toBeCloseTo(0.06);
  });
});

describe('斬擊', () => {
  it('直線斬擊，向右尖角推飛', () => {
    const line = Array.from({ length: 12 }, (_, i) => ({ x: 100 + i * 30, y: 300 + i * 4 }));
    expect(castOf(line).kind).toBe('slash');
    expect(castOf([{ x: 0, y: 0 }, { x: 90, y: 55 }, { x: 5, y: 100 }]).kind).toBe('line');
    expect(castOf([{ x: 1, y: 1 }]).kind).toBe('tap');
  });
  it('橫著一刀：同高度、扇形裡的掃得到，太高、太旁邊、太遠、背後的掃不到', () => {
    const s = slashOf({ x: 0, y: 1, z: 0 }, unit(-0.5, 0, -1), unit(0.5, 0, -1), 20)!;
    expect(slashHits(s, { x: 0, y: 0.5, z: -5 }, 1)).toBeCloseTo(5);
    expect(slashHits(s, { x: 0, y: 3, z: -5 }, 1)).toBeNull();
    expect(slashHits(s, { x: 8, y: 0.5, z: -5 }, 1)).toBeNull();
    expect(slashHits(s, { x: 0, y: 0.5, z: -30 }, 1)).toBeNull();
    expect(slashHits(s, { x: 0, y: 0.5, z: 5 }, 1)).toBeNull();
    expect(slashOf({ x: 0, y: 1, z: 0 }, unit(0, 0, -1), unit(0, 0, -1), 20)).toBeNull();
  });
  it('切面高度照刀的位置；反方向劃一樣；直切算原本高度', () => {
    const eye = { x: 0, y: 1, z: 0 };
    for (const [a, b] of [[-0.5, 0.5], [0.5, -0.5]] as const) {
      const p = planeOf(slashOf(eye, unit(a, 0.2, -1), unit(b, 0.2, -1), 20)!);
      expect(p[1]).toBeGreaterThan(0);
      expect(cutHeight(p, { x: 0, z: -10 }, 0, 8)).toBeCloseTo(3);
    }
    expect(cutHeight(planeOf(slashOf(eye, unit(0, 0.5, -1), unit(0, -0.5, -1), 20)!), { x: 0, z: -10 }, 0, 8)).toBe(8);
  });
});

describe('同步與復原', () => {
  const wall = 600 * 1000 + 100;
  const ruin: Ruin = { style: 'cut', dir: 1.2, at: wall - 3, cut: [0.6, 0.8, 0, 2.5] };
  const mark: RuinMark = { kind: 'triangle', x: 1, y: 0, z: 2, r: 1.5, dir: 0 };
  it('打包再解開一樣；換一輪、不認得的建築、壞資料都不收', () => {
    const w = JSON.parse(JSON.stringify(packRuins(ruinEpoch(wall), [['A-1', ruin]], [mark])));
    const got = parseRuins(w, wall, () => true)!;
    expect(got.ruins).toEqual([['A-1', ruin]]);
    const low: Ruin = { ...ruin, style: 'crumble' };
    expect(parseRuins(packRuins(ruinEpoch(wall), [['A-1', low]], []), wall, () => true)!.ruins).toEqual([['A-1', low]]);
    expect(overrides(low, ruin)).toBe(true);
    expect(got.marks).toEqual([mark]);
    expect(parseRuins(w, wall + RESTORE_SECONDS, () => true)).toBeNull();
    expect(parseRuins(w, wall, () => false)!.ruins).toEqual([]);
    expect(parseRuins([ruinEpoch(wall), [['A-1', 9, 0, 1, 5, 5, 5, 5], ['A-1', 99, 0, 1], ['A-1', 0, 'x', 1], ['A-1', 0], 3], [[0, 1, 1, 1, 9999, 0], [0, 1, 1, 1, -1, 0], null]], wall, () => true)).toEqual({ ruins: [], marks: [] });
    expect(parseRuins('x', wall, () => true)).toBeNull();
  });
  it('倒了的蓋過還站著的，反過來不行；冰霜不弄倒樹', () => {
    expect(overrides({ ...ruin, style: 'bolt' }, { ...ruin, style: 'lean' })).toBe(true);
    expect(overrides({ ...ruin, style: 'lean' }, { ...ruin, style: 'bolt' })).toBe(false);
    expect(fells(mark, 1, 3)).toBe(true);
    expect(fells({ ...mark, kind: 'diamond' }, 1, 2)).toBe(false);
  });
});

describe('神羅天征', () => {
  it('四秒滿蓄力，從邊角也能震到對角，範圍與消耗隨時間增加', () => {
    const at = { x: 40, y: 0, z: 30 };
    const full = cityReach({ width: 80, depth: 60 }, at, 1);
    const powers = [0, 2, 3.99, 4, 8].map(chargePower);
    expect(powers).toEqual([0, 0.5, 0.99, 1, 1]);
    expect(powers.map(p => spellRadius('repulse', p, full))).toEqual([2, 51, 99.02, 100, 100]);
    expect(powers.map(p => spellCost('repulse', p))).toEqual([30, 265, 495, 500, 500]);
    const sp = [packSpell('repulse', at, at, [], 1)];
    expect(parseSpells({ sp })).toEqual([{ kind: 'repulse', from: at, to: at, stroke: [], power: 1 }]);
  });

  it('向兩側推開、一次推倒整棟，同地點大招仍會擴大破壞範圍', () => {
    const at = { x: 0, y: 0, z: 0 };
    for (const x of [-1, 1]) expect(pushVector(at, at, { x, z: 0 }, pushDist(1, true)).x).toBe(12 * x);
    expect(nextRuin('repulse', null)).toBe('blast');
    expect(nextRuin('repulse', 'burn', true)).toBe('blast'); // 還在燒、還站著
    expect(['fall', 'topple', 'shred', 'cut'].map((p) => nextRuin('repulse', p as never))).toEqual(['scatter', 'scatter', 'scatter', 'scatter']); // 殘骸一起推
    expect(['blast', 'scatter', 'implode'].map((p) => nextRuin('repulse', p as never))).toEqual([null, null, null]);
    const end = ruinShape('blast', 9);
    expect(end.flat).toBe(1); // 不壓成平面
    expect(end.slide).toBe(BLAST_SLIDE);
    expect(ruinShape('scatter', 9).slide).toBe(BLAST_SLIDE);
    expect(overrides({ style: 'scatter', dir: 0, at: 0 }, { style: 'fall', dir: 0, at: 0 })).toBe(true);
    expect(ruinShape('shred', 9)).toMatchObject({ lift: 0, size: 1 }); // 旋風不把整棟連根捲走
    const mark: RuinMark = { ...at, kind: 'repulse', r: 10, dir: 0 };
    expect(markKey(mark)).not.toBe(markKey({ ...mark, r: 2 }));
    expect(fells(mark, 8, 0)).toBe(true);
    expect(parseRuins(packRuins(0, [], [mark]), 1, () => true)?.marks).toEqual([mark]);
  });
});
