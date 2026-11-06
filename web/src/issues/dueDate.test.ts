import { describe, expect, it } from 'vitest';

import { isOverdue, localToday } from './dueDate';

describe('isOverdue', () => {
  const today = '2026-11-06';
  it('早於今天、還沒完成才算過期；當天、沒填、已完成都不算', () => {
    expect(isOverdue({ due_date: '2026-11-05', status: 'in_review' }, today)).toBe(true);
    expect(isOverdue({ due_date: '2026-11-06', status: 'todo' }, today)).toBe(false);
    expect(isOverdue({ due_date: null, status: 'todo' }, today)).toBe(false);
    expect(isOverdue({ due_date: '2026-10-29', status: 'done' }, today)).toBe(false);
  });
  it('今天用本機日期、補零', () => {
    expect(localToday(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
