import { expect, it } from 'vitest';
import { scorchArt, SCORCH_SIZE } from './scorchPixel';

it('焦痕外緣透明，內部保留路面、不再是一整張黑圓盤', () => {
  const a = scorchArt(3);
  expect(a).toEqual(scorchArt(3));
  expect(a).not.toEqual(scorchArt(4));
  let opaque = 0, inside = 0, dark = 0;
  for (let y = 0; y < SCORCH_SIZE; y++) for (let x = 0; x < SCORCH_SIZE; x++) {
    const i = (y * SCORCH_SIZE + x) * 4;
    if (x === 0 || y === 0 || x === SCORCH_SIZE - 1 || y === SCORCH_SIZE - 1) expect(a[i + 3]).toBe(0);
    if (Math.hypot(x - 31.5, y - 31.5) < 22) {
      inside++;
      if (a[i + 3]! > 0) opaque++;
      if (a[i + 3]! > 180) dark++;
    }
    if (a[i + 3]) expect(Math.min(a[i]!, a[i + 1]!, a[i + 2]!)).toBeGreaterThan(55);
  }
  expect(opaque / inside).toBeLessThan(0.65);
  expect(opaque / inside).toBeGreaterThan(0.1);
  expect(dark / inside).toBeLessThan(0.25);
});
