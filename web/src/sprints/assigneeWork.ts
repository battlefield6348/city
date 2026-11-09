import type { IssueSummary } from '@/api/issues';
import { numberOf } from './subtaskExpand';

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
// rows 是某人的工作項（assigneeWork 的輸出、同父單的子任務相鄰），回傳要畫的列：Story 帶這個人的子任務、張數（count）與點數小計。
// owned（S100，使用者決定）：這個人負責、但子任務沒有一張是他的父單（ownedWithoutWork 的結果），也放一個 count 0 的標頭、
// kids 是它全部的子任務，篩「我的」時才不會整張消失；不算進區塊統計。整份依 parents 的順序排，kids 依單號舊到新（跟展開子任務同序）。
export interface PersonRow { issue: IssueSummary; kids?: IssueSummary[]; count?: number; points?: number }
export function withParents(rows: IssueSummary[], parents: IssueSummary[], owned: IssueSummary[] = [], children: IssueSummary[] = []) {
  const out: PersonRow[] = [];
  for (const row of rows) {
    const parent = row.parent_key ? parents.find(p => p.key === row.parent_key) : undefined;
    if (!parent) { out.push({ issue: row }); continue; }
    let head = out[out.length - 1];
    if (head?.issue !== parent) out.push(head = { issue: parent, kids: [], count: 0, points: 0 });
    head.kids!.push(row);
    head.count! += 1;
    head.points = Math.round((head.points! + (row.story_points ?? 0)) * 10) / 10;
  }
  for (const parent of owned) out.push({ issue: parent, kids: children.filter(c => c.parent_key === parent.key), count: 0, points: 0 });
  for (const row of out) row.kids?.sort((a, b) => numberOf(a.key) - numberOf(b.key));
  const order = new Map(parents.map((p, n) => [p.key, n]));
  return out.sort((a, b) => (order.get(a.issue.key) ?? 0) - (order.get(b.issue.key) ?? 0));
}

// 有子任務、有負責人，但子任務沒有一張是這位負責人的父單：依負責人分區塊時他的區塊會看不到這張工單（S100）
export function ownedWithoutWork(parents: IssueSummary[], children: IssueSummary[]) {
  return parents.filter(p => p.assignee_id !== null && children.some(c => c.parent_key === p.key)
    && !children.some(c => c.parent_key === p.key && c.assignee_id === p.assignee_id));
}
