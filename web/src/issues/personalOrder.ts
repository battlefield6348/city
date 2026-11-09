import type { IssueSummary } from '@/api/issues';
import { PRIORITY_LABELS } from '@/api/issues';

export function compareField(a: IssueSummary, b: IssueSummary, field: string, descending: boolean, nameOf: (id: number | null) => string): number {
  const value = (i: IssueSummary): string | number | null => {
    if (field === 'assignee_id') return i.assignee_id == null ? null : nameOf(i.assignee_id);
    if (field === 'priority') return Object.keys(PRIORITY_LABELS).indexOf(i.priority);
    return (i as unknown as Record<string, string | number | null>)[field] ?? null;
  };
  const av = value(a), bv = value(b);
  if (av == null) return bv == null ? 0 : 1;
  if (bv == null) return -1;
  const result = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), 'zh-TW', { numeric: true });
  return descending ? -result : result;
}
// Move a selection as a block, preserving its displayed order.
export function moveBefore(keys: string[], moving: string[], target: string): string[] {
  const selected = new Set(moving);
  if (!keys.includes(target) || selected.has(target)) return keys;
  const rest = keys.filter(k => !selected.has(k));
  rest.splice(rest.indexOf(target), 0, ...keys.filter(k => selected.has(k)));
  return rest;
}
