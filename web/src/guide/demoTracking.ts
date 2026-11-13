// 固定的教學資料，不讀寫真實工單；時間指補上環境紀錄的時間。
export const DEMO_ADDED_AT = '2026/11/12 10:30';
export const DEMO_ENVIRONMENTS = ['測試站', '正式站', '預備站', '驗收站', '展示站', '整合站', '開發站'];
/** undefined：無紀錄；null：舊紀錄沒有時間；字串：加入時間。 */
export function demoDeploymentRecord(key: string, env: string, recorded: boolean): string | null | undefined {
  if (key === '範例-001') return env === 'env-test' && recorded ? DEMO_ADDED_AT : undefined;
  if (key === '範例-004') return env === 'env-test' ? null : env === 'env-prod' ? '2026/11/12 11:45' : undefined;
  return undefined;
}
export function demoSprintProgress(rows: { points: number | null; done: boolean }[]) {
  const total = rows.reduce((sum, row) => sum + (row.points ?? 0), 0);
  const done = rows.reduce((sum, row) => sum + (row.done ? row.points ?? 0 : 0), 0);
  return { total, done, percentage: total ? Math.round(done / total * 100) : null };
}
