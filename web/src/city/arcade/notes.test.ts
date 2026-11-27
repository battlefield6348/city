import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arcadeIds, notesFor } from './catalog';
import { duelCommands } from './duel/moves';
import { DUEL_KEYS, P1, keyLabel } from './keymap';

describe('街機紙條', () => {
  it('招式紙條寫的是 P1 的實際鍵位，且每一招都在', () => {
    const lines = notesFor('duel')[0]!.lines;
    expect(lines).toHaveLength(duelCommands.length);
    expect(duelCommands[0]!.notation).toBe(`[${keyLabel(P1.down)}] → [${keyLabel(P1.down)}+${keyLabel(P1.right)}] → [${keyLabel(P1.right)}] ＋ [${DUEL_KEYS[0].punch.map(keyLabel).join('/')}] 拳`);
    expect(duelCommands[2]!.notation).toBe(`[S] → [S+A] → [A] ＋ [U/I/O] 腳`);
  });
  it('紙條用到的字都在手寫字型的子集裡', () => {
    const covered = new Set(readFileSync('public/arcade/fonts/iansui-notes.chars.txt', 'utf-8'));
    const used = arcadeIds.flatMap(id => notesFor(id).flatMap(n => [n.title, ...n.lines, n.foot])).join('').replace(/[→↓↑←\[\]]/g, '');
    expect([...new Set(used)].filter(ch => !covered.has(ch))).toEqual([]);
  });
});
