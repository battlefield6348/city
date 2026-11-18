// 讀取畫面的連動活動（2026-11-18 使用者：慶祝 GTA6 11/19 00:00 上線）：活動期間讀取畫面換成原創的熱帶霓虹風格。
// 只用名字當文字，不放對方的 Logo、字體、美術（那是別人的商標與著作）。只有上線前倒數；到 11/19 00:00 就回原本的畫面（使用者決定）。
export const LAUNCH_AT = new Date(2026, 10, 19, 0, 0, 0).getTime(); // 這台電腦的當地時間 11/19 00:00

export type LaunchPhase = 'countdown' | null;

export function launchPhase(now: number): LaunchPhase {
  return now < LAUNCH_AT ? 'countdown' : null;
}

/** 離上線還多久：`2 天 03:04:05`，不到一天只有 `03:04:05`。 */
export function countdownText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86_400);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hms = `${pad(Math.floor((s % 86_400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return d ? `${d} 天 ${hms}` : hms;
}
