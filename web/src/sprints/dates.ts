import type { Sprint } from '@/api/sprints';

const DAY = 24 * 60 * 60 * 1000;

// 本地時區的 YYYY-MM-DD（toISOString 是 UTC，台北早上 8 點前會變前一天）
export function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 開始 Sprint 對話框的預設區間，跟後端 start 沒給日期時一致：
// 今天起算，長度沿用原計畫（end − start），沒有計畫就 14 天
export function defaultStartRange(s: Pick<Sprint, 'start_date' | 'end_date'>, today = new Date()): [string, string] {
  let days = 14;
  if (s.start_date && s.end_date) {
    const planned = Math.round((Date.parse(s.end_date) - Date.parse(s.start_date)) / DAY);
    if (planned > 0) days = planned;
  }
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  return [ymd(today), ymd(end)];
}
