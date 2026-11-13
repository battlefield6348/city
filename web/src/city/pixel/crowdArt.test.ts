import { expect, it } from 'vitest';
import { ghostArt } from './crowdArt';
it('鬼魂有眼睛與下襬，與正常人物的圖集分開', () => {
  const ghost = ghostArt();
  expect(ghost.rgba.filter((_, i) => i % 4 === 3 && ghost.rgba[i]! > 0).length).toBeGreaterThan(60);
  expect(ghost.rgba.filter((_, i) => i % 4 === 0 && ghost.rgba[i] === 62).length).toBeGreaterThan(4);
});
