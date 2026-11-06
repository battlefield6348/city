import type { IssueSummary } from '@/api/issues';

// 拆成子任務後只將子任務算進個人工作量；父單仍由 Sprint 自己加總。
export function assigneeWork(parents: IssueSummary[], children: IssueSummary[]) {
  const byParent = new Map<string, IssueSummary[]>();
  for (const child of children) {
    if (!child.parent_key) continue;
    const list = byParent.get(child.parent_key) ?? [];
    list.push(child); byParent.set(child.parent_key, list);
  }
  const items: IssueSummary[] = [];
  const mismatches: string[] = [];
  for (const parent of parents) {
    const kids = byParent.get(parent.key) ?? [];
    if (!kids.length) { items.push(parent); continue; }
    items.push(...kids);
    const total = Math.round(kids.reduce((n, c) => n + (c.story_points ?? 0), 0) * 10) / 10;
    if (parent.story_points == null || kids.some(c => c.story_points == null) || total !== parent.story_points) mismatches.push(parent.key);
  }
  return { items, mismatches };
}

// 依負責人分區塊時，子任務要掛在自己的 Story 底下才看得懂；Story 列只當標頭，不算進區塊張數／點數。
// rows 是某人的工作項（assigneeWork 的輸出、同父單的子任務相鄰），回傳要畫的列：Story 標頭帶本人小計。
export function withParents(rows: IssueSummary[], parents: IssueSummary[]) {
  type Row = { issue: IssueSummary; mine?: { count: number; points: number } };
  const out: Row[] = [];
  let head: Row | undefined;
  for (const row of rows) {
    const parent = row.parent_key ? parents.find(p => p.key === row.parent_key) : undefined;
    if (!parent) head = undefined;
    else if (head?.issue.key !== parent.key) out.push(head = { issue: parent, mine: { count: 0, points: 0 } });
    if (head?.mine) {
      head.mine.count++;
      head.mine.points = Math.round((head.mine.points + (row.story_points ?? 0)) * 10) / 10;
    }
    out.push({ issue: row });
  }
  return out;
}
