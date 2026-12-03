import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sliceY } from './kitModel';
export interface VehiclePart { name?: string; geo: THREE.BufferGeometry; map: THREE.Texture | null; color: THREE.Color; opacity: number }

/**
 * 機車色票的分區（S226 後續，烤漆、座墊、車架分開改）：sRGB 0～1 的顏色 → `paintMask` 的值。
 * 1 車殼（有彩度）、2 座墊（暗棕：摩托車色票的 80,62,53）、3 車架／輪框（中灰 128）、0 其他（輪胎、白色零件）。
 */
export function bikeZone(r: number, g: number, b: number): number {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), sat = hi > 0 ? (hi - lo) / hi : 0;
  if (hi > 0.15 && sat > 0.5) return 1;
  if (hi > 0.22 && hi < 0.42 && sat > 0.2) return 2;
  if (hi > 0.4 && hi < 0.62 && sat < 0.1) return 3;
  return 0;
}

/**
 * 重機的座墊（S226 後續）：motorcycle.glb 的座墊跟輪胎、引擎同一格黑色，顏色分不出來，改照位置挑——
 * 還沒分區（0）的黑色頂點、高過整台 55%、在車身中線後面（原檔 +z 是車尾，`fitVehicle` 轉 π 之前）就當座墊（2）。
 * 只適用 motorcycle.glb 與由它改出的 NSR，瀏覽器截圖確認過。
 */
function markRearSeat<T extends VehiclePart>(parts: T[]): T[] {
  const bb = new THREE.Box3();
  for (const p of parts) { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox!); }
  const cz = (bb.min.z + bb.max.z) / 2, cut = bb.min.y + (bb.max.y - bb.min.y) * 0.55;
  for (const p of parts) {
    const pos = p.geo.getAttribute('position'), col = p.geo.getAttribute('color'), mask = p.geo.getAttribute('paintMask');
    if (!col || !mask) continue;
    for (let i = 0; i < pos.count; i++) {
      if (mask.getX(i) !== 0 || Math.max(col.getX(i), col.getY(i), col.getZ(i)) >= 0.05) continue;
      if (pos.getY(i) > cut && pos.getZ(i) > cz) mask.setX(i, 2);
    }
  }
  return parts;
}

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
  return markRearSeat(source.map(part => {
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
      const srgb = color.clone().convertLinearToSRGB();
      const zone = shell ? 1 : bikeZone(srgb.r, srgb.g, srgb.b);
      if (shell) {
        const y = (pos.getY(i) - bounds.min.y) / Math.max(height, 0.001);
        color.set(y < 0.38 ? '#bd3444' : y < 0.58 ? '#315d91' : '#eeeade');
      }
      colors.push(color.r, color.g, color.b);
      mask.push(zone);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('paintMask', new THREE.Float32BufferAttribute(mask, 1)); // S226 烤漆只上車殼（換掉的那三色）
    return { ...part, geo, map: null, color: new THREE.Color('#ffffff') };
  }));
}

/**
 * 一整塊的機車（S226）：把色票貼圖烤成頂點色，並標出車殼（有彩度的那幾塊，紅色油箱與整流罩）`paintMask`，
 * 烤漆、拉花、漆面、貼膜只上在車殼，座墊、輪胎、引擎、金屬照原色。外觀跟原本一樣（色票每塊只有一個顏色）。
 */
export function bakeBike<T extends VehiclePart>(source: T[]): T[] {
  return markRearSeat(source.map((part): T => {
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
      mask.push(bikeZone(r, g, b)); // 有彩度的是車殼、暗棕座墊、中灰車架（S226）
      color.setRGB(r, g, b).convertSRGBToLinear().multiply(part.color);
      colors.push(color.r, color.g, color.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('paintMask', new THREE.Float32BufferAttribute(mask, 1));
    return { ...part, geo, map: null, color: new THREE.Color('#ffffff') };
  }));
}

/**
 * 沒有貼圖、每塊零件一種材質的機車（S226 小綿羊）：整台合成一塊，材質顏色寫成頂點色，
 * `zones` 照材質名稱給 `paintMask`（1 車殼、2 座墊、3 車架／輪框，沒列的 0），之後跟 `bakeBike` 的機車同一套著色器。
 */
export function bakeByMaterial<T extends VehiclePart & { mat?: string }>(source: T[], zones: Record<string, number>): T[] {
  if (!source.length) return source;
  const geos = source.map((part) => {
    const g = (part.geo.index ? part.geo.toNonIndexed() : part.geo.clone());
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const n = g.getAttribute('position').count;
    const c = part.color;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => [c.r, c.g, c.b][k % 3]!), 3));
    g.setAttribute('paintMask', new THREE.Float32BufferAttribute(new Array(n).fill(zones[part.mat ?? ''] ?? 0), 1));
    return g;
  });
  const merged = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  if (!merged) return source;
  source.forEach((p) => p.geo.dispose());
  const shell = Object.keys(zones).find((k) => zones[k] === 1); // 合成一塊後材質名稱記成車殼那個（場景照它認車身）
  return [{ ...source[0]!, name: 'body', mat: shell ?? source[0]!.mat, geo: merged, map: null, color: new THREE.Color('#ffffff'), opacity: 1 }];
}
