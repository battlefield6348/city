import { describe, expect, it } from 'vitest';
import { bodyParts, paintFactor, parseCarMod, STOCK_MOD, TEXTURE_BOOST } from './carMod';

describe('carMod', () => {
  it('壞掉的設定當原廠，顏色轉小寫', () => {
    expect(parseCarMod(null)).toEqual(STOCK_MOD);
    expect(parseCarMod({ paint: 'red', neon: 3, wheel: 5, height: -1, neonFx: 'disco' })).toEqual(STOCK_MOD);
    expect(parseCarMod({ paint: '#C8102E', neon: '#2ec5ff' })).toEqual({ ...STOCK_MOD, paint: '#c8102e', neon: '#2ec5ff' });
    expect(parseCarMod({ rim: '#202225', wheel: 1.12, height: -0.035, camber: 0.17, light: '#8FD8FF', tint: 0.75, neonFx: 'chase' })).toEqual({ ...STOCK_MOD, rim: '#202225', wheel: 1.12, height: -0.035, camber: 0.17, light: '#8fd8ff', tint: 0.75, neonFx: 'chase' });
    expect(parseCarMod({ finish: 'pearl' }).finish).toBe('pearl');
    expect(parseCarMod({ finish: 'chrome' }).finish).toBe('stock');
    expect(parseCarMod({ livery: 'stripes', paint2: '#FFFFFF', wrap: 'carbon' })).toEqual({ ...STOCK_MOD, livery: 'stripes', paint2: '#ffffff', wrap: 'carbon' });
    expect(parseCarMod({ livery: 'flames', paint2: 'white', wrap: 'gold' })).toEqual(STOCK_MOD);
  });

  it('車身是面積最大、不暗的那塊，顏色接近的一起算；玻璃輪胎燈不算', () => {
    // 跑車：亮橘車身、暗橘下半、深色車窗、灰底盤、車燈
    const sports = [
      { rgb: [0.64, 0.27, 0.09], area: 10, textured: false },
      { rgb: [0.56, 0.23, 0.08], area: 4, textured: false },
      { rgb: [0.03, 0.03, 0.03], area: 12, textured: false },
      { rgb: [0.16, 0.16, 0.16], area: 6, textured: false },
      { rgb: [0.64, 0.07, 0.06], area: 0.5, textured: false }
    ] as const;
    expect(bodyParts(sports.map((p) => ({ ...p, rgb: [...p.rgb] as [number, number, number] })))).toEqual([0, 1]);
    // 有貼圖的超跑：最大那塊
    expect(bodyParts([{ rgb: [1, 1, 1], area: 20, textured: true }, { rgb: [0, 0, 0], area: 5, textured: false }])).toEqual([0]);
  });

  it('烤漆換算：原色乘上係數等於目標色', () => {
    const f = paintFactor([0.8, 0.1, 0.1], [0.28, 0.43, 0.64], false);
    expect(f[0] * 0.28).toBeCloseTo(0.8);
    expect(f[2] * 0.64).toBeCloseTo(0.1);
    // 藍色車身（紅色通道很暗）噴黃色：換算後還是黃色，不會被夾成綠色
    const blue = [0.017, 0.07, 0.34] as [number, number, number];
    const y = paintFactor([0.92, 0.6, 0.01], blue, false);
    expect(y[0] * blue[0]).toBeCloseTo(0.92, 2);
    expect(paintFactor([0.5, 0.5, 0.5], [1, 1, 1], true)).toEqual([0.5 * TEXTURE_BOOST, 0.5 * TEXTURE_BOOST, 0.5 * TEXTURE_BOOST]);
  });
});
