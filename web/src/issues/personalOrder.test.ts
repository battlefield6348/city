import { describe, expect, it } from 'vitest';
import { compareField, moveBefore, parseOrderPrefs } from './personalOrder';
import type { IssueSummary } from '@/api/issues';
const issue = (key: string, points: number | null = null) => ({ key, story_points: points } as IssueSummary);
describe('personal sorting', () => {
  it('sorts issue numbers numerically and leaves unset points last in both directions', () => {
    expect(compareField(issue('IINI-2'), issue('IINI-10'), 'key', false, String)).toBeLessThan(0);
    for (const descending of [false, true]) expect(compareField(issue('a'), issue('b', 3), 'story_points', descending, String)).toBe(1);
  });
  it('uses priority rank and assignee names rather than ids', () => {
    const a = { ...issue('a'), priority: 'highest', assignee_id: 20 } as IssueSummary;
    const b = { ...issue('b'), priority: 'low', assignee_id: 1 } as IssueSummary;
    expect(compareField(a, b, 'priority', false, String)).toBeLessThan(0);
    expect(compareField(a, b, 'assignee_id', false, id => id === 20 ? 'Alice' : 'Zoe')).toBeLessThan(0);
  });
  it('moves a selected block before its target without changing the source array', () => {
    const keys = ['a', 'b', 'c', 'd'];
    expect(moveBefore(keys, ['d', 'b'], 'a')).toEqual(['b', 'd', 'a', 'c']);
    expect(keys).toEqual(['a', 'b', 'c', 'd']);
    expect(moveBefore(keys, ['b'], 'b')).toEqual(keys);
    expect(moveBefore(keys, ['b'], 'missing')).toEqual(keys);
  });
});

it('preserves saved column direction and legacy manual order, rejecting invalid fields', () => {
  expect(parseOrderPrefs({ keys: ['a', 'a'], field: 'priority', descending: true }, ['priority'])).toEqual({ keys: ['a'], field: 'priority', descending: true });
  expect(parseOrderPrefs({ keys: ['b'] }, ['key'])).toEqual({ keys: ['b'], field: '', descending: false });
  expect(parseOrderPrefs({ field: 'invalid', descending: 'true' }, ['key'])).toEqual({ keys: [], field: '', descending: false });
});
