import type { Look } from '../figure';

export type HeroId = 'ember' | 'tide' | 'cloud' | 'stone' | 'mist' | 'thug' | 'brute';
export interface Hero { name: string; hp: number; speed: number; power: number; look: Look; foe?: boolean; hidden?: boolean; blurb: string }

export const heroes: Record<HeroId, Hero> = {
  ember: { name: '赤燼', hp: 90, speed: 1.5, power: 5, blurb: '火拳・動作快', look: { skin: '#f0c49c', suit: '#d8452e', trim: '#ffcf72', hair: '#2a1a1a' } },
  tide: { name: '寒潮', hp: 100, speed: 1.35, power: 4.5, blurb: '冰掌・命中減速', look: { skin: '#e3bd9c', suit: '#2c8fc4', trim: '#d8f4ff', hair: '#e9f4ff' } },
  cloud: { name: '雲掌', hp: 110, speed: 1.4, power: 5.5, blurb: '武師・守得穩', look: { skin: '#e8b98f', suit: '#e8e0c6', trim: '#2f6a4f', hair: '#3b3b3b' } },
  stone: { name: '石磐', hp: 140, speed: 1.05, power: 7, blurb: '重拳・皮厚', look: { skin: '#c99872', suit: '#6c6a62', trim: '#c8a24a', hair: '#1a1a1a' } },
  mist: { name: '霧影', hp: 95, speed: 1.9, power: 5, hidden: true, blurb: '隱藏人物・最快', look: { skin: '#d8c6e6', suit: '#35294f', trim: '#b79bff', hair: '#8a6fd8' } },
  thug: { name: '混混', hp: 40, speed: 1.0, power: 3, foe: true, blurb: '', look: { skin: '#d6a47c', suit: '#7d4a39', trim: '#3a2a22', hair: '#1a1a1a' } },
  brute: { name: '壯漢', hp: 90, speed: 0.8, power: 5, foe: true, blurb: '', look: { skin: '#c28e66', suit: '#42584a', trim: '#232b25', hair: '#4a3020' } },
};

export const baseRoster: HeroId[] = ['ember', 'tide', 'cloud', 'stone'];
export const rosterFor = (unlocked: boolean): HeroId[] => unlocked ? [...baseRoster, 'mist'] : baseRoster;
