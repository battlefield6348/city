import { describe, expect, it } from 'vitest';
import { homeAt, homeLevelBoxes, HOME_STORY, HOME_EAST } from './costco';
import { garageGateBoxes, nearGarageGate, stepGarage } from './homeGarage';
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
    const p = { x: (b.minX + b.maxX) / 2, z: b.minZ, y: 0 };
    expect(nearGarageGate(home, p)).toBe(true);
    expect(nearGarageGate(home, { ...p, z: p.z + 1 })).toBe(true);
    expect(nearGarageGate(home, { ...p, z: p.z - 1 })).toBe(true);
    expect(nearGarageGate(home, { ...p, y: HOME_STORY })).toBe(false);
    expect(nearGarageGate(home, { ...p, z: p.z - 3 })).toBe(false);
    expect(nearGarageGate(home, { ...p, z: p.z - 2, radius: 0.8 })).toBe(true);
  });
});

describe('S172 二樓通行', () => {
  it('樓梯平台可走到書房、床邊、更衣室與主浴，隔間及家具不擋住門洞', () => {
    expect(home.renovationBarriers).toHaveLength(0);
    const boxes = homeLevelBoxes(home, HOME_STORY, PLAYER_RADIUS);
    const covers = (b: Box, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
    // 用實際角色半徑在二樓走網格，避免只驗門洞中心而漏掉沿路被家具截斷。
    const queue: [number, number][] = [[-220, -45]];
    const reached = new Set<string>();
    while (queue.length) {
      const [ix, iz] = queue.shift()!;
      const key = `${ix},${iz}`;
      if (reached.has(key)) continue;
      const x = ix / 100, z = iz / 100;
      if (x < -2.8 || x > 2.95 + HOME_EAST || z < -2.2 || z > -0.4) continue;
      if (boxes.some(b => covers(b, home.center.x + x, home.center.z + z))) continue;
      reached.add(key);
      for (const [dx, dz] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) queue.push([ix + dx!, iz + dz!]);
    }
    for (const [x, z] of [[-1.5, -1.4], [1.05, -1.25], [0.1, -1.45], [2.35 + HOME_EAST, -1.45]]) {
      expect(reached.has(`${Math.round(x! * 100)},${Math.round(z! * 100)}`), `房間落點 ${x},${z} 可達`).toBe(true);
    }
  });
});
