import { describe, it, expect } from 'vitest';
import { shortcut, OFFROAD_SPEED, type Offroad } from './shortcut';
import type { Route } from './roads';

// 沿 L 形道路：先往 +x 走 20、轉角、再往 +z 走 20
function lRoute(): Route {
  const points: Route['points'] = [];
  for (let x = 0; x <= 20; x += 2) points.push({ x, y: 0, z: 0, speed: 3.4 });
  for (let z = 2; z <= 20; z += 2) points.push({ x: 20, y: 0, z, speed: 3.4 });
  return { points, length: 40, seconds: 40 / 3.4 };
}
const line = (a: { x: number; z: number }, b: { x: number; z: number }) => {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)), out = [];
  for (let k = 1; k <= n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, y: 0, z: a.z + (b.z - a.z) * k / n });
  return out;
};

describe('阿伯捷徑', () => {
  it('空地上直接斜切，路線變短、起訖不變', () => {
    const r = shortcut(lRoute(), line);
    expect(r.length).toBeLessThan(30);
    expect(r.points[0]).toMatchObject({ x: 0, z: 0 });
    expect(r.points[r.points.length - 1]).toMatchObject({ x: 20, z: 20 });
    expect(r.points.some((p) => p.speed === OFFROAD_SPEED && p.x > 2 && p.z > 2)).toBe(true);
  });
  it('世界說不行就照原路', () => {
    const r = shortcut(lRoute(), () => null);
    expect(r.length).toBeCloseTo(40);
  });
  it('只准抄短段時只切轉角，切完的折角會減速', () => {
    const near: Offroad = (a, b) => Math.hypot(b.x - a.x, b.z - a.z) < 6 ? line(a, b) : null;
    const r = shortcut(lRoute(), near);
    expect(r.length).toBeLessThan(40);
    expect(r.length).toBeGreaterThan(30);
    expect(Math.min(...r.points.map((p) => p.speed))).toBeLessThanOrEqual(1.5);
  });
});
