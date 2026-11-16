import { describe, expect, it } from 'vitest';
import { canEditSelf, creatableYears, currentYear, normalizeSelf, yearOptions } from './review';

describe('能新增的年份', () => {
  it('只有今年和明年', () => {
    expect(creatableYears(2026)).toEqual([2026, 2027]);
  });

  it('年度選單：已有的加上能新增的，新到舊、不重複', () => {
    expect(yearOptions([2024, 2026], 2026)).toEqual([2027, 2026, 2024]);
    expect(yearOptions([], 2026)).toEqual([2027, 2026]);
  });

  it('今年照台灣時間算：UTC 12/31 16:00 已經是台灣的隔年', () => {
    expect(currentYear(new Date('2026-12-31T16:00:00Z'))).toBe(2027);
    expect(currentYear(new Date('2026-12-31T15:59:00Z'))).toBe(2026);
  });
});

describe('能不能編輯', () => {
  it('還沒寫過：只有今年、明年能新增', () => {
    expect(canEditSelf(null, 2026, 2026)).toBe(true);
    expect(canEditSelf(null, 2027, 2026)).toBe(true);
    expect(canEditSelf(null, 2025, 2026)).toBe(false);
    expect(canEditSelf(null, 2028, 2026)).toBe(false);
  });

  it('已寫過：主管開始評核前都能改，不管哪一年', () => {
    expect(canEditSelf('draft', 2024, 2026)).toBe(true);
    expect(canEditSelf('submitted', 2025, 2026)).toBe(true);
    expect(canEditSelf('reviewing', 2026, 2026)).toBe(false);
    expect(canEditSelf('done', 2026, 2026)).toBe(false);
  });
});

describe('補齊自評欄位', () => {
  it('缺的欄位與評分項目補成空的', () => {
    const s = normalizeSelf({ title: '後端', ratings: { overall: { grade: 'M', evidence: '準時' } } as never }, 2026);
    expect(s.title).toBe('後端');
    expect(s.period).toBe('2026/01/01–2026/12/31');
    expect(s.ratings.overall).toEqual({ grade: 'M', evidence: '準時' });
    expect(s.ratings.results).toEqual({ grade: '', evidence: '' });
  });

  it('評核期間空字串時補回該年度', () => {
    expect(normalizeSelf({ period: '' }, 2026).period).toBe('2026/01/01–2026/12/31');
  });
});
