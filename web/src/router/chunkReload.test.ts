import { describe, expect, it } from 'vitest';
import { RELOAD_GAP_MS, isChunkLoadError, shouldReload } from './chunkReload';

describe('isChunkLoadError', () => {
  it('認得各瀏覽器動態載入失敗的訊息', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/BoardView-abc.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module: https://x/a.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/x.css'))).toBe(true);
  });

  it('其他錯誤不算（不能因為任何導覽錯誤就整頁重新載入）', () => {
    expect(isChunkLoadError(new Error('Network Error'))).toBe(false);
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError({ message: 'Failed to fetch dynamically imported module' })).toBe(false);
  });
});

describe('shouldReload', () => {
  it('第一次、或值壞掉：重新載入', () => {
    expect(shouldReload(1000, null)).toBe(true);
    expect(shouldReload(1000, Number.NaN)).toBe(true);
  });

  it('隔得夠久才再來一次，剛剛才重新載入過就不再來', () => {
    expect(shouldReload(50_000, 50_000 - RELOAD_GAP_MS)).toBe(true);
    expect(shouldReload(50_000, 50_000 - RELOAD_GAP_MS + 1)).toBe(false);
    expect(shouldReload(50_000, 49_000)).toBe(false);
  });

  it('時鐘倒退（上次的時間在未來）：當作可以', () => {
    expect(shouldReload(1000, 5000)).toBe(true);
  });
});
