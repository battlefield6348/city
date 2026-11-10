import type { StatsMember } from '@/api/stats';

// 參與少於這麼多個 Sprint 的成員標「資料較少」：平均值僅供參考。不叫「新成員」——有些部門比較晚才開始用 Sprint，不一定是新人（使用者 2026-11-10）
export const FEW_SPRINTS = 3;

const round1 = (n: number) => Math.round(n * 10) / 10;

export interface MemberRow extends StatsMember {
  avgPoints: number | null;
  avgCount: number | null;
  fewSprints: boolean;
}

// 平均＝統計期間內完成 ÷ 參與 Sprint 數；沒參與任何 Sprint 是 null（不是 0，免得被當成表現最差）
export function memberRows(members: StatsMember[]): MemberRow[] {
  return members.map(m => ({
    ...m,
    avgPoints: m.sprints ? round1(m.done_points / m.sprints) : null,
    avgCount: m.sprints ? round1(m.done_count / m.sprints) : null,
    fewSprints: m.sprints < FEW_SPRINTS
  }));
}

// 成員表的排序欄位；預設依名字（使用者 2026-11-10：為求公平，不預設依任何數字排）。不做名次與綜合分數。
export type MemberSortField = 'name' | 'sprints' | 'avgPoints' | 'avgCount' | 'done_points' | 'done_count' | 'open_count' | 'reported';
const zh = new Intl.Collator('zh-Hant');
// 名字：英文開頭的排前面，中文照筆畫排後面（使用者 2026-11-10；zh-Hant 預設會把中文排在英文前）
const latin = (name: string) => /^[\x00-\x7F]/.test(name);
const names = { compare: (a: string, b: string) => Number(latin(b)) - Number(latin(a)) || zh.compare(a, b) };
// 數字欄沒有值（沒參與 Sprint 的平均）一律排最後；同值依名字
export function sortMembers<T extends MemberRow>(rows: T[], field: MemberSortField, descending: boolean): T[] {
  return [...rows].sort((a, b) => {
    if (field === 'name') return (descending ? -1 : 1) * names.compare(a.name, b.name);
    const x = a[field], y = b[field];
    if (x == null || y == null) return x == null && y == null ? names.compare(a.name, b.name) : x == null ? 1 : -1;
    return (descending ? y - x : x - y) || names.compare(a.name, b.name);
  });
}

export function percent(done: number, total: number) {
  return total ? Math.round((done / total) * 100) : 0;
}
