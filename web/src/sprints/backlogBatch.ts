import type { IssueDetail, IssueSummary } from '@/api/issues';

export type BacklogPatch = Partial<Pick<IssueSummary, 'sprint_id' | 'priority' | 'assignee_id' | 'status'>>;

export function backlogBatchTargets(
  issues: IssueSummary[], selected: ReadonlySet<string>, saving: ReadonlySet<string>,
  fields: BacklogPatch, inBacklog: (issue: IssueSummary) => boolean
): IssueSummary[] {
  return issues.filter((issue) => {
    if (!selected.has(issue.key) || saving.has(issue.key)) return false;
    // 已結束 Sprint 的工單也顯示在 Backlog。
    if ('sprint_id' in fields) return fields.sprint_id === null ? !inBacklog(issue) : issue.sprint_id !== fields.sprint_id;
    return (Object.keys(fields) as (keyof BacklogPatch)[]).some((key) => issue[key] !== fields[key]);
  });
}

interface BacklogBatchActions {
  confirmCompletion(key: string): Promise<boolean>;
  patch(key: string, fields: BacklogPatch): Promise<IssueDetail>;
  updated(issue: IssueDetail): void;
  disposed(): boolean;
}

/** 各列沿用既有 PATCH。取消確認跳過該列，單列失敗仍繼續其餘列。 */
export async function patchBacklogBatch(
  targets: readonly IssueSummary[], fields: BacklogPatch, actions: BacklogBatchActions
): Promise<{ updated: number; errors: string[] } | null> {
  let updated = 0;
  const errors: string[] = [];
  for (const issue of targets) {
    if (actions.disposed()) return null;
    try {
      if (fields.status === 'done' && !(await actions.confirmCompletion(issue.key))) continue;
      if (actions.disposed()) return null;
      const result = await actions.patch(issue.key, fields);
      if (actions.disposed()) return null;
      actions.updated(result);
      updated++;
    } catch (error) {
      errors.push(`${issue.key}：${(error as Error).message}`);
    }
  }
  return actions.disposed() ? null : { updated, errors };
}
