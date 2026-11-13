import { describe, expect, it } from 'vitest';
import { OBLIQUE, PX } from './grid';
import { kaijuAngle, kaijuArt, kaijuDirection, kaijuMouth, KAIJU_DIRECTIONS, KAIJU_MOUTH, KAIJU_PALETTE } from './kaijuArt';
import { kaijuBeamPath, kaijuBreathPixels } from './kaijuBreath';

describe('怪獸方向圖與吐息共用嘴部', () => {
  it('負角度與跨圈轉向穩定，不把南向當成北向', () => {
    expect(kaijuDirection(0)).toBe(0);
    expect(kaijuDirection(Math.PI)).toBe(8);
    expect(kaijuDirection(-Math.PI / 2)).toBe(12);
    expect(kaijuDirection(Math.PI * 2)).toBe(0);
    expect(kaijuDirection(0.1)).toBe(0);
    expect(kaijuDirection(0.2)).toBe(1);
  });
  for (let direction = 0; direction < KAIJU_DIRECTIONS; direction++) {
    it(`方向 ${direction}：口腔亮點與光束起點對齊，瞄空中仍從嘴出發`, () => {
      const heading = direction * Math.PI * 2 / KAIJU_DIRECTIONS;
      const at = { x: 20, y: 3, z: -14, heading };
      const mouth = kaijuMouth(at);
      const target = { x: -5, y: 18, z: 12 };
      const path = kaijuBeamPath(at, target);
      expect(path.from.x).toBeCloseTo(mouth.x);
      expect(path.from.z).toBeCloseTo(mouth.z - mouth.y * OBLIQUE);
      expect(path.to).toEqual({ x: target.x, z: target.z - target.y * OBLIQUE });
      expect(mouth.y - at.y).toBe(KAIJU_MOUTH.y);
      expect(Math.hypot(mouth.x - at.x, mouth.z - at.z)).toBeCloseTo(KAIJU_MOUTH.z);
      const art = kaijuArt(direction, 0, 2);
      const mx = (mouth.x - at.x - art.x0) * PX;
      const mz = (mouth.z - at.z - KAIJU_MOUTH.y * OBLIQUE - art.z0) * PX;
      // 可見嘴口的中心本身必須亮，不能只在腹部／原骨架上另畫一束光。
      const pixel = (Math.floor(mz) * art.w + Math.floor(mx)) * 4;
      expect([...art.rgba.slice(pixel, pixel + 4)]).toEqual([255, 244, 213, 255]);
      expect(kaijuAngle(heading + 0.05)).toBeCloseTo(heading);
      const spans = kaijuBreathPixels(at, target, 0);
      expect(spans.some(r => path.from.x >= r.x - 1 / PX && path.from.x <= r.x + r.w + 1 / PX && path.from.z >= r.z - 1 / PX && path.from.z <= r.z + r.h + 1 / PX)).toBe(true);
    });
  }
  it('閉嘴、半開與吐息有不同口腔，腳底原點及畫布不跳動', () => {
    const frames = [kaijuArt(4, 0, 0), kaijuArt(4, 0, 1), kaijuArt(4, 0, 2), kaijuArt(4, 3, 2)];
    for (const f of frames) expect([f.w, f.h, f.x0, f.z0]).toEqual([frames[0]!.w, frames[0]!.h, frames[0]!.x0, frames[0]!.z0]);
    expect(frames[0]!.rgba).not.toEqual(frames[1]!.rgba);
    expect(frames[1]!.rgba).not.toEqual(frames[2]!.rgba);
    expect(frames[2]!.rgba).not.toEqual(frames[3]!.rgba);
  });
  it('所有方向的尾巴、爪及頭不碰畫布邊；限制 16 色與硬透明邊', () => {
    const palette = new Set(KAIJU_PALETTE.map(h => parseInt(h.slice(1), 16)));
    for (let d = 0; d < KAIJU_DIRECTIONS; d++) {
      for (const dying of [0, 1]) {
        const art = kaijuArt(d, 1, 0, dying);
        for (let j = 0; j < art.h; j++) for (let i = 0; i < art.w; i++) {
          const at = (j * art.w + i) * 4, alpha = art.rgba[at + 3]!;
          if (!alpha) continue;
          expect(alpha).toBe(255);
          expect(i > 0 && i < art.w - 1 && j > 0 && j < art.h - 1).toBe(true);
          const rgb = art.rgba[at]! * 65536 + art.rgba[at + 1]! * 256 + art.rgba[at + 2]!;
          if (!palette.has(rgb)) throw new Error(`unexpected palette color ${rgb}`);
        }
      }
    }
  });
  it('光束為像素橫列，嘴邊窄、外側脈動；零長度與壞座標不生幾何', () => {
    const at = { x: 0, y: 2, z: 0, heading: Math.PI / 2 };
    const mouth = kaijuMouth(at);
    const target = { x: mouth.x + 35, y: mouth.y, z: mouth.z };
    const path = kaijuBeamPath(at, target);
    const spans = kaijuBreathPixels(at, target, 0);
    expect(spans.length).toBeGreaterThan(0);
    for (const r of spans) for (const v of [r.x, r.z, r.w, r.h]) expect(v * PX).toBeCloseTo(Math.round(v * PX));
    const widthAt = (x: number) => {
      const rows = spans.filter(r => x >= r.x && x <= r.x + r.w);
      return Math.max(...rows.map(r => r.z + r.h)) - Math.min(...rows.map(r => r.z));
    };
    expect(widthAt(path.from.x)).toBeLessThan(widthAt(path.from.x + 6));
    expect(kaijuBreathPixels(at, mouth, 0)).toEqual([]);
    expect(kaijuBreathPixels(at, { x: NaN, y: 0, z: 0 }, 0)).toEqual([]);
  });
});
