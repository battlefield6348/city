import { describe, expect, it } from 'vitest';

import { jiaoOf, MAX_BOWS, packRite, parseRite, riteOver, riteSeconds, type Rite } from './rites';

describe('參拜動作', () => {
  it('打包拆開一樣，拜數夾到 1～MAX_BOWS', () => {
    const r: Rite = { kind: 'kneel', at: 1762060000.25, seed: 12345, n: 3 };
    expect(parseRite(packRite(r))).toEqual(r);
    expect(parseRite(['incense', 1000, 1, 99])?.n).toBe(MAX_BOWS);
    expect(parseRite(['incense', 1000, 1, 'x'])?.n).toBe(1);
  });

  it('壞資料整個不收', () => {
    expect(parseRite(['dance', 1000, 1, 1])).toBeNull();
    expect(parseRite(['bow', -5, 1, 1])).toBeNull();
    expect(parseRite(['bow', 1000, 1.5, 1])).toBeNull();
    expect(parseRite(['bow', 1000, 2 ** 32, 1])).toBeNull();
    expect(parseRite({})).toBeNull();
  });

  it('拜越多拜越久；時間到或開始時間在未來太遠就算結束', () => {
    expect(riteSeconds({ kind: 'kneel', n: 3 })).toBeGreaterThan(riteSeconds({ kind: 'kneel', n: 1 }));
    const r: Rite = { kind: 'bow', at: 100, seed: 1, n: 1 };
    expect(riteOver(r, 100.5)).toBe(false);
    expect(riteOver(r, 100 + riteSeconds(r))).toBe(true);
    expect(riteOver(r, 97)).toBe(true);
  });

  it('同一個種子擲出同一個結果（大家看到的筊一樣）', () => {
    for (const seed of [1, 42, 99999]) expect(jiaoOf(seed)).toEqual(jiaoOf(seed));
  });
});
