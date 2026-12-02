// 團隊城市（S225）：照負責人所在團隊把工單分到各隊城市；teamId null 是預設城市（沒負責人或負責人沒團隊的單）。
import type { IssueSummary } from '@/api/issues';

// 建築（Story／Task 等）看自己的負責人；子任務跟著父單；Epic 只在這座城市有它的建築時才留（不蓋空街區）
export function teamIssues(issues: IssueSummary[], teamOf: Map<number, number | null>, teamId: number | null): IssueSummary[] {
  const team = (i: IssueSummary) => (i.assignee_id == null ? null : (teamOf.get(i.assignee_id) ?? null));
  const mine = new Set(issues.filter((i) => i.type !== 'epic' && i.type !== 'subtask' && team(i) === teamId).map((i) => i.key));
  const epics = new Set(issues.filter((i) => mine.has(i.key) && i.parent_key).map((i) => i.parent_key!));
  return issues.filter((i) =>
    i.type === 'epic' ? epics.has(i.key) : i.type === 'subtask' ? i.parent_key != null && mine.has(i.parent_key) : mine.has(i.key)
  );
}
