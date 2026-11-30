import { describe, expect, it } from 'vitest';
import { ATLAS_COLS, ATLAS_H, ATLAS_ROWS, ATLAS_W, DIRS, FRAMES_PER_DIR, FRAME_H, SPRITE_MODELS, dirOf, frameAt, frameIndex, framePixel, frameUv, modelIndex, spriteClipOf } from './spriteAtlas';

describe('圖集排法', () => {
  it('每一格都在圖集裡、彼此不重疊', () => {
    const seen = new Set<number>();
    for (let m = 0; m < SPRITE_MODELS.length; m++)
      for (let d = 0; d < DIRS; d++)
        for (const [clip, n] of [['idle', 2], ['walk', 6], ['run', 6]] as const)
          for (let f = 0; f < n; f++) {
            const i = frameIndex(m, d, clip, f);
            expect(seen.has(i)).toBe(false);
            seen.add(i);
            const p = framePixel(i);
            expect(p.y + FRAME_H).toBeLessThanOrEqual(ATLAS_H);
          }
    expect(seen.size).toBe(SPRITE_MODELS.length * DIRS * FRAMES_PER_DIR);
    expect(ATLAS_ROWS * ATLAS_COLS).toBeGreaterThanOrEqual(seen.size);
  });

  it('UV 照 flipY 從下往上算：第一格在最上面', () => {
    const uv = frameUv(0);
    expect(uv.u).toBe(0);
    expect(uv.v).toBeCloseTo(1 - FRAME_H / ATLAS_H);
    expect(frameUv(1).u).toBeCloseTo(24 / ATLAS_W);
  });

  it('超出範圍的張數繞回', () => {
    expect(frameIndex(0, 0, 'walk', 6)).toBe(frameIndex(0, 0, 'walk', 0));
    expect(frameIndex(0, -1, 'idle', 0)).toBe(frameIndex(0, 7, 'idle', 0));
  });
});

describe('方向與動作', () => {
  it('鏡頭北朝上時，面向 +z（朝鏡頭）是方向 0、面向東是方向 2', () => {
    expect(dirOf(0, 0)).toBe(0);
    expect(dirOf(Math.PI / 2, 0)).toBe(2);
    expect(dirOf(Math.PI, 0)).toBe(4);
    expect(dirOf(-Math.PI / 4, 0)).toBe(7);
  });

  it('鏡頭轉 90 度時畫面上的方向跟著轉', () => {
    expect(dirOf(0, 90)).toBe(2);
  });

  it('沒烤的動作一律待機', () => {
    expect(spriteClipOf('walk')).toBe('walk');
    expect(spriteClipOf('sprint')).toBe('run');
    expect(spriteClipOf('punch')).toBe('idle');
  });

  it('動作進度換成第幾張', () => {
    expect(frameAt('walk', 0)).toBe(0);
    expect(frameAt('walk', 0.99)).toBe(5);
    expect(frameAt('walk', 1.5)).toBe(3);
  });

  it('不認得的模型用第 0 個', () => {
    expect(modelIndex('female-b')).toBe(SPRITE_MODELS.indexOf('female-b'));
    expect(modelIndex('alien')).toBe(0);
  });
});
