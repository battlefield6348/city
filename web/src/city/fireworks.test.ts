import { describe, expect, it } from 'vitest';
import { fireworkShows, LIFE, MAX_SHELLS, MAX_SHOWS, RISE, shellEvents, shellsAt, SHOW_FROM, SHOW_MAX, SHOW_MIN, SHOW_UNTIL, sparkDirs, sparkOffset, MOTION } from './fireworks';

describe('fireworks', () => {
  it('每晚 1～3 場、都在 20:00～23:30、30～60 分鐘、相鄰兩場隔 LIFE 以上', () => {
    const counts = new Set<number>();
    for (let day = 0; day < 3000; day++) {
      const shows = fireworkShows(day);
      counts.add(shows.length);
      expect(shows.length).toBeGreaterThanOrEqual(1);
      expect(shows.length).toBeLessThanOrEqual(MAX_SHOWS);
      shows.forEach((s, i) => {
        expect(s.start).toBeGreaterThanOrEqual(SHOW_FROM);
        expect(s.end).toBeLessThanOrEqual(SHOW_UNTIL + 1e-9);
        expect(s.end - s.start).toBeGreaterThanOrEqual(SHOW_MIN);
        expect(s.end - s.start).toBeLessThanOrEqual(SHOW_MAX);
        if (i > 0) expect(s.start - shows[i - 1]!.end).toBeGreaterThanOrEqual(LIFE); // 上一場的最後一發放完才開始下一場
      });
    }
    expect(counts).toEqual(new Set([1, 2, 3]));
  });

  it('同一天同一刻算出一樣的煙火（兩個分頁不用同步）', () => {
    const s = fireworkShows(42)[0]!;
    const m = s.start + 10.37;
    expect(shellsAt(42, m)).toEqual(shellsAt(42, m));
    expect(fireworkShows(42)).toEqual(fireworkShows(42));
  });

  it('白天、場次外沒有煙火', () => {
    for (let day = 0; day < 50; day++) {
      expect(shellsAt(day, 12 * 60)).toEqual([]);
      expect(shellsAt(day, SHOW_FROM - 5)).toEqual([]);
      expect(shellsAt(day, SHOW_UNTIL + LIFE + 1)).toEqual([]);
    }
  });

  it('天上同時最多 MAX_SHELLS 發，場次中間真的有煙火', () => {
    for (let day = 0; day < 40; day++) {
      let seen = 0;
      for (const s of fireworkShows(day)) {
        for (let m = s.start; m < s.end + LIFE; m += 0.05) {
          const n = shellsAt(day, m).length;
          expect(n).toBeLessThanOrEqual(MAX_SHELLS);
          seen = Math.max(seen, n);
        }
      }
      expect(seen).toBeGreaterThan(1);
    }
  });

  it('升空與炸開事件：每發各一次，不管每格多長', () => {
    const day = 7;
    const s = fireworkShows(day)[0]!;
    for (const step of [0.016, 0.1, 0.35]) {
      const launches = new Map<number, number>();
      const bursts = new Map<number, number>();
      for (let m = s.start - 1; m < s.end + LIFE + 1; m += step) {
        const e = shellEvents(day, m, m + step);
        e.launch.forEach((sh) => launches.set(sh.at, (launches.get(sh.at) ?? 0) + 1));
        e.burst.forEach((sh) => bursts.set(sh.at, (bursts.get(sh.at) ?? 0) + 1));
      }
      expect(launches.size).toBeGreaterThan(5);
      expect([...launches.values()].every((n) => n === 1)).toBe(true);
      expect([...bursts.keys()].sort()).toEqual([...launches.keys()].sort());
      expect([...bursts.values()].every((n) => n === 1)).toBe(true);
    }
  });

  it('炸開在升空後 RISE', () => {
    const day = 3;
    const s = fireworkShows(day)[0]!;
    const sh = shellsAt(day, s.start + 5)[0]!;
    const e = shellEvents(day, sh.at + RISE - 0.01, sh.at + RISE + 0.01);
    expect(e.burst).toContainEqual(sh);
  });

  it('火花方向是單位向量；環型在同一個圓上', () => {
    for (const p of ['ball', 'ring', 'willow'] as const) {
      for (const d of sparkDirs(p, 12345, 60)) expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 6);
    }
    expect(sparkDirs('ring', 9, 10)).toEqual(sparkDirs('ring', 9, 10));
  });

  it('火花先衝出去再被阻力拉住、重力往下', () => {
    const m = MOTION.ball;
    const a = sparkOffset(m, 0.5), b = sparkOffset(m, 2);
    expect(b.d).toBeGreaterThan(a.d);
    expect(b.d).toBeLessThan(m.speed / m.drag);
    expect(b.drop).toBeGreaterThan(a.drop);
    expect(sparkOffset(m, 0)).toEqual({ d: 0, drop: 0 });
  });
});
