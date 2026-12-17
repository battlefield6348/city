import { expect, it, vi } from 'vitest';
import { CityScene } from '../CityScene';
import { spellBook } from './spellBook';

function drawSpell(kind = 'repulse') {
  const scene = Object.assign(Object.create(CityScene.prototype) as {
    aimButton(button: number, down: boolean): void;
    endInk(cast?: boolean): void;
    loaded: { kind: string } | null;
    spellChargeAt: number | null;
  }, {
    ink: { pts: kind === 'tap' ? [{x:400,y:300}] : spellBook.find(p => p.kind === kind)!.points },
    spellInk: { size: () => ({ w: 800, h: 600 }), show: vi.fn(), draw: vi.fn() },
    castSelf: vi.fn(), shoot: vi.fn(), weapon: 'pistol', look: {}, firing: false, spellFx: {}, mySpells: [],
    events: { charge: vi.fn() }, wandReady: () => true, payMana: vi.fn(() => true),
    magicFeet: () => ({ x: 1, y: 0, z: 2 }), spellEffect: vi.fn(),
  });
  scene.spellChargeAt = null;
  scene.endInk();
  return scene;
}

it('右鍵畫完 W 只備法，左鍵按住才蓄力，放開只施放一次', () => {
  const scene = drawSpell();
  expect(scene.loaded?.kind).toBe('repulse');
  expect(scene.events.charge).not.toHaveBeenCalled();
  scene.aimButton(0, true);
  expect(scene.events.charge).toHaveBeenCalledWith(0);
  expect(scene.payMana).not.toHaveBeenCalled();
  scene.spellChargeAt = performance.now() / 1000 - 4;
  scene.aimButton(0, false);
  scene.aimButton(0, false);
  expect(scene.payMana).toHaveBeenCalledWith('repulse', 1);
  expect(scene.spellEffect).toHaveBeenCalledTimes(1);
  expect(scene.loaded).toBeNull();
});

it('蓄力中按右鍵取消，放開左鍵不扣魔也不施放', () => {
  const scene = drawSpell();
  scene.aimButton(0, true);
  scene.aimButton(2, true);
  scene.aimButton(0, false);
  expect(scene.events.charge).toHaveBeenLastCalledWith(null);
  expect(scene.loaded).toBeNull();
  expect(scene.payMana).not.toHaveBeenCalled();
  expect(scene.spellEffect).not.toHaveBeenCalled();
});

it.each(['shield', 'heart', 'star'])('%s 畫完不生效，放開左鍵才套用蓄力', kind => {
  const scene = drawSpell(kind);
  expect(scene.loaded?.kind).toBe(kind);
  scene.aimButton(0, true);
  expect(scene.castSelf).not.toHaveBeenCalled();
  scene.spellChargeAt = performance.now() / 1000 - 4;
  scene.aimButton(0, false);
  expect(scene.castSelf).toHaveBeenCalledWith(kind, 1);
});

it('未備法時按左鍵不發射', () => {
  const scene = drawSpell();
  scene.loaded = null;
  scene.aimButton(0, true);
  scene.aimButton(0, false);
  expect(scene.shoot).not.toHaveBeenCalled();
  expect(scene.events.charge).not.toHaveBeenCalled();
});

it.each(['tap', 'triangle', 'blackHole'])('%s 左鍵放開時才發射，施法威力使用按住的秒數', kind => {
  const scene = drawSpell(kind);
  Object.defineProperty(scene, 'onBroom', { value: true });
  scene.aimButton(0, true);
  expect(scene.shoot).not.toHaveBeenCalled();
  scene.spellChargeAt = performance.now() / 1000 - 2;
  scene.aimButton(0, false);
  expect(scene.shoot).toHaveBeenCalledWith('pistol', 0, expect.objectContaining({ kind, power: 0.5 }));
});

it('神羅天征魔力不足不觸發成功事件、不發封包', () => {
  const scene = drawSpell();
  scene.payMana.mockReturnValue(false);
  const spell = vi.fn();
  Object.assign(scene.events, {spell});
  scene.aimButton(0, true);
  scene.aimButton(0, false);
  expect(spell).not.toHaveBeenCalled();
  expect(scene.mySpells).toHaveLength(0);
});
