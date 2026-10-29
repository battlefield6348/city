import { describe, expect, it } from 'vitest';

import { defaultStartRange, ymd } from './dates';

const today = new Date(2026, 9, 29, 7, 30); // 台北早上 7:30，UTC 還是前一天

describe('ymd', () => {
  it('用本地日期', () => {
    expect(ymd(today)).toBe('2026-10-29');
  });
});

describe('defaultStartRange', () => {
  it('沒有計畫日期就今天起 14 天', () => {
    expect(defaultStartRange({ start_date: null, end_date: null }, today)).toEqual(['2026-10-29', '2026-11-12']);
  });
  it('沿用原計畫長度、從今天開始', () => {
    expect(defaultStartRange({ start_date: '2026-11-02', end_date: '2026-11-09' }, today)).toEqual(['2026-10-29', '2026-11-05']);
  });
  it('計畫長度不合理（結束不晚於開始）就用 14 天', () => {
    expect(defaultStartRange({ start_date: '2026-11-09', end_date: '2026-11-09' }, today)).toEqual(['2026-10-29', '2026-11-12']);
  });
});
