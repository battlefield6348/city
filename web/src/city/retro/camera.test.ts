import { describe, expect, it } from 'vitest';
import { clampParams, DEFAULT_RETRO, project, screenRight, screenUp, shearFactor, towardCamera, type RetroCamParams } from './camera';

const O = { x: 0, y: 0, z: 0 };
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('方向', () => {
  it('yaw 0 時畫面往上是北（−z）、往右是東', () => {
    const up = screenUp({ yaw: 0 });
    near(up.x, 0);
    near(up.z, -1);
    const r = screenRight({ yaw: 0 });
    near(r.x, 1);
    near(r.z, 0);
  });

  it('yaw 90 時畫面往上是東', () => {
    const up = screenUp({ yaw: 90 });
    near(up.x, 1);
    near(up.z, 0);
  });
});

describe.each(['tilt', 'shear'] as const)('%s 投影', (projection) => {
  const p: RetroCamParams = { ...DEFAULT_RETRO, projection, yaw: 30 };

  it('沿 towardCamera 排成一列的點畫在同一個位置（遮擋判斷的前提）', () => {
    const d = towardCamera(p);
    near(Math.hypot(d.x, d.y, d.z), 1);
    const a = project(p, O, { x: 1, y: 0.5, z: -2 });
    const b = project(p, O, { x: 1 + d.x * 7, y: 0.5 + d.y * 7, z: -2 + d.z * 7 });
    near(a.x, b.x);
    near(a.y, b.y);
  });

  it('越高畫得越上面、越往畫面上方的地面也越上面', () => {
    expect(project(p, O, { x: 0, y: 1, z: 0 }).y).toBeGreaterThan(0);
    const up = screenUp(p);
    expect(project(p, O, { x: up.x, y: 0, z: up.z }).y).toBeGreaterThan(0);
  });

  it('鏡頭在上方、畫面下方那一側（人南邊的高樓會擋住人）', () => {
    const d = towardCamera(p);
    expect(d.y).toBeGreaterThan(0);
    const up = screenUp(p);
    expect(d.x * up.x + d.z * up.z).toBeLessThan(0);
  });
});

describe('兩種投影的比例', () => {
  it('俯角一樣時，高度對地面深度的比例一樣', () => {
    const tilt = { ...DEFAULT_RETRO, projection: 'tilt' as const };
    const shear = { ...DEFAULT_RETRO, projection: 'shear' as const };
    const ratio = (p: RetroCamParams) => project(p, O, { x: 0, y: 1, z: 0 }).y / project(p, O, { x: 0, y: 0, z: -1 }).y;
    near(ratio(tilt), ratio(shear));
  });

  it('shear 的地面不變形、tilt 的地面照俯角壓扁', () => {
    near(project({ ...DEFAULT_RETRO, projection: 'shear', yaw: 0 }, O, { x: 0, y: 0, z: -1 }).y, 1);
    near(project({ ...DEFAULT_RETRO, projection: 'tilt', pitch: 30, yaw: 0 }, O, { x: 0, y: 0, z: -1 }).y, 0.5);
    near(shearFactor(45), 1);
  });
});

describe('clampParams', () => {
  it('超出範圍夾回、看不懂用預設', () => {
    expect(clampParams({ projection: 'x' as never, pitch: 200, yaw: -90, height: Number.NaN })).toEqual({ projection: DEFAULT_RETRO.projection, pitch: 80, yaw: 270, height: DEFAULT_RETRO.height });
  });
});
