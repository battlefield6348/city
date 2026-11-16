import { describe, expect, it } from 'vitest';
import { DEFAULT_DAYLIGHT, MINUTES_PER_DAY, MIN_ELEVATION, SUN_DISTANCE, atmosphereAt, clockText, gameMinute, mixHex, nightAt, parseClock, skyBodiesAt, sunYaw } from './atmosphere';

const HEX = /^#[0-9a-f]{6}$/;

describe('gameMinute／clockText／parseClock', () => {
  it('現實 1 秒＝遊戲 1 分鐘，一天 1440 秒後回到原點', () => {
    expect(gameMinute(0)).toBe(0);
    expect(gameMinute(60_000)).toBe(60);
    expect(gameMinute(1440 * 1000)).toBe(0);
    expect(gameMinute(1500 * 1000)).toBe(60);
    expect(gameMinute(1000 * 1000 + 500)).toBeCloseTo(1000.5, 6);
  });

  it('負的時間也落在一天裡', () => {
    const m = gameMinute(-1000);
    expect(m).toBeGreaterThanOrEqual(0);
    expect(m).toBeLessThan(MINUTES_PER_DAY);
  });

  it('HH:MM 顯示與解析', () => {
    expect(clockText(0)).toBe('00:00');
    expect(clockText(21 * 60 + 5.9)).toBe('21:05');
    expect(clockText(1440)).toBe('00:00');
    expect(clockText(-1)).toBe('23:59');
    expect(parseClock('21:30')).toBe(1290);
    expect(parseClock(' 6:05 ')).toBe(365);
    for (const bad of ['', '24:00', '12:60', '1230', 'ab:cd', '12:5']) expect(parseClock(bad)).toBeNull();
  });
});

describe('nightAt', () => {
  it('白天 0、深夜 1', () => {
    for (const m of [420, 600, 720, 1050]) expect(nightAt(m)).toBe(0);
    for (const m of [0, 120, 330, 1140, 1380]) expect(nightAt(m)).toBe(1);
  });

  it('日出日落各 90 分鐘單調漸變、不跳', () => {
    let prev = nightAt(330);
    for (let m = 331; m <= 420; m++) {
      const n = nightAt(m);
      expect(n).toBeLessThanOrEqual(prev);
      expect(prev - n).toBeLessThan(0.05);
      prev = n;
    }
    prev = nightAt(1050);
    for (let m = 1051; m <= 1140; m++) {
      const n = nightAt(m);
      expect(n).toBeGreaterThanOrEqual(prev);
      expect(n - prev).toBeLessThan(0.05);
      prev = n;
    }
  });

  it('午夜前後接得起來（23:59 → 00:00 沒有跳）', () => {
    expect(nightAt(1439.9)).toBe(nightAt(0));
  });
});

describe('mixHex', () => {
  it('兩端與中間', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#102030', '#102030', 0.3)).toBe('#102030');
  });
});

describe('atmosphereAt', () => {
  it('正午是白天的值、午夜是夜晚的值', () => {
    const noon = atmosphereAt(720);
    expect(noon.night).toBe(0);
    expect(noon.sky).toBe('#dcEFF2'.toLowerCase());
    expect(noon.hemi.intensity).toBeCloseTo(1.1, 6);
    expect(noon.sun.intensity).toBeCloseTo(1.6, 6);
    const midnight = atmosphereAt(0);
    expect(midnight.night).toBe(1);
    expect(midnight.sky).toBe('#0d1524');
    expect(midnight.hemi.intensity).toBeCloseTo(0.85, 6);
    expect(midnight.sun.intensity).toBeCloseTo(0.65, 6);
  });

  it('每一分鐘的顏色都是合法的 #rrggbb、數字都是有限的', () => {
    for (let m = 0; m < MINUTES_PER_DAY; m += 7) {
      const a = atmosphereAt(m);
      for (const c of [a.sky, a.hemi.sky, a.hemi.ground, a.sun.color]) expect(c).toMatch(HEX);
      for (const v of [a.hemi.intensity, a.sun.intensity, a.sun.x, a.sun.y, a.sun.z]) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('光線強度隨夜色單調：越晚越暗', () => {
    let prev = atmosphereAt(1050).sun.intensity;
    for (let m = 1051; m <= 1140; m++) {
      const s = atmosphereAt(m).sun.intensity;
      expect(s).toBeLessThanOrEqual(prev + 1e-9);
      prev = s;
    }
  });

  it('太陽距離固定、仰角不低於下限（影子才不會拉出鏡頭範圍）', () => {
    for (let m = 0; m < MINUTES_PER_DAY; m += 5) {
      const { x, y, z } = atmosphereAt(m).sun;
      expect(Math.hypot(x, y, z)).toBeCloseTo(SUN_DISTANCE, 3);
      const elevation = (Math.asin(y / SUN_DISTANCE) * 180) / Math.PI;
      expect(elevation).toBeGreaterThanOrEqual(MIN_ELEVATION - 1e-6);
    }
  });

  it('太陽的位置連續移動：相鄰兩分鐘不會跳（影子不會閃）', () => {
    let prev = atmosphereAt(0).sun;
    for (let m = 1; m <= MINUTES_PER_DAY; m++) {
      const s = atmosphereAt(m % MINUTES_PER_DAY).sun;
      expect(Math.hypot(s.x - prev.x, s.y - prev.y, s.z - prev.z)).toBeLessThan(8);
      prev = s;
    }
  });

  it('午夜前後接得起來', () => {
    const a = atmosphereAt(1439.99);
    const b = atmosphereAt(0);
    expect(a.sky).toBe(b.sky);
    expect(a.sun.intensity).toBeCloseTo(b.sun.intensity, 6);
  });

  it('黃昏天空偏橘（比單純在白天與夜晚之間插值更紅）', () => {
    const dusk = atmosphereAt(1095); // 夜色約 0.5
    const r = parseInt(dusk.sky.slice(1, 3), 16);
    const b = parseInt(dusk.sky.slice(5, 7), 16);
    expect(r).toBeGreaterThan(b);
  });
});

const azimuth = (v: { x: number; z: number }) => (Math.atan2(v.x, v.z) * 180) / Math.PI;
const elevation = (v: { x: number; y: number; z: number }) => (Math.atan2(v.y, Math.hypot(v.x, v.z)) * 180) / Math.PI;
const angleDiff = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

describe('日落方向（S138：日落落在海那一邊）', () => {
  it('不給方向：日落在 +x（方位 80°）、日出在 −80°，跟原本一樣', () => {
    expect(sunYaw()).toBe(0);
    expect(sunYaw(null)).toBe(0);
    expect(angleDiff(azimuth(atmosphereAt(1080).sun), 80)).toBeLessThan(1e-6);
    expect(angleDiff(azimuth(atmosphereAt(360).sun), -80)).toBeLessThan(1e-6);
  });

  for (const out of [{ x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }, { x: 1, z: 0 }, { x: 0.6, z: -0.8 }]) {
    it(`給方向 (${out.x}, ${out.z})：日落在那個方位，日出、月亮跟著轉`, () => {
      const want = azimuth(out);
      const env = { sunsetToward: out };
      // 投影子的光源與看得到的太陽都在海那邊落下
      expect(angleDiff(azimuth(atmosphereAt(1080, env).sun), want)).toBeLessThan(1e-6);
      expect(angleDiff(azimuth(atmosphereAt(1080, env).bodies.sun), want)).toBeLessThan(1e-6);
      // 日出在日落轉 160° 的地方（跟原本 −80° 對 +80° 一樣），月亮從日落那點升起
      expect(angleDiff(azimuth(atmosphereAt(360, env).sun), want - 160)).toBeLessThan(1e-6);
      expect(angleDiff(azimuth(atmosphereAt(1080, env).bodies.moon), want)).toBeLessThan(1e-6);
      // 整條軌跡只是繞 y 軸轉：仰角不變
      for (const m of [300, 480, 720, 1000, 1200]) {
        expect(atmosphereAt(m, env).sun.y).toBeCloseTo(atmosphereAt(m).sun.y, 6);
        expect(atmosphereAt(m, env).bodies.sun.y).toBeCloseTo(atmosphereAt(m).bodies.sun.y, 9);
      }
    });
  }

  it('方向不必是單位向量；零向量當沒給', () => {
    expect(sunYaw({ x: 0, z: 5 })).toBeCloseTo(sunYaw({ x: 0, z: 1 }), 9);
    expect(sunYaw({ x: 0, z: 0 })).toBe(0);
  });
});

describe('skyBodiesAt（看得到的太陽、月亮，真的仰角）', () => {
  it('日出日落在地平線、正午最高、夜裡太陽在地平線下、白天月亮在地平線下', () => {
    const d = DEFAULT_DAYLIGHT;
    expect(elevation(skyBodiesAt(d.sunrise).sun)).toBeCloseTo(0, 6);
    expect(elevation(skyBodiesAt(d.sunset).sun)).toBeCloseTo(0, 6);
    expect(elevation(skyBodiesAt(720).sun)).toBeCloseTo(d.peak, 6);
    // 黃昏 17:40 的太陽很低（比投影子光源的 MIN_ELEVATION 低很多）
    expect(elevation(skyBodiesAt(1060).sun)).toBeLessThan(MIN_ELEVATION / 2);
    for (const m of [0, 120, 300, 1140, 1380]) expect(skyBodiesAt(m).sun.y).toBeLessThan(0);
    for (const m of [0, 120, 300, 1140, 1380]) expect(skyBodiesAt(m).moon.y).toBeGreaterThan(0);
    for (const m of [420, 720, 1000]) expect(skyBodiesAt(m).moon.y).toBeLessThan(0);
  });

  it('看得到的太陽跟光源同一個方位（反光、天體、影子同一邊）', () => {
    const env = { sunsetToward: { x: 0.3, z: -1 } };
    for (const m of [420, 600, 720, 900, 1050]) {
      const a = atmosphereAt(m, env);
      expect(angleDiff(azimuth(a.bodies.sun), azimuth(a.sun))).toBeLessThan(1e-6);
    }
  });

  it('連續：相鄰兩分鐘不會跳（四季的日照也一樣）', () => {
    for (const d of [DEFAULT_DAYLIGHT, { sunrise: 420, sunset: 1000, peak: 40 }, { sunrise: 300, sunset: 1170, peak: 80 }]) {
      let prev = skyBodiesAt(0, d, 33);
      for (let m = 1; m <= MINUTES_PER_DAY; m++) {
        const b = skyBodiesAt(m % MINUTES_PER_DAY, d, 33);
        // 在地平線下很深的地方（看不到、反光也沒了）方位會換到另一頭，那裡不算
        for (const k of ['sun', 'moon'] as const) if (b[k].y > -0.5 || prev[k].y > -0.5) expect(Math.hypot(b[k].x - prev[k].x, b[k].y - prev[k].y, b[k].z - prev[k].z)).toBeLessThan(0.05);
        prev = b;
      }
    }
  });
});
