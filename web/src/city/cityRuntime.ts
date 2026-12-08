import { KR } from './subRoadModel';
import * as THREE from 'three';
import { QUALITY_LIGHTS, loadLookOverrides, loadQuality, setActiveLook, type FutureLook, type Quality } from './futureLook';
import { cityRenderLooks, cityRenderOptions } from './cityRenderConfig';
import { installFutureShaders, uninstallFutureShaders } from './futureShaders';
import { setUrbanOnly } from './model';
import { CITY_THEMES, type CityTheme } from './cityThemes';

// 團隊城市主題（S225）：換城市是整頁重新載入，建場景前 setCityTheme 設一次，著色器編譯時讀
interface CityRuntime {
  theme: CityTheme;
  quality: Quality;
  orbitLook: FutureLook | null;
  walkLook: FutureLook | null;
}

const runtime: CityRuntime = {
  theme: CITY_THEMES.default,
  quality: 'standard',
  orbitLook: null,
  walkLook: null,
};

export const cityRuntime: Readonly<CityRuntime> = runtime;
export const RENDER_OPTIONS = cityRenderOptions(typeof location === 'undefined' ? '' : location.search);

export function applyLiveQuality(quality: Quality) {
  runtime.quality = quality;
  if (quality !== 'low') return;
  if (runtime.orbitLook) Object.assign(runtime.orbitLook, { bloom: false, reflection: 0 });
  if (runtime.walkLook) Object.assign(runtime.walkLook, { bloom: false, reflection: 0 });
}

export function setCityTheme(t: CityTheme) {
  runtime.theme = t;
  runtime.quality = loadQuality(); // 兩種城市都照它限畫布像素倍率（QUALITY_PIXEL）；AI 城另外決定光影
  const { orbit, walk } = cityRenderLooks(t, runtime.quality, RENDER_OPTIONS, loadLookOverrides);
  runtime.orbitLook = orbit;
  runtime.walkLook = walk;
  if (runtime.walkLook) {
    installFutureShaders(runtime.walkLook, runtime.walkLook.localLights ? QUALITY_LIGHTS[runtime.quality] : 0);
  } else uninstallFutureShaders();
  setActiveLook(runtime.orbitLook);
  setUrbanOnly(t.neon);
  // AI 城（S227）：高架、匝道、地下道換夜色色票（KR 是模組層級的值，換城市整頁重新載入）
  if (t.neon) Object.assign(KR, { asphalt: '#2c3b50', line: '#708398', curb: '#8fa0b3', side: '#40556d', pillar: '#40556d', ceiling: '#23344a' });
}

// AI 城道路零件的染色：Kenney 貼圖的灰柏油往夜色藍灰帶（#23344A～#40556D），標線跟著變淡藍
export const ROAD_TINT = new THREE.Color(0.52, 0.64, 0.78);

/** 城市主題的去綠化（S225 2077 美術）：飽和度只留 runtime.theme.green、亮度跟著壓暗一點；green 是 1 原樣回傳 */
export function themeGreen(hex: string): string {
  if (runtime.theme.green === 1) return hex;
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h, hsl.s * runtime.theme.green, hsl.l * (0.5 + 0.5 * runtime.theme.green), THREE.SRGBColorSpace);
  return '#' + c.getHexString(THREE.SRGBColorSpace);
}
