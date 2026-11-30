// 方案 A（Sprite 人物）的圖集規格（S211，純函式，spriteAtlas.test.ts）。
// 烤圖工具 tools/bake-retro-sprites.cjs 與執行時 spriteActors.ts 都讀這一份，改了要重烤。
// 圖是用 Retro 鏡頭同一種投影（shear、俯角 SPRITE_PITCH、北朝上）烤的，畫在場景裡跟 3D 角色同大小、同高度，A/B 才比得公平。
import { AVATARS } from '../avatars';

/** 一格多大（像素） */
export const FRAME_W = 24;
export const FRAME_H = 24;
/** 每個畫面單位幾個像素（烤圖用；執行時畫面高照低解析度緩衝算出同密度最清楚） */
export const SPRITE_PPU = 40;
/** 烤圖用的俯角（跟使用者選的 Retro 鏡頭一樣，S210 決定 shear 50°） */
export const SPRITE_PITCH = 50;
/** 腳底在格子裡第幾列（從上往下，0 起算）：留最後一列給外框 */
export const FOOT_ROW = FRAME_H - 2;
export const DIRS = 8;

/** 烤的動作：名稱、模型裡的動作、幾格 */
export const SPRITE_CLIPS = [
  { name: 'idle', clip: 'idle', frames: 2 },
  { name: 'walk', clip: 'walk', frames: 6 },
  { name: 'run', clip: 'sprint', frames: 6 }
] as const;
export type SpriteClip = (typeof SPRITE_CLIPS)[number]['name'];
export const FRAMES_PER_DIR = SPRITE_CLIPS.reduce((n, c) => n + c.frames, 0);

export const SPRITE_MODELS = AVATARS;
export const ATLAS_COLS = 32;
export const ATLAS_ROWS = Math.ceil((SPRITE_MODELS.length * DIRS * FRAMES_PER_DIR) / ATLAS_COLS);
export const ATLAS_W = ATLAS_COLS * FRAME_W;
export const ATLAS_H = ATLAS_ROWS * FRAME_H;

/** 這個動作在每個方向裡從第幾格開始 */
function clipStart(clip: SpriteClip): number {
  let n = 0;
  for (const c of SPRITE_CLIPS) {
    if (c.name === clip) return n;
    n += c.frames;
  }
  return 0;
}

export function clipFrames(clip: SpriteClip): number {
  return SPRITE_CLIPS.find((c) => c.name === clip)!.frames;
}

/** 圖集裡第幾格（模型、方向、動作、第幾張；超出範圍會繞回） */
export function frameIndex(model: number, dir: number, clip: SpriteClip, frame: number): number {
  const n = clipFrames(clip);
  const m = ((model % SPRITE_MODELS.length) + SPRITE_MODELS.length) % SPRITE_MODELS.length;
  const d = ((dir % DIRS) + DIRS) % DIRS;
  return (m * DIRS + d) * FRAMES_PER_DIR + clipStart(clip) + (((frame % n) + n) % n);
}

/** 第幾格在圖集上的像素左上角 */
export function framePixel(index: number): { x: number; y: number } {
  return { x: (index % ATLAS_COLS) * FRAME_W, y: Math.floor(index / ATLAS_COLS) * FRAME_H };
}

/** 第幾格的 UV 偏移（貼圖 flipY：v 從下往上），配 uvScale 用 */
export function frameUv(index: number): { u: number; v: number } {
  const p = framePixel(index);
  return { u: p.x / ATLAS_W, v: 1 - (p.y + FRAME_H) / ATLAS_H };
}

export const UV_SCALE = { u: FRAME_W / ATLAS_W, v: FRAME_H / ATLAS_H };

/**
 * 角色朝向（rotation.y，0 朝 +z）換成烤的 8 方向之一：烤的時候鏡頭北朝上，方向 d 是模型轉 d × 45°；
 * 鏡頭轉 yaw（度，順時針）時，畫面上看到的方向是 heading + yaw。
 */
export function dirOf(heading: number, yawDeg: number): number {
  const a = heading + (yawDeg * Math.PI) / 180;
  return ((Math.round(a / (Math.PI / 4)) % DIRS) + DIRS) % DIRS;
}

/** 角色或居民目前的動作換成烤的動作（沒烤的一律待機） */
export function spriteClipOf(pose: string): SpriteClip {
  if (pose === 'walk') return 'walk';
  if (pose === 'sprint' || pose === 'run') return 'run';
  return 'idle';
}

/** 動作播到幾成（0～1）換成第幾張 */
export function frameAt(clip: SpriteClip, phase: number): number {
  const n = clipFrames(clip);
  return Math.min(n - 1, Math.max(0, Math.floor((phase - Math.floor(phase)) * n)));
}

/** 模型名稱換成圖集裡第幾個（不認得用 0） */
export function modelIndex(name: string | null | undefined): number {
  const i = SPRITE_MODELS.indexOf(name as (typeof SPRITE_MODELS)[number]);
  return i < 0 ? 0 : i;
}
