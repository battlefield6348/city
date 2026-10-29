import { describe, expect, it } from 'vitest';

import { CAR_RADIUS, MAX_SPEED, REVERSE_SPEED, drive, knock, slide, stopAtCars, type DriveState, type Slide } from './drive';
import type { Box } from './walk';

const bounds: Box = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const start = (o: Partial<DriveState> = {}): DriveState => ({ x: 0, z: 0, heading: 0, speed: 0, ...o });

// 按著同一組鍵開 seconds 秒（每格 0.05 秒）
function hold(s: DriveState, throttle: number, steer: number, seconds: number, boxes: Box[] = [], others = [] as { x: number; z: number }[]) {
  for (let t = 0; t < seconds; t += 0.05) s = drive(s, { throttle, steer }, 0.05, boxes, bounds, others);
  return s;
}

describe('drive', () => {
  it('油門加速到最高速，沿車頭方向走（heading 0 朝 +z）', () => {
    const s = hold(start(), 1, 0, 5);
    expect(s.speed).toBeCloseTo(MAX_SPEED);
    expect(s.x).toBeCloseTo(0);
    expect(s.z).toBeGreaterThan(20);
  });

  it('往前開時按煞車先減速，停了再倒車，倒車有上限', () => {
    let s = hold(start(), 1, 0, 2);
    s = drive(s, { throttle: -1, steer: 0 }, 0.05, [], bounds, []);
    expect(s.speed).toBeGreaterThan(0);
    s = hold(s, -1, 0, 5);
    expect(s.speed).toBeCloseTo(-REVERSE_SPEED);
  });

  it('放開油門會慢慢停下', () => {
    const s = hold(hold(start(), 1, 0, 2), 0, 0, 10);
    expect(s.speed).toBe(0);
  });

  it('停著不能原地轉；往前時 A（steer +1）往 +x 偏，倒車時反過來', () => {
    expect(hold(start(), 0, 1, 1).heading).toBe(0);
    expect(hold(start(), 1, 1, 0.5).heading).toBeGreaterThan(0);
    expect(hold(start(), -1, 1, 0.5).heading).toBeLessThan(0);
  });

  it('正面撞牆停在牆前、速度歸零；斜著撞沿牆滑', () => {
    // 方框已經加上 CAR_RADIUS（跟 blockers(layout, CAR_RADIUS) 一樣），車身中心停在方框邊上
    const wall: Box = { minX: -50, maxX: 50, minZ: 10, maxZ: 20 };
    const s = hold(start(), 1, 0, 5, [wall]);
    expect(s.z).toBeLessThan(10);
    expect(s.z).toBeGreaterThan(9.9);
    expect(s.speed).toBeCloseTo(0);
    const slide = hold(start({ heading: Math.PI / 4 }), 1, 0, 5, [wall]);
    expect(slide.z).toBeLessThan(10);
    expect(slide.x).toBeGreaterThan(5); // 擦著牆會變慢，但一直往前滑
  });

  it('走路撞到車留在原地，往遠離的方向走得開', () => {
    const car = { x: 0, z: 1 };
    expect(stopAtCars({ x: 0, z: 0 }, { x: 0, z: 0.5 }, [car], 0.7)).toEqual({ x: 0, z: 0 });
    expect(stopAtCars({ x: 0, z: 0.5 }, { x: 0, z: 0.2 }, [car], 0.7)).toEqual({ x: 0, z: 0.2 });
    expect(stopAtCars({ x: 0, z: -2 }, { x: 0, z: -1.5 }, [car], 0.7)).toEqual({ x: 0, z: -1.5 });
  });

  it('撞到別的車就停，往遠離的方向開得走', () => {
    const car = { x: 0, z: 8 };
    const s = hold(start(), 1, 0, 5, [], [car]);
    expect(Math.hypot(s.x - car.x, s.z - car.z)).toBeGreaterThanOrEqual(2 * CAR_RADIUS - 1e-6);
    expect(s.speed).toBeCloseTo(0);
    const back = hold(s, -1, 0, 2, [], [car]);
    expect(back.z).toBeLessThan(s.z);
  });

  it('撞到別的車會回報是哪一台', () => {
    const cars = [{ x: 5, z: 5 }, { x: 0, z: 1.5 }];
    expect(drive(start({ speed: 10 }), { throttle: 1, steer: 0 }, 0.05, [], bounds, cars).hit).toBe(1);
    expect(drive(start({ speed: 10 }), { throttle: 1, steer: 0 }, 0.05, [], bounds, []).hit).toBeNull();
  });
});

describe('knock', () => {
  it('正面撞：被撞的車往車頭方向彈出去、速度跟車速成正比、不轉', () => {
    const v = knock(start({ speed: 10 }), { x: 0, z: 1 });
    expect(v.vz).toBeGreaterThan(5);
    expect(Math.abs(v.vx)).toBeLessThan(1e-9);
    expect(v.spin).toBeCloseTo(0);
    expect(knock(start({ speed: 4 }), { x: 0, z: 1 }).vz).toBeLessThan(v.vz);
  });

  it('偏一邊撞會往那邊偏、車頭往被推的那邊甩（不是甩回你的路線上）', () => {
    // 朝 +z 開、撞到前車的左後角（它的 −x 側）：它往 +x 偏，車頭也往 +x 甩，heading 變大
    const v = knock(start({ speed: 10 }), { x: 0.5, z: 1 });
    expect(v.vx).toBeGreaterThan(0);
    expect(v.spin).toBeGreaterThan(0);
    expect(knock(start({ speed: 10 }), { x: -0.5, z: 1 }).spin).toBeLessThan(0);
  });

  it('倒車撞到後面的車，往後推', () => {
    expect(knock(start({ speed: -3 }), { x: 0, z: -1 }).vz).toBeLessThan(0);
  });
});

describe('slide', () => {
  const pose = { x: 0, z: 0, heading: 0 };
  // 滑 seconds 秒（每格 0.05 秒）
  const run = (v: Slide, seconds: number, boxes: Box[] = [], others: { x: number; z: number }[] = []) => {
    let p = pose;
    for (let t = 0; t < seconds; t += 0.05) ({ pose: p, v } = slide(p, v, 0.05, boxes, bounds, others));
    return { p, v };
  };

  it('滑一段慢慢停下，邊滑邊轉', () => {
    const { p, v } = run({ vx: 0, vz: 8, spin: 2 }, 5);
    expect(p.z).toBeGreaterThan(3);
    expect(v.vz).toBe(0);
    expect(p.heading).toBeGreaterThan(0);
  });

  it('滑到牆停在牆前、撞到別的車就停', () => {
    const wall: Box = { minX: -50, maxX: 50, minZ: 2, maxZ: 20 };
    const hitWall = run({ vx: 0, vz: 8, spin: 0 }, 2, [wall]);
    expect(hitWall.p.z).toBeLessThan(2);
    expect(hitWall.v.vz).toBeCloseTo(0);
    const car = { x: 0, z: 3 };
    const hitCar = run({ vx: 0, vz: 8, spin: 0 }, 2, [], [car]);
    expect(Math.hypot(hitCar.p.x - car.x, hitCar.p.z - car.z)).toBeGreaterThanOrEqual(2 * CAR_RADIUS - 1e-6);
    expect(hitCar.v.vz).toBe(0);
  });
});
