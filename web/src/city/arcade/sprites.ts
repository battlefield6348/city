/** 街機用的精靈圖：橫向條狀圖（每個動作一張）、載入快取、繪製與換色。素材來源見 OFFICIAL_ASSETS.md。 */
export const ASSET_BASE = `${import.meta.env.BASE_URL}arcade/`;

export interface Clip {
  path: string;   // 相對於 /arcade/ 的 PNG
  fw: number; fh: number; n: number;
  fps: number;
  ax: number; ay: number;  // 腳底中心點在單格內的位置
  frame0?: number;          // 條狀圖不從第一格開始時使用（圖集）
  row?: number;
  /** 攻擊動畫「伸出去打到」的那幾格（含頭尾）。判定生效期間要停在這幾格，畫面上看到打到才算打到。 */
  peak?: [number, number];
}

const images = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();

/** 載入完成（或失敗）都 resolve；失敗的圖畫不出來，但不會讓遊戲卡在載入畫面。 */
export function loadImage(path: string): Promise<void> {
  const hit = loading.get(path);
  if (hit) return hit;
  const p = new Promise<void>(resolve => {
    const img = new Image();
    // 大圖集第一次畫的時候才解碼會卡幾百毫秒，所以載入階段就先解好
    img.onload = () => { void (img.decode?.() ?? Promise.resolve()).catch(() => undefined).then(() => { images.set(path, img); resolve(); }); };
    img.onerror = () => resolve();
    img.src = ASSET_BASE + path;
  });
  loading.set(path, p);
  return p;
}

export const preload = (paths: string[]) => Promise.all(paths.map(loadImage)).then(() => undefined);
export const imageOf = (path: string) => images.get(path);

export const strip = (path: string, fw: number, fh: number, n: number, fps: number, ax: number, ay: number, peak?: [number, number]): Clip => ({ path, fw, fh, n, fps, ax, ay, peak });

/** 以 60 Hz 遊戲 tick 換算目前格；loop=false 停在最後一格。 */
export function frameAt(c: Clip, ticks: number, loop = true): number {
  const i = Math.floor(Math.max(0, ticks) * c.fps / 60);
  return loop ? i % c.n : Math.min(c.n - 1, i);
}
/** 動作進度 0..1 換成格數。 */
export const frameOfProgress = (c: Clip, p: number) => Math.max(0, Math.min(c.n - 1, Math.floor(p * c.n)));

/**
 * 攻擊動畫的格數：前搖播「出手前」的格、判定生效（active）停在伸出去的格、收招播剩下的格。
 * 沒標 `peak` 的動畫照原本的整段進度。t 是這招已經過的 tick（1 起算）。
 */
export function frameOfPhase(c: Clip, t: number, startup: number, active: number, recover: number): number {
  if (!c.peak) return frameOfProgress(c, t / Math.max(1, startup + active + recover));
  const [a, b] = c.peak, last = c.n - 1;
  if (t <= startup) return a <= 0 ? 0 : Math.min(a - 1, Math.floor(Math.max(0, t - 1) / Math.max(1, startup) * a));
  if (t <= startup + active) return Math.min(b, a + Math.floor((t - startup - 1) / Math.max(1, active) * (b - a + 1)));
  if (b >= last) return last;
  return Math.min(last, b + 1 + Math.floor((t - startup - active - 1) / Math.max(1, recover) * (last - b)));
}

export interface DrawOpts {
  flash?: boolean;
  hue?: number;      // 色相旋轉（度），做隱藏人物與敵人變色用
  alpha?: number;
  rot?: number;      // 繞腳底旋轉（倒地）
  lift?: number;
  /** 整張精靈蓋上一層顏色（只染有像素的地方），例如 'rgba(255,110,40,0.45)'。 */
  tint?: string;
}

const recolored = new Map<string, HTMLCanvasElement>();
/** 離開機台時把換色用的暫存畫布放掉。 */
export function releaseRecolors() { recolored.clear(); }
/**
 * 換色只做「用到的那一橫列」：整張圖集換色一次要卡兩三百毫秒、佔二十幾 MB，
 * 一列（一個動作）只要幾毫秒，而且第一次畫到才做。回傳的畫布高度＝一格高，來源 y 固定 0。
 */
function hueShifted(path: string, img: HTMLImageElement, hue: number, row: number, fh: number): CanvasImageSource {
  const key = path + '#' + hue + '#' + row;
  let c = recolored.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = img.width; c.height = fh;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, row * fh, img.width, fh, 0, 0, img.width, fh);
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
  const src: CanvasImageSource = o.hue ? hueShifted(c.path, img, o.hue, c.row ?? 0, c.fh) : img;
  const sx = (c.frame0 ?? 0) * c.fw + frame * c.fw, sy = o.hue ? 0 : (c.row ?? 0) * c.fh;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.translate(Math.round(x), Math.round(y - (o.lift ?? 0)));
  if (o.rot) ctx.rotate(o.rot * facing);
  ctx.scale(facing * scale, scale);
  if (o.flash || o.tint) {
    if (!scratch) scratch = document.createElement('canvas');
    if (scratch.width !== c.fw || scratch.height !== c.fh) { scratch.width = c.fw; scratch.height = c.fh; }
    const s = scratch.getContext('2d')!;
    s.clearRect(0, 0, c.fw, c.fh);
    s.drawImage(src, sx, sy, c.fw, c.fh, 0, 0, c.fw, c.fh);
    s.globalCompositeOperation = 'source-atop'; s.fillStyle = o.flash ? 'rgba(255,255,255,0.8)' : o.tint!; s.fillRect(0, 0, c.fw, c.fh); s.globalCompositeOperation = 'source-over';
    ctx.drawImage(scratch, -c.ax, -c.ay);
  } else {
    ctx.drawImage(src, sx, sy, c.fw, c.fh, -c.ax, -c.ay, c.fw, c.fh);
  }
  ctx.restore();
  return true;
}

/** 把某一格精靈的一塊矩形（原圖像素）畫成頭像等小圖；(sx, sy) 相對於該格左上角。 */
export function drawCrop(ctx: CanvasRenderingContext2D, c: Clip, frame: number, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number, hue = 0): boolean {
  const img = imageOf(c.path);
  if (!img) return false;
  const src: CanvasImageSource = hue ? hueShifted(c.path, img, hue, c.row ?? 0, c.fh) : img;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, (c.frame0 ?? 0) * c.fw + frame * c.fw + sx, (hue ? 0 : (c.row ?? 0) * c.fh) + sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
  return true;
}
