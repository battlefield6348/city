import { describe, expect, it } from 'vitest';

import { flowDir, flowField, navGrid } from './navGrid';

describe('軍隊找路的格子（navGrid）', () => {
  // 一圈圍牆（像軍營），只在 +z 那面留 3 寬的大門；目標在圍牆外面北邊（−z）
  const walls = [
    { minX: -10, maxX: 10, minZ: -10.5, maxZ: -10 },
    { minX: -10.5, maxX: -10, minZ: -10, maxZ: 10 },
    { minX: 10, maxX: 10.5, minZ: -10, maxZ: 10 },
    { minX: -10, maxX: -1.5, minZ: 10, maxZ: 10.5 },
    { minX: 1.5, maxX: 10, minZ: 10, maxZ: 10.5 }
  ];
  const g = navGrid({ minX: -40, maxX: 40, minZ: -40, maxZ: 40 }, walls, 0.75);
  const dist = flowField(g, { x: 0, z: -30 });
  const walk = (from: { x: number; z: number }, steps: number) => {
    const p = { ...from };
    for (let i = 0; i < steps; i++) {
      const d = flowDir(g, dist, p);
      if (!d) break;
      p.x += d.x * 0.5;
      p.z += d.z * 0.5;
      expect(walls.some((b) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ), `${p.x},${p.z} 穿牆`).toBe(false);
    }
    return p;
  };
  it('從軍營裡面繞出大門、走到目標（不穿牆）', () => {
    const end = walk({ x: 0, z: 0 }, 400);
    expect(Math.hypot(end.x, end.z + 30)).toBeLessThan(1.5);
  });
  it('目標那格就算被擋也從它開始擴散；走不到的地方是 Infinity', () => {
    const boxed = navGrid({ minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, [{ minX: 4, maxX: 6, minZ: 4, maxZ: 6 }], 1);
    const d = flowField(boxed, { x: 5, z: 5 });
    expect(Math.min(...d)).toBe(0);
    expect(Number.isFinite(d[0]!)).toBe(true);
    const sealed = navGrid({ minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, [{ minX: 0, maxX: 10, minZ: 4.6, maxZ: 5.4 }], 1);
    expect(flowField(sealed, { x: 5, z: 1 })[9 * 10 + 5]).toBe(Infinity);
  });
});
