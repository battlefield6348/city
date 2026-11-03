import { describe, expect, it } from 'vitest';

import { cleaningLine, cleaningMood, DIRT_PILES, finished, MOOD_EMOJI, pileNear, pilesLeft, progress, startCleaning, sweep, sweepTotal } from './cleaning';
import { EVADE_SECONDS } from './wanted';

describe('在聖地打掃消通緝', () => {
  it('要掃多久照通緝星數，平均分到每一堆', () => {
    for (let s = 1; s < EVADE_SECONDS.length; s++) expect(sweepTotal(s)).toBe(Math.max(10, EVADE_SECONDS[s]!));
    const c = startCleaning('mazu', 2);
    expect(c.need * DIRT_PILES).toBeCloseTo(sweepTotal(2));
  });

  it('掃到一半停下來進度保留，全部掃完才算完成', () => {
    let c = { ...startCleaning('sansa', 1), tool: true };
    c = sweep(c, 0, c.need / 2).c;
    expect(progress(c)).toBeGreaterThan(0);
    expect(finished(c)).toBe(false);
    const r = sweep(c, 0, c.need);
    expect(r.pileDone).toBe(true);
    c = r.c;
    expect(sweep(c, 0, 5).pileDone).toBe(false); // 掃完的再掃不算
    for (let i = 1; i < DIRT_PILES; i++) c = sweep(c, i, c.need).c;
    expect(finished(c)).toBe(true);
  });

  it('表情照使用者定的表變化', () => {
    let c = startCleaning('church', 3);
    expect(MOOD_EMOJI[cleaningMood(c)!]).toBe('😠');
    expect(cleaningMood(startCleaning('church', 0))).toBeNull(); // 平常還沒幫忙沒有表情
    expect(startCleaning('church', 0).wanted).toBe(false);
    expect(MOOD_EMOJI[cleaningMood({ ...startCleaning('church', 0), tool: true })!]).toBe('🙂'); // 平常幫忙領了掃帚不擺臉色
    c = { ...c, tool: true };
    expect(MOOD_EMOJI[cleaningMood(c)!]).toBe('😤');
    c = sweep(c, 0, 1).c;
    expect(MOOD_EMOJI[cleaningMood(c)!]).toBe('🤨');
    c = sweep(c, 0, c.need).c;
    c = sweep(c, 1, c.need).c;
    expect(MOOD_EMOJI[cleaningMood(c)!]).toBe('🙂');
    c = sweep(c, 2, c.need).c;
    expect(pilesLeft(c)).toBe(1);
    expect(MOOD_EMOJI[cleaningMood(c)!]).toBe('😌');
    expect(cleaningLine('mazu', 'enter')).toBe('又是你，把廟弄得亂七八糟！');
  });

  it('只找還沒掃完、夠近的那一堆', () => {
    const spots = [{ x: 0, z: 0 }, { x: 5, z: 0 }];
    const c = { ...startCleaning('shrine', 1), swept: [999, 0, 0, 0] };
    expect(pileNear(spots, c, { x: 0.2, z: 0 })).toBe(-1); // 第 0 堆掃完了
    expect(pileNear(spots, c, { x: 5.5, z: 0 })).toBe(1);
    expect(pileNear(spots, c, { x: 9, z: 0 })).toBe(-1);
  });
});
