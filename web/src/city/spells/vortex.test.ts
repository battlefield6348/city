import { expect, it } from 'vitest';
import { spiralStroke, zigzagStroke } from './recognizer';
import { nextRuin, ruinShape } from './ruin';
import { distort, rng } from './testStrokes';
import { castOf, packSpell, parseSpells, snakeStroke, vortexStep } from './wandSpell';

it('魔杖的 S、內螺旋、Z 加上偏轉和手抖仍能分辨', () => {
  const rand = rng(13);
  for (const [points, kind] of [[snakeStroke, 'spiral'], [spiralStroke(2.5, 1, false), 'blackHole'], [zigzagStroke(false, false), 'zigzag']] as const) {
    for (let i = 0; i < 100; i++) {
      expect(castOf(distort(points, rand, { vertexJitter: 0.01, maxRotDeg: 12 })).kind).toBe(kind);
    }
  }
  expect(castOf([...snakeStroke].reverse()).kind).not.toBe('spiral');
});

it('黑洞封包保留圖案，建築收縮，旋風仍會捲起建築', () => {
  const c = castOf(spiralStroke(2.5, -1, false));
  const at = { x: 0, y: 0, z: 0 };
  const shot = parseSpells({ sp: [packSpell(c.kind, at, at, c.stroke, c.power)] })[0]!;
  expect(shot.kind).toBe('blackHole');
  expect(shot.stroke.length).toBeGreaterThan(2);
  expect(nextRuin(shot.kind, null)).toBe('implode');
  expect(ruinShape('implode', 2).size).toBe(0);
  expect(nextRuin('spiral', null)).toBe('lift');
});

it('渦流繞中心收攏，最後一步不越過中心', () => {
  const at = { x: 10, y: 0, z: 5 };
  const p = { x: 13, z: 5 };
  const delta = vortexStep(at, p, 0.2, 4);
  expect(delta.z).toBeGreaterThan(0);
  expect(Math.hypot(3 + delta.x, delta.z)).toBeLessThan(3);
  expect(vortexStep(at, p, 0.2, 0.2)).toEqual({ x: -3, z: 0 });
});
