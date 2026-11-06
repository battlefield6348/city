import { describe, it, expect } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { assigneeWork, ownedWithoutWork, withParents } from './assigneeWork';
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
   { issue: parent, kids: [c1, c2], count: 2, points: 4.5 }, { issue: standalone }
  ]);
 });
});
describe('ownedWithoutWork', () => {
 it('lists parents whose owner has none of the subtasks', () => {
  const mineNoKids = issue('A', 1, 3), mineOthers = issue('B', 1, 5), mineOwn = issue('C', 1, 2), nobody = issue('D', null, 1);
  const kids = [issue('B1', null, 1, 'B'), issue('B2', 2, 1, 'B'), issue('C1', 1, 2, 'C'), issue('D1', 3, 1, 'D')];
  expect(ownedWithoutWork([mineNoKids, mineOthers, mineOwn, nobody], kids)).toEqual([mineOthers]);
 });
 it('withParents shows them as a zero-count header with all subtasks by number, in list order', () => {
  const owned = issue('B', 1, 5), standalone = issue('S', 1, 2);
  const b1 = issue('B-1', null, 1, 'B'), b2 = issue('B-2', 2, 1, 'B');
  expect(withParents([standalone], [owned, standalone], [owned], [b2, b1])).toEqual([
   { issue: owned, kids: [b1, b2], count: 0, points: 0 }, { issue: standalone }
  ]);
 });
 it('keeps a story under an epic as its own row (the epic is not in the list)', () => {
  const story = issue('S2', 2, 3, 'EPIC-1');
  expect(withParents([story], [story])).toEqual([{ issue: story }]);
 });
});
