import { cabinets, type ArcadeId, type SecretNote } from './catalog';
import { ASSET_BASE } from './sprites';

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

export function printMarquee(id: ArcadeId) {
  const game = cabinets[id];
  const { canvas, ctx } = surface(760, 164);
  ctx.fillStyle = '#0e1624';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = -1; i < 21; i++) {
    ctx.fillStyle = i % 2 === 0 ? game.ink : '#334358';
    ctx.beginPath();
    ctx.moveTo(i * 40, 164);
    ctx.lineTo(i * 40 + 38, 98);
    ctx.lineTo(i * 40 + 49, 98);
    ctx.lineTo(i * 40 + 11, 164);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 68px system-ui, sans-serif';
  ctx.fillStyle = game.accent;
  ctx.fillText(game.marquee, 381, 76);
  ctx.fillStyle = '#fcf1ce';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(game.title, 380, 126);
  return canvas;
}

const HAND = 'IINI Hand';
const HAND_STACK = `"${HAND}", "DFKai-SB", "BiauKai", "KaiTi", "Noto Serif CJK TC", serif`;

let handFont: Promise<boolean> | null = null;
/** 紙條用的手寫字（芫荽 Iansui 子集，OFL）。載入失敗就退回系統楷體，紙條照樣能讀。 */
export function loadHandFont(): Promise<boolean> {
  handFont ??= (async () => {
    if (typeof FontFace === 'undefined' || !document.fonts) return false;
    try {
      const face = new FontFace(HAND, `url(${ASSET_BASE}fonts/iansui-notes.woff2)`);
      await face.load();
      document.fonts.add(face);
      return true;
    } catch { return false; }
  })();
  return handFont;
}

/** 一行字：`[J]` 畫成手繪鍵帽、`→` 畫成手繪箭頭，其餘是一般手寫字。 */
function writeLine(ctx: CanvasRenderingContext2D, line: string, x: number, y: number, size: number, maxWidth: number, ink: string, seed: number) {
  const parts = line.split(/(\[[^\]]+\]|→)/).filter(Boolean);
  const pad = size * 0.3;
  const widths = parts.map(part => part === '→' ? size * 1.15 : part.startsWith('[') ? ctx.measureText(part.slice(1, -1)).width + pad * 2 + size * 0.12 : ctx.measureText(part).width);
  const total = widths.reduce((sum, w) => sum + w, 0);
  ctx.save();
  ctx.translate(x, y);
  if (total > maxWidth) ctx.scale(maxWidth / total, 1);
  let at = 0;
  parts.forEach((part, i) => {
    const w = widths[i]!;
    const wobble = (n: number) => Math.sin(seed * 7.1 + i * 3.7 + n * 1.9) * size * 0.035;
    ctx.fillStyle = ink; ctx.strokeStyle = ink;
    if (part === '→') {
      ctx.lineWidth = Math.max(2.5, size * 0.07); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const cy = -size * 0.3, x0 = at + size * 0.08, x1 = at + w - size * 0.08;
      ctx.beginPath(); ctx.moveTo(x0, cy + wobble(1)); ctx.quadraticCurveTo((x0 + x1) / 2, cy + size * 0.07, x1, cy + wobble(2));
      ctx.moveTo(x1 - size * 0.22, cy - size * 0.2); ctx.lineTo(x1, cy + wobble(2)); ctx.lineTo(x1 - size * 0.2, cy + size * 0.19);
      ctx.stroke();
    } else if (part.startsWith('[')) {
      const label = part.slice(1, -1), top = -size * 0.84, bottom = size * 0.2, left = at + size * 0.06, right = at + w - size * 0.06;
      ctx.fillStyle = '#fff8da99';
      ctx.beginPath();
      ctx.moveTo(left + 5, top + wobble(1)); ctx.lineTo(right - 4, top + wobble(2));
      ctx.quadraticCurveTo(right + 2, top + wobble(3), right + wobble(4), top + 8);
      ctx.lineTo(right + wobble(5), bottom - 6); ctx.quadraticCurveTo(right, bottom + 3, right - 6, bottom + wobble(6));
      ctx.lineTo(left + 6, bottom + wobble(7)); ctx.quadraticCurveTo(left - 2, bottom + 2, left + wobble(8), bottom - 7);
      ctx.lineTo(left + wobble(9), top + 7); ctx.quadraticCurveTo(left - 1, top - 2, left + 5, top + wobble(1));
      ctx.fill();
      ctx.lineWidth = Math.max(2.5, size * 0.06); ctx.stroke();
      ctx.fillStyle = ink; ctx.fillText(label, at + pad + size * 0.06, 0);
    } else {
      ctx.fillText(part, at, 0);
    }
    at += w;
  });
  ctx.restore();
}

export function drawNote(note: SecretNote, index: number) {
  const { canvas } = surface(880, 580);
  paintNote(canvas, note, index);
  return canvas;
}

/** 手寫字載入後要重畫同一張 canvas（它同時是 3D 紙條的貼圖與放大閱讀的內容）。 */
export function paintNote(canvas: HTMLCanvasElement, note: SecretNote, index: number) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const colors = ['#f3df9e', '#ffdfae', '#e9e4b4'];
  ctx.fillStyle = colors[index % colors.length]!;
  ctx.fillRect(18, 21, 844, 542);
  const shade = ctx.createLinearGradient(18, 0, 862, 0);
  shade.addColorStop(0, '#734b2420'); shade.addColorStop(0.49, '#ffffff00');
  shade.addColorStop(0.5, '#9d78432a'); shade.addColorStop(0.506, '#fff9d699'); shade.addColorStop(1, '#ffffff00');
  ctx.fillStyle = shade; ctx.fillRect(18, 21, 844, 542);
  ctx.fillStyle = '#638fb62a';
  for (let y = 180; y < 535; y += 65) ctx.fillRect(48, y, 784, 2);
  ctx.save();
  ctx.translate(70, 106); ctx.rotate(-0.018 + index * 0.011);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#254466'; ctx.font = 'bold 62px ' + HAND_STACK;
  ctx.fillText(note.title, 0, 0, 700);
  ctx.lineWidth = 5; ctx.strokeStyle = '#b54a45'; ctx.beginPath(); ctx.moveTo(0, 19); ctx.quadraticCurveTo(226, 23, 366, 14); ctx.stroke();
  ctx.font = '44px ' + HAND_STACK;
  note.lines.forEach((line, i) => writeLine(ctx, line, i % 2 ? 10 : 0, 111 + i * 76, 44, 747, i === 2 ? '#9b3437' : '#294a65', index * 5 + i));
  ctx.font = '36px ' + HAND_STACK;
  writeLine(ctx, note.foot, 8, 381, 36, 735, '#6c553f', index * 5 + 4);
  ctx.restore();
  // Semi-transparent strips overlap the edge and cast a small shadow on the paper.
  for (const [x, y, angle] of [[120, 29, -0.14], [754, 535, -0.17]] as const) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = '#ddcebba6'; ctx.fillRect(-74, -19, 148, 38);
    ctx.strokeStyle = '#fff8d688'; ctx.strokeRect(-74, -19, 148, 38); ctx.restore();
  }
}
