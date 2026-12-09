import { describe, expect, it } from 'vitest';
import { homeAt, homeFloorY, homeLevelBoxes, onHome, HOME_STORY, HOME_EAST } from './costco';
import { carBox, CAR_HALF_LEN, CAR_HALF_W } from './drive';
import { garageGateBoxes, nearGarageGate, parkedOnGate, stepGarage } from './homeGarage';
import { PLAYER_RADIUS, type Box } from './walk';

const home = homeAt([{ x: 0, z: 0, width: 30, depth: 30 } as never])!;

describe('S172 自動車庫門', () => {
  it('開啟前仍擋人車、完全開啟才放行，離開兩秒後才關門', () => {
    let s = stepGarage({ open: 0, hold: 0 }, true, 0.5);
    expect(s.open).toBe(0.5);
    expect(garageGateBoxes(home, s.open, PLAYER_RADIUS)).toHaveLength(1);
    s = stepGarage(s, true, 0.5);
    expect(garageGateBoxes(home, s.open, PLAYER_RADIUS)).toHaveLength(0);
    s = stepGarage(s, false, 1.8);
    expect(s.open).toBe(1);
    s = stepGarage(s, false, 0.5);
    expect(s.open).toBeCloseTo(0.7);
    s = stepGarage(s, true, 0.3);
    expect(s.open).toBeCloseTo(1); // 正在關門又靠近，立即反向升起
    expect(s.hold).toBe(2);
    expect(stepGarage({ open: 0.5, hold: 1 }, false, 1.2).open).toBeCloseTo(0.8);
  });

  it('門內外、門下的玩家及車身會感應，二樓與遠處不會', () => {
    const b = home.garageGate;
    // 2026-12-01 起車庫門在西牆：門內外是 x 方向
    const p = { x: b.minX, z: (b.minZ + b.maxZ) / 2, y: 0 };
    expect(nearGarageGate(home, p)).toBe(true);
    expect(nearGarageGate(home, { ...p, x: p.x + 1 })).toBe(true);
    expect(nearGarageGate(home, { ...p, x: p.x - 1 })).toBe(true);
    expect(nearGarageGate(home, { ...p, y: HOME_STORY })).toBe(false);
    expect(nearGarageGate(home, { ...p, x: p.x - 3 })).toBe(false);
    expect(nearGarageGate(home, { ...p, x: p.x - 2, radius: 0.8 })).toBe(true);
  });
});

describe('S172 二樓通行', () => {
  it('樓梯平台可走到書房、床邊、更衣室與主浴，隔間及家具不擋住門洞', () => {
    expect(home.renovationBarriers).toHaveLength(0);
    const boxes = homeLevelBoxes(home, HOME_STORY, PLAYER_RADIUS);
    const covers = (b: Box, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
    // 用實際角色半徑在二樓走網格，避免只驗門洞中心而漏掉沿路被家具截斷。
    const step = 5;
    const grid = (v: number) => Math.round(v * 100 / step) * step;
    const queue: [number, number][] = [[grid((home.stair.x0 + home.stair.x1) / 2), grid(home.stair.z0) - step]];
    const reached = new Set<string>();
    while (queue.length) {
      const [ix, iz] = queue.shift()!;
      const key = `${ix},${iz}`;
      if (reached.has(key)) continue;
      const x = ix / 100, z = iz / 100;
      const p = { x: home.center.x + x, z: home.center.z + z };
      if (p.x < home.box.minX + PLAYER_RADIUS || p.x > home.box.maxX - PLAYER_RADIUS ||
          p.z < home.box.minZ + PLAYER_RADIUS || p.z > home.box.maxZ - PLAYER_RADIUS) continue;
      if (homeFloorY(home, p, HOME_STORY) !== HOME_STORY || boxes.some(b => covers(b, p.x, p.z))) continue;
      reached.add(key);
      queue.push([ix + step, iz], [ix - step, iz], [ix, iz + step], [ix, iz - step]);
    }
    const destinations = [
      { room: '書房椅', x: home.studyChairSpot.x - home.center.x, z: home.studyChairSpot.z - home.center.z },
      { room: '床邊', x: 1.05, z: -1.25 },
      { room: '更衣室', x: 0.1, z: -1.45 },
      { room: '主浴', x: 2.35 + HOME_EAST, z: -1.45 }
    ];
    for (const { room, x, z } of destinations) {
      expect(reached.has(`${grid(x)},${grid(z)}`), `${room}可從樓梯平台走到`).toBe(true);
    }
  });
});

describe('S201 車庫改裝', () => {
  const inside = (a: Box, b: Box) => a.minX >= b.minX && a.maxX <= b.maxX && a.minZ >= b.minZ && a.maxZ <= b.maxZ;
  const hit = (a: Box, b: Box) => a.maxX > b.minX && a.minX < b.maxX && a.maxZ > b.minZ && a.minZ < b.maxZ;
  const car = (p: { x: number; z: number; heading: number }) => carBox({ ...p, body: { len: CAR_HALF_LEN, w: CAR_HALF_W } }, 0);
  const bay = home.garageBay;
  const bayCar = car({ x: (bay.minX + bay.maxX) / 2, z: (bay.minZ + bay.maxZ) / 2, heading: -Math.PI / 2 });

  it('三個車位與改裝區都在車庫裡、彼此不重疊、不壓牆與門柱', () => {
    const cars = home.garageSlots.map(car);
    for (const c of [...cars, bayCar]) {
      expect(inside(c, home.garage)).toBe(true);
      expect(home.garageWalls.some((w) => hit(c, w))).toBe(false);
    }
    expect(inside(bay, home.garage)).toBe(true);
    cars.forEach((c, i) => {
      expect(hit(c, bay)).toBe(false);
      cars.slice(i + 1).forEach((d) => expect(hit(c, d)).toBe(false));
    });
  });

  it('車庫門在西牆：西邊兩台車位、升降平台的車直直往西開出去不擦到門柱、不撞到前面的車', () => {
    const cars = home.garageSlots.map(car);
    for (const lane of [car(home.garageSlots[0]!), car(home.garageSlots[2]!), bayCar]) {
      const out = { ...lane, minX: home.garageGate.minX - 1 };
      expect(home.garageWalls.some((w) => hit(out, w))).toBe(false);
      if (lane === bayCar) cars.forEach((c) => expect(hit(out, c)).toBe(false));
    }
  });

  it('停在車位、改裝區的車不撐開車庫門，壓在門洞底下的才撐開', () => {
    for (const s of home.garageSlots) expect(parkedOnGate(home, car(s))).toBe(false);
    expect(parkedOnGate(home, bayCar)).toBe(false);
    const g = home.garageGate;
    expect(parkedOnGate(home, car({ x: g.minX, z: (g.minZ + g.maxZ) / 2, heading: -Math.PI / 2 }))).toBe(true);
  });

  it('住家範圍（可以下車）包含整個車庫與門前', () => {
    const g = home.garage;
    for (const p of [{ x: g.minX + 0.1, z: g.minZ + 0.1 }, { x: g.maxX - 0.1, z: g.maxZ - 0.1 }, { x: g.minX - 1, z: (g.minZ + g.maxZ) / 2 }]) expect(onHome(home, p)).toBe(true);
  });
});
