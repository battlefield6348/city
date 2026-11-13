import { expect, it } from 'vitest';
import { pixelSurfacePoint, rayTerrain } from './terrainAim';
import { OBLIQUE } from './grid';

it('山頂游標反投影保留原畫面位置，不能把 y=27 當成 y=0', () => {
  const cursor = { x: 8, z: 20 };
  const p = pixelSurfacePoint(cursor, () => 27.02);
  expect(p.x).toBe(8);
  expect(p.y).toBe(27.02);
  expect(p.z - OBLIQUE * p.y).toBeCloseTo(cursor.z, 4);
  expect(p.z - cursor.z).toBeGreaterThan(16);
});
it('在山坡及懸崖前緣，取最高可見表面而非反覆猜測高度', () => {
  const height = (p: { z: number }) => p.z >= 10 ? 25 : 0;
  const p = pixelSurfacePoint({ x: 0, z: 0 }, height);
  expect(p.y).toBe(25);
  expect(p.z).toBeCloseTo(15, 4);
});
it('下射山頂時在游標位置停止；射向空中保留射程', () => {
  const from = { x: 0, y: 35.3, z: 0 }, target = { x: 30, y: 27, z: 10 };
  const length = Math.hypot(target.x, target.y - from.y, target.z);
  const dir = { x: target.x / length, y: (target.y - from.y) / length, z: target.z / length };
  expect(rayTerrain(from, dir, 90, () => 27)).toBeCloseTo(length, 4);
  expect(rayTerrain(from, { x: 1, y: 0, z: 0 }, 90, () => 27)).toBeNull();
  expect(rayTerrain({ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, 90, () => 2)).toBe(0);
});
