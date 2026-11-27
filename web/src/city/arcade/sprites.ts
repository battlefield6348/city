/** 街機用的精靈圖：橫向條狀圖（每個動作一張）、載入快取、繪製與換色。素材來源見 OFFICIAL_ASSETS.md。 */
export const ASSET_BASE = `${import.meta.env.BASE_URL}arcade/`;

export interface Clip {
  path: string;   // 相對於 /arcade/ 的 PNG
  fw: number; fh: number; n: number;
  fps: number;
  ax: number; ay: number;  // 腳底中心點在單格內的位置
  frame0?: number;          // 條狀圖不從第一格開始時使用（圖集）
  row?: number;
}

const images = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();

/** 載入完成（或失敗）都 resolve；失敗的圖畫不出來，但不會讓遊戲卡在載入畫面。 */
export function loadImage(path: string): Promise<void> {
  const hit = loading.get(path);
  if (hit) return hit;
  const p = new Promise<void>(resolve => {
    const img = new Image();
    img.onload = () => { images.set(path, img); resolve(); };
    img.onerror = () => resolve();
    img.src = ASSET_BASE + path;
  });
  loading.set(path, p);
  return p;
}

export const preload = (paths: string[]) => Promise.all(paths.map(loadImage)).then(() => undefined);
export const imageOf = (path: string) => images.get(path);

export const strip = (path: string, fw: number, fh: number, n: number, fps: number, ax: number, ay: number): Clip => ({ path, fw, fh, n, fps, ax, ay });

/** 以 60 Hz 遊戲 tick 換算目前格；loop=false 停在最後一格。 */
export function frameAt(c: Clip, ticks: number, loop = true): number {
  const i = Math.floor(Math.max(0, ticks) * c.fps / 60);
  return loop ? i % c.n : Math.min(c.n - 1, i);
}
/** 動作進度 0..1 換成格數。 */
export const frameOfProgress = (c: Clip, p: number) => Math.max(0, Math.min(c.n - 1, Math.floor(p * c.n)));

export interface DrawOpts {
  flash?: boolean;
  hue?: number;      // 色相旋轉（度），做隱藏人物與敵人變色用
  alpha?: number;
  rot?: number;      // 繞腳底旋轉（倒地）
  lift?: number;
}

const recolored = new Map<string, HTMLCanvasElement>();
function hueShifted(path: string, img: HTMLImageElement, hue: number): CanvasImageSource {
  const key = path + '#' + hue;
  let c = recolored.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  const rad = hue * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
  // 繞灰軸旋轉 YIQ 的 IQ 平面，保留亮度
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] === 0) continue;
    const r = a[i]!, gg = a[i + 1]!, b = a[i + 2]!;
    const y = 0.299 * r + 0.587 * gg + 0.114 * b, iq = 0.596 * r - 0.274 * gg - 0.322 * b, q = 0.211 * r - 0.523 * gg + 0.312 * b;
    const i2 = iq * cs - q * sn, q2 = iq * sn + q * cs;
    a[i] = clamp(y + 0.956 * i2 + 0.621 * q2); a[i + 1] = clamp(y - 0.272 * i2 - 0.647 * q2); a[i + 2] = clamp(y - 1.106 * i2 + 1.703 * q2);
  }
  g.putImageData(d, 0, 0);
  recolored.set(key, c);
  return c;
}
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

let scratch: HTMLCanvasElement | null = null;

/** (x, y) 是腳底中心。facing 1＝朝右（素材原本方向），-1＝鏡射。 */
export function drawClip(ctx: CanvasRenderingContext2D, c: Clip, frame: number, x: number, y: number, facing: 1 | -1, scale: number, o: DrawOpts = {}): boolean {
  const img = imageOf(c.path);
  if (!img) return false;
  const src: CanvasImageSource = o.hue ? hueShifted(c.path, img, o.hue) : img;
  const sx = (c.frame0 ?? 0) * c.fw + frame * c.fw, sy = (c.row ?? 0) * c.fh;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.translate(Math.round(x), Math.round(y - (o.lift ?? 0)));
  if (o.rot) ctx.rotate(o.rot * facing);
  ctx.scale(facing * scale, scale);
  if (o.flash) {
    if (!scratch) scratch = document.createElement('canvas');
    if (scratch.width !== c.fw || scratch.height !== c.fh) { scratch.width = c.fw; scratch.height = c.fh; }
    const s = scratch.getContext('2d')!;
    s.clearRect(0, 0, c.fw, c.fh);
    s.drawImage(src, sx, sy, c.fw, c.fh, 0, 0, c.fw, c.fh);
    s.globalCompositeOperation = 'source-atop'; s.fillStyle = 'rgba(255,255,255,0.8)'; s.fillRect(0, 0, c.fw, c.fh); s.globalCompositeOperation = 'source-over';
    ctx.drawImage(scratch, -c.ax, -c.ay);
  } else {
    ctx.drawImage(src, sx, sy, c.fw, c.fh, -c.ax, -c.ay, c.fw, c.fh);
  }
  ctx.restore();
  return true;
}
