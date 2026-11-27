/** 電腦版 P1 的實際鍵位。遊戲讀鍵與招式紙條都從這裡來，改鍵位紙條才不會停在舊版本。 */
export const P1 = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  /** 對打機：拳；亂鬥機：攻擊 */
  attack: 'KeyJ',
  /** 對打機：腳；亂鬥機：跳 */
  kick: 'KeyK', jump: 'KeyK',
  guard: 'KeyL',
} as const;

/** 對打機的六鍵＋投技鍵：三種力道的拳、三種力道的腳（輕／中／重）。P2 在右手邊。 */
export const DUEL_KEYS = [
  { punch: ['KeyJ', 'KeyK', 'KeyL'], kick: ['KeyU', 'KeyI', 'KeyO'], grab: 'Space' },
  { punch: ['Comma', 'Period', 'Slash'], kick: ['Semicolon', 'Quote', 'BracketLeft'], grab: 'Enter' },
] as const;

/** `KeyJ` → `J`，紙條上寫的就是鍵帽上的字。 */
export function keyLabel(code: string): string {
  return code.replace(/^Key/, '').replace('BracketLeft', '[').replace('Semicolon', ';').replace('Quote', "'").replace('Comma', ',').replace('Period', '.').replace('Slash', '/');
}

/** 紙條文字裡用 `[J]` 表示鍵帽，畫紙條時會畫成手繪的小方框。 */
export function cap(code: string): string {
  return '[' + keyLabel(code) + ']';
}

/**
 * 手把（標準配置）對應成鍵盤鍵碼：第 1 支手把當 P1、第 2 支當 P2。遊戲只認鍵碼，
 * 所以選單、暫停、對戰全部不用另外寫手把邏輯。方向取十字鍵或左類比。
 */
export interface PadMap { dirs: readonly [left: string, right: string, up: string, down: string]; buttons: Readonly<Record<number, string>> }
/** 對打機：X／Y／RB＝輕／中／重拳，A／B／RT＝輕／中／重腳，LB／LT＝投技，Start＝暫停，Back＝回上一頁。 */
export const PADS_DUEL: readonly PadMap[] = [
  { dirs: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], buttons: { 2: 'KeyJ', 3: 'KeyK', 5: 'KeyL', 0: 'KeyU', 1: 'KeyI', 7: 'KeyO', 4: 'Space', 6: 'Space', 9: 'KeyP', 8: 'Backspace' } },
  { dirs: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], buttons: { 2: 'Comma', 3: 'Period', 5: 'Slash', 0: 'Semicolon', 1: 'Quote', 7: 'BracketLeft', 4: 'Enter', 6: 'Enter', 9: 'KeyP', 8: 'Backspace' } },
];
/** 亂鬥機：X＝攻擊，A＝跳，B／RB／LB＝防禦，Start＝暫停。 */
export const PADS_BRAWL: readonly PadMap[] = [
  { dirs: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], buttons: { 2: 'KeyJ', 0: 'KeyK', 1: 'KeyL', 5: 'KeyL', 4: 'KeyL', 9: 'KeyP', 8: 'Backspace' } },
  { dirs: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], buttons: { 2: 'Comma', 0: 'Period', 1: 'Slash', 5: 'Slash', 4: 'Slash', 9: 'KeyP', 8: 'Backspace' } },
];
