import { describe, expect, it } from 'vitest';
import { visibleSelection } from './selection';

const sections = [
  { id: 1 as number | 'backlog', shown: [{ key: 'A-1' }, { key: 'A-2' }] },
  { id: 'backlog' as number | 'backlog', shown: [{ key: 'B-1' }] }
];

describe('visibleSelection', () => {
  it('沒收合時全部勾選的都算', () => {
    expect([...visibleSelection(new Set(['A-1', 'B-1']), sections, new Set())].sort()).toEqual(['A-1', 'B-1']);
  });
  it('收合的區塊裡勾選的不算，展開後又回來', () => {
    const selected = new Set(['A-1', 'A-2', 'B-1']);
    expect([...visibleSelection(selected, sections, new Set([1]))]).toEqual(['B-1']);
    expect(visibleSelection(selected, sections, new Set()).size).toBe(3);
  });
  it('被篩選隱藏的（不在 shown 裡）不算', () => {
    const filtered = [{ id: 1 as number | 'backlog', shown: [{ key: 'A-2' }] }, sections[1]!];
    expect([...visibleSelection(new Set(['A-1', 'A-2']), filtered, new Set())]).toEqual(['A-2']);
  });
  it('已經不在任何區塊的單號（被刪、已完成）不算', () => {
    expect(visibleSelection(new Set(['Z-9']), sections, new Set()).size).toBe(0);
  });
});
