import { describe, expect, it } from 'vitest';
import { onlySeason, weatherAt } from './season';
import { ALL_SCENARIOS, RETRO_SCENARIOS, minuteForWeather, parseScenarios, percentile, spread, summarize, type FrameSample } from './bench';

describe('parseScenarios', () => {
  it('空的或 all 是全部情境', () => {
    expect(parseScenarios('')).toEqual(ALL_SCENARIOS);
    expect(parseScenarios('all')).toEqual(ALL_SCENARIOS);
    expect(ALL_SCENARIOS).toHaveLength(6);
  });

  it('retro 是測試街區的五種畫面', () => {
    expect(parseScenarios('retro')).toEqual(RETRO_SCENARIOS);
    expect(RETRO_SCENARIOS.map((s) => s.view)).toEqual(['3d', '2d', 'shear', 'a', 'b']);
    expect(RETRO_SCENARIOS.every((s) => s.place === 'block')).toBe(true);
    expect(ALL_SCENARIOS.every((s) => s.view === '3d' || s.view === '2d')).toBe(true);
  });

  it('逗號分開的模式-地點', () => {
    expect(parseScenarios('3d-center, 2d-home, shear-center')).toEqual([
      { view: '3d', place: 'center' },
      { view: '2d', place: 'home' },
      { view: 'shear', place: 'center' }
    ]);
  });

  it('有一個看不懂就整個不收', () => {
    expect(parseScenarios('3d-center,4d-home')).toBeNull();
    expect(parseScenarios('3d')).toBeNull();
    expect(parseScenarios('tilt-orbit')).toBeNull();
    expect(parseScenarios('a-orbit')).toBeNull();
  });
});

describe('統計', () => {
  it('百分位數用最近排名法', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(v, 50)).toBe(50);
    expect(percentile(v, 95)).toBe(95);
    expect(percentile([], 50)).toBe(0);
    expect(percentile([7], 95)).toBe(7);
  });

  it('spread 不受輸入順序影響', () => {
    expect(spread([3, 1, 2, 10])).toEqual({ mean: 4, p50: 2, p95: 10, max: 10 });
  });

  it('FPS 照每格間隔總和算', () => {
    const s: FrameSample = { frameMs: 20, simMs: 5, renderMs: 10, calls: 100, triangles: 5000 };
    const r = summarize({ view: '3d', place: 'center' }, [s, s, s, s], { switchMs: 0, walked: null, geometries: 1, textures: 1, programs: 1, heapMB: null });
    expect(r.fps).toBe(50);
    expect(r.frames).toBe(4);
    expect(r.calls.p95).toBe(100);
  });

  it('沒有樣本時 FPS 是 0', () => {
    expect(summarize({ view: '2d', place: 'orbit' }, [], { switchMs: 0, walked: null, geometries: 0, textures: 0, programs: 0, heapMB: null }).fps).toBe(0);
  });
});

describe('minuteForWeather', () => {
  it('找到的分鐘照共用天氣公式真的是那種天氣', () => {
    const rain = minuteForWeather('spring', 'rain', 720);
    expect(rain).not.toBeNull();
    expect(weatherAt(onlySeason('spring'), 0, rain!).rain).toBeGreaterThanOrEqual(0.5);
    const snow = minuteForWeather('winter', 'snow', 720);
    expect(weatherAt(onlySeason('winter'), 0, snow!).snow).toBeGreaterThanOrEqual(0.5);
  });

  it('夏天不下雨，晴天就是指定的那分鐘', () => {
    expect(minuteForWeather('summer', 'clear', 720)).toBe(720);
    expect(minuteForWeather('summer', 'rain', 720)).toBeNull();
  });
});
