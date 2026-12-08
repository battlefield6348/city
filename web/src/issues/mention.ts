// 打在 text[at] 的 @ 算不算標記：前面是開頭或非帳號字元才算（email、網址、@Override 不算）。
// 規則要跟後端 api/internal/mention 的 pattern 一致。
export function mentionable(text: string, at: number): boolean {
  if (at < 0 || text[at] !== '@') return false;
  return at === 0 || !/[a-zA-Z0-9._@/-]/.test(text[at - 1]!);
}
