import { expect, it, vi } from 'vitest';
import { CITY_THEMES } from './cityThemes';
import { cityRenderLooks, cityRenderOptions } from './cityRenderConfig';

it('skips future lighting configuration for ordinary cities or the legacy look', () => {
  const overrides = vi.fn(() => ({ fog: false }));
  expect(cityRenderLooks(CITY_THEMES.default, 'standard', cityRenderOptions('?lighting=debug'), overrides))
    .toEqual({ orbit: null, walk: null });
  expect(cityRenderLooks(CITY_THEMES.cyberpunk, 'standard', cityRenderOptions('?look=off&lighting=debug'), overrides))
    .toEqual({ orbit: null, walk: null });
  expect(overrides).not.toHaveBeenCalled();
});

it('applies debug settings only to walking and keeps explicit exclusions authoritative', () => {
  const options = cityRenderOptions('?lighting=debug&bloom=off&lookoff=local,street,fog');
  const defaults = cityRenderLooks(CITY_THEMES.cyberpunk, 'high', options, () => ({}));
  const debug = cityRenderLooks(CITY_THEMES.cyberpunk, 'high', options, () => ({ exposure: 0.42, fog: true, localLights: true }));
  expect(debug.orbit).toEqual(defaults.orbit);
  expect(debug.walk).toMatchObject({ exposure: 0.42, bloom: false, localLights: false, fog: false });
  expect(options.street).toBe(false);
});
