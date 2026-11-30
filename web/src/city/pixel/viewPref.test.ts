import { describe, expect, it } from 'vitest';
import { loadView, saveView } from './viewPref';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('viewPref', () => {
  it('沒存過是 3d', () => expect(loadView(memory())).toBe('3d'));
  it('存了 2d 讀回 2d', () => {
    const s = memory();
    saveView('2d', s);
    expect(loadView(s)).toBe('2d');
  });
  it('存了 retro 讀回 retro（S213；RETRO 沒開時由 CityView 退回 3d）', () => {
    const s = memory();
    saveView('retro', s);
    expect(loadView(s)).toBe('retro');
  });
  it('亂七八糟的值當 3d', () => {
    const s = memory();
    s.setItem('iini.city.view', 'x');
    expect(loadView(s)).toBe('3d');
  });
  it('讀寫丟例外（無痕、被擋）不炸', () => {
    const bad = {
      getItem: (): string | null => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      }
    };
    expect(loadView(bad)).toBe('3d');
    expect(() => saveView('2d', bad)).not.toThrow();
  });
});
