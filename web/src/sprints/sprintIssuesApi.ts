import { api } from '@/api/client';
import type { IssueSummary } from '@/api/issues';
import { SPRINT_TYPES } from '@/api/sprints';

export async function fetchSprintParents(ids: readonly (number | 'none')[]): Promise<IssueSummary[]> {
  const types = SPRINT_TYPES.join(',');
  return (await Promise.all(ids.map(id => api<IssueSummary[]>('GET', `/issues?sprint=${id}&type=${types}`)))).flat();
}

export async function fetchSprintChildren(parents: readonly IssueSummary[]): Promise<IssueSummary[]> {
  const children: IssueSummary[] = [];
  for (let i = 0; i < parents.length; i += 200) {
    const keys = parents.slice(i, i + 200).map(issue => issue.key);
    children.push(...await api<IssueSummary[]>('GET', `/issues?parent=${keys.join(',')}`));
  }
  return children;
}
