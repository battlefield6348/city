import type { VoiceId } from '../sounds';

export type HeroId = 'ember' | 'tide' | 'cloud' | 'stone' | 'mist' | 'awake' | 'fusion' | 'thug' | 'brute';
export interface Hero { name: string; hp: number; speed: number; power: number; /** 攻擊打得到的距離（兩人中心點），照畫面上招式伸出去的長度量的 */ reach: number; foe?: boolean; hidden?: boolean; /** 只能由劇情機制變身出現，不能在選人畫面選 */ form?: boolean; role: string; blurb: string; /** 叫聲聲線（見 scripts/arcade-audio.py） */ voice: VoiceId }

export const heroes: Record<HeroId, Hero> = {
  ember: { name: '赤燼', hp: 90, speed: 1.5, power: 5, reach: 90, role: '火系使者', blurb: '動作快・火球遠攻、火焰衝刺突進', voice: 'mhi' },
  tide: { name: '寒潮', hp: 100, speed: 1.35, power: 4.5, reach: 90, role: '冰系使者', blurb: '命中減速・冰柱炸地、凍結控場', voice: 'm' },
  cloud: { name: '雲掌', hp: 110, speed: 1.4, power: 5.5, reach: 92, role: '劍士', blurb: '守得穩・劍氣遠斬、旋風斬清場、低血量可覺醒', voice: 'm' },
  stone: { name: '烈拳', hp: 140, speed: 1.05, power: 7, reach: 70, role: '武術家', blurb: '皮厚拳重・氣功波、升龍拳', voice: 'f3' },
  mist: { name: '霧影', hp: 95, speed: 1.9, power: 5, reach: 90, hidden: true, role: '忍者', blurb: '隱藏人物・最快、手裡劍、瞬步斬', voice: 'mhi' },
  awake: { name: '覺醒雲掌', hp: 110, speed: 1.4, power: 5.5, reach: 96, form: true, role: '覺醒戰士', blurb: '覺醒形態・月牙斬、亂舞斬', voice: 'm' },
  fusion: { name: '元素融合者', hp: 240, speed: 1.6, power: 6.5, reach: 100, form: true, role: '元素融合者', blurb: '冰火合流形態・冰火流星、元素新星', voice: 'mlo' },
  thug: { name: '混混', hp: 40, speed: 1.0, power: 3, reach: 50, foe: true, role: '敵人', blurb: '', voice: 'm' },
  brute: { name: '壯漢', hp: 90, speed: 0.8, power: 5, reach: 58, foe: true, role: '敵人', blurb: '', voice: 'mlo' },
};

export const baseRoster: HeroId[] = ['ember', 'tide', 'cloud', 'stone'];
export const rosterFor = (unlocked: boolean): HeroId[] => unlocked ? [...baseRoster, 'mist'] : baseRoster;
