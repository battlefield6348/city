/** 亂鬥機的三個關卡背景：ansimuz 的 Forest Background、Mountain at Dusk、Fort of Illusion（皆 CC0）。 */
import { imageOf } from '../sprites';

export type StageId = 'forest' | 'mountain' | 'fort';
export const stageIds: StageId[] = ['forest', 'mountain', 'fort'];

const P = {
  forest: ['back-trees', 'middle-trees', 'front-trees', 'lights'].map(n => `stages/forest/${n}.png`),
  mountain: ['bg', 'montain-far', 'mountains', 'trees', 'foreground-trees'].map(n => `stages/mountain/${n}.png`),
  fort: ['back', 'mountains', 'front'].map(n => `stages/fort/${n}.png`),
};
export const stagePaths = () => [...P.forest, ...P.mountain, ...P.fort];

/** 背景關卡的地面顏色與地平線（畫面 y）。戰鬥區在 ARENA.y0..y1 之間，要落在地面上。 */
const GROUND: Record<StageId, { color: string; horizon: number }> = {
  forest: { color: '#201710', horizon: 262 },
  mountain: { color: '#170d0c', horizon: 258 },
  fort: { color: '#0f0e1a', horizon: 252 },
};

function layer(ctx: CanvasRenderingContext2D, path: string, x: number, y: number, s: number, repeat = false, w = 480) {
  const img = imageOf(path);
  if (!img) return;
  const lw = img.width * s;
  if (!repeat) { ctx.drawImage(img, Math.round(x), Math.round(y), lw, img.height * s); return; }
  let sx = ((x % lw) + lw) % lw - lw;
  for (; sx < w; sx += lw) ctx.drawImage(img, Math.round(sx), Math.round(y), Math.ceil(lw), img.height * s);
}

export function drawStage(ctx: CanvasRenderingContext2D, id: StageId, frame: number, W: number, H: number) {
  ctx.imageSmoothingEnabled = false;
  const gd = GROUND[id];
  ctx.fillStyle = gd.color; ctx.fillRect(0, 0, W, H);
  const t = frame / 60;
  if (id === 'forest') {
    // 原圖 272×160；放大到蓋住戰鬥區，往上推讓地面落在 y≈230 以下
    const s = 2.25, up = -44;
    layer(ctx, P.forest[0]!, -66 - t * 1.2, up, s, true, W);
    layer(ctx, P.forest[1]!, -66 - t * 2.4, up, s, true, W);
    layer(ctx, P.forest[2]!, -66, up, s, true, W);
    ctx.globalAlpha = 0.55 + Math.sin(t * 0.9) * 0.15; layer(ctx, P.forest[3]!, -66 + Math.sin(t * 0.3) * 10, up, s, true, W); ctx.globalAlpha = 1;
  } else if (id === 'mountain') {
    const s = 2.25, up = -40;
    layer(ctx, P.mountain[0]!, -66, up, s, true, W);
    layer(ctx, P.mountain[1]!, -66 - t * 0.6, up, s, true, W);
    layer(ctx, P.mountain[2]!, -250 - t * 1.4, up, s, true, W);
    layer(ctx, P.mountain[3]!, -250 - t * 2.4, up, s, true, W);
    layer(ctx, P.mountain[4]!, -250 - t * 3.6, up + 6, s, true, W);
  } else {
    const s = 1.3;
    layer(ctx, P.fort[0]!, 0, -78, s * 1.4, true, W);
    layer(ctx, P.fort[1]!, -90 - t * 1.5, 0, s, true, W);
    const tower = imageOf(P.fort[2]!);
    if (tower) ctx.drawImage(tower, 14, gd.horizon - tower.height * s + 22, tower.width * s, tower.height * s);
  }
  // 地面往下漸暗，讓腳邊陰影與角色站得住
  const g = ctx.createLinearGradient(0, gd.horizon, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = g; ctx.fillRect(0, gd.horizon, W, H - gd.horizon);
}
