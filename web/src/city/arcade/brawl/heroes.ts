export type HeroId = 'ember' | 'tide' | 'cloud' | 'stone' | 'mist' | 'thug' | 'brute';
export interface Hero { name: string; hp: number; speed: number; power: number; foe?: boolean; hidden?: boolean; blurb: string }

export const heroes: Record<HeroId, Hero> = {
  ember: { name: '赤燼', hp: 90, speed: 1.5, power: 5, blurb: '赤刃・動作快' },
  tide: { name: '寒潮', hp: 100, speed: 1.35, power: 4.5, blurb: '寒刃・命中減速' },
  cloud: { name: '雲掌', hp: 110, speed: 1.4, power: 5.5, blurb: '刀客・守得穩' },
  stone: { name: '烈拳', hp: 140, speed: 1.05, power: 7, blurb: '徒手格鬥・皮厚' },
  mist: { name: '霧影', hp: 95, speed: 1.9, power: 5, hidden: true, blurb: '隱藏人物・最快' },
  thug: { name: '混混', hp: 40, speed: 1.0, power: 3, foe: true, blurb: '' },
  brute: { name: '壯漢', hp: 90, speed: 0.8, power: 5, foe: true, blurb: '' },
};

export const baseRoster: HeroId[] = ['ember', 'tide', 'cloud', 'stone'];
export const rosterFor = (unlocked: boolean): HeroId[] => unlocked ? [...baseRoster, 'mist'] : baseRoster;
