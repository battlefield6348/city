import { duelCommands } from './duel/moves';
import { unlockCode, lowHealthRatio } from './brawl/secrets';
import { P1, cap } from './keymap';

export const arcadeIds = ['duel', 'brawl'] as const;
export type ArcadeId = typeof arcadeIds[number];
export const cabinets = {
  duel: { x: -2.2, title: '霓街擂台', marquee: 'NEON CIRCUIT', ink: '#f34871', accent: '#82e7f1', width: 640, height: 480 },
  brawl: { x: -1.9, title: '霧嶺八門', marquee: 'MIST VALE', ink: '#1f9786', accent: '#ffcf72', width: 480, height: 360 },
} as const;
export const cabinetZ = -0.5;

export interface SecretNote { title: string; lines: string[]; foot: string }
export function notesFor(id: ArcadeId): SecretNote[] {
  if (id === 'duel') return [{
    title: '擂台招式筆記',
    lines: duelCommands.map(move => move.name + '　' + move.notation),
    foot: '面向右邊時，換邊要對調。貼身按 ' + cap('Space') + ' 是投技，擋不住！',
  }];
  const threshold = Math.round(lowHealthRatio * 100) + '%';
  return [
    { title: '藏起來的暗號', lines: ['選模式的時候，', '用鍵盤慢慢打……', unlockCode], foot: '真的會多出隱藏人物！' },
    { title: '冰火合流', lines: ['赤燼 ＋ 寒潮，要同隊。', '兩人的血量都低於 ' + threshold, '連按兩下 ' + cap(P1.left) + ' 或 ' + cap(P1.right) + ' 朝對方跑，碰在一起！'], foot: '昨天試了三次才成功。' },
    { title: '技能與道具', lines: ['依序按 ' + cap(P1.guard) + ' → 前 → ' + cap(P1.attack) + '：技能 A', cap(P1.guard) + ' → ' + cap(P1.up) + '／' + cap(P1.down) + ' → ' + cap(P1.attack) + '：技能 B', '站在道具上按 ' + cap(P1.attack) + ' 撿起來'], foot: '一個一個按，不用同時按！藍條用光就放不出來。' },
    { title: '雲掌的覺醒', lines: ['雲掌只剩不到 ' + threshold + ' 的血，', '依序按 ' + cap(P1.guard) + ' → ' + cap(P1.up) + ' → ' + cap(P1.jump)], foot: '要按快一點，慢了就不算。' },
  ];
}

/** Local coordinates, measured from the house centre. Only approach from the front. */
export function nearbyCabinet(x: number, z: number, feet: number): ArcadeId | null {
  if (Math.abs(feet) > 0.14 || z > cabinetZ - 0.08 || z < cabinetZ - 0.72) return null;
  const nearest = Math.abs(x - cabinets.duel.x) < Math.abs(x - cabinets.brawl.x) ? 'duel' : 'brawl';
  return Math.abs(x - cabinets[nearest].x) < 0.28 ? nearest : null;
}

export const loadGame = {
  duel: () => import('./duel'),
  brawl: () => import('./brawl'),
};
