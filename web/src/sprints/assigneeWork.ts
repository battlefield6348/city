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
