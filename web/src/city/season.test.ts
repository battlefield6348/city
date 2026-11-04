import { describe, expect, it } from 'vitest';
import { atmosphereAt, nightAt } from './atmosphere';
import { BLEND_DAYS, NO_WEATHER, SEASONS, dominantSeason, onlySeason, parseSeason, seasonColor, seasonEnv, seasonWeights, weatherAt } from './season';

const sum = (w: Record<string, number>) => Object.values(w).reduce((a, b) => a + b, 0);
const at = (m: number, d: number) => new Date(2026, m - 1, d, 12);

describe('seasonWeights（照真實日期）', () => {
  it('平常只有一季：台灣的春 3–5、夏 6–8、秋 9–11、冬 12–2', () => {
    expect(dominantSeason(seasonWeights(at(4, 15)))).toBe('spring');
    expect(dominantSeason(seasonWeights(at(7, 15)))).toBe('summer');
    expect(dominantSeason(seasonWeights(at(10, 15)))).toBe('autumn');
    expect(dominantSeason(seasonWeights(at(1, 15)))).toBe('winter');
    expect(dominantSeason(seasonWeights(at(12, 25)))).toBe('winter');
    expect(seasonWeights(at(4, 15)).spring).toBe(1);
    expect(seasonWeights(at(11, 4)).autumn).toBe(1); // 今天（2026-11-04）是秋天
  });

  it('閏年（2028）交界也對：6/1 0 點各一半、2/29 還是冬天', () => {
    const jun1 = seasonWeights(new Date(2028, 5, 1, 0));
    expect(jun1.summer).toBeCloseTo(0.5, 1);
    expect(jun1.spring).toBeCloseTo(0.5, 1);
    expect(dominantSeason(seasonWeights(new Date(2028, 1, 29, 12)))).toBe('winter');
    const mar1 = seasonWeights(new Date(2028, 2, 1, 0));
    expect(mar1.spring).toBeCloseTo(0.5, 1);
  });

  it('權重總和永遠是 1，一年每天都是', () => {
    for (let d = 0; d < 365; d++) {
      const w = seasonWeights(new Date(2026, 0, 1 + d, 12));
      expect(sum(w)).toBeCloseTo(1, 9);
      for (const s of SEASONS) expect(w[s]).toBeGreaterThanOrEqual(0);
    }
  });

  it('交界前後各 BLEND_DAYS 天互相漸變：交界當天各一半、之前偏前一季、之後偏後一季', () => {
    const dec1 = seasonWeights(new Date(2026, 11, 1, 0)); // 12/1 00:00，冬天的起點（一年的第 334 天）
    expect(dec1.winter).toBeCloseTo(0.5, 1);
    expect(dec1.autumn).toBeCloseTo(0.5, 1);
    expect(seasonWeights(new Date(2026, 10, 25, 12)).autumn).toBeGreaterThan(0.6);
    expect(seasonWeights(new Date(2026, 11, 8, 12)).winter).toBeGreaterThan(0.6);
    expect(seasonWeights(new Date(2026, 10, 15, 12)).autumn).toBe(1);
    expect(BLEND_DAYS).toBe(10);
  });

  it('一天一天看，權重連續變化（沒有突然跳）', () => {
    let prev = seasonWeights(new Date(2026, 0, 1, 12));
    for (let d = 1; d < 366; d++) {
      const w = seasonWeights(new Date(2026, 0, 1 + d, 12));
      for (const s of SEASONS) expect(Math.abs(w[s] - prev[s])).toBeLessThan(0.11);
      prev = w;
    }
  });
});

describe('parseSeason／onlySeason', () => {
  it('認英文名與春夏秋冬，其他是 null', () => {
    expect(parseSeason('winter')).toBe('winter');
    expect(parseSeason(' Autumn ')).toBe('autumn');
    expect(parseSeason('春')).toBe('spring');
    for (const bad of ['', 'fall', 'summ', '123']) expect(parseSeason(bad)).toBeNull();
  });

});

describe('seasonColor', () => {
  const GRASS = '#86a95f';
  const lum = (hex: string) => 0.3 * parseInt(hex.slice(1, 3), 16) + 0.59 * parseInt(hex.slice(3, 5), 16) + 0.11 * parseInt(hex.slice(5, 7), 16);
  const rgb = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)] as const;

  it('冬天草地變白（比原本亮很多），秋天草地偏黃褐，夏天比春天深', () => {
    const w = seasonColor(GRASS, 'grass', onlySeason('winter'));
    expect(lum(w)).toBeGreaterThan(lum(GRASS) + 40);
    const a = rgb(seasonColor(GRASS, 'grass', onlySeason('autumn')));
    expect(a[0]).toBeGreaterThan(rgb(GRASS)[0]);
    expect(lum(seasonColor(GRASS, 'grass', onlySeason('summer')))).toBeLessThan(lum(seasonColor(GRASS, 'grass', onlySeason('spring'))));
  });

  it('樹葉秋天變橘紅黃（依 variant）、針葉樹秋天不變、冬天都沾雪', () => {
    const LEAF = '#4d8749';
    const a0 = seasonColor(LEAF, 'leaf', onlySeason('autumn'), 0);
    const a1 = seasonColor(LEAF, 'leaf', onlySeason('autumn'), 1);
    const a2 = seasonColor(LEAF, 'leaf', onlySeason('autumn'), 2);
    expect(new Set([a0, a1, a2]).size).toBe(3);
    for (const c of [a0, a1, a2]) expect(rgb(c)[0]).toBeGreaterThan(rgb(c)[2]); // 偏暖：紅多於藍
    expect(seasonColor('#2f6b3a', 'conifer', onlySeason('autumn'))).toBe('#2f6b3a');
    expect(lum(seasonColor('#2f6b3a', 'conifer', onlySeason('winter')))).toBeGreaterThan(lum('#2f6b3a'));
    expect(seasonColor(LEAF, 'leaf', onlySeason('summer'))).toBe(LEAF);
  });

  it('沙漠、石子路只有冬天會積一點雪', () => {
    expect(seasonColor('#e2c98f', 'ground', onlySeason('summer'))).toBe('#e2c98f');
    expect(lum(seasonColor('#e2c98f', 'ground', onlySeason('winter')))).toBeGreaterThan(lum('#e2c98f'));
  });

  it('兩季各一半的顏色在兩者之間；回傳一律是合法 #rrggbb', () => {
    const half = seasonColor(GRASS, 'grass', { spring: 0, summer: 0, autumn: 0.5, winter: 0.5 });
    expect(half).toMatch(/^#[0-9a-f]{6}$/);
    const a = lum(seasonColor(GRASS, 'grass', onlySeason('autumn')));
    const w = lum(seasonColor(GRASS, 'grass', onlySeason('winter')));
    expect(lum(half)).toBeGreaterThan(Math.min(a, w) - 1);
    expect(lum(half)).toBeLessThan(Math.max(a, w) + 1);
  });
});

describe('seasonEnv（日照、太陽高度、天空）', () => {
  it('冬天日短、太陽低；夏天日長、太陽高', () => {
    const w = seasonEnv(onlySeason('winter')).daylight;
    const s = seasonEnv(onlySeason('summer')).daylight;
    expect(s.sunset - s.sunrise).toBeGreaterThan(w.sunset - w.sunrise + 120);
    expect(s.peak).toBeGreaterThan(w.peak + 20);
    expect(seasonEnv(onlySeason('winter')).lightScale).toBeLessThan(seasonEnv(onlySeason('summer')).lightScale);
  });

  it('日出日落照季節移動：冬天 17:30 已經在天黑中，夏天還是白天', () => {
    const winter = seasonEnv(onlySeason('winter')).daylight;
    const summer = seasonEnv(onlySeason('summer')).daylight;
    expect(nightAt(17.5 * 60, winter)).toBeGreaterThan(0.3);
    expect(nightAt(17.5 * 60, summer)).toBe(0);
  });

  it('兩季混合時日照在兩者之間', () => {
    const half = seasonEnv({ spring: 0, summer: 0.5, autumn: 0.5, winter: 0 }).daylight;
    const a = seasonEnv(onlySeason('summer')).daylight;
    const b = seasonEnv(onlySeason('autumn')).daylight;
    expect(half.sunrise).toBeCloseTo((a.sunrise + b.sunrise) / 2, 6);
  });
});

describe('atmosphereAt 的季節與天氣參數', () => {
  it('不給參數就跟原本一樣（沒有季節）', () => {
    expect(atmosphereAt(720).sun.intensity).toBeCloseTo(1.6, 6);
    expect(atmosphereAt(720, {}).sky).toBe('#dcEFF2'.toLowerCase());
  });

  it('陰天（下雨下雪）：天空偏灰、陽光變弱；夜裡影響小', () => {
    const clear = atmosphereAt(720);
    const rainy = atmosphereAt(720, { overcast: 1 });
    expect(rainy.sun.intensity).toBeLessThan(clear.sun.intensity);
    expect(rainy.sky).not.toBe(clear.sky);
    const nightClear = atmosphereAt(0);
    const nightRainy = atmosphereAt(0, { overcast: 1 });
    const d = (a: string, b: string) => Math.abs(parseInt(a.slice(1, 3), 16) - parseInt(b.slice(1, 3), 16));
    expect(d(nightClear.sky, nightRainy.sky)).toBeLessThan(d(clear.sky, rainy.sky));
  });

  it('光源的位置隨季節：冬天正午太陽比夏天低', () => {
    const w = atmosphereAt(720, { daylight: seasonEnv(onlySeason('winter')).daylight }).sun.y;
    const s = atmosphereAt(720, { daylight: seasonEnv(onlySeason('summer')).daylight }).sun.y;
    expect(s).toBeGreaterThan(w + 20);
  });

  it('各季節一天裡光源連續移動、仰角不低於下限', () => {
    for (const season of SEASONS) {
      const daylight = seasonEnv(onlySeason(season)).daylight;
      let prev = atmosphereAt(0, { daylight }).sun;
      for (let m = 1; m <= 1440; m++) {
        const s = atmosphereAt(m % 1440, { daylight }).sun;
        expect(Math.hypot(s.x - prev.x, s.y - prev.y, s.z - prev.z)).toBeLessThan(9);
        expect(Math.asin(s.y / 133) * (180 / Math.PI)).toBeGreaterThanOrEqual(21.9);
        prev = s;
      }
    }
  });
});

describe('weatherAt', () => {
  it('同一天同一時間永遠同樣的天氣（所有人看到一樣的，不用同步）', () => {
    const w = onlySeason('winter');
    expect(weatherAt(w, 1234, 500)).toEqual(weatherAt(w, 1234, 500));
  });

  it('夏天晴；冬天一直下雪（強弱會變）；秋天落葉；春天會下雨', () => {
    expect(weatherAt(onlySeason('summer'), 10, 600)).toEqual(NO_WEATHER);
    let rainSpring = 0;
    for (let day = 0; day < 50; day++) {
      for (const minute of [60, 400, 800, 1200]) {
        const winter = weatherAt(onlySeason('winter'), day, minute);
        expect(winter.snow).toBeGreaterThanOrEqual(0.35);
        expect(winter.rain).toBe(0);
        const autumn = weatherAt(onlySeason('autumn'), day, minute);
        expect(autumn.leaves).toBeGreaterThan(0.4);
        expect(autumn.snow).toBe(0);
        if (weatherAt(onlySeason('spring'), day, minute).rain > 0.2) rainSpring++;
      }
    }
    expect(rainSpring).toBeGreaterThan(10);
    expect(rainSpring).toBeLessThan(150); // 不是一直在下
  });

  it('強度在 0～1、跨時段與跨天都連續', () => {
    for (const season of SEASONS) {
      let prev = weatherAt(onlySeason(season), 5, 0);
      for (let m = 1; m <= 3 * 1440; m += 5) {
        const day = 5 + Math.floor(m / 1440);
        const cur = weatherAt(onlySeason(season), day, m % 1440);
        for (const k of ['rain', 'snow', 'leaves'] as const) {
          expect(cur[k]).toBeGreaterThanOrEqual(0);
          expect(cur[k]).toBeLessThanOrEqual(1);
          expect(Math.abs(cur[k] - prev[k])).toBeLessThan(0.1);
        }
        prev = cur;
      }
    }
  });

  it('交界時兩種天氣依權重混合', () => {
    const w = weatherAt({ spring: 0, summer: 0, autumn: 0.5, winter: 0.5 }, 3, 300);
    expect(w.snow).toBeGreaterThan(0);
    expect(w.leaves).toBeGreaterThan(0);
  });
});
