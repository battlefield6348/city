import { duelCommands } from './duel/moves';
import { unlockCode, lowHealthRatio } from './brawl/secrets';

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
    foot: '面向右邊時。換邊出招，左右也要對調！',
  }];
  const threshold = Math.round(lowHealthRatio * 100) + '%';
  return [
    { title: '藏起來的暗號', lines: ['選模式的時候，', '用鍵盤慢慢打……', unlockCode], foot: '真的會多出隱藏人物！' },
    { title: '冰火合流', lines: ['赤燼 ＋ 寒潮，要同隊。', '兩人的血量都低於 ' + threshold, '朝對方奔跑，碰在一起！'], foot: '昨天試了三次才成功。' },
    { title: '雲掌的覺醒', lines: ['雲掌只剩不到 ' + threshold + ' 的血，', '按住防禦，再按', '↑ ＋ 跳躍'], foot: '千萬別先放開防禦。' },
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
