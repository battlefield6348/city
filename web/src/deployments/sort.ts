import { TYPE_LABELS } from '@/api/issues';
import type { DeployedIssue } from '@/api/deployments';

export function validDeploymentSort(field: unknown): string {
  return typeof field === 'string' && ['key', 'summary', 'type', 'assignee'].includes(field) ? field : '';
}

export function compareDeployments(a: DeployedIssue, b: DeployedIssue, field: string, nameOf: (id: number | null) => string): number {
  const text = (x: string, y: string) => x.localeCompare(y, 'zh-TW', { numeric: true });
  if (field === 'key') return text(a.key, b.key);
  if (field === 'summary') return text(a.summary, b.summary);
  if (field === 'type') return text(TYPE_LABELS[a.type], TYPE_LABELS[b.type]);
  if (field === 'assignee') return text(nameOf(a.assignee_id), nameOf(b.assignee_id));
  return 0;
}
