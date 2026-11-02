// 參拜補血（S38-6，使用者決定：參拜完補滿血，每個人每座聖地各自冷卻）；純函式，冷卻記在場景
export const BLESS_COOLDOWN = 300; // 同一座聖地補過血後幾秒才能再補（秒，電腦時間）

/** 還要等幾秒才能再補（0 是可以補）；at 是上次補血的 Date.now() / 1000，沒補過是 undefined。 */
export function blessLeft(at: number | undefined, now: number): number {
  return at === undefined ? 0 : Math.max(0, Math.ceil(at + BLESS_COOLDOWN - now));
}

/** 剩幾秒 → 「m:ss」。 */
export function formatLeft(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
