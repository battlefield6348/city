import { describe, expect, it } from 'vitest';
import { ageGateWire, bouncerLine, BOUNCER_LINES, bouncerPosts, CONTACT, DOWN, GETUP, packShove, parseAgeGate, parseShove, pickBouncer, PUSH_SECONDS, pushAt } from './bouncer';
import type { OfficeSite } from './office';

const site: OfficeSite = { side: 'n', at: { x: 10, z: -5 }, out: { x: 0, z: -1 }, height: 3 };

describe('年齡確認狀態', () => {
  it('只認 adult／minor，其他都是尚未確認', () => {
    expect(parseAgeGate('adult')).toBe('adult');
    expect(parseAgeGate('minor')).toBe('minor');
    for (const v of [null, undefined, '', 'ADULT', 18]) expect(parseAgeGate(v)).toBe('unknown');
    expect(ageGateWire('unknown')).toBeNull();
    expect(ageGateWire('minor')).toBe('minor');
  });
});

describe('保鏢站位', () => {
  it('門外左右各一，面向外', () => {
    const [a, b] = bouncerPosts(site);
    expect(a!.z).toBeCloseTo(-5.12);
    expect(b!.z).toBeCloseTo(-5.12);
    expect(Math.abs(a!.x - b!.x)).toBeCloseTo(1.32);
    expect(a!.heading).toBeCloseTo(Math.PI);
  });
  it('挑近的那個，忙著換另一個，兩個都忙回 null', () => {
    const posts = bouncerPosts(site);
    const nearB = { x: posts[1]!.x, z: -5.5 };
    expect(pickBouncer(posts, nearB, new Set())).toBe(1);
    expect(pickBouncer(posts, nearB, new Set([1]))).toBe(0);
    expect(pickBouncer(posts, nearB, new Set([0, 1]))).toBeNull();
  });
});

describe('推人的時間軸', () => {
  it('接觸前玩家不動，接觸後一路往後退到底，動作依序踉蹌、跌坐、爬起', () => {
    expect(pushAt(0).back).toBe(0);
    expect(pushAt(CONTACT).back).toBe(0);
    let last = 0;
    for (let t = CONTACT; t <= PUSH_SECONDS; t += 0.05) {
      const b = pushAt(t).back;
      expect(b).toBeGreaterThanOrEqual(last - 1e-9);
      last = b;
    }
    expect(pushAt(DOWN).back).toBeCloseTo(1);
    expect(pushAt(CONTACT + 0.1).pose).toBe('fall');
    expect(pushAt(DOWN).pose).toBe('knock');
    expect(pushAt(GETUP + 0.1).pose).toBe('getup');
    expect(pushAt(PUSH_SECONDS).pose).toBe('idle');
  });
  it('保鏢推完回到原位、手收回', () => {
    const end = pushAt(PUSH_SECONDS);
    expect(end.step).toBe(0);
    expect(end.shove).toBe(0);
    expect(end.turn).toBe(0);
    expect(pushAt(CONTACT).shove).toBeGreaterThan(0.9);
  });
});

describe('線上格式與台詞', () => {
  it('打包拆開一樣，壞資料不收', () => {
    expect(parseShove(packShove(1, 1234.4))).toEqual({ side: 1, age: 1.234 });
    for (const bad of [null, [2, 0], [0, -1], [0, 99999], [0, NaN], [0], '0,1']) expect(parseShove(bad)).toBeNull();
  });
  it('台詞在清單裡', () => {
    for (let i = -3; i < 10; i++) expect(BOUNCER_LINES).toContain(bouncerLine(i));
  });
});
