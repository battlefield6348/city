export const unlockCode = 'iini.city'
export const lowHealthRatio = 0.25
export const awakeningCommand = '武師「雲掌」低血量時，按住防禦，再按住 ↑ 並按跳躍'

/** Rolling buffer of typed characters; true once it ends with the secret code. */
export function typedUnlock(buffer: string): boolean {
  return buffer.toLowerCase().endsWith(unlockCode)
}
export function pushTyped(buffer: string, ch: string): string {
  return (buffer + ch).slice(-unlockCode.length * 2)
}

const STORE = 'iini-city:arcade:brawl-unlocked'
export function loadUnlocked(): boolean {
  try { return localStorage.getItem(STORE) === '1' } catch { return false }
}
export function saveUnlocked() {
  try { localStorage.setItem(STORE, '1') } catch { /* private mode */ }
}
