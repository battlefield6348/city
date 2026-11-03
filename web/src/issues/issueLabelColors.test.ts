import { describe, expect, it } from 'vitest';
import { NEEDS_CONFIRM } from '@/sprints/filter';
import { labelColor } from './issueLabelColors';

describe('labelColor', () => {
  it('同名標籤固定同色', () => {
    expect(labelColor('docs')).toBe(labelColor('docs'));
  });
  it('一般標籤不會用警示色，只有待確認用 warning', () => {
    for (const name of ['docs', 'bug', 'ui', '前端', '後端', 'a', 'b', 'c', 'd', 'e', 'f', 'g']) {
      expect(['warning', 'error']).not.toContain(labelColor(name));
    }
    expect(labelColor(NEEDS_CONFIRM)).toBe('warning');
  });
});
