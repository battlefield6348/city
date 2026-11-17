import { STATUS_LABELS, TYPE_LABELS } from '@/api/issues';
import type { DeployedIssue } from '@/api/deployments';

const STATUS_ORDER = Object.keys(STATUS_LABELS);

export function validDeploymentSort(field: unknown): string {
  return typeof field === 'string' && ['key', 'summary', 'type', 'status', 'assignee'].includes(field) ? field : '';
}

const text = (x: string, y: string) => x.localeCompare(y, 'zh-TW', { numeric: true });

export function compareDeployments(a: DeployedIssue, b: DeployedIssue, field: string, nameOf: (id: number | null) => string): number {
  if (field === 'key') return text(a.key, b.key);
  if (field === 'summary') return text(a.summary, b.summary);
  if (field === 'type') return text(TYPE_LABELS[a.type], TYPE_LABELS[b.type]);
  if (field === 'status') return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
  if (field === 'assignee') return text(nameOf(a.assignee_id), nameOf(b.assignee_id));
  return 0;
}

// 預設排序（S153，補登舊單時先看到沒處理完的）：還差越多個環境沒記錄的越前面，
// 全部環境都記了或標不需部署的排最後；同一組單號新到舊。環境由各專案自己建，所以 total 是那張單所屬專案的環境數
export function missingEnvironments(issue: DeployedIssue, total: number): number {
  return issue.not_required ? 0 : Math.max(0, total - issue.environment_ids.length);
}
export function defaultDeploymentOrder(a: DeployedIssue, b: DeployedIssue, totalOf: (issue: DeployedIssue) => number): number {
  return missingEnvironments(b, totalOf(b)) - missingEnvironments(a, totalOf(a)) || text(b.key, a.key);
}
