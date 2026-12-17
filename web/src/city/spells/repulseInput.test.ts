import { expect, it, vi } from 'vitest';
import { CityScene } from '../CityScene';
import { spellBook } from './spellBook';

function drawW() {
  const scene = Object.assign(Object.create(CityScene.prototype) as {
    aimButton(button: number, down: boolean): void;
    endInk(cast?: boolean): void;
    loaded: { kind: string } | null;
    repulseAt: number | null;
  }, {
    ink: { pts: spellBook.find(p => p.kind === 'repulse')!.points, at: performance.now() - 5000 },
    spellInk: { size: () => ({ w: 800, h: 600 }), show: vi.fn(), draw: vi.fn() },
    weapon: 'pistol', look: {}, firing: false, spellFx: {}, mySpells: [],
    events: { charge: vi.fn() }, wandReady: () => true, payMana: vi.fn(() => true),
    magicFeet: () => ({ x: 1, y: 0, z: 2 }), spellEffect: vi.fn(),
  });
  scene.repulseAt = null;
  scene.endInk();
  return scene;
}

it('右鍵畫完 W 只備法，左鍵按住才蓄力，放開只施放一次', () => {
  const scene = drawW();
  expect(scene.loaded?.kind).toBe('repulse');
  expect(scene.events.charge).not.toHaveBeenCalled();
  scene.aimButton(0, true);
  expect(scene.events.charge).toHaveBeenCalledWith(0);
  expect(scene.payMana).not.toHaveBeenCalled();
  scene.repulseAt = performance.now() / 1000 - 4;
  scene.aimButton(0, false);
  scene.aimButton(0, false);
  expect(scene.payMana).toHaveBeenCalledWith('repulse', 1);
  expect(scene.spellEffect).toHaveBeenCalledTimes(1);
  expect(scene.loaded).toBeNull();
});

it('蓄力中按右鍵取消，放開左鍵不扣魔也不施放', () => {
  const scene = drawW();
  scene.aimButton(0, true);
  scene.aimButton(2, true);
  scene.aimButton(0, false);
  expect(scene.events.charge).toHaveBeenLastCalledWith(null);
  expect(scene.loaded).toBeNull();
  expect(scene.payMana).not.toHaveBeenCalled();
  expect(scene.spellEffect).not.toHaveBeenCalled();
});
