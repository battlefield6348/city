/**
 * 亂鬥機每位英雄的兩個技能（依序按 防 → 前 → 攻擊＝技能 A；防 → ↑／↓ → 攻擊＝技能 B），
 * 以及道具資料。純資料，沒有狀態；模擬器（sim.ts）與畫面、紙條都讀這份，
 * 招式說明才不會和實作脫節。
 */
import type { HeroId } from './heroes';

export type Element = 'hit' | 'fire' | 'ice';
export type SkillKind = 'proj' | 'melee' | 'zone' | 'nova' | 'teleport' | 'throw';
export type ProjKind = 'fireball' | 'wave' | 'slash' | 'shuriken' | 'comet' | 'rock';

export interface Skill {
  name: string;
  cost: number;
  /** 借用哪組真實精靈動畫（攻擊動畫）。 */
  anim: 'a1' | 'a2' | 'a3' | 'dash' | 'air' | 'cast' | 'rising';
  kind: SkillKind;
  element: Element;
  /** 傷害＝英雄 power × mult。 */
  mult: number;
  reach: number;
  start: number;
  /** 近戰判定持續格數；遠程／範圍技為 0。 */
  active: number;
  recover: number;
  down?: boolean;
  adv?: number;
  /** 前後都打得到（旋風斬）。 */
  both?: boolean;
  /** 持續判定時每隔幾格重新計算一次命中。 */
  multi?: number;
  /** 持續判定期間畫面連續轉動作（旋風斬），不停在揮出格。 */
  spin?: boolean;
  /** 遠程：飛行道具種類、速度、存活格數、是否貫穿。 */
  proj?: ProjKind;
  speed?: number;
  life?: number;
  pierce?: boolean;
  /** 範圍技的半徑／冰柱出現的前方距離；凍結格數。 */
  radius?: number;
  range?: number;
  freeze?: number;
  /** 起跳（升龍拳）。 */
  hop?: number;
  /** CPU 會在敵人距離落在 [aiMin, aiMax] 時施放。 */
  aiMin: number;
  aiMax: number;
}

export interface HeroSkills { a: Skill; b: Skill }

export const SKILLS: Partial<Record<HeroId, HeroSkills>> = {
  ember: {
    a: { name: '火球', cost: 20, anim: 'a2', kind: 'proj', element: 'fire', mult: 1.7, reach: 0, start: 7, active: 0, recover: 16, proj: 'fireball', speed: 3.4, life: 80, aiMin: 70, aiMax: 230 },
    b: { name: '火焰衝刺', cost: 25, anim: 'dash', kind: 'melee', element: 'fire', mult: 2, reach: 8, start: 3, active: 16, recover: 22, down: true, adv: 3, aiMin: 20, aiMax: 120 },
  },
  tide: {
    a: { name: '冰柱', cost: 30, anim: 'a1', kind: 'zone', element: 'ice', mult: 2.2, reach: 0, start: 6, active: 0, recover: 22, down: true, range: 74, radius: 28, aiMin: 40, aiMax: 110 },
    b: { name: '凍結', cost: 30, anim: 'a2', kind: 'nova', element: 'ice', mult: 0.8, reach: 0, start: 8, active: 0, recover: 24, radius: 64, freeze: 80, aiMin: 0, aiMax: 62 },
  },
  cloud: {
    a: { name: '劍氣', cost: 20, anim: 'a3', kind: 'proj', element: 'hit', mult: 1.4, reach: 0, start: 8, active: 0, recover: 18, proj: 'slash', speed: 5, life: 55, pierce: true, aiMin: 80, aiMax: 230 },
    b: { name: '旋風斬', cost: 30, anim: 'a3', kind: 'melee', element: 'hit', mult: 0.9, reach: 0, start: 4, active: 24, recover: 16, both: true, multi: 8, spin: true, down: false, aiMin: 0, aiMax: 70 },
  },
  stone: {
    a: { name: '氣功波', cost: 35, anim: 'cast', kind: 'proj', element: 'hit', mult: 2.4, reach: 0, start: 8, active: 0, recover: 20, proj: 'wave', speed: 2.6, life: 120, down: true, aiMin: 90, aiMax: 240 },
    b: { name: '升龍拳', cost: 25, anim: 'rising', kind: 'melee', element: 'hit', mult: 2.2, reach: -10, start: 3, active: 8, recover: 26, down: true, hop: 3.4, aiMin: 0, aiMax: 55 },
  },
  mist: {
    a: { name: '手裡劍', cost: 12, anim: 'a1', kind: 'proj', element: 'hit', mult: 0.9, reach: 0, start: 4, active: 0, recover: 10, proj: 'shuriken', speed: 6.5, life: 50, aiMin: 60, aiMax: 220 },
    b: { name: '瞬步斬', cost: 25, anim: 'a3', kind: 'teleport', element: 'hit', mult: 1.8, reach: 6, start: 3, active: 5, recover: 16, down: true, aiMin: 90, aiMax: 200 },
  },
  awake: {
    a: { name: '月牙斬', cost: 18, anim: 'a3', kind: 'proj', element: 'hit', mult: 2.2, reach: 0, start: 7, active: 0, recover: 14, proj: 'slash', speed: 5.6, life: 70, pierce: true, down: true, aiMin: 70, aiMax: 240 },
    b: { name: '亂舞斬', cost: 25, anim: 'a3', kind: 'melee', element: 'hit', mult: 1.2, reach: 6, start: 3, active: 32, recover: 12, both: true, multi: 6, spin: true, aiMin: 0, aiMax: 80 },
  },
  fusion: {
    a: { name: '冰火流星', cost: 25, anim: 'a2', kind: 'proj', element: 'fire', mult: 2.6, reach: 0, start: 7, active: 0, recover: 16, proj: 'comet', speed: 3.4, life: 100, pierce: true, down: true, aiMin: 60, aiMax: 260 },
    b: { name: '元素新星', cost: 40, anim: 'a3', kind: 'nova', element: 'ice', mult: 1.6, reach: 0, start: 8, active: 0, recover: 26, down: true, radius: 96, freeze: 50, aiMin: 0, aiMax: 90 },
  },
};

export const THROW: Skill = { name: '投擲', cost: 0, anim: 'a1', kind: 'throw', element: 'hit', mult: 1.6, reach: 0, start: 5, active: 0, recover: 12, proj: 'rock', speed: 4.5, life: 45, aiMin: 70, aiMax: 200 };

export type ItemKind = 'stick' | 'rock' | 'bun' | 'tonic';
export const itemInfo: Record<ItemKind, { name: string; blurb: string; hold: boolean }> = {
  stick: { name: '木棍', blurb: '拿著揮：傷害 ×1.5、距離 +18，打 8 下會斷', hold: true },
  rock: { name: '石頭', blurb: '拿著按攻擊就丟出去', hold: true },
  bun: { name: '肉包', blurb: '撿起來立刻回 35% 血量', hold: false },
  tonic: { name: '藥水', blurb: '撿起來立刻回 60 點技力', hold: false },
};
export const STICK_BONUS = { mult: 1.5, reach: 18, durability: 8 };
