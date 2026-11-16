import { describe, expect, it } from 'vitest';
import { LOADING_TIPS, tipOrder } from './loadingTips';

describe('loading tips', () => {
  it('每則剛好出現一次', () => {
    for (let k = 0; k < 50; k++) expect([...tipOrder(9, null)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('第一則不會跟上次一樣', () => {
    for (let last = 0; last < 9; last++) for (let k = 0; k < 50; k++) expect(tipOrder(9, last)[0]).not.toBe(last);
  });
  it('順序每次不同（洗牌，不是固定輪流）', () => {
    const seen = new Set(Array.from({ length: 30 }, () => tipOrder(9, null).join(',')));
    expect(seen.size).toBeGreaterThan(20);
  });
  it('只有一則時照樣回那一則', () => {
    expect(tipOrder(1, 0)).toEqual([0]);
  });
  it('有咖啡廳、沙灘看海那則，山腳車款那則拿掉了', () => {
    expect(LOADING_TIPS.some((t) => t.text.includes('咖啡廳') && t.text.includes('沙灘'))).toBe(true);
    expect(LOADING_TIPS.some((t) => (t.title as string) === '有些默契，山路上才知道')).toBe(false);
  });
});
