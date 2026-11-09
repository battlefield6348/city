import type { IssueSummary } from '@/api/issues';

// Sprint 的點數加總：沒填點數的工單不計入；「已完成」只算 Done 的工單（使用者決定）。
// 點數最多一位小數，加總後四捨五入到一位，避免 0.1 + 0.2 顯示成 0.30000000000000004
export function sumPoints(issues: Pick<IssueSummary, 'status' | 'story_points'>[]): { total: number; done: number } {
  let total = 0;
  let done = 0;
  for (const i of issues) {
    if (i.story_points == null) continue;
    total += i.story_points;
    if (i.status === 'done') done += i.story_points;
  }
  const round = (n: number) => Math.round(n * 10) / 10;
  return { total: round(total), done: round(done) };
}

// Story 的子任務點數合計跟 Story 本身比對（2026-10-28 使用者決定：不一致只提示、不擋存檔）。
// 子任務都沒填時回 null（還沒拆點數，不比對）；Story 沒估、子任務有填算不一致
export function childPointsCheck(
  parentPoints: number | null,
  children: Pick<IssueSummary, 'status' | 'story_points'>[]
): { total: number; matches: boolean } | null {
  if (children.every((c) => c.story_points == null)) return null;
  const { total } = sumPoints(children);
  return { total, matches: total === parentPoints };
}
