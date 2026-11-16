import { describe, expect, it } from 'vitest';

import { CRASH_SINK, MAX_AIR, PLANE_BODY, planeSweep, stepPlane, TAKEOFF_SPEED, type PlaneInput, type PlaneState } from './plane';

const flat = () => 0;
const open = () => false;
const bounds = { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 };
const run = (s: PlaneState, input: PlaneInput, seconds: number, blocked: (p: { x: number; z: number }, y: number) => boolean = open) => {
  let crashed = false;
  for (let t = 0; t < seconds && !crashed; t += 1 / 60) ({ state: s, crashed } = stepPlane(s, input, 1 / 60, flat, blocked, bounds));
  return { s, crashed };
};
const parked: PlaneState = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0 };

describe('可以開的小飛機（S40-3）', () => {
  it('地上：油門加速、不拉起就一直在地上；煞車停得下來', () => {
    const { s } = run(parked, { throttle: 1, turn: 0, climb: 0 }, 5);
    expect(s.y).toBe(0);
    expect(s.speed).toBeGreaterThan(TAKEOFF_SPEED);
    expect(s.z).toBeGreaterThan(30);
    expect(run(s, { throttle: -1, turn: 0, climb: 0 }, 5).s.speed).toBe(0);
  });

  it('太慢拉起也起不來；夠快拉起就離地爬升', () => {
    const slow = { ...parked, speed: TAKEOFF_SPEED - 3 };
    expect(run(slow, { throttle: 0, turn: 0, climb: 1 }, 1).s.y).toBe(0);
    const fast = { ...parked, speed: TAKEOFF_SPEED + 2 };
    expect(run(fast, { throttle: 1, turn: 0, climb: 1 }, 3).s.y).toBeGreaterThan(5);
  });

  it('空中轉彎：機身往轉的那邊傾、方向一直轉；不會失速、也不超過最快', () => {
    const air = { ...parked, y: 30, speed: 20 };
    const { s } = run(air, { throttle: -1, turn: 1, climb: 0 }, 3);
    expect(s.roll).toBeGreaterThan(0.3);
    expect(s.heading).toBeGreaterThan(1);
    expect(s.speed).toBeGreaterThan(10);
    expect(run(air, { throttle: 1, turn: 0, climb: 0 }, 10).s.speed).toBeLessThanOrEqual(MAX_AIR);
  });

  it('慢慢下降落地沒事；壓著機頭衝下去、或斜著碰地就墜機', () => {
    const low = { ...parked, y: 1, speed: 12 };
    const soft = run(low, { throttle: 0, turn: 0, climb: -0.25 }, 3);
    expect(soft.crashed).toBe(false);
    expect(soft.s.y).toBe(0);
    expect(run({ ...parked, y: 10, speed: 30 }, { throttle: 1, turn: 0, climb: -1 }, 3).crashed).toBe(true);
    expect(run({ ...low, roll: 0.6 }, { throttle: 0, turn: 1, climb: -0.25 }, 3).crashed).toBe(true);
    expect(CRASH_SINK).toBeGreaterThan(0);
  });

  it('慢下來再按住 Shift 下降可以平安落地（街機式：先減速再下降）', () => {
    const slow = run({ ...parked, y: 6, speed: 11 }, { throttle: -1, turn: 0, climb: -1 }, 6);
    expect(slow.crashed).toBe(false);
    expect(slow.s.y).toBe(0);
  });

  it('撞到建築就墜機', () => {
    const wall = (p: { z: number }, y: number) => p.z > 20 && y < 10;
    expect(run({ ...parked, y: 5, speed: 20 }, { throttle: 0, turn: 0, climb: 0 }, 3, wall).crashed).toBe(true);
  });
});

describe('撞山（S143）', () => {
  const box = { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 };
  const hill = (p: { z: number }) => Math.max(0, (p.z - 10) * 0.8); // z 10 以後往上升 0.8
  it('平飛撞進往上升的山坡就墜機，不會貼著坡滑上去', () => {
    let s = { x: 0, y: 2, z: 0, heading: 0, pitch: 0, roll: 0, speed: 20 };
    let crashed = false;
    for (let i = 0; i < 200 && !crashed; i++) ({ state: s, crashed } = stepPlane(s, { throttle: 1, turn: 0, climb: 0 }, 0.05, hill, () => false, box));
    expect(crashed).toBe(true);
    expect(s.z).toBeLessThan(16);
  });
  it('前方是建築（blocked 擋）時不當成山坡，交給 blocked 撞樓', () => {
    const roof = (p: { z: number }) => (p.z > 3 ? 3 : 0);
    const blocked = (p: { z: number }, y: number) => p.z > 2.7 && y < 3; // 同場景：擋的範圍（外加 0.6）比屋頂（外加 0.3）大
    let s = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 6 };
    let r = stepPlane(s, { throttle: 0, turn: 0, climb: 0 }, 0.05, roof, blocked, box);
    for (let i = 0; i < 40 && !r.crashed; i++) r = stepPlane((s = r.state), { throttle: 0, turn: 0, climb: 0 }, 0.05, roof, blocked, box);
    expect(r.crashed).toBe(true);
    expect(s.z).toBeGreaterThan(2.2); // 開到 blocked 那一格才墜（撞樓會倒）；沒修前在樓前 1 單位（約 1.7）就被當成山坡墜機
  });
  it('平地上慢慢滑行經過人行道邊（高 0.05）不會墜機', () => {
    const curb = (p: { z: number }) => (p.z > 3 ? 0.05 : 0);
    let s = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 2 };
    for (let i = 0; i < 100; i++) {
      const r = stepPlane(s, { throttle: 0, turn: 0, climb: 0 }, 0.05, curb, () => false, box);
      expect(r.crashed).toBe(false);
      s = r.state;
    }
  });
});

describe('planeSweep（S65 撞人）', () => {
  const me = { x: 0, z: 0 };
  it('一格從人前面跳到人後面（中間沒停在人身上）也算撞到，快的撞死', () => {
    // 機頭朝 −z（heading π），這格從 z 3 開到 z −3：兩個端點都碰不到人
    expect(planeSweep(me, { x: 0, z: 3 }, { x: 0, z: -3, heading: Math.PI }, 20)).toEqual({ kill: true });
  });
  it('慢的推到機身側面外、沒掃到回 null', () => {
    const hit = planeSweep(me, { x: 0.3, z: 2 }, { x: 0.3, z: 1, heading: Math.PI }, 1);
    expect(hit?.kill).toBe(false);
    expect(Math.abs(hit!.push!.x - 0.3)).toBeGreaterThan(PLANE_BODY.w);
    expect(planeSweep(me, { x: 3, z: 3 }, { x: 3, z: -3, heading: Math.PI }, 20)).toBeNull();
  });
  it('一格移動太遠當成瞬移，不掃', () => {
    expect(planeSweep(me, { x: 0, z: 20 }, { x: 0, z: -20, heading: Math.PI }, 400)).toBeNull();
  });
});
