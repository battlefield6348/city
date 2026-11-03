import { describe, expect, it } from 'vitest';
import { NPC_KINDS, NPC_LOCAL, npcGreeting, npcPlacement, npcReaction } from './npcs';
import { SACRED_SPOTS, SITE_HALL } from './sacredSpots';
import type { Plaza } from './suburbs';

describe('聖地 NPC', () => {
  it('五位站在門口側邊，離每個動作點位至少一個人身位', () => {
    expect(NPC_KINDS).toHaveLength(5);
    for (const kind of NPC_KINDS) {
      const p = NPC_LOCAL[kind];
      const hall = SITE_HALL[kind];
      expect(Math.abs(p.x), kind).toBeGreaterThan(hall.half + 0.25);
      expect(p.z, kind).toBeGreaterThan(hall.front);
      for (const spot of Object.values(SACRED_SPOTS[kind]))
        expect(Math.hypot(p.x - spot.x, p.z - spot.z), kind).toBeGreaterThan(0.9);
    }
  });

  it('以建築朝向換算世界座標及面向', () => {
    const plaza = { kind: 'mazu', center: { x: 10, z: 20 }, rotY: Math.PI / 2, y: 2 } as Plaza;
    const p = npcPlacement(plaza);
    expect(p.x).toBeCloseTo(10 + NPC_LOCAL.mazu.z - 3);
    expect(p.z).toBeCloseTo(20 - NPC_LOCAL.mazu.x);
    expect(p.y).toBe(2);
    expect(p.heading).toBe(Math.PI / 2);
  });

  it('招呼循環，儀式回應依聖地及事件選擇', () => {
    for (const kind of NPC_KINDS) {
      expect(npcGreeting(kind, 0)).not.toBe(npcGreeting(kind, 1));
      expect(npcGreeting(kind, 3)).toBe(npcGreeting(kind, 0));
    }
    for (const event of ['holy', 'laugh', 'yin', 'qian', 'paper'] as const) expect(npcReaction('mazu', event, 0)).toBeTruthy();
    expect(npcReaction('sansa', 'moktak', 0)).toBeTruthy();
    expect(npcReaction('church', 'candle', 0)).toBeTruthy();
    expect(npcReaction('shrine', 'bell', 0)).toBeTruthy();
    expect(npcReaction('pyramid', 'meditate', 0)).toBeTruthy();
    expect(npcReaction('church', 'holy', 0)).toBeNull();
  });
});
