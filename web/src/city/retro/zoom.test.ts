import { describe, expect, it } from 'vitest';
import { DEFAULT_RETRO } from './camera';
import { loadZoom, ORBIT_ZOOM_RANGE, orbitZoomStep, saveZoom, zoomStep, ZOOM_RANGE } from './zoom';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('zoomStep', () => {
  it('往後滾拉遠、往前滾拉近，一格 1.15 倍', () => {
    expect(zoomStep(18, 1)).toBeCloseTo(20.7);
    expect(zoomStep(18, -1)).toBeCloseTo(15.65);
  });

  it('夾在範圍裡', () => {
    expect(zoomStep(ZOOM_RANGE[1], 1)).toBe(ZOOM_RANGE[1]);
    expect(zoomStep(ZOOM_RANGE[0], -1)).toBe(ZOOM_RANGE[0]);
  });
});

describe('orbitZoomStep（俯瞰）', () => {
  it('範圍比走路大', () => {
    expect(orbitZoomStep(60, 1)).toBeCloseTo(69);
    expect(orbitZoomStep(ORBIT_ZOOM_RANGE[1], 1)).toBe(ORBIT_ZOOM_RANGE[1]);
    expect(orbitZoomStep(ORBIT_ZOOM_RANGE[0], -1)).toBe(ORBIT_ZOOM_RANGE[0]);
  });
});

describe('loadZoom／saveZoom', () => {
  it('沒存過是預設畫面高', () => expect(loadZoom(memory())).toBe(DEFAULT_RETRO.height));

  it('存了讀回來', () => {
    const s = memory();
    saveZoom(24, s);
    expect(loadZoom(s)).toBe(24);
  });

  it('超出範圍或亂寫的當沒存過', () => {
    const s = memory();
    s.setItem('iini.city.retroZoom', '999');
    expect(loadZoom(s)).toBe(DEFAULT_RETRO.height);
    s.setItem('iini.city.retroZoom', 'abc');
    expect(loadZoom(s)).toBe(DEFAULT_RETRO.height);
  });

  it('讀寫丟例外不炸', () => {
    const bad = { getItem: (): string | null => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(loadZoom(bad)).toBe(DEFAULT_RETRO.height);
    expect(() => saveZoom(20, bad)).not.toThrow();
  });
});
