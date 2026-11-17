// Shift 範圍勾選（S154）：回傳 anchor 到 target 之間（含兩端、照畫面順序）的單號；anchor 不在清單裡就只回 target
export function pickRange(keys: string[], anchor: string | null, target: string): string[] {
  const from = anchor === null ? -1 : keys.indexOf(anchor);
  const to = keys.indexOf(target);
  if (from < 0 || to < 0) return [target];
  return keys.slice(Math.min(from, to), Math.max(from, to) + 1);
}
