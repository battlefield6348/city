// S220 Sprint 紀錄：選月份查當月進行過的 Sprint 裡的工單，給每月工時表對照用（系統沒記完成日期與工時，只能用 Sprint 推）。
import type { IssueSummary } from '@/api/issues';
import type { Sprint } from '@/api/sprints';
import { ymd } from './dates';
import { assigneeWork } from './assigneeWork';

// Sprint 的區間：結束照計畫結束日（使用者 2026-12-01 決定：晚按結束不該把整批工單拉進下個月）；
// 沒有計畫結束日才用實際結束那天，進行中的算到今天；沒開始過的回 null
export function sprintRange(s: Sprint, today = new Date()): [string, string] | null {
  if (s.state === 'future' || !s.start_date) return null;
  const end = s.end_date ?? (s.state === 'closed' && s.completed_at ? ymd(new Date(s.completed_at)) : ymd(today));
  return [s.start_date, end < s.start_date ? s.start_date : end];
}

// month 是 YYYY-MM；跟這個月有重疊的 Sprint，照開始日由舊到新
export function sprintsInMonth(sprints: Sprint[], month: string, today = new Date()): Sprint[] {
  const first = `${month}-01`;
  const last = `${month}-31`; // 字串比大小，31 號不存在也沒關係
  return sprints
    .map(s => ({ s, r: sprintRange(s, today) }))
    .filter(({ r }) => r && r[0] <= last && r[1] >= first)
    .sort((a, b) => a.r![0].localeCompare(b.r![0]))
    .map(({ s }) => s);
}

// 跨到別的月份的 Sprint（工時要自己拆）
export function crossesMonth(s: Sprint, month: string, today = new Date()): boolean {
  const r = sprintRange(s, today);
  return !!r && (r[0].slice(0, 7) !== month || r[1].slice(0, 7) !== month);
}

export interface HistoryRow extends IssueSummary { sprintName: string }
export interface ProjectGroup { key: string; summary: string; rows: HistoryRow[]; points: number }

/** Sub-task 延用父單的 Sprint 名稱，點數人員規則和 Backlog 一致。 */
export function historyRows(sprints: Sprint[], parents: IssueSummary[], children: IssueSummary[]): HistoryRow[] {
  const names = new Map(sprints.map(s => [s.id, s.name]));
  const sprintOf = new Map(parents.map(p => [p.key, p.sprint_id]));
  return assigneeWork(parents, children).items.map(i => {
    const sprintId = i.sprint_id ?? (i.parent_key ? sprintOf.get(i.parent_key) : null);
    return { ...i, sprintName: names.get(sprintId ?? 0) ?? '' };
  });
}

export const NO_PROJECT = 'none';

// 按專案（Epic）分組，點數加總；沒有專案的排最後
export function groupByProject(rows: HistoryRow[], epics: IssueSummary[]): ProjectGroup[] {
  const names = new Map(epics.map(e => [e.key, e.summary]));
  const groups = new Map<string, ProjectGroup>();
  for (const r of rows) {
    const key = r.epic_key ?? NO_PROJECT;
    let g = groups.get(key);
    if (!g) groups.set(key, g = { key, summary: key === NO_PROJECT ? '沒有專案' : names.get(key) ?? key, rows: [], points: 0 });
    g.rows.push(r);
    g.points += r.story_points ?? 0;
  }
  return [...groups.values()]
    .map(g => ({ ...g, points: Math.round(g.points * 10) / 10 }))
    .sort((a, b) => (a.key === NO_PROJECT ? 1 : 0) - (b.key === NO_PROJECT ? 1 : 0) || a.summary.localeCompare(b.summary, 'zh-Hant'));
}
