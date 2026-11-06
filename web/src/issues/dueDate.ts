import type { IssueSummary } from '@/api/issues';

// 到期日過了沒（S101，單清單的到期日欄標紅用）：到期日早於今天（本機日期）而且還沒 Done 才算；當天到期不算過期。
// 到期日是 'YYYY-MM-DD' 字串，直接跟今天的同格式字串比，不經 Date 解析（避免時區把日期往前推一天）。
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isOverdue(issue: Pick<IssueSummary, 'due_date' | 'status'>, today = localToday()): boolean {
  return !!issue.due_date && issue.status !== 'done' && issue.due_date < today;
}
