import { describe, expect, it } from 'vitest';
import {
  createLaborFactory,
  insideLaborFactory,
  LABOR_QUOTA,
  laborFactoryBoxes,
  laborSpawnPoint,
  mineOreOnce,
  nearestOreNode,
  nearLaborDoor,
  startInmateSentence,
  toggleLaborDoor,
} from './laborFactory';

describe('laborFactory（AI 城 UFO 勞改礦場工廠）', () => {
  it('被抓進廠會鎖門，挖滿配額後自動解鎖並可開關大門', () => {
    const f = createLaborFactory({ minX: -20, maxX: 20, minZ: -20, maxZ: 20 });
    startInmateSentence(f);
    const sp = laborSpawnPoint(f);
    expect(insideLaborFactory(f, sp)).toBe(true);
    expect(f.doorOpen).toBe(false);
    expect(laborFactoryBoxes(f, 0.2).length).toBe(6);

    // 還沒挖滿前按門會被擋
    const blocked = toggleLaborDoor(f);
    expect(blocked.ok).toBe(false);
    expect(f.doorOpen).toBe(false);

    // 走到第一個礦點挖滿 LABOR_QUOTA 次
    const orePt = { x: f.center.x - 2.0, z: f.center.z + 1.4 };
    const node = nearestOreNode(f, orePt, 0);
    expect(node).not.toBeNull();
    for (let i = 1; i < LABOR_QUOTA; i++) {
      const r = mineOreOnce(f, node!.id);
      expect(r.unlocked).toBe(false);
    }
    const last = mineOreOnce(f, node!.id);
    expect(last.unlocked).toBe(true);
    expect(f.doorOpen).toBe(true);
    expect(laborFactoryBoxes(f, 0.2).length).toBe(5);

    // 靠近大門可手動關再開
    expect(nearLaborDoor(f, { x: f.center.x, z: f.center.z - 2.8 }, 0)).toBe(true);
    expect(toggleLaborDoor(f).ok).toBe(true);
    expect(f.doorOpen).toBe(false);
    expect(toggleLaborDoor(f).ok).toBe(true);
    expect(f.doorOpen).toBe(true);
  });
});
