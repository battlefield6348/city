import { describe, it, expect } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { assigneeWork, withParents } from './assigneeWork';
const issue = (key: string, assignee_id: number | null, story_points: number | null, parent_key: string | null = null) => ({ key, assignee_id, story_points, parent_key }) as IssueSummary;
describe('personal points allocation', () => {
 it('counts child owners instead of the parent without double counting', () => {
  const parent = issue('P', 1, 8), standalone = issue('S', 1, 2);
  const children = [issue('C1', 2, 3, 'P'), issue('C2', 3, 5, 'P')];
  expect(assigneeWork([parent, standalone], children)).toEqual({ items: [...children, standalone], mismatches: [] });
 });
 it('flags missing estimates and mismatches without assigning the difference', () => {
  const children = [issue('C1', null, 0, 'P'), issue('C2', 2, null, 'P')];
  expect(assigneeWork([issue('P', 1, 8)], children)).toEqual({ items: children, mismatches: ['P'] });
 });
});
describe('withParents', () => {
 it('puts each story above its owner subtasks with that owner subtotal', () => {
  const parent = issue('P', 1, 8), standalone = issue('S', 1, 2);
  const c1 = issue('C1', 2, 3, 'P'), c2 = issue('C2', 2, 1.5, 'P');
  expect(withParents([c1, c2, standalone], [parent, standalone])).toEqual([
   { issue: parent, mine: { count: 2, points: 4.5 } }, { issue: c1 }, { issue: c2 }, { issue: standalone }
  ]);
 });
});
