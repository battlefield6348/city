import { cabinets, type ArcadeId, type SecretNote } from './catalog';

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

export function drawNote(note: SecretNote, index: number) {
  const { canvas, ctx } = surface(880, 580);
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
  const font = '"DFKai-SB", "BiauKai", "KaiTi", "Noto Serif CJK TC", serif';
  ctx.fillStyle = '#254466'; ctx.font = 'bold 59px ' + font;
  ctx.fillText(note.title, 0, 0);
  ctx.lineWidth = 5; ctx.strokeStyle = '#b54a45'; ctx.beginPath(); ctx.moveTo(0, 19); ctx.quadraticCurveTo(226, 23, 366, 14); ctx.stroke();
  ctx.font = '42px ' + font;
  note.lines.forEach((line, i) => {
    ctx.fillStyle = i === 2 ? '#9b3437' : '#294a65';
    ctx.fillText(line, i % 2 ? 10 : 0, 111 + i * 76, 747);
  });
  ctx.font = 'italic 33px ' + font; ctx.fillStyle = '#6c553f'; ctx.fillText(note.foot, 8, 381, 735);
  ctx.restore();
  // Semi-transparent strips overlap the edge and cast a small shadow on the paper.
  for (const [x, y, angle] of [[120, 29, -0.14], [754, 535, -0.17]] as const) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = '#ddcebba6'; ctx.fillRect(-74, -19, 148, 38);
    ctx.strokeStyle = '#fff8d688'; ctx.strokeRect(-74, -19, 148, 38); ctx.restore();
  }
  return canvas;
}
