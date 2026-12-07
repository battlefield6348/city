import { api } from '@/api/client';
import type { IssueSummary } from '@/api/issues';
import { SPRINT_TYPES, type Sprint } from '@/api/sprints';

export async function fetchHistoryCatalog() {
  const [sprints, epics] = await Promise.all([
    api<Sprint[]>('GET', '/sprints'),
    api<IssueSummary[]>('GET', '/issues?type=epic')
  ]);
  return { sprints, epics };
}

export async function fetchHistoryIssues(sprints: Sprint[]) {
  const parents = (await Promise.all(sprints.map(s => api<IssueSummary[]>('GET', `/issues?sprint=${s.id}&type=${SPRINT_TYPES.join(',')}`)))).flat();
  const children: IssueSummary[] = [];
  for (let i = 0; i < parents.length; i += 200) {
    const keys = parents.slice(i, i + 200).map(issue => issue.key);
    children.push(...await api<IssueSummary[]>('GET', `/issues?parent=${keys.join(',')}`));
  }
  return { parents, children };
}
