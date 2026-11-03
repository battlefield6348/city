import { describe, expect, it } from 'vitest';
import { NEEDS_CONFIRM } from '@/sprints/filter';
import { DEFAULT_LABEL_COLOR, LABEL_PALETTE, isLabelColor, resolveLabelColor } from './issueLabelColors';

describe('標籤配色', () => {
  it('色票是 10 種，不含橘與紅（醒目只給待確認）', () => {
    expect(LABEL_PALETTE).toHaveLength(10);
    for (const bad of ['orange', 'red', 'warning', 'error']) expect(isLabelColor(bad)).toBe(false);
  });
  it('沒設過顏色的標籤一律是預設灰色，不依名稱變色', () => {
    expect(DEFAULT_LABEL_COLOR).toBe('gray');
    for (const name of ['docs', 'bug', 'ui', '前端', '後端', 'a', 'b']) {
      expect(resolveLabelColor(name, {})).toBe('gray');
    }
  });
  it('有人設過顏色就用設的', () => {
    expect(resolveLabelColor('docs', { docs: 'pink' })).toBe('pink');
    expect(resolveLabelColor('前端', { docs: 'pink' })).toBe('gray');
  });
  it('資料裡出現不認得的色票 id 時退回預設灰色', () => {
    expect(resolveLabelColor('docs', { docs: 'orange' })).toBe('gray');
  });
  it('待確認固定是醒目的 warning（不走色票），不能被設定覆蓋', () => {
    expect(resolveLabelColor(NEEDS_CONFIRM, {})).toBeNull();
    expect(resolveLabelColor(NEEDS_CONFIRM, { [NEEDS_CONFIRM]: 'blue' })).toBeNull();
  });
});
