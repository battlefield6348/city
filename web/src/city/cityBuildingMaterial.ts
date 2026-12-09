import * as THREE from 'three';
import { lookScale } from './futureLook';
import { type Series } from './futureCity';
import { FINISHES, seriesGeometry, type SeriesGeometry, type SeriesOpts } from './futureBuildings';
import { type Kit as ModelKit } from './model';
import { GLASS_BAND, GLASS_CELL } from './kitModel';
import { type KitMesh } from './cityModelAssets';
import type { CityTheme } from './cityThemes';

export const DIM_MIX = 0.88; // 變淡的建築往天空色混多少

// 換成類型色的色格（欄, 列；色票 8 欄 × 4 列）：Suburban 的綠屋頂；Commercial 的一樓底座與屋頂面（深灰）、遮雨棚（綠）。
// 牆的白、窗框的灰紫不動，看起來跟官網一樣，只有點綴帶類型色（查證見設計文件 S21「開工前提查證結果」）
export const ACCENT_CELLS: Record<ModelKit, [number, number][]> = {
  suburban: [[0, 1]],
  commercial: [[1, 2], [0, 1]]
};

const textureDataCache = new WeakMap<THREE.Texture, ImageData | null>();

function textureData(map: THREE.Texture): ImageData | null {
  if (textureDataCache.has(map)) return textureDataCache.get(map)!;
  const img = map.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!img?.width) return null; // 貼圖還沒好：不要記成「沒有」，下次再試
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return null; // 沒有 2D canvas（測試環境）：這棵樹不換季節色，但不能讓整座城市重建中斷
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, img.width, img.height);
  textureDataCache.set(map, data);
  return data;
}

/**
 * 四季換色用的幾何：每個頂點到貼圖上取它那個色格的顏色（這批模型的貼圖是一格一格的色票，頂點的 UV 就落在某一格），
 * 綠的（樹葉、灌木）乘上一個倍率變成 `tone` 給的這一季的顏色，其他（樹幹、花盆）不動，寫進頂點色（材質要開 `vertexColors`）。
 * 樹的葉子與樹幹在同一個網格裡（`tree-large_1` 一塊），所以不能只靠整個網格的 instance 色。沒有綠色頂點回 null。
 */
const seasonalCache = new WeakMap<KitMesh, Map<string, THREE.BufferGeometry | null>>();

/** `seasonalGeometry` 的快取：顏色只跟網格、季節、秋天的哪一種有關，每次重建城市都重算（clone 幾何、逐頂點取樣）太浪費；用的人拿到的是 clone。 */
export function seasonalGeometryCached(km: KitMesh, key: string, tone: (hex: string) => string): THREE.BufferGeometry | null {
  let byKey = seasonalCache.get(km);
  if (!byKey) seasonalCache.set(km, (byKey = new Map()));
  if (!byKey.has(key)) byKey.set(key, seasonalGeometry(km, tone));
  return byKey.get(key)?.clone() ?? null;
}

const seriesCache = new Map<string, SeriesGeometry>();

export function seriesGeometryCached(series: Series, o: SeriesOpts): SeriesGeometry {
  const key = `${series}|${o.w}|${o.d}|${o.h}|${o.seed}|${o.floor}`;
  let geo = seriesCache.get(key);
  if (!geo) seriesCache.set(key, (geo = seriesGeometry(series, o)));
  const out = {} as SeriesGeometry;
  for (const k of FINISHES) out[k] = geo[k]?.clone() ?? null;
  return out;
}

function seasonalGeometry(km: KitMesh, tone: (hex: string) => string): THREE.BufferGeometry | null {
  const uv = km.geo.getAttribute('uv');
  const tex = km.map ? textureData(km.map) : null;
  if (!uv || !km.map || !tex) return null;
  const geo = km.geo.clone();
  const colors = new Float32Array(uv.count * 3);
  const base = new THREE.Color();
  const target = new THREE.Color();
  const cache = new Map<number, [number, number, number]>(); // 同一格的頂點很多，每個色格只算一次
  let leafy = false;
  for (let i = 0; i < uv.count; i++) {
    const sx = Math.min(tex.width - 1, Math.max(0, Math.floor(uv.getX(i) * tex.width)));
    const sy = Math.min(tex.height - 1, Math.max(0, Math.floor((km.map.flipY ? 1 - uv.getY(i) : uv.getY(i)) * tex.height)));
    const k = (sy * tex.width + sx) * 4;
    const r = tex.data[k]!;
    const g = tex.data[k + 1]!;
    const b = tex.data[k + 2]!;
    let m = cache.get(r * 65536 + g * 256 + b);
    if (!m) {
      m = [1, 1, 1];
      if (g > r * 1.05 && g > b * 1.1) {
        base.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
        target.set(tone(`#${base.getHexString()}`));
        // 倍率上限 12：原色的紅、藍很小（綠色的葉子），要變成橘或白，倍率常常是 5～10 倍，夾在 4 的話顏色變不過去（第一版截圖：秋天只偏黃綠）
        m = [Math.min(12, target.r / Math.max(base.r, 0.02)), Math.min(12, target.g / Math.max(base.g, 0.02)), Math.min(12, target.b / Math.max(base.b, 0.02))];
        leafy = true;
      }
      cache.set(r * 65536 + g * 256 + b, m);
    } else if (m[0] !== 1 || m[1] !== 1 || m[2] !== 1) leafy = true;
    colors.set(m, i * 3);
  }
  if (!leafy) {
    geo.dispose();
    return null;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

// 把色票上指定的色格換成某個顏色：保留格子裡原本的明暗（漸層），格子的平均亮度對到該顏色
export function accentTexture(src: THREE.Texture, cells: [number, number][], color: THREE.Color) {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const g = canvas.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const hex = color.getHex(); // sRGB
  const rgb = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const cw = img.width / 8;
  const ch = img.height / 4;
  for (const [cx, cy] of cells) {
    const d = g.getImageData(cx * cw, cy * ch, cw, ch);
    const lum = (k: number) => 0.3 * d.data[k]! + 0.59 * d.data[k + 1]! + 0.11 * d.data[k + 2]!;
    let mean = 0;
    for (let k = 0; k < d.data.length; k += 4) mean += lum(k);
    mean /= d.data.length / 4;
    for (let k = 0; k < d.data.length; k += 4) {
      const s = Math.min(1.3, lum(k) / mean);
      for (let c = 0; c < 3; c++) d.data[k + c] = Math.min(255, rgb[c]! * s);
    }
    g.putImageData(d, cx * cw, cy * ch);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = src.flipY;
  tex.colorSpace = src.colorSpace;
  tex.magFilter = src.magFilter;
  tex.minFilter = src.minFilter;
  return tex;
}

// 夜間窗戶燈的玻璃色格與帷幕切層見 kitModel.ts 的 ensureGlassIds。
// 讓貼圖材質能逐棟變淡：每個 instance 一個 instanceDim（0 或 1），在 map_fragment（貼圖取色）之後往天空色混 DIM_MIX，
// 跟沒貼圖的 layer 把 instance 色往天空色混是同一個效果。sky 在建立時決定（換主題會重建）
// accent（S35）：給了色格就再加一個 instanceAccent（每棟的屋頂顏色，linear），貼圖落在那些色格（色票 8 欄 × 4 列）時乘上它；
// 色票的點綴格已換成保留明暗的白色（accentTexture），乘完跟原本「每種顏色換一張色票」一樣
export function dimInShader(mat: THREE.MeshLambertMaterial, sky: THREE.Color, theme: CityTheme, windowNight: { value: number }, accent?: { cells: [number, number][]; flipY: boolean }) {
  // three 照 onBeforeCompile 的原始碼快取 shader 程式：兩包的色格不同但函式原始碼一樣，不分開的話大樓會用到住宅的色格（截圖抓到）
  mat.customProgramCacheKey = () => (accent ? `accent:${JSON.stringify(accent.cells)}:${accent.flipY}` : 'dim');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.dimColor = { value: sky };
    let vs = 'attribute float instanceDim;\nvarying float vDim;\n';
    let fs = 'uniform vec3 dimColor;\nvarying float vDim;\n';
    let set = 'vDim = instanceDim;';
    let tint = '';
    let glow = '';
    if (accent) {
      vs += 'attribute vec3 instanceAccent;\nvarying vec3 vAccent;\nattribute float glassId;\nvarying float vGlass;\nvarying float vGlassY;\nvarying vec3 vInst;\n';
      fs += 'varying vec3 vAccent;\nvarying float vGlass;\nvarying float vGlassY;\nvarying vec3 vInst;\nuniform float windowNight;\n';
      set += ' vAccent = instanceAccent; vGlass = glassId; vGlassY = transformed.y; vInst = instanceMatrix[3].xyz;';
      shader.uniforms.windowNight = windowNight;
      // 色格的列從圖片上方數；貼圖 flipY 時 uv 的 y 從下方數
      const row = accent.flipY ? '3.0 - floor(vMapUv.y * 4.0)' : 'floor(vMapUv.y * 4.0)';
      const hit = accent.cells.map(([cx, cy]) => `(cell.x == ${cx.toFixed(1)} && cell.y == ${cy.toFixed(1)})`).join(' || ');
      const glassCell = `cell.x == ${GLASS_CELL[0].toFixed(1)} && cell.y == ${GLASS_CELL[1].toFixed(1)}`;
      // 團隊城市主題（S225）：牆（不是點綴、不是玻璃）照 theme.wall 壓暗
      const wallMul = theme.wallTint ? `vec3(${theme.wallTint.map((v) => (v * theme.wall).toFixed(3)).join(', ')})` : theme.wall.toFixed(2);
      const wall = theme.wall === 1 && !theme.wallTint ? '' : ` else if (!(${glassCell})) diffuseColor.rgb *= ${wallMul};`;
      const accentColor = theme.accentTint === 1 ? 'vAccent'
        : `mix(vec3(0.11, 0.13, 0.15), vAccent, ${theme.accentTint.toFixed(2)})`;
      tint = `\n\tvec2 cell = vec2(floor(vMapUv.x * 8.0), ${row});\n\tif (${hit}) diffuseColor.rgb *= ${accentColor};${wall}`;
      // 夜間窗戶隨機亮燈（2026-12-01 使用者：生活感、不要每間每層都亮）：玻璃色格，照「哪一棟（instance 位置）× 哪一扇（glassId）」雜湊；
      // 整片落地玻璃（glassId 小數 .5）再照模型高度切一層一層。每扇各有自己開燈的夜色門檻，天黑時陸續亮起來
      glow = `
	if (cell.x == ${GLASS_CELL[0].toFixed(1)} && cell.y == ${GLASS_CELL[1].toFixed(1)} && windowNight > 0.0) {
		// 常數 varying 內插後會有 1e-6 的誤差，直接 floor 會逐像素跳成斑點（截圖抓到）：先取整
		vec3 inst = floor(vInst * 10.0 + 0.5) * 0.1;
		float pane = floor(vGlass + 0.25);
		float band = fract(vGlass + 0.25) > 0.5 ? floor(vGlassY / ${GLASS_BAND.toFixed(2)}) : 0.0;
		float home = fract(sin(dot(inst, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
		vec3 key = inst + vec3(pane * 1.731, band * 7.13, pane * 0.37);
		float pick = fract(sin(dot(key, vec3(39.346, 11.135, 83.155))) * 43758.5453);
		float on = step(home, ${theme.windowHomes.toFixed(2)}) * step(pick, ${theme.windowLit.toFixed(2)}) * smoothstep(0.0, 0.08, windowNight - (0.3 + 0.4 * fract(pick * 17.0)));
		vec3 lamp = mix(vec3(${theme.lamps[0].map((v) => v.toFixed(2)).join(', ')}), vec3(${theme.lamps[1].map((v) => v.toFixed(2)).join(', ')}), step(0.75, fract(pick * 31.0)));
		totalEmissiveRadiance += lamp * on * (1.0 - vDim) * ${(theme.windowGain * lookScale('buildingGlow')).toFixed(2)};
	}${theme.accentGlow ? `\n\tif (${hit}) totalEmissiveRadiance += vAccent * ${(theme.accentGlow * lookScale('buildingGlow')).toFixed(2)} * (1.0 - vDim);` : ''}`;
    }
    shader.vertexShader = vs + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n\t${set}`);
    shader.fragmentShader =
      fs +
      shader.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>${tint}\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, dimColor, vDim * ${DIM_MIX.toFixed(2)});`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${glow}`);
  };
}
