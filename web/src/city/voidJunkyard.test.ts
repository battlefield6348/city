import { describe, expect, it } from 'vitest';
import {
  addJunkToVoid,
  createVoidJunkyard,
  enterVoidJunkyard,
  leaveVoidJunkyard,
  stepVoidJunkyard,
  VOID_PORTAL_R,
} from './voidJunkyard';

describe('voidJunkyard（異世界無重力垃圾場）', () => {
  it('支援 3D 無重力游泳移動、接收 UFO 吸來的物品，以及游進紫色蟲洞脫離', () => {
    const v = createVoidJunkyard([], () => 0.42);
    expect(v.items.length).toBe(110);

    addJunkToVoid(v, 'car', () => 0.3);
    addJunkToVoid(v, 'pig', () => 0.7);
    expect(v.items.length).toBe(112);

    enterVoidJunkyard(v);
    expect(v.active).toBe(true);

    // 朝 -Z（傳送門方向）無重力游泳推進
    const step1 = stepVoidJunkyard(v, 0.5, {
      forward: 1,
      right: 0,
      up: 0.4,
      lookX: 0,
      lookY: 0,
      lookZ: -1,
      rightX: 1,
      rightZ: 0,
    });
    expect(step1.exitedByPortal).toBe(false);
    expect(v.player.z).toBeLessThan(0);
    expect(v.player.y).toBeGreaterThan(0);

    // 移到紫色蟲洞傳送門內即可自動返回原城
    v.player.x = v.portal.x;
    v.player.y = v.portal.y;
    v.player.z = v.portal.z + VOID_PORTAL_R * 0.4;
    const exitStep = stepVoidJunkyard(v, 0.1, {
      forward: 0,
      right: 0,
      up: 0,
      lookX: 0,
      lookY: 0,
      lookZ: -1,
      rightX: 1,
      rightZ: 0,
    });
    expect(exitStep.exitedByPortal).toBe(true);
    expect(v.active).toBe(false);

    enterVoidJunkyard(v);
    leaveVoidJunkyard(v);
    expect(v.active).toBe(false);
  });
});
