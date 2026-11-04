import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFilterPrefs } from './useFilterPrefs';

const parse = (raw: unknown) => ({ q: typeof (raw as { q?: unknown } | null)?.q === 'string' ? (raw as { q: string }).q : '', n: [] as number[] });

let store: Record<string, string>;
beforeEach(() => {
  store = {};
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = v; }
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('useFilterPrefs', () => {
  it('沒存過用 parse 的預設值', () => {
    expect(useFilterPrefs('issues', () => 1, parse)).toEqual({ q: '', n: [] });
  });
  it('改了篩選會依帳號存起來，下次進來恢復', async () => {
    const f = useFilterPrefs('issues', () => 7, parse);
    f.q = '登入';
    await nextTick();
    expect(JSON.parse(store['iini.issues.filters.7']!)).toEqual({ q: '登入', n: [] });
    expect(useFilterPrefs('issues', () => 7, parse).q).toBe('登入');
    expect(useFilterPrefs('issues', () => 8, parse).q).toBe('');
    expect(useFilterPrefs('backlog', () => 7, parse).q).toBe('');
  });
  it('沒登入用 anonymous', async () => {
    const f = useFilterPrefs('backlog', () => undefined, parse);
    f.q = 'x';
    await nextTick();
    expect(Object.keys(store)).toEqual(['iini.backlog.filters.anonymous']);
  });
  it('存的值壞掉不丟例外、用預設', () => {
    store['iini.issues.filters.1'] = '{壞掉';
    expect(useFilterPrefs('issues', () => 1, parse).q).toBe('');
  });
  it('localStorage 存取失敗也不影響篩選', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    const f = useFilterPrefs('issues', () => 1, parse);
    f.q = 'a';
    await nextTick();
    expect(f.q).toBe('a');
  });
});
