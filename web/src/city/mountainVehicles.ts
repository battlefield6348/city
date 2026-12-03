import * as THREE from 'three';
import { sliceY } from './kitModel';
export interface VehiclePart { name?: string; geo: THREE.BufferGeometry; map: THREE.Texture | null; color: THREE.Color; opacity: number }

/** 以既有 GLB 為基底；複製幾何與色票，不修改原跑車／機車。 */
export function mountainVehicle(source: VehiclePart[], kind: 'ae86' | 'nsr250r'): VehiclePart[] {
  const bounds = new THREE.Box3();
  for (const part of source) { part.geo.computeBoundingBox(); bounds.union(part.geo.boundingBox!); }
  const height = bounds.max.y - bounds.min.y;
  if (kind === 'ae86') return source.flatMap(part => {
    // 橘色車身換成白色，玻璃、輪胎、金屬、車燈保留；車身下側另外裁成黑色。
    const c = part.color;
    if (c.r > c.g * 1.8 && c.g > c.b * 1.8) {
      const cut = bounds.min.y + height * 0.37;
      const lower = sliceY(part.geo, -Infinity, cut), upper = sliceY(part.geo, cut, Infinity);
      return [
        { ...part, geo: lower, map: null, color: new THREE.Color('#272d31') },
        { ...part, geo: upper, map: null, color: new THREE.Color('#eeeade') }
      ].filter(p => p.geo.getAttribute('position').count > 0);
    }
    return [{ ...part, geo: part.geo.clone(), map: part.map?.clone() ?? null, color: part.color.clone() }];
  });
  return source.map(part => {
    const geo = part.geo.clone(); const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
    let pixels: ImageData | null = null;
    const img = part.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (img?.width && uv) {
      const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(img, 0, 0); pixels = ctx.getImageData(0, 0, img.width, img.height);
    }
    const colors: number[] = [], mask: number[] = [], color = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      color.copy(part.color);
      if (pixels && uv) {
        const x = Math.min(pixels.width - 1, Math.max(0, Math.floor(uv.getX(i) * pixels.width)));
        const y = Math.min(pixels.height - 1, Math.max(0, Math.floor((part.map!.flipY ? 1 - uv.getY(i) : uv.getY(i)) * pixels.height)));
        const k = (y * pixels.width + x) * 4;
        color.setRGB(pixels.data[k]! / 255, pixels.data[k + 1]! / 255, pixels.data[k + 2]! / 255).convertSRGBToLinear();
      }
      const hi = Math.max(color.r, color.g, color.b), lo = Math.min(color.r, color.g, color.b);
      // 黑輪胎與灰金屬保持原樣，只替換有彩度的車身色。
      const shell = hi - lo > 0.07 && hi > 0.08;
      if (shell) {
        const y = (pos.getY(i) - bounds.min.y) / Math.max(height, 0.001);
        color.set(y < 0.38 ? '#bd3444' : y < 0.58 ? '#315d91' : '#eeeade');
      }
      colors.push(color.r, color.g, color.b);
      mask.push(shell ? 1 : 0);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('paintMask', new THREE.Float32BufferAttribute(mask, 1)); // S226 烤漆只上車殼（換掉的那三色）
    return { ...part, geo, map: null, color: new THREE.Color('#ffffff') };
  });
}

/**
 * 一整塊的機車（S226）：把色票貼圖烤成頂點色，並標出車殼（有彩度的那幾塊，紅色油箱與整流罩）`paintMask`，
 * 烤漆、拉花、漆面、貼膜只上在車殼，座墊、輪胎、引擎、金屬照原色。外觀跟原本一樣（色票每塊只有一個顏色）。
 */
export function bakeBike<T extends VehiclePart>(source: T[]): T[] {
  return source.map((part): T => {
    const img = part.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    const geo = part.geo.clone();
    const uv = geo.getAttribute('uv');
    if (!img?.width || !uv || typeof document === 'undefined') return { ...part, geo };
    const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { ...part, geo };
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, img.width, img.height);
    const colors: number[] = [], mask: number[] = [], color = new THREE.Color();
    for (let i = 0; i < uv.count; i++) {
      const x = Math.min(px.width - 1, Math.max(0, Math.floor(uv.getX(i) * px.width)));
      const y = Math.min(px.height - 1, Math.max(0, Math.floor((part.map!.flipY ? 1 - uv.getY(i) : uv.getY(i)) * px.height)));
      const k = (y * px.width + x) * 4;
      const [r, g, b] = [px.data[k]! / 255, px.data[k + 1]! / 255, px.data[k + 2]! / 255];
      const hi = Math.max(r, g, b);
      mask.push(hi > 0.15 && (hi - Math.min(r, g, b)) / hi > 0.5 ? 1 : 0); // 有彩度的是車殼（棕色座墊約 0.34 不算）
      color.setRGB(r, g, b).convertSRGBToLinear().multiply(part.color);
      colors.push(color.r, color.g, color.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('paintMask', new THREE.Float32BufferAttribute(mask, 1));
    return { ...part, geo, map: null, color: new THREE.Color('#ffffff') };
  });
}

