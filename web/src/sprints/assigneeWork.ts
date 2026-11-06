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
// rows 是某人的工作項（assigneeWork 的輸出、同父單的子任務相鄰），回傳要畫的列：Story 帶這個人的子任務與點數小計。
export function withParents(rows: IssueSummary[], parents: IssueSummary[]) {
  const out: { issue: IssueSummary; kids?: IssueSummary[]; points?: number }[] = [];
  for (const row of rows) {
    const parent = row.parent_key ? parents.find(p => p.key === row.parent_key) : undefined;
    if (!parent) { out.push({ issue: row }); continue; }
    let head = out[out.length - 1];
    if (head?.issue !== parent) out.push(head = { issue: parent, kids: [], points: 0 });
    head.kids!.push(row);
    head.points = Math.round((head.points! + (row.story_points ?? 0)) * 10) / 10;
  }
  return out;
}
