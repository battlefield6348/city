import { describe, expect, it } from 'vitest';
import { ODM_MAX_SPEED, napeInReach, stepOdm } from './odm';

type V = { x: number; y: number; z: number };
const run = (pos: V, vel: V, anchor: V | null, steps: number, ground = -Infinity, dt = 1 / 60) => {
  let s = { pos, vel, rope: anchor ? Math.hypot(pos.x - anchor.x, pos.y - anchor.y, pos.z - anchor.z) : 0 };
  const path = [s];
  for (let i = 0; i < steps; i++) {
    s = stepOdm(s.pos, s.vel, anchor, s.rope, { steer: null, reel: false }, dt);
    if (s.pos.y < ground) s.pos.y = ground;
    path.push(s);
  }
  return path;
};
const dist = (a: V, b: V) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('鉤索（S188）', () => {
  it('站在地上、釘點在高處：按著右鍵會往釘點飛起來，最後停在旁邊', () => {
    const anchor = { x: 10, y: 30, z: 0 };
    const path = run({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, anchor, 400, 0);
    expect(path[60]!.pos.y).toBeGreaterThan(3);
    expect(dist(path[path.length - 1]!.pos, anchor)).toBeLessThan(4);
  });

  it('原本的速度保留：側向有速度時飛的是弧線，不是直線', () => {
    const anchor = { x: 0, y: 20, z: 30 };
    const path = run({ x: 0, y: 10, z: 0 }, { x: 15, y: 0, z: 0 }, anchor, 30);
    expect(Math.max(...path.map((s) => s.pos.x))).toBeGreaterThan(3);
  });

  it('繩子只收不放，人不會比繩長遠', () => {
    const anchor = { x: 0, y: 20, z: 0 };
    const path = run({ x: -10, y: 20, z: 0 }, { x: -20, y: 0, z: 0 }, anchor, 100);
    for (let i = 1; i < path.length; i++) {
      expect(path[i]!.rope).toBeLessThanOrEqual(path[i - 1]!.rope + 1e-9);
      expect(dist(path[i]!.pos, anchor)).toBeLessThanOrEqual(path[i]!.rope + 1e-6);
    }
  });

  it('放開後保留速度沿切線飛出', () => {
    const anchor = { x: 0, y: 20, z: 0 };
    const path = run({ x: -10, y: 20, z: 0 }, { x: 0, y: 0, z: 0 }, anchor, 20);
    const at = path[path.length - 1]!;
    const free = stepOdm(at.pos, at.vel, null, 0, { steer: null, reel: false }, 1 / 60);
    expect(free.vel.x).toBeCloseTo(at.vel.x, 5);
    expect(Math.hypot(free.vel.x, free.vel.y)).toBeGreaterThan(3);
  });

  it('空白鍵拉得更快，速度有上限，Shift 往視線噴氣', () => {
    const anchor = { x: 0, y: 30, z: 0 };
    const slow = stepOdm({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, anchor, 30, { steer: null, reel: false }, 0.1);
    const fast = stepOdm({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, anchor, 30, { steer: null, reel: true }, 0.1);
    expect(fast.vel.y).toBeGreaterThan(slow.vel.y);
    const f = stepOdm({ x: 0, y: 0, z: 0 }, { x: 500, y: 0, z: 0 }, null, 0, { steer: null, reel: false }, 0.1);
    expect(Math.hypot(f.vel.x, f.vel.y, f.vel.z)).toBeLessThanOrEqual(ODM_MAX_SPEED + 1e-9);
    const g = stepOdm({ x: 0, y: 10, z: 0 }, { x: 0, y: 0, z: 0 }, null, 0, { steer: null, reel: false, gas: { x: 1, y: 0, z: 0 } }, 0.1);
    expect(g.vel.x).toBeGreaterThan(0.5);
  });
});

describe('定錨後的動作（2026-12-07）', () => {
  const anchor = { x: 0, y: 20, z: 0 };
  const at = { x: 0, y: 10, z: 10 }; // 釘點在 -z 方向上方
  const zero = { x: 0, y: 0, z: 0 };
  it('沒按 W／A／D：慣性保留、不往釘點拉（2026-12-08）；按 W 往釘點拉', () => {
    const idle = stepOdm(at, { x: 5, y: 0, z: 0 }, anchor, 15, { steer: null, reel: false, pull: false }, 0.1);
    const pull = stepOdm(at, zero, anchor, 15, { steer: null, reel: false, pull: true }, 0.1);
    expect(idle.vel.x).toBeCloseTo(5, 6);
    expect(idle.vel.y).toBeLessThan(0); // 受重力
    expect(pull.vel.z).toBeLessThan(-0.5);
  });
  it('A／D：沿跟繩子垂直的方向往左／右擺，繩長不變長', () => {
    const r = stepOdm(at, zero, anchor, 15, { steer: null, reel: false, pull: false, swing: { x: 1, y: 0, z: 0 } }, 0.1);
    const l = stepOdm(at, zero, anchor, 15, { steer: null, reel: false, pull: false, swing: { x: -1, y: 0, z: 0 } }, 0.1);
    expect(r.vel.x).toBeGreaterThan(0.5);
    expect(l.vel.x).toBeLessThan(-0.5);
    expect(dist(r.pos, anchor)).toBeLessThanOrEqual(15 + 1e-6);
  });
  it('按 A 盪完再按 W：側向慣性保留、同時往釘點收（2026-12-10）', () => {
    let s = { pos: at, vel: zero, rope: 15 };
    for (let i = 0; i < 20; i++) s = stepOdm(s.pos, s.vel, anchor, s.rope, { steer: null, reel: false, pull: false, swing: { x: 1, y: 0, z: 0 } }, 0.05);
    const side = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
    expect(side).toBeGreaterThan(5);
    const w = stepOdm(s.pos, s.vel, anchor, s.rope, { steer: null, reel: false, pull: true }, 0.05);
    expect(Math.hypot(w.vel.x, w.vel.y, w.vel.z)).toBeGreaterThan(side * 0.95); // 不會一按 W 就掉到只剩拉力
    expect(dist(w.pos, anchor)).toBeLessThan(dist(s.pos, anchor));
  });
  it('A／D 繞釘點圓周運動：跟釘點距離不變（2026-12-08）', () => {
    const r0 = dist(at, anchor);
    let s = { pos: at, vel: zero, rope: 15 };
    for (let i = 0; i < 60; i++) s = stepOdm(s.pos, s.vel, anchor, s.rope, { steer: null, reel: false, pull: false, swing: { x: 1, y: 0, z: 0 } }, 0.05);
    expect(dist(s.pos, anchor)).toBeCloseTo(r0, 3);
    expect(Math.abs(s.pos.x)).toBeGreaterThan(3);
  });
});

describe('napeInReach', () => {
  it('近距離哪個方向都砍得到，放寬的範圍只有背後才算', () => {
    expect(napeInReach(2.9, false)).toBe(true);
    expect(napeInReach(4.5, false)).toBe(false);
    expect(napeInReach(4.5, true)).toBe(true);
    expect(napeInReach(5.4, true)).toBe(false);
  });
});
