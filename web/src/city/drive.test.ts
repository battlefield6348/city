import { describe, expect, it } from 'vitest';

import { accelAt, CAR, CAR_HALF_LEN, QUICK_SPEED, KILL_SPEED, MAX_LEAN, MAX_SPEED, MOTO, REVERSE_SPEED, carBox, drive, knock, lean, rammed, runOver, scrape, slide, stopAtCars, stopAtPeople, stronger, flatEffect, touchesCar, type DriveState, type Pose, type Slide } from './drive';
import type { Box } from './walk';

const bounds: Box = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const start = (o: Partial<DriveState> = {}): DriveState => ({ x: 0, z: 0, heading: 0, speed: 0, slip: 0, ...o });

// 按著同一組鍵開 seconds 秒（每格 0.05 秒）
function hold(
  s: DriveState,
  throttle: number,
  steer: number,
  seconds: number,
  boxes: Box[] = [],
  others = [] as Pose[],
  handbrake = false,
  h = CAR
) {
  for (let t = 0; t < seconds; t += 0.05) s = drive(s, { throttle, steer, handbrake }, 0.05, boxes, bounds, others, h);
  return s;
}

describe('drive', () => {
  it('油門沿車頭方向走（heading 0 朝 +z）', () => {
    const s = hold(start(), 1, 0, 7);
    expect(s.x).toBeCloseTo(0);
    expect(s.z).toBeGreaterThan(20);
  });

  // 直線開很久：場地要夠大，不然撞到邊界就停了
  const huge: Box = { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 };
  const far = (seconds: number, h = CAR) => {
    let s = start();
    for (let t = 0; t < seconds; t += 0.05) s = drive(s, { throttle: 1, steer: 0 }, 0.05, [], huge, [], h);
    return s;
  };

  it('0 到時速 120 約 1 秒（2026-11-06 使用者要求）', () => {
    expect(hold(start(), 1, 0, 0.8).speed).toBeLessThan(QUICK_SPEED);
    expect(hold(start(), 1, 0, 1.1).speed).toBeGreaterThanOrEqual(QUICK_SPEED);
  });

  it('過了時速 120 沒有極速、一直加速，越快加得越慢', () => {
    const at = [5, 15, 30, 60].map((t) => far(t).speed);
    for (let k = 1; k < at.length; k++) expect(at[k]).toBeGreaterThan(at[k - 1]!);
    expect(accelAt(QUICK_SPEED * 1.5, CAR)).toBeLessThan(accelAt(QUICK_SPEED * 1.1, CAR));
    expect(accelAt(QUICK_SPEED * 3, CAR)).toBeGreaterThan(0);
    // 120 → 200 約 10 秒（不會一下就飆上去）
    const v200 = 200 / 13.5;
    let s = start({ speed: QUICK_SPEED });
    let t = 0;
    for (; s.speed < v200 && t < 60; t += 0.05) s = drive(s, { throttle: 1, steer: 0 }, 0.05, [], huge, []);
    expect(t).toBeGreaterThan(7);
    expect(t).toBeLessThan(14);
  });

  it('在空中（air）速度保持，不吃油門、煞車、阻力', () => {
    const s = start({ speed: 12 });
    for (const throttle of [0, 1, -1]) expect(drive(s, { throttle, steer: 0, air: true }, 0.5, [], huge, []).speed).toBe(12);
  });

  it('有 cap 的車到 cap 就不再加速', () => {
    expect(far(20, { ...CAR, cap: 9.6 }).speed).toBeCloseTo(9.6);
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
    // 方框沒加半徑（跟 blockers(layout, 0) 一樣），車頭停在牆前
    const wall: Box = { minX: -50, maxX: 50, minZ: 10, maxZ: 20 };
    const s = hold(start(), 1, 0, 5, [wall]);
    expect(s.z).toBeLessThan(10 - CAR_HALF_LEN);
    expect(s.z).toBeGreaterThan(9.9 - CAR_HALF_LEN);
    expect(s.speed).toBeCloseTo(0);
    const slide = hold(start({ heading: Math.PI / 4 }), 1, 0, 5, [wall]);
    expect(slide.z).toBeLessThan(10);
    expect(slide.x).toBeGreaterThan(5); // 擦著牆會變慢，但一直往前滑
  });

  it('走路撞到車留在原地，往遠離的方向走得開；車身側面貼得比車頭近', () => {
    const car = { x: 0, z: 1, heading: 0 };
    expect(stopAtCars({ x: 0, z: -0.5 }, { x: 0, z: 0.3 }, [car])).toEqual({ x: 0, z: -0.5 });
    expect(stopAtCars({ x: 0, z: 0.3 }, { x: 0, z: 0.2 }, [car])).toEqual({ x: 0, z: 0.2 });
    expect(stopAtCars({ x: 0, z: -2 }, { x: 0, z: -1.5 }, [car])).toEqual({ x: 0, z: -1.5 });
    expect(stopAtCars({ x: 1, z: 1 }, { x: 0.5, z: 1 }, [car])).toEqual({ x: 0.5, z: 1 });
    expect(stopAtPeople({ x: 0, z: 0 }, { x: 0, z: 0.2 }, [{ x: 0, z: 0.4 }], 0.3)).toEqual({ x: 0, z: 0 });
  });

  it('兩台車並排開過去，車身沒碰到就不會撞（使用者回報原本隔一點距離也撞）', () => {
    const s = hold(start(), 1, 0, 3, [], [{ x: 0.7, z: 5, heading: 0 }]);
    expect(s.z).toBeGreaterThan(10);
  });

  it('從兩根桿子中間開得過去（使用者回報看起來過得去卻卡住）', () => {
    const pole = (x: number): Box => ({ minX: x - 0.04, maxX: x + 0.04, minZ: 5, maxZ: 5.08 });
    expect(hold(start(), 1, 0, 3, [pole(-0.45), pole(0.45)]).z).toBeGreaterThan(10);
    expect(hold(start(), 1, 0, 3, [pole(-0.2), pole(0.2)]).z).toBeLessThan(5);
  });

  it('轉向時車身卡進牆裡會被推出來，不會穿牆', () => {
    const wall: Box = { minX: 0.35, maxX: 10, minZ: -50, maxZ: 50 };
    const s = hold(start({ speed: 5 }), 1, -1, 2, [wall]);
    expect(s.x).toBeLessThan(0.35);
  });

  it('撞到別的車就停，往遠離的方向開得走', () => {
    const car = { x: 0, z: 8, heading: 0 };
    const s = hold(start(), 1, 0, 5, [], [car]);
    expect(car.z - s.z).toBeGreaterThanOrEqual(2 * CAR_HALF_LEN - 1e-6);
    expect(s.speed).toBeCloseTo(0);
    const back = hold(s, -1, 0, 2, [], [car]);
    expect(back.z).toBeLessThan(s.z);
  });

  it('撞到別的車會回報是哪一台', () => {
    const cars = [{ x: 5, z: 5, heading: 0 }, { x: 0, z: 1.5, heading: 0 }];
    expect(drive(start({ speed: 10 }), { throttle: 1, steer: 0 }, 0.05, [], bounds, cars).hit).toBe(1);
    expect(drive(start({ speed: 10 }), { throttle: 1, steer: 0 }, 0.05, [], bounds, []).hit).toBeNull();
  });
});

describe('drive 手煞車', () => {
  // 先開到全速再開始動作
  const cruising = () => hold(start(), 1, 0, 5);

  it('沒拉手煞車時開起來跟原本一樣：車照車頭方向走、不側滑', () => {
    let s = cruising();
    for (let t = 0; t < 1; t += 0.05) {
      const before = s;
      s = drive(s, { throttle: 1, steer: 1 }, 0.05, [], bounds, []);
      expect(s.slip).toBe(0);
      // 位移沿著這一格轉完的車頭方向，長度是車速 × dt
      expect(s.x - before.x).toBeCloseTo(Math.sin(s.heading) * s.speed * 0.05, 9);
      expect(s.z - before.z).toBeCloseTo(Math.cos(s.heading) * s.speed * 0.05, 9);
    }
  });

  it('拉手煞車轉彎時車身側滑、轉得比平常多', () => {
    const normal = hold(cruising(), 0, 1, 0.5);
    const drift = hold(cruising(), 0, 1, 0.5, [], [], true);
    expect(drift.heading).toBeGreaterThan(normal.heading);
    // 往左打（steer +1）車頭往 +x 偏，車還順著原本的方向滑，所以相對車身是往右滑（slip 為負）
    expect(drift.slip).toBeLessThan(-1);
  });

  it('放開手煞車後側滑慢慢收回（不是一放開就打正）', () => {
    const drift = hold(cruising(), 0, 1, 0.5, [], [], true);
    const soon = hold(drift, 1, 0, 0.1);
    expect(Math.abs(soon.slip)).toBeGreaterThan(Math.abs(drift.slip) * 0.3);
    const after = hold(drift, 1, 0, 3);
    expect(Math.abs(after.slip)).toBeLessThan(0.05);
  });

  it('放開手煞車後的慣性跟速度成正比：越快回正越慢（S125）', () => {
    const recover = (speed: number) => {
      let s = start({ speed, slip: -2 });
      for (let t = 0; t < 0.3; t += 0.05) s = drive(s, { throttle: 0, steer: 0 }, 0.05, [], bounds, []);
      return Math.abs(s.slip);
    };
    expect(recover(14)).toBeGreaterThan(recover(7));
    expect(recover(7)).toBeGreaterThan(recover(2));
  });

  it('拉手煞車會減速，不吃油門', () => {
    const before = cruising();
    const s = hold(before, 1, 0, 1, [], [], true);
    // S125 調輕（甩尾不要一下掉太多速）：一秒少約 3.5
    expect(s.speed).toBeLessThan(before.speed - 3);
    expect(s.speed).toBeGreaterThan(0);
  });

  it('側滑中撞牆照樣被擋住、不再往牆裡滑（S55 起會彈開）', () => {
    // 車頭朝 +z，左邊是 +x：slip 為正就往 +x 滑進牆裡
    const wall: Box = { minX: 1, maxX: 50, minZ: -50, maxZ: 50 };
    let s = start({ speed: 0, slip: 10 });
    for (let t = 0; t < 1; t += 0.05) s = drive(s, { throttle: 0, steer: 0, handbrake: true }, 0.05, [wall], bounds, []);
    expect(s.x).toBeLessThanOrEqual(1);
    expect(s.slip).toBeLessThanOrEqual(0.01);
  });

  it('轉向讓車身轉進牆裡被推出來、撞到別的車都不算撞擊、不彈（S55 審查：原本被放大成全速撞擊，機車一碰牆就甩人）', () => {
    // 車身一開始就壓進牆裡一點（斜著貼牆時轉向會這樣）
    const wall: Box = { minX: 0.9, maxX: 50, minZ: -50, maxZ: 50 };
    const r = drive({ x: 0.62, z: 0, heading: 0.5, speed: 6, slip: 0 }, { throttle: 1, steer: 0 }, 1 / 60, [wall], bounds, []);
    expect(r.impact).toBe(0);
    expect(r.speed).toBeGreaterThanOrEqual(0);
    const car = drive(start({ speed: 6 }), { throttle: 1, steer: 0 }, 0.1, [], bounds, [{ x: 0, z: 1.3, heading: 0 }]);
    expect(car.hit).toBe(0);
    expect(car.impact).toBe(0);
  });

  it('跳車後沒人開的車往前滑得比被撞開的遠，慢慢停（S55）', () => {
    const run = (v: Slide) => {
      let p: Pose = { x: 0, z: 0, heading: 0 };
      for (let t = 0; t < 10 && (v.vx || v.vz); t += 0.05) ({ pose: p, v } = slide(p, v, 0.05, [], bounds, []));
      return p.z;
    };
    const coast = run({ vx: 0, vz: MAX_SPEED, spin: 0, roll: 1 });
    expect(coast).toBeGreaterThan(8); // 時速 100 約滑 40 公尺（約 11 單位）
    expect(coast).toBeLessThan(14);
    expect(run({ vx: 0, vz: MAX_SPEED, spin: 0 })).toBeLessThan(coast / 3);
  });

  it('撞牆照力道往回彈、回報撞擊力道；擦過去不彈（S55）', () => {
    const wall: Box = { minX: -50, maxX: 50, minZ: 1, maxZ: 20 };
    const r = drive(start({ speed: 6 }), { throttle: 0, steer: 0 }, 0.1, [wall], bounds, []);
    expect(r.impact).toBeGreaterThan(5);
    expect(r.speed).toBeLessThan(-1); // 往回彈
    expect(r.z).toBeLessThan(1 - CAR_HALF_LEN);
    const free = drive(start({ speed: 6 }), { throttle: 0, steer: 0 }, 0.1, [], bounds, []);
    expect(free.impact).toBe(0);
  });

  it('斜著開時車身沒碰到細桿子就不會被擋（S55：原本照斜車的外框算，看起來沒碰到卻卡住）', () => {
    // 車頭朝 45 度沿 x = z 開，桿子在路線旁邊：離車身中線約 0.4（車身半寬 0.3），斜車的外框（半寬約 0.64）會碰到
    const pole: Box = { minX: 0.58, maxX: 0.62, minZ: -0.02, maxZ: 0.02 };
    let s: DriveState = { x: -1.5, z: -1.5, heading: Math.PI / 4, speed: 4, slip: 0 };
    for (let t = 0; t < 1; t += 1 / 60) s = drive(s, { throttle: 1, steer: 0 }, 1 / 60, [pole], bounds, []);
    expect(s.x + s.z).toBeGreaterThan(3); // 開過桿子了
  });

  it.each([0.1, 1 / 60])('按住手煞車和方向盤可以甩過 150 度，而且一直往同一邊轉、不來回抖（每格 %s 秒）', (dt) => {
    let s = cruising();
    const h0 = s.heading;
    for (let t = 0; t < 3; t += dt) {
      const before = s;
      s = drive(s, { throttle: 0, steer: 1, handbrake: true }, dt, [], bounds, []);
      expect(s.heading).toBeGreaterThanOrEqual(before.heading);
    }
    expect(s.heading - h0).toBeGreaterThan((150 * Math.PI) / 180);
  });
});

describe('knock', () => {
  it('正面撞：被撞的車往車頭方向彈出去、速度跟車速成正比、不轉', () => {
    const v = knock(start({ speed: 10 }), { x: 0, z: 1 });
    expect(v.vz).toBeGreaterThan(3);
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

  it('打橫側滑撞上去：照實際滑的方向和速度推開（車頭方向的速度是 0 也一樣）', () => {
    // 車頭朝 +z、往左（+x）滑：撞到左邊的車，它往 +x 被推開
    const v = knock(start({ speed: 0, slip: 8 }), { x: 1, z: 0 });
    expect(v.vx).toBeGreaterThan(3);
    expect(Math.abs(v.vz)).toBeLessThan(1e-9);
    expect(knock(start({ speed: 0, slip: 4 }), { x: 1, z: 0 }).vx).toBeLessThan(v.vx);
  });
});

describe('slide', () => {
  const pose = { x: 0, z: 0, heading: 0 };
  // 滑 seconds 秒（每格 0.05 秒）
  const run = (v: Slide, seconds: number, boxes: Box[] = [], others: Pose[] = []) => {
    let p = pose;
    for (let t = 0; t < seconds; t += 0.05) ({ pose: p, v } = slide(p, v, 0.05, boxes, bounds, others));
    return { p, v };
  };

  it('追上去又撞到正在滑的車：它原本滑得比較快就照舊滑，不會被慢的撞擊蓋掉而急停', () => {
    const fast = { vx: 0, vz: 4, spin: 0 };
    const slow = { vx: 0, vz: 1.5, spin: 0.2 };
    expect(stronger(fast, slow)).toBe(fast);
    expect(stronger(slow, fast)).toBe(fast);
    expect(stronger(undefined, slow)).toBe(slow);
  });

  // 摩擦力的調法：S54 前的極速 14（約時速 190）撞上去約 10 公尺內，現在的極速（時速 100）更短
  it('被撞的車只滑一小段：時速 190 撞上去約 10 公尺內、時速 80 公里約 4 公尺內（使用者回報滑太遠）', () => {
    const dist = (speed: number) => {
      let v = knock(start({ speed }), { x: 0, z: 1 });
      let p = { x: 0, z: 1, heading: 0 };
      for (let t = 0; t < 10 && (v.vx || v.vz); t += 0.05) ({ pose: p, v } = slide(p, v, 0.05, [], bounds, []));
      return Math.hypot(p.x, p.z - 1);
    };
    expect(dist(14)).toBeLessThan(3);
    expect(dist(14)).toBeGreaterThan(1);
    expect(dist(MAX_SPEED)).toBeLessThan(dist(14));
    expect(dist(6)).toBeLessThan(1);
  });

  it('滑一段慢慢停下，邊滑邊轉', () => {
    const { p, v } = run({ vx: 0, vz: 8, spin: 2 }, 5);
    expect(p.z).toBeGreaterThan(2);
    expect(v.vz).toBe(0);
    expect(p.heading).toBeGreaterThan(0);
  });

  it('滑到牆停在牆前、撞到別的車就停', () => {
    const wall: Box = { minX: -50, maxX: 50, minZ: 2, maxZ: 20 };
    const hitWall = run({ vx: 0, vz: 8, spin: 0 }, 2, [wall]);
    expect(hitWall.p.z).toBeLessThan(2 - CAR_HALF_LEN);
    expect(hitWall.v.vz).toBeCloseTo(0);
    const car = { x: 0, z: 3, heading: 0 };
    const hitCar = run({ vx: 0, vz: 8, spin: 0 }, 2, [], [car]);
    expect(car.z - hitCar.p.z).toBeGreaterThanOrEqual(2 * CAR_HALF_LEN - 1e-6);
    expect(hitCar.v.vz).toBe(0);
  });
});

describe('runOver（S33）', () => {
  const car = { x: 0, z: 0, heading: 0 }; // 車頭朝 +z，車長約 1.2、寬約 0.6
  const ahead = (v: number) => ({ x: 0, z: v }); // 往車頭方向開，車速 v

  it('車身碰到人：往人衝過來的速度超過門檻撞死，慢的把人推到車身外', () => {
    expect(runOver({ x: 0, z: 0.7 }, car, ahead(KILL_SPEED + 1))).toEqual({ kill: true });
    const r = runOver({ x: 0.2, z: 0.7 }, car, ahead(KILL_SPEED / 2))!;
    expect(r.kill).toBe(false);
    // 推出去之後不再碰到；正面碰到也往側面推（使用者決定：慢的推開、人活下來，不是被車一路往前推）
    expect(runOver(r.push!, car, ahead(KILL_SPEED / 2))).toBeNull();
    expect(r.push!.x).toBeGreaterThan(0.45);
    expect(r.push!.z).toBeCloseTo(0.7);
  });

  it('是車撞人才會死：自己跑去撞快車的側面、車尾只會被推開（使用者回報）', () => {
    const side = runOver({ x: 0.4, z: 0 }, car, ahead(10))!;
    expect(side.kill).toBe(false);
    expect(side.push!.x).toBeGreaterThan(0.4);
    expect(runOver({ x: 0, z: -0.7 }, car, ahead(10))!.kill).toBe(false);
  });

  it('被撞開橫著滑過來的車照實際滑的方向算：側面撞到人會死', () => {
    expect(runOver({ x: 0.4, z: 0 }, car, { x: KILL_SPEED + 1, z: 0 })).toEqual({ kill: true });
  });

  it('沒碰到就沒事；停著的車也不推（人自己走不進去）', () => {
    expect(runOver({ x: 2, z: 0 }, car, ahead(10))).toBeNull();
    expect(runOver({ x: 0, z: 0.7 }, car, ahead(0))).toBeNull();
  });

  it('車身是旋轉的長方形：車頭朝 +x 時，前方 0.7 碰到、側面 0.7 碰不到', () => {
    const east = { x: 0, z: 0, heading: Math.PI / 2 };
    expect(runOver({ x: 0.7, z: 0 }, east, { x: 5, z: 0 })).toEqual({ kill: true });
    expect(runOver({ x: 0, z: 0.7 }, east, { x: 5, z: 0 })).toBeNull();
  });
});

describe('爆胎（S35）', () => {
  const go = (flats: number, seconds: number) => {
    let s: DriveState = { x: 0, z: 0, heading: 0, speed: MAX_SPEED, slip: 0 }; // 全速時被打爆
    for (let t = 0; t < seconds; t += 0.05) s = drive(s, { throttle: 1, steer: 0, flats }, 0.05, [], bounds, []);
    return s;
  };
  it('爆越多越慢、全爆不到一成；一邊爆胎方向盤往那邊偏', () => {
    expect(flatEffect(0)).toEqual({ top: MAX_SPEED, pull: 0, wobble: 0 });
    expect(flatEffect(1 | 2).wobble).toBeGreaterThan(flatEffect(1).wobble); // 兩邊都爆不會抵消
    expect(flatEffect(1 | 4).top).toBeCloseTo(MAX_SPEED * 0.35);
    expect(flatEffect(15).top).toBeLessThan(MAX_SPEED * 0.1);
    expect(flatEffect(1).pull).toBeGreaterThan(0);
    expect(flatEffect(2 | 8).pull).toBeLessThan(0);
    expect(flatEffect(15).pull).toBe(0);
  });
  it('全速時左前爆胎、踩著油門直開：掉到 55% 速、車頭往左（+x）偏', () => {
    const ok = go(0, 2);
    const flat = go(1, 2);
    expect(ok.speed).toBeGreaterThan(MAX_SPEED); // 沒爆胎的一直加速（2026-11-06 起沒有極速）
    expect(flat.speed).toBeCloseTo(MAX_SPEED * 0.55);
    expect(ok.heading).toBe(0);
    expect(flat.heading).toBeGreaterThan(0.3);
  });
});

describe('scrape（擦到高架護欄）', () => {
  const at = (heading: number, speed: number) => ({ x: 0, z: 0, heading, speed, slip: 0 });
  it('斜斜擦過去：車頭轉成順著護欄、速度幾乎不掉', () => {
    // 往 +z 開、偏 10 度往 +x 撞上 x 方向的護欄，被往 −x 推回
    const s = scrape(at(0.17, 10), { x: -0.02, z: 0 });
    expect(Math.abs(s.heading)).toBeLessThan(1e-9);
    expect(s.speed).toBeGreaterThan(9.8);
    expect(s.x).toBeCloseTo(-0.02);
  });
  it('正面撞上去只減速、車頭不轉；往外走（沒撞進去）只搬位置', () => {
    const head = scrape(at(Math.PI / 2, 10), { x: -0.05, z: 0 });
    expect(head.heading).toBe(Math.PI / 2);
    expect(head.speed).toBeCloseTo(6);
    expect(scrape(at(-Math.PI / 2, 10), { x: -0.05, z: 0 }).speed).toBe(10);
  });
  it('倒車擦到：照車尾方向算，車頭還是朝前', () => {
    const s = scrape(at(Math.PI - 0.17, -10), { x: 0.02, z: 0 }); // 車頭往 −z 偏 +x，倒車是往 +z 偏 −x，撞上 −x 那側的護欄被往 +x 推回
    expect(s.speed).toBeLessThan(0);
    expect(Math.abs(Math.cos(s.heading))).toBeCloseTo(1, 6);
  });
});


describe('摩托車（S43）', () => {
  const bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
  const go = (h: typeof CAR, boxes: { minX: number; maxX: number; minZ: number; maxZ: number }[], seconds: number) => {
    let s: DriveState = { x: 0, z: 0, heading: 0, speed: 0, slip: 0 };
    for (let t = 0; t < seconds; t += 1 / 60) s = drive(s, { throttle: 1, steer: 0 }, 1 / 60, boxes, bounds, [], h);
    return s;
  };

  it('0.4 寬的縫：汽車卡住、摩托車鑽得過去', () => {
    // 兩根柱子夾出 x 在 -0.2～0.2 的縫，在前方 z 3～4
    const posts = [{ minX: -2, maxX: -0.2, minZ: 3, maxZ: 4 }, { minX: 0.2, maxX: 2, minZ: 3, maxZ: 4 }];
    expect(go(CAR, posts, 3).z).toBeLessThan(3);
    expect(go(MOTO, posts, 3).z).toBeGreaterThan(4);
  });

  it('起步比汽車快，轉得比較急', () => {
    expect(go(MOTO, [], 1).speed).toBeGreaterThan(go(CAR, [], 1).speed);
    const turn = (h: typeof CAR) => {
      let s: DriveState = { x: 0, z: 0, heading: 0, speed: 6, slip: 0 };
      for (let i = 0; i < 30; i++) s = drive(s, { throttle: 1, steer: 1 }, 1 / 60, [], bounds, [], h);
      return s.heading;
    };
    expect(turn(MOTO)).toBeGreaterThan(turn(CAR));
  });

  it('往左轉往左傾（負的），停著或直走不傾，有上限', () => {
    expect(lean(1, 10)).toBeLessThan(0);
    expect(lean(-1, 10)).toBeGreaterThan(0);
    expect(lean(0, 10)).toBeCloseTo(0);
    expect(lean(1, 0)).toBeCloseTo(0);
    expect(Math.abs(lean(10, 30))).toBeLessThanOrEqual(MAX_LEAN);
  });

  it('車身比汽車小：碰撞、擋人的方框跟著變', () => {
    expect(touchesCar({ x: 0.25, z: 0 }, { x: 0, z: 0, heading: 0 }, 0)).toBe(true);
    expect(touchesCar({ x: 0.25, z: 0 }, { x: 0, z: 0, heading: 0, body: MOTO.body }, 0)).toBe(false);
    const box = carBox({ x: 0, z: 0, heading: 0, body: MOTO.body }, 0);
    expect(box.maxX).toBeCloseTo(MOTO.body.w);
    expect(box.maxZ).toBeCloseTo(MOTO.body.len);
  });
});

describe('rammed', () => {
  const box = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
  const me: DriveState = { x: 0, z: 0, heading: 0, speed: 0, slip: 0 };

  it('從側面撞上：被推往撞的方向、打轉，之後幾格還在滑（不會馬上被抓地力收掉）', () => {
    const cop: DriveState = { x: -1, z: 0.3, heading: Math.PI / 2, speed: 7, slip: 0 }; // 從 −x 往 +x 撞過來，偏車頭
    const hit = rammed(me, cop);
    // 車頭朝 +z，左邊是 +x：往 +x 推是正的側滑
    expect(hit.slip).toBeGreaterThan(2);
    expect(Math.abs(hit.spin ?? 0)).toBeGreaterThan(0.1);
    let s: DriveState = hit;
    for (let i = 0; i < 30; i++) s = drive(s, { throttle: 0, steer: 0 }, 1 / 60, [], box, []);
    expect(s.x).toBeGreaterThan(0.5);
    expect(s.heading).not.toBeCloseTo(0, 1);
  });

  it('從後面追撞：往前推', () => {
    const cop: DriveState = { x: 0, z: -1.2, heading: 0, speed: 7, slip: 0 };
    expect(rammed({ ...me, speed: 2 }, cop).speed).toBeGreaterThan(3);
  });

  it('沒在靠近（你開得比後面的警車快）不變', () => {
    const cop: DriveState = { x: 0, z: -1.2, heading: 0, speed: 3, slip: 0 };
    const fast = { ...me, speed: 7 };
    expect(rammed(fast, cop)).toBe(fast);
  });

  it('轉速慢慢收掉', () => {
    let s: DriveState = { ...me, spin: 2 };
    for (let i = 0; i < 180; i++) s = drive(s, { throttle: 0, steer: 0 }, 1 / 60, [], box, []);
    expect(s.spin).toBeUndefined();
  });
});

describe('drive 坡度（S125：爬山不會越爬越快）', () => {
  const run = (grade: number, seconds: number, throttle = 1, speed = 6) => {
    let s = start({ speed });
    for (let t = 0; t < seconds; t += 0.05) s = drive(s, { throttle, steer: 0, grade }, 0.05, [], bounds, []);
    return s;
  };
  it('同樣踩油門，上坡比平地慢、下坡比平地快', () => {
    expect(run(0.5, 3).speed).toBeLessThan(run(0, 3).speed);
    expect(run(-0.5, 3).speed).toBeGreaterThan(run(0, 3).speed);
  });
  it('放開油門往上坡滑會停下來、不會越滑越快', () => {
    expect(run(0.5, 3, 0).speed).toBeLessThanOrEqual(0.3);
  });
  it('坡上水平走得比沿坡面少（陡坡不會看起來比較快）', () => {
    const flat = run(0, 1, 0, 6);
    const steep = run(1, 0.05, 0, 6);
    const step = (s: DriveState) => Math.hypot(s.x, s.z) / s.speed;
    expect(step(steep)).toBeLessThan(step(run(0, 0.05, 0, 6)));
    expect(flat.z).toBeGreaterThan(0);
  });
  it('停在不陡的坡上沒踩油門不會自己慢慢溜', () => {
    expect(run(0.3, 2, 0, 0).speed).toBe(0);
  });
});

describe('草坡爬坡上限（S143）', () => {
  const box = { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 };
  const climb = (grade: number, offroad: boolean, h = CAR) => {
    let s = { x: 0, z: 0, heading: 0, speed: 0, slip: 0 };
    for (let i = 0; i < 120; i++) s = drive(s, { throttle: 1, steer: 0, grade, offroad }, 1 / 60, [], box, [], h);
    return s.speed;
  };
  it('草坡越陡爬得越慢，超過上限往下滑；路上同坡度照舊爬得上', () => {
    expect(climb(0.2, true)).toBeGreaterThan(climb(0.5, true));
    expect(climb(0.5, true)).toBeGreaterThan(0);
    expect(climb(0.8, true)).toBeLessThan(0);
    expect(climb(0.8, false)).toBeGreaterThan(1);
  });
  it('climb 大的（坦克）同一個坡爬得上', () => {
    expect(climb(0.8, true, { ...CAR, accel: 5, climb: 1.2 })).toBeGreaterThan(0);
  });
});

describe('腳踏車、滑板車撞人（S158）', () => {
  it('soft：再快也只推開，fast 標出撞得夠快（騎士摔車）', () => {
    const car = { x: 0, z: 0, heading: 0, body: { len: 0.24, w: 0.08 } };
    const hard = runOver({ x: 0, z: 0.3 }, car, { x: 0, z: 2.2 });
    expect(hard?.kill).toBe(true);
    const soft = runOver({ x: 0, z: 0.3 }, car, { x: 0, z: 2.2 }, true);
    expect(soft?.kill).toBe(false);
    expect(soft?.push).toBeDefined();
    expect(soft?.fast).toBe(true);
    expect(runOver({ x: 0, z: 0.3 }, car, { x: 0, z: 0.5 }, true)?.fast).toBe(false);
  });
});
