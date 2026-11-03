import { describe, expect, it } from 'vitest';
import { edgeScrollSpeed } from './dragAutoScroll';
describe('拖曳邊緣捲動', () => {
  it('上緣向上、下緣向下，中間與畫面外不捲動', () => {
    expect(edgeScrollSpeed(10, 0, 800)).toBeLessThan(0);
    expect(edgeScrollSpeed(790, 0, 800)).toBeGreaterThan(0);
    for (const y of [-1, 80, 400, 720, 801]) expect(edgeScrollSpeed(y, 0, 800)).toBe(0);
  });
  it('越接近邊緣越快，支援畫面內的小型捲動容器', () => {
    expect(Math.abs(edgeScrollSpeed(1, 0, 800))).toBeGreaterThan(Math.abs(edgeScrollSpeed(60, 0, 800)));
    expect(edgeScrollSpeed(205, 200, 300)).toBeLessThan(0);
    expect(edgeScrollSpeed(250, 200, 300)).toBe(0);
    expect(edgeScrollSpeed(295, 200, 300)).toBeGreaterThan(0);
    expect(edgeScrollSpeed(200, 200, 200)).toBe(0);
  });
});
