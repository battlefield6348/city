import type { CityTheme } from './cityThemes';
import { FUTURE_LOOK, WALK_LOOK, qualityLook, type FutureLook, type Quality } from './futureLook';

export function cityRenderOptions(search: string) {
  const query = new URLSearchParams(search);
  const disabled = new Set((query.get('lookoff') ?? '').split(',').filter(Boolean));
  return {
    bloom: query.get('bloom') !== 'off',
    futureLook: query.get('look') !== 'off',
    debugLighting: query.get('lighting') === 'debug',
    street: !disabled.has('street'),
    disabled,
  };
}

export function cityRenderLooks(
  theme: CityTheme,
  quality: Quality,
  options: ReturnType<typeof cityRenderOptions>,
  walkOverrides: () => Partial<FutureLook>,
) {
  if (!theme.neon || !options.futureLook) return { orbit: null, walk: null };
  const qualityPreset = qualityLook(quality);
  const enabled = (look: FutureLook): FutureLook => ({
    ...look,
    bloom: look.bloom && options.bloom && !options.disabled.has('bloom'),
    localLights: look.localLights && !options.disabled.has('local'),
    wet: look.wet && !options.disabled.has('wet'),
    grade: look.grade && !options.disabled.has('grade'),
    fog: look.fog && !options.disabled.has('fog'),
  });
  return {
    orbit: enabled({ ...FUTURE_LOOK, ...qualityPreset }),
    walk: enabled({
      ...FUTURE_LOOK,
      ...WALK_LOOK,
      ...qualityPreset,
      ...(options.debugLighting ? walkOverrides() : {}),
    }),
  };
}
