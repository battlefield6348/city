import { describe, expect, it } from 'vitest';
import { NEEDS_CONFIRM } from '@/sprints/filter';
import { LABEL_PALETTE, autoLabelColor, isLabelColor, resolveLabelColor } from './issueLabelColors';

describe('標籤配色', () => {
  it('色票是 10 種，不含橘與紅（醒目只給待確認）', () => {
    expect(LABEL_PALETTE).toHaveLength(10);
    for (const bad of ['orange', 'red', 'warning', 'error']) expect(isLabelColor(bad)).toBe(false);
  });
  it('自動配色同名固定同色，而且一定是色票裡的顏色', () => {
    for (const name of ['docs', 'bug', 'ui', '前端', '後端', 'a', 'b', 'c', 'd', 'e']) {
      expect(autoLabelColor(name)).toBe(autoLabelColor(name));
      expect(isLabelColor(autoLabelColor(name))).toBe(true);
    }
  });
  it('自動配色會用到多種顏色，不是只有少數幾種', () => {
    const used = new Set(Array.from({ length: 200 }, (_, i) => autoLabelColor(`label-${i}`)));
    expect(used.size).toBe(10);
  });
  it('有人設過顏色就用設的，沒設才自動配色', () => {
    expect(resolveLabelColor('docs', { docs: 'pink' })).toBe('pink');
    expect(resolveLabelColor('docs', {})).toBe(autoLabelColor('docs'));
  });
  it('資料裡出現不認得的色票 id 時退回自動配色', () => {
    expect(resolveLabelColor('docs', { docs: 'orange' })).toBe(autoLabelColor('docs'));
  });
  it('待確認固定是醒目的 warning（不走色票），不能被設定覆蓋', () => {
    expect(resolveLabelColor(NEEDS_CONFIRM, {})).toBeNull();
    expect(resolveLabelColor(NEEDS_CONFIRM, { [NEEDS_CONFIRM]: 'blue' })).toBeNull();
  });
});
