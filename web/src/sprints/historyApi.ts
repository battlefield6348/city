import { api } from '@/api/client';
import type { IssueSummary } from '@/api/issues';
import type { Sprint } from '@/api/sprints';
import { fetchSprintChildren, fetchSprintParents } from './sprintIssuesApi';

export async function fetchHistoryCatalog() {
  const [sprints, epics] = await Promise.all([
    api<Sprint[]>('GET', '/sprints'),
    api<IssueSummary[]>('GET', '/issues?type=epic')
  ]);
  return { sprints, epics };
}

export async function fetchHistoryIssues(sprints: Sprint[]) {
  const parents = await fetchSprintParents(sprints.map(s => s.id));
  return { parents, children: await fetchSprintChildren(parents) };
}
