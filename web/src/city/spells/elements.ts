import type { SpellShot } from './wandSpell';

export type ElementCast = Pick<SpellShot, 'from' | 'to' | 'power' | 'block'> & { kind: 'triangle' | 'water' };
export type ElementShot = ElementCast & { owner: number; id: number };
export type Clash = {
  phase: 'start' | 'score' | 'end' | 'cancel';
  a: ElementShot; b: ElementShot;
  clicks: [number, number]; ms: number;
};
export type ElementEvent = { phase: 'launch' | 'impact'; a: ElementShot } | Clash;
export type ClashHud = { fire: number; water: number; mine: 'triangle' | 'water'; ms: number };

// 兩側都用同一個比例移動交會點。差距大時仍留一小段給落後的一方。
export const pressure = (a: number, b: number) => 0.5 + 0.42 * Math.tanh((a - b) / 7);
