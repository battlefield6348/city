import { describe, expect, it } from 'vitest';
import { compareDeployments, defaultDeploymentOrder, missingEnvironments, validDeploymentSort } from './sort';
import type { DeployedIssue } from '@/api/deployments';
const a: DeployedIssue = { key: 'IINI-2', summary: '第二項', type: 'bug', status: 'done', assignee_id: 2, environment_ids: [20] };
const b: DeployedIssue = { key: 'IINI-10', summary: '第一項', type: 'task', status: 'todo', assignee_id: 1, environment_ids: [10] };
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
  it('sorts status by workflow order', () => {
    expect(validDeploymentSort('status')).toBe('status');
    expect(compareDeployments(b, a, 'status', nameOf)).toBeLessThan(0);
  });
  it('puts issues missing more environments first, newest key first within each group', () => {
    const row = (key: string, environment_ids: number[], not_required = false): DeployedIssue => ({ ...a, key, environment_ids, not_required });
    const rows = [row('IINI-2', [1, 2]), row('IINI-3', []), row('IINI-40', [], true), row('IINI-11', []), row('IINI-10', [1]), row('IINI-12', [1])];
    expect(rows.sort((x, y) => defaultDeploymentOrder(x, y, () => 2)).map(r => r.key)).toEqual(['IINI-11', 'IINI-3', 'IINI-12', 'IINI-10', 'IINI-40', 'IINI-2']);
  });
  it('counts no environments as nothing missing', () => {
    expect(missingEnvironments({ ...a, environment_ids: [] }, 0)).toBe(0);
  });
});
