import { describe, expect, it } from 'vitest';
import { compareDeployments, validDeploymentSort } from './sort';
import type { DeployedIssue } from '@/api/deployments';
const a: DeployedIssue = { key: 'IINI-2', summary: '第二項', type: 'bug', assignee_id: 2, environment_ids: [20] };
const b: DeployedIssue = { key: 'IINI-10', summary: '第一項', type: 'task', assignee_id: 1, environment_ids: [10] };
const nameOf = (id: number | null) => id === 2 ? 'Alice' : id === 1 ? 'Bob' : '未指派';
describe('deployment sorting', () => {
  it('uses numeric keys, displayed type and person names rather than IDs', () => {
    for (const field of ['key', 'type', 'assignee']) expect(compareDeployments(a, b, field, nameOf)).toBeLessThan(0);
  });
  it('validates restored preferences and preserves equal rows', () => {
    expect(validDeploymentSort('assignee')).toBe('assignee');
    expect(validDeploymentSort('environment:20')).toBe('');
    for (const value of ['environment:0', 'environment:-1', 'unknown', 'environments', null]) expect(validDeploymentSort(value)).toBe('');
    expect(compareDeployments(a, { ...a, key: 'IINI-3' }, 'type', nameOf)).toBe(0);
  });
});
