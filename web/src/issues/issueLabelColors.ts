import { NEEDS_CONFIRM } from '@/sprints/filter';

// 不含 warning、error：這兩色保留給待確認，一般標籤才不會看起來像警示
const colors = ['info', 'success', 'default'] as const;
/** 名稱相同即使用相同主題色；待確認保留警示色。 */
export function labelColor(label: string) {
  if (label === NEEDS_CONFIRM) return 'warning';
  let hash = 0;
  for (const char of label) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return colors[hash % colors.length];
}
