import { describe, expect, it } from 'vitest';
import { leftEditor } from './blurSave';

// 測試環境沒有 DOM：用 contains 判斷的假元素
const box = { contains: (n: unknown) => n === inside } as unknown as HTMLElement;
const inside = {} as Node;
const outside = {} as Node;
const ev = (relatedTarget: Node | null) => ({ currentTarget: box, relatedTarget }) as unknown as FocusEvent;

describe('leftEditor', () => {
  it('焦點移到編輯區外面或沒有新焦點（點空白處）算離開', () => {
    expect(leftEditor(ev(outside), true)).toBe(true);
    expect(leftEditor(ev(null), true)).toBe(true);
  });
  it('移到編輯區裡的按鈕、或整個視窗失焦不算', () => {
    expect(leftEditor(ev(inside), true)).toBe(false);
    expect(leftEditor(ev(null), false)).toBe(false);
  });
});
