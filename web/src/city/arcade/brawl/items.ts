/**
 * 道具與飛行道具的外觀。素材包裡沒有這些東西，全部用 Canvas 像素塊自己畫
 * （規格：不存在的道具需自行製作）。只管畫，狀態都在 sim.ts。
 */
import { drawFx } from '../fx';
import type { ProjKind } from './skills';
import type { ItemKind } from './skills';

const px = (ctx: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };

/** 地上或手上的道具。(x, y) 是道具底部中心；rot 只給拿在手上揮動的木棍用。 */
export function drawItem(ctx: CanvasRenderingContext2D, kind: ItemKind, x: number, y: number, scale = 1, rot = 0, tick = 0) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  if (rot) ctx.rotate(rot);
  switch (kind) {
    case 'stick':
      px(ctx, '#5a3a1c', -10, -3, 20, 4);
      px(ctx, '#8d5f30', -10, -3, 20, 2);
      px(ctx, '#b98350', -8, -3, 12, 1);
      px(ctx, '#c93c3c', -2, -3, 3, 4);
      px(ctx, '#3b2411', -10, -3, 1, 4); px(ctx, '#3b2411', 9, -3, 1, 4);
      break;
    case 'rock':
      px(ctx, '#4b505c', -6, -8, 12, 8);
      px(ctx, '#6c7380', -5, -9, 8, 3); px(ctx, '#6c7380', -6, -6, 3, 4);
      px(ctx, '#9aa2b0', -3, -8, 4, 2);
      px(ctx, '#33363f', -4, -1, 9, 1);
      break;
    case 'bun':
      px(ctx, '#d4a15a', -7, -9, 14, 9);
      px(ctx, '#f4e2bd', -6, -10, 12, 8);
      px(ctx, '#fff6dc', -4, -10, 6, 2);
      px(ctx, '#b27c3c', -1, -10, 2, 4);
      ctx.globalAlpha = 0.55 + Math.sin(tick / 8) * 0.25;
      px(ctx, '#ffffff', -3, -15 - (tick >> 3) % 2, 1, 3); px(ctx, '#ffffff', 2, -16 + (tick >> 3) % 2, 1, 3);
      break;
    case 'tonic':
      px(ctx, '#7b5a2f', -2, -13, 4, 3);
      px(ctx, '#cfe9ff', -2, -10, 4, 3);
      px(ctx, '#2a6fd6', -5, -7, 10, 7);
      px(ctx, '#58a6ff', -4, -7, 8, 3);
      px(ctx, '#ffffff', -4, -6, 2, 4);
      px(ctx, '#173f8a', -5, -1, 10, 1);
      break;
  }
  ctx.restore();
}

/** 飛行道具。p 是遊戲座標，`sx/sy` 已換成畫面座標；dir 是飛行方向。 */
export function drawProj(ctx: CanvasRenderingContext2D, kind: ProjKind, sx: number, sy: number, dir: 1 | -1, tick: number, scale: number, big: boolean) {
  const k = scale * (big ? 1.5 : 1);
  switch (kind) {
    case 'fireball':
      drawFx(ctx, 'projectiles-fireball-flight', tick, sx, sy, 1.1 * scale, { loop: true, flip: dir < 0 });
      break;
    case 'comet':
      ctx.save();
      for (let i = 5; i >= 1; i--) { ctx.globalAlpha = 0.14 * (6 - i); ctx.fillStyle = i % 2 ? '#7fd2ff' : '#bfeaff'; ctx.beginPath(); ctx.ellipse(sx - dir * i * 9 * scale, sy, 9 * scale * (1 - i * 0.1), 6 * scale * (1 - i * 0.1), 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      drawFx(ctx, 'projectiles-fireball-flight', tick, sx, sy, 2 * scale, { loop: true, flip: dir < 0 });
      break;
    case 'wave': {
      ctx.save();
      const r = 11 * k, g = ctx.createRadialGradient(sx, sy, 1, sx, sy, r * 1.5);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#9ff1ff'); g.addColorStop(0.7, '#3aa7ff99'); g.addColorStop(1, '#3aa7ff00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#7fd8ff';
      for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(sx - dir * i * 8 * k, sy, 6 * k - i, 3 * k, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      break;
    }
    case 'slash': {
      ctx.save();
      ctx.translate(sx, sy); ctx.scale(dir, 1);
      const h = 15 * k;
      ctx.lineCap = 'round';
      for (const [w, c, a] of [[9 * k, '#79d6ff', 0.35], [5 * k, '#d9f6ff', 0.8], [2 * k, '#ffffff', 1]] as const) {
        ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath(); ctx.arc(-h * 0.9, 0, h, -1.0, 1.0); ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'shuriken': {
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(tick * 0.9 * dir);
      ctx.fillStyle = '#cfd6e2';
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.35) * 3, Math.sin(a - 0.35) * 3); ctx.lineTo(Math.cos(a) * 8 * scale, Math.sin(a) * 8 * scale); ctx.lineTo(Math.cos(a + 0.35) * 3, Math.sin(a + 0.35) * 3); }
      ctx.fill();
      ctx.fillStyle = '#2b2f3a'; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'rock':
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(tick * 0.5 * dir);
      px(ctx, '#4b505c', -5, -5, 10, 10); px(ctx, '#7c8493', -4, -5, 6, 3); px(ctx, '#33363f', -3, 3, 7, 2);
      ctx.restore();
      break;
  }
}
