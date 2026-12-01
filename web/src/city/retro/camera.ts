// Retro 2.5D 鏡頭的數學（S210，純函式，camera.test.ts）。兩種投影都做，樣板實際比較後由使用者選：
// - tilt：真正傾斜的正交鏡頭，地面照 sin(俯角) 壓扁、高度照 cos(俯角) 縮。
// - shear：從正上方往下看再加剪切（跟現有 2D 的 OBLIQUE 同一種想法），地面不變形、高度照 1/tan(俯角) 往畫面上方畫。
// 兩種的俯角都用同一個參數，俯角一樣時「高度對地面深度」的比例一樣，畫面才比得起來。
export type RetroProjection = 'tilt' | 'shear';

export type RetroCamParams = {
  projection: RetroProjection;
  /** 俯角（度），90 是正上方往下看 */
  pitch: number;
  /** 畫面上方朝哪個方向（度，0 是北〔−z〕，順時針為正〔90 是東〕） */
  yaw: number;
  /** 畫面高度看得到幾個世界單位（越小越近） */
  height: number;
};

/**
 * 預設鏡頭（S214，使用者 2026-11-30 選「等角」：斜 45° 看、看得到建築兩個立面、視野寬，最有 2.5D 的感覺）：
 * tilt、俯角 35°、方向 45°、畫面高 18。原本 S210 選的 shear 50°、畫面高 6 太像低解析度的 3D 俯視、視野太窄，使用者看過後改掉
 */
export const DEFAULT_RETRO: RetroCamParams = { projection: 'tilt', pitch: 35, yaw: 45, height: 18 };
/**
 * 室內的鏡頭（S219，使用者給 RPG Maker 室內圖：正面看過去、北牆看得到牆面、南牆拿掉）：正北朝上的斜俯視。
 * 用 tilt 不用 shear：客廳電視、夜店銀幕的播放器（CSS3DRenderer）不支援剪切投影，用 shear 洞的位置會對不上
 */
export const ROOM_VIEW: Pick<RetroCamParams, 'projection' | 'pitch' | 'yaw'> = { projection: 'tilt', pitch: 55, yaw: 0 };
export const PITCH_RANGE = [30, 80] as const;
/** 畫面高的範圍：下限放到很小是給烤圖用（一格只看 0.6 單位），開發面板的滑桿另外從 2 起 */
export const HEIGHT_RANGE = [0.2, 80] as const;

export type Vec3 = { x: number; y: number; z: number };

const rad = (d: number) => (d * Math.PI) / 180;

/** 地面上「畫面往上」的方向（單位向量，y 是 0）：W 往這邊走。 */
export function screenUp(p: Pick<RetroCamParams, 'yaw'>): Vec3 {
  const a = rad(p.yaw);
  return { x: Math.sin(a), y: 0, z: -Math.cos(a) };
}

/** 地面上「畫面往右」的方向。 */
export function screenRight(p: Pick<RetroCamParams, 'yaw'>): Vec3 {
  const a = rad(p.yaw);
  return { x: Math.cos(a), y: 0, z: Math.sin(a) };
}

/** shear 的剪切量：高度每 1 往畫面上方畫多少（1 / tan(俯角)）。 */
export function shearFactor(pitch: number): number {
  return 1 / Math.tan(rad(pitch));
}

/**
 * 從目標往鏡頭的方向（單位向量）：世界裡沿這個方向排成一列的點，畫在畫面上同一個位置。
 * 遮擋（cutaway）照它判斷誰擋在人前面。tilt 就是鏡頭的反方向；shear 是往上、往畫面下方（−screenUp）各一份。
 */
export function towardCamera(p: RetroCamParams): Vec3 {
  const up = screenUp(p);
  if (p.projection === 'tilt') {
    const c = Math.cos(rad(p.pitch));
    const s = Math.sin(rad(p.pitch));
    return { x: -up.x * c, y: s, z: -up.z * c };
  }
  // shear：畫面 y = 沿 screenUp 的距離 + k × 高度。同一個畫面點：往上 1、往 −screenUp 走 k
  const k = shearFactor(p.pitch);
  const n = Math.hypot(1, k);
  return { x: (-up.x * k) / n, y: 1 / n, z: (-up.z * k) / n };
}

/** 世界點投到畫面（以目標為原點、世界單位，x 往右、y 往上；不含正交視窗縮放），測試與之後的反投影用。 */
export function project(p: RetroCamParams, target: Vec3, q: Vec3): { x: number; y: number } {
  const d = { x: q.x - target.x, y: q.y - target.y, z: q.z - target.z };
  const up = screenUp(p);
  const right = screenRight(p);
  const along = d.x * up.x + d.z * up.z;
  const side = d.x * right.x + d.z * right.z;
  if (p.projection === 'shear') return { x: side, y: along + shearFactor(p.pitch) * d.y };
  const s = Math.sin(rad(p.pitch));
  const c = Math.cos(rad(p.pitch));
  return { x: side, y: along * s + d.y * c };
}

/** 夾住參數範圍（網址、開發面板給的值不可信）。 */
export function clampParams(p: RetroCamParams): RetroCamParams {
  const clamp = (v: number, [lo, hi]: readonly [number, number], fallback: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);
  return {
    projection: p.projection === 'tilt' || p.projection === 'shear' ? p.projection : DEFAULT_RETRO.projection,
    pitch: clamp(p.pitch, PITCH_RANGE, DEFAULT_RETRO.pitch),
    yaw: Number.isFinite(p.yaw) ? ((p.yaw % 360) + 360) % 360 : 0,
    height: clamp(p.height, HEIGHT_RANGE, DEFAULT_RETRO.height)
  };
}
