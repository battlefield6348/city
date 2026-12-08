import { afterEach, expect, it } from 'vitest';
import { applyLiveQuality, cityRuntime, setCityTheme } from './cityRuntime';
import { CITY_THEMES } from './cityThemes';
import { KR } from './subRoadModel';

const roadPalette = { ...KR };
afterEach(() => {
  setCityTheme(CITY_THEMES.default);
  Object.assign(KR, roadPalette);
});

it('applies a live quality downgrade to both future looks without replacing their objects', () => {
  setCityTheme(CITY_THEMES.cyberpunk);
  const { orbitLook, walkLook } = cityRuntime;
  expect(orbitLook).not.toBe(walkLook);
  expect(walkLook).toMatchObject({ bloom: true });

  applyLiveQuality('low');

  expect(cityRuntime.quality).toBe('low');
  expect(cityRuntime.orbitLook).toBe(orbitLook);
  expect(cityRuntime.walkLook).toBe(walkLook);
  expect(orbitLook).toMatchObject({ bloom: false, reflection: 0 });
  expect(walkLook).toMatchObject({ bloom: false, reflection: 0 });
});
