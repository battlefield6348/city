import { api } from '@/api/client';
import type { IssueSummary } from '@/api/issues';
import type { Sprint } from '@/api/sprints';
import { fetchSprintChildren, fetchSprintParents } from './sprintIssuesApi';

export async function fetchBacklog() {
  const all = await api<Sprint[]>('GET', '/sprints');
  const sprints = all.filter(s => s.state !== 'closed');
  const [epics, parents] = await Promise.all([
    api<IssueSummary[]>('GET', '/issues?type=epic'),
    fetchSprintParents(['none', ...sprints.map(sprint => sprint.id)])
  ]);
  const children = await fetchSprintChildren(parents);
  return { sprints, epics, parents, children };
}
