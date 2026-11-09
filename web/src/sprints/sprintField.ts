import { BACKLOG, type Sprint, type SprintState } from '@/api/sprints';

// 工單的 Sprint 欄位（S77，詳情用）：選項是「Backlog」加進行中、未開始的 Sprint；已結束的 Sprint 不能選。

export const SPRINT_STATE_LABELS: Record<SprintState, string> = { active: '進行中', future: '未開始', closed: '已結束' };

/** 進行中的排在前面，標籤帶狀態（名稱可能很像，看狀態才分得出來）。 */
export function sprintFieldOptions(sprints: readonly Sprint[]): { label: string; value: number | typeof BACKLOG }[] {
  const open = sprints.filter((s) => s.state !== 'closed').sort((a, b) => Number(b.state === 'active') - Number(a.state === 'active'));
  return [
    { label: 'Backlog', value: BACKLOG },
    ...open.map((s) => ({ label: `${s.name}（${SPRINT_STATE_LABELS[s.state]}）`, value: s.id }))
  ];
}

/** 目前的值：不在進行中、未開始的 Sprint 裡就是 Backlog——停在已結束 Sprint 的工單也算（跟 Backlog 頁的判斷一致）。 */
export function sprintFieldValue(sprintId: number | null, sprints: readonly Sprint[]): number | typeof BACKLOG {
  return sprintId !== null && sprints.some((s) => s.id === sprintId && s.state !== 'closed') ? sprintId : BACKLOG;
}

/** 目前值的顯示文字（跟下拉選項的標籤一致）：「Backlog」或「名稱（進行中）」。子任務跟著父層時，詳情用它顯示父層的 Sprint。 */
export function sprintLabel(sprintId: number | null, sprints: readonly Sprint[]): string {
  const value = sprintFieldValue(sprintId, sprints);
  return sprintFieldOptions(sprints).find((o) => o.value === value)?.label ?? 'Backlog';
}

