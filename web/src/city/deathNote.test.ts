import { describe, expect, it } from 'vitest';
import { ALPHABET, letterCost, letters, matchName, nameCost, normalize, packDeathNote, parseDeathNote, resample, toLetter, type Pt } from './deathNote';

// 測試用的字形：每個字幾筆（x 0～0.5、y 0 上～1 基線），字形與「手寫」都從這裡來，手寫多了大小、位置、抖動
const FONT: Record<string, Pt[][]> = {
  n: [[[0, 0.5], [0, 1]], [[0, 0.65], [0.15, 0.5], [0.4, 0.5], [0.5, 0.65], [0.5, 1]]],
  b: [[[0, 0], [0, 1]], [[0, 0.7], [0.2, 0.5], [0.45, 0.55], [0.5, 0.75], [0.45, 0.95], [0.2, 1], [0, 0.9]]],
  t: [[[0.2, 0.15], [0.2, 0.9], [0.3, 1], [0.45, 0.95]], [[0, 0.5], [0.45, 0.5]]],
  e: [[[0, 0.75], [0.5, 0.75], [0.45, 0.55], [0.25, 0.5], [0.05, 0.6], [0, 0.8], [0.1, 0.95], [0.3, 1], [0.5, 0.92]]],
  s: [[[0.45, 0.55], [0.25, 0.5], [0.05, 0.58], [0.1, 0.72], [0.4, 0.8], [0.48, 0.92], [0.3, 1], [0, 0.95]]],
  o: [[[0.25, 0.5], [0.05, 0.6], [0, 0.8], [0.1, 0.97], [0.3, 1], [0.47, 0.88], [0.47, 0.65], [0.25, 0.5]]],
  l: [[[0.1, 0], [0.1, 1]]],
  '.': [[[0.1, 0.97], [0.12, 1]]]
};
const glyphs = new Map([...ALPHABET].map((ch) => [ch, FONT[ch] ? normalize(resample(FONT[ch]!)) : []]));

// 一行手寫，回 [x0,y0,x1,y1,…] 的筆畫
function hand(text: string, seed = 3) {
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const strokes: number[][] = [];
  let x = 20;
  for (const ch of text) {
    const k = 90 * (0.9 + rnd() * 0.2);
    for (const st of FONT[ch]!) strokes.push(st.flatMap(([px, py]) => [x + px * k + (rnd() - 0.5) * 4, 20 + py * k + (rnd() - 0.5) * 4]));
    x += k * (0.65 + rnd() * 0.1);
  }
  return strokes;
}
function read(text: string) {
  const strokes = hand(text);
  const ys = strokes.flatMap((s) => s.filter((_, i) => i % 2));
  return letters(strokes).map((l) => toLetter(l, Math.max(...ys) - Math.min(...ys)));
}
const people = [{ id: 1, username: 'bento' }, { id: 2, username: 'lotte' }, { id: 3, username: 'noel.b' }];

describe('deathNote', () => {
  it('筆畫照位置分成字母：b 的直線與圓圈、t 的兩筆算同一個字，句點自己一個', () => {
    expect(read('bento')).toHaveLength(5);
    expect(read('noel.b').map((l) => l.dot)).toEqual([false, false, false, false, true, false]);
  });
  it('寫對的帳號認得出來', () => {
    expect(matchName(read('bento'), people, glyphs)).toBe(1);
    expect(matchName(read('lotte'), people, glyphs)).toBe(2);
    expect(matchName(read('noel.b'), people, glyphs)).toBe(3);
  });
  it('只寫一半、漏了句點、寫了不在城裡的人都不算', () => {
    expect(matchName(read('ben'), people, glyphs)).toBeNull();
    expect(matchName(read('noelb'), people, glyphs)).toBeNull();
    expect(matchName(read('lesson'), people, glyphs)).toBeNull();
  });
  it('少寫一個字的代價比寫對高很多', () => {
    const w = read('bent');
    const sub = letterCost(w, glyphs);
    expect(nameCost(w, 'bento', sub)).toBeGreaterThan(1);
    const ok = read('bento');
    expect(nameCost(ok, 'bento', letterCost(ok, glyphs))).toBeLessThan(0.2);
  });
  it('線上格式只收非負整數', () => {
    expect(parseDeathNote(packDeathNote(7))).toBe(7);
    expect(parseDeathNote({ dn: -1 })).toBeNull();
    expect(parseDeathNote({ dn: '7' })).toBeNull();
    expect(parseDeathNote({ dn: 1.5 })).toBeNull();
    expect(parseDeathNote(null)).toBeNull();
  });
});
