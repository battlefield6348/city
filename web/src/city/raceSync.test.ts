import { describe, expect, it } from 'vitest';
import { FINISH_GRACE_MS, hostStep, lobby, MAX_RACERS, packRace, parseRace, parseRacer, standings, type RaceWire } from './raceSync';

describe('多人競賽的同步（S88-4）', () => {
  const race: RaceWire = { i: 'r1', tr: 1, n: 3, ph: 'r', c: [5, 9, 2], g: -1200, p: [{ c: 9, l: 3, g: 0, f: 81234 }, { c: 5, l: 2, g: 4, f: null }, { c: 2, l: 1, g: 7, f: null }] };

  it('rc 打包後解得回來；壞資料整則不理', () => {
    expect(parseRace({ rc: packRace(race) }, 2)).toEqual(race);
    expect(parseRace({ rc: { ...packRace(race), tr: 2 } }, 2)).toBeNull(); // 沒有第三條賽道
    expect(parseRace({ rc: { ...packRace(race), n: 9 } }, 2)).toBeNull();
    expect(parseRace({ rc: { ...packRace(race), c: [1, 1] } }, 2)).toBeNull(); // 重複的人
    expect(parseRace({ rc: { ...packRace(race), c: Array.from({ length: MAX_RACERS + 1 }, (_, k) => k) } }, 2)).toBeNull();
    expect(parseRace({ rc: { ...packRace(race), p: [[77, 0, 0, -1]] } }, 2)).toBeNull(); // 名次裡有沒報名的人
    expect(parseRace({ rc: { ...packRace(race), g: 'soon' } }, 2)).toBeNull();
    expect(parseRace({ x: 1 }, 2)).toBeNull();
  });

  it('rp：報名與進度', () => {
    expect(parseRacer({ rp: { i: 'r1', l: 0, g: 0 } })).toEqual({ i: 'r1', l: 0, g: 0 });
    expect(parseRacer({ rp: { i: 'r1', l: 0, g: 0, a: 1 } })).toEqual({ i: 'r1', l: 0, g: 0, a: 1 });
    expect(parseRacer({ rp: { i: 'r1', l: 0, g: 0, a: 'yes' } })).toEqual({ i: 'r1', l: 0, g: 0 });
    expect(parseRacer({ rp: { i: 'r1', l: 3, g: 0, f: 81234 } })).toEqual({ i: 'r1', l: 3, g: 0, f: 81234 });
    expect(parseRacer({ rp: { i: 'r1', l: -1, g: 0 } })).toBeNull();
    expect(parseRacer({ rp: { i: '', l: 0, g: 0 } })).toBeNull();
    expect(parseRacer({ rp: { i: 'r1', l: 1, g: 0, f: Infinity } })).toBeNull();
  });

  it('報名名單：主持人第一個、照先來後到、走掉的拿掉、最多六人', () => {
    expect(lobby([1], 1, [4, 3])).toEqual([1, 4, 3]);
    expect(lobby([1, 4, 3], 1, [3, 8])).toEqual([1, 3, 8]);
    expect(lobby([1], 1, [2, 3, 4, 5, 6, 7, 8])).toHaveLength(MAX_RACERS);
  });

  it('名次：跑完的照時間，沒跑完的照圈數、檢查點', () => {
    const p = new Map([
      [5, { i: 'r1', l: 2, g: 4 }],
      [9, { i: 'r1', l: 3, g: 0, f: 90000 }],
      [2, { i: 'r1', l: 2, g: 6 }],
      [7, { i: 'r1', l: 3, g: 0, f: 85000 }]
    ]);
    expect(standings([5, 9, 2, 7, 4], p).map((r) => r.c)).toEqual([7, 9, 2, 5, 4]);
  });

  it('第一名衝線開始倒數 60 秒，全部跑完或時間到就結束', () => {
    const none = [{ c: 1, l: 1, g: 2, f: null }, { c: 2, l: 1, g: 1, f: null }];
    expect(hostStep({ c: [1, 2], endAt: null }, none, 1000)).toEqual({ endAt: null, done: false });
    const one = [{ c: 1, l: 3, g: 0, f: 50000 }, { c: 2, l: 2, g: 1, f: null }];
    const s = hostStep({ c: [1, 2], endAt: null }, one, 1000);
    expect(s).toEqual({ endAt: 1000 + FINISH_GRACE_MS, done: false });
    expect(hostStep({ c: [1, 2], endAt: s.endAt }, one, 1000 + FINISH_GRACE_MS)).toMatchObject({ done: true });
    const both = [{ c: 1, l: 3, g: 0, f: 50000 }, { c: 2, l: 3, g: 0, f: 52000 }];
    expect(hostStep({ c: [1, 2], endAt: s.endAt }, both, 2000)).toMatchObject({ done: true });
  });
});
