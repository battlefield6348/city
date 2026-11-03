// 聖地 NPC 的固定站位與台詞；座標以建築正面 +z 為準。
import type { Plaza, SiteKind } from './suburbs';
import { siteToWorld } from './suburbs';

// 名牌上的稱呼（S50-6 合併時加：使用者回報找不到 NPC）
export const NPC_NAMES: Record<SiteKind, string> = { mazu: '廟公', sansa: '僧人', church: '神父', shrine: '巫女', pyramid: '祭司' };
export const NPC_KINDS: SiteKind[] = ['mazu', 'sansa', 'church', 'shrine', 'pyramid'];
export const NPC_LOCAL: Record<SiteKind, { x: number; z: number; heading: number }> = {
  mazu: { x: -5.4, z: 4.3, heading: 0 },
  sansa: { x: 4.3, z: 3.2, heading: 0 },
  church: { x: -4.2, z: 5.7, heading: 0 },
  shrine: { x: 5.4, z: 5.5, heading: 0 },
  pyramid: { x: -6.3, z: 6.6, heading: 0 }
};

export function npcPlacement(plaza: Plaza) {
  const local = NPC_LOCAL[plaza.kind];
  return { ...siteToWorld(plaza, local), y: plaza.y, heading: plaza.rotY + local.heading };
}

const GREETINGS: Record<SiteKind, string[]> = {
  mazu: ['平安，進來上柱香吧。', '媽祖保佑，慢慢走。', '想求個方向，可以擲筊問問。'],
  sansa: ['阿彌陀佛，請靜心入寺。', '山路辛苦了，先歇一會兒。', '一念清淨，步步安穩。'],
  church: ['願平安與你同在。', '歡迎進來，點一盞燭吧。', '旅途辛苦了，請進。'],
  shrine: ['歡迎參拜，先淨手吧。', '鈴聲清亮，願心意傳達。', '請慢慢走過參道。'],
  pyramid: ['遠道而來，請放慢腳步。', '古老的石壁正在等你。', '在沙漠裡，也能找到寧靜。']
};

export type NpcEvent = 'holy' | 'laugh' | 'yin' | 'qian' | 'paper' | 'bless' | 'moktak' | 'beads' | 'candle' | 'amen' | 'bell' | 'worship' | 'meditate';
const REACTIONS: Record<SiteKind, Partial<Record<NpcEvent, string[]>>> = {
  mazu: {
    holy: ['聖筊！媽祖允諾了。', '得了聖筊，安心往前走。'],
    laugh: ['笑筊，媽祖要你再想想。'], yin: ['陰筊，換個問法再請示吧。'],
    qian: ['籤已求得，細讀其中的提醒。'], paper: ['金紙入爐，心意已送達。'], bless: ['三拜圓滿，平安順心。']
  },
  sansa: { bless: ['三拜圓滿，願你心安。'], moktak: ['木魚聲聲，收攝心念。'], beads: ['一珠一念，慢慢來。'] },
  church: { candle: ['燭光點起，願望有了寄託。'], amen: ['阿們，願平安伴隨你。'], bless: ['阿們，願你平安。'] },
  shrine: { bell: ['鈴聲已響，願神明聽見。'], worship: ['參拜圓滿，願你順遂。'], bless: ['參拜圓滿，願你順遂。'] },
  pyramid: { meditate: ['起身吧，帶著平靜繼續旅程。'], bless: ['願靜心所得伴你前行。'] }
};

export const npcGreeting = (kind: SiteKind, turn: number) => GREETINGS[kind][turn % GREETINGS[kind].length]!;
export const npcReaction = (kind: SiteKind, event: NpcEvent, turn: number) => {
  const lines = REACTIONS[kind][event];
  return lines?.[turn % lines.length] ?? null;
};
