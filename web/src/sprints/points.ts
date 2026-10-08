import type { IssueSummary } from '@/api/issues';

// Sprint 的點數加總：沒填點數的單不計入；「已完成」只算 Done 的單（使用者決定）。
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
