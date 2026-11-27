import { DUEL_KEYS, P1, keyLabel } from '../keymap';

/** Numpad notation relative to facing: 6 = toward the opponent, 4 = away, 2 = down, 8 = up. */
export type DuelMoveId = 'fireball' | 'rising' | 'spin';
export interface DuelCommand { id: DuelMoveId; name: string; notation: string; motion: number[]; button: 'punch' | 'kick' }

/** 紙條寫的是 P1 面向右邊時的實際按鍵：6 = D、4 = A；對角要同時按兩個鍵。 */
function notate(motion: number[], button: 'punch' | 'kick'): string {
  const dir = { 2: [P1.down], 4: [P1.left], 6: [P1.right], 1: [P1.down, P1.left], 3: [P1.down, P1.right] } as Record<number, string[]>;
  const steps = motion.map(d => '[' + dir[d]!.map(keyLabel).join('+') + ']');
  const keys = DUEL_KEYS[0][button].map(keyLabel).join('/');
  return steps.join(' → ') + ' ＋ [' + keys + '] ' + (button === 'punch' ? '拳' : '腳');
}

export const duelCommands: DuelCommand[] = [
  { id: 'fireball', name: '霓光彈', motion: [2, 3, 6], button: 'punch' as const },
  { id: 'rising', name: '升龍閃', motion: [6, 2, 3], button: 'punch' as const },
  { id: 'spin', name: '旋風腿', motion: [2, 1, 4], button: 'kick' as const },
].map(move => ({ ...move, notation: notate(move.motion, move.button) } as DuelCommand));

/** How many frames back a motion may have started. */
export const MOTION_WINDOW = 22;
/** The last direction has to be reached within this many frames of the button. */
export const MOTION_FINISH = 9;

export function numpad(dx: number, dy: number, facing: 1 | -1): number {
  const x = dx * facing; // +1 forward
  if (dy > 0) return x > 0 ? 3 : x < 0 ? 1 : 2;
  if (dy < 0) return x > 0 ? 9 : x < 0 ? 7 : 8;
  return x > 0 ? 6 : x < 0 ? 4 : 5;
}

function inOrder(frames: number[], motion: number[]): boolean {
  let at = 0;
  let finished = -1;
  for (let i = 0; i < frames.length; i++) {
    if (frames[i] === motion[at]) {
      at++;
      if (at === motion.length) { finished = i; break; }
    }
  }
  return finished >= 0 && frames.length - 1 - finished <= MOTION_FINISH;
}

/** `history` is the newest-last list of per-frame numpad directions. Diagonals in the middle of a motion may be skipped. */
export function recognize(history: number[], button: 'punch' | 'kick'): DuelCommand | null {
  const frames = history.slice(-MOTION_WINDOW);
  for (const move of duelCommands) {
    if (move.button !== button) continue;
    const lenient = move.motion.filter((d, i) => i === 0 || i === move.motion.length - 1 || (d !== 1 && d !== 3));
    if (inOrder(frames, move.motion) || inOrder(frames, lenient)) return move;
  }
  return null;
}
