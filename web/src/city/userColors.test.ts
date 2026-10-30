import { describe, expect, it } from 'vitest';
import { colorOf, USER_COLORS } from './userColors';

describe('colorOf（每個人的顏色，S35）', () => {
  it('自己選的優先；沒選過依帳號 id 從色盤輪流', () => {
    expect(colorOf({ id: 3, color: '#123456' })).toBe('#123456');
    expect(colorOf({ id: 3, color: null })).toBe(USER_COLORS[3]);
    expect(colorOf({ id: USER_COLORS.length + 1, color: null })).toBe(USER_COLORS[1]);
  });
});
