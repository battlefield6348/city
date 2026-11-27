import { drawFigure, drawText, IDLE, type Look, type Pose } from '../figure';
import { NO_KEYS, runLoop, trackKeys, type Keys } from '../input';
import { createDuel, MAX_HP, STAGE, stepDuel, type Duel, type Fighter, type Inp } from './sim';

const W = 640, H = 480;
const LOOKS: [Look, Look] = [
  { skin: '#f0c49c', suit: '#e0405a', trim: '#f8e9c8', hair: '#2a1a1a' },
  { skin: '#d9a77d', suit: '#2aa6c2', trim: '#e5f6ff', hair: '#1d2740' },
];
const NAMES = ['赤焰', '青電'];
const ARROWS: Record<number, string> = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 6: '→', 7: '↖', 8: '↑', 9: '↗' };

function readInput(keys: Keys, side: 0 | 1): Inp {
  const k = side === 0
    ? { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', p: 'KeyJ', k: 'KeyK' }
    : { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', p: 'Comma', k: 'Period' };
  return {
    dx: (keys.held.has(k.r) ? 1 : 0) - (keys.held.has(k.l) ? 1 : 0),
    dy: (keys.held.has(k.d) ? 1 : 0) - (keys.held.has(k.u) ? 1 : 0),
    punch: keys.edge.has(k.p), kick: keys.edge.has(k.k),
  };
}

function poseOf(f: Fighter, g: Duel, frame: number): Pose {
  const walk = Math.abs(f.vx) > 0.5 && !f.airborne;
  const swing = Math.sin(frame * 0.28) * 0.5;
  const base: Pose = { ...IDLE, flash: f.flash > 0, lift: f.h };
  const reach = (p: number) => Math.min(1, p);
  switch (f.state) {
    case 'crouch': return { ...base, crouch: 1, lean: 0.12, armF: 0.9, armB: 0.3, legF: 0.7, legB: -0.5 };
    case 'jump': return { ...base, armF: 1.4, armB: 0.9, legF: 0.9, legB: -0.3 };
    case 'block': return { ...base, crouch: f.inp.dy > 0 ? 1 : 0, lean: -0.1, armF: 1.9, armB: 1.6 };
    case 'hit': return { ...base, lean: -0.35, armF: -0.6, armB: -0.9, legF: 0.3, legB: -0.3 };
    case 'down': case 'ko': return { ...base, tilt: -1.45, lift: 0, armF: 0.2, armB: 0.1, legF: 0.2, legB: -0.2 };
    case 'getup': return { ...base, crouch: 0.7, lean: 0.3 };
    case 'attack': {
      const m = f.move!;
      const p = reach(f.t / 8);
      if (m === 'punch') return { ...base, lean: 0.15, armF: 1.57 * p + 0.2, armB: 0.9 };
      if (m === 'cpunch') return { ...base, crouch: 1, lean: 0.2, armF: 1.57 * p, armB: 0.4, legF: 0.7, legB: -0.5 };
      if (m === 'kick') return { ...base, lean: -0.15, armF: 0.2, armB: -0.3, legF: 1.5 * p, legB: -0.2 };
      if (m === 'ckick') return { ...base, crouch: 1, lean: -0.3, armF: 0.6, armB: 0.2, legF: 1.5 * p, legB: -0.6 };
      if (m === 'jpunch') return { ...base, lean: 0.2, armF: 1.6, armB: 0.8, legF: 0.9, legB: -0.3 };
      if (m === 'jkick') return { ...base, lean: -0.25, armF: 0.4, armB: -0.2, legF: 1.5, legB: 0.1 };
      if (m === 'rising') return { ...base, lean: -0.1, armF: 3.0, armB: 0.8, legF: 0.7, legB: 0.2 };
      if (m === 'spin') return { ...base, lean: -0.3, tilt: 0, armF: 1.2, armB: -1.0, legF: 1.6, legB: Math.sin(frame * 0.8) };
      return { ...base, lean: 0.1, armF: f.t < 12 ? 0.8 : 1.57, armB: 1.3 };
    }
    default: {
      if (g.phase === 'ko' && g.winner === f.side) return { ...base, armF: 2.9, armB: 0.4 };
      return walk ? { ...base, armF: 0.5 + swing, armB: 0.3 - swing, legF: swing * 1.1, legB: -swing * 1.1 } : { ...base, armF: 0.55 + Math.sin(frame * 0.07) * 0.06 };
    }
  }
}

const buildings = Array.from({ length: 11 }, (_, i) => ({ x: i * 62 - 10, w: 54 + (i * 29) % 26, h: 120 + (i * 53) % 130, hue: i % 3 }));

function drawBackdrop(ctx: CanvasRenderingContext2D, frame: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE.floor);
  sky.addColorStop(0, '#100a2e'); sky.addColorStop(0.7, '#52185a'); sky.addColorStop(1, '#c4426a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.arc(470, 150, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c4426a'; for (let y = 140; y < 196; y += 9) ctx.fillRect(420, y, 100, 3 + (y - 140) / 14);
  for (const b of buildings) {
    ctx.fillStyle = ['#1a1236', '#201744', '#150f2c'][b.hue]!;
    ctx.fillRect(b.x, STAGE.floor - b.h, b.w, b.h);
    for (let y = STAGE.floor - b.h + 10; y < STAGE.floor - 12; y += 16) for (let x = b.x + 6; x < b.x + b.w - 8; x += 12) {
      if (((x * 7 + y * 3) >> 2) % 3 === 0) { ctx.fillStyle = ((x + y) >> 4) % 2 ? '#ffd28a' : '#7fe7f0'; ctx.fillRect(x, y, 5, 7); }
    }
  }
  // neon signs
  const glow = 0.65 + Math.sin(frame * 0.07) * 0.2;
  ctx.globalAlpha = glow;
  drawText(ctx, '霓街', 110, 260, 38, '#ff5c94'); drawText(ctx, 'RAMEN', 556, 300, 24, '#7fe7f0');
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2a1a3d'; ctx.fillRect(0, STAGE.floor - 2, W, H - STAGE.floor + 2);
  ctx.strokeStyle = '#ff5c9455'; ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + (i - 8) * 14, STAGE.floor); ctx.lineTo(W / 2 + (i - 8) * 70, H); ctx.stroke(); }
  for (let i = 1; i < 5; i++) { const y = STAGE.floor + i * i * 4; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = '#7fe7f0'; ctx.fillRect(0, STAGE.floor - 2, W, 2);
}

function drawHud(ctx: CanvasRenderingContext2D, g: Duel, human: [boolean, boolean]) {
  const bar = (x: number, w: number, f: Fighter, rightAligned: boolean) => {
    ctx.fillStyle = '#05070d'; ctx.fillRect(x - 3, 17, w + 6, 24);
    ctx.fillStyle = '#4a1b2c'; ctx.fillRect(x, 20, w, 18);
    const fill = Math.round(w * Math.max(0, f.hp) / MAX_HP);
    ctx.fillStyle = f.hp < 30 ? '#ff6f61' : '#ffd24a';
    ctx.fillRect(rightAligned ? x : x + w - fill, 20, fill, 18);
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(rightAligned ? x : x + w - fill, 20, fill, 5);
  };
  bar(34, 240, g.fighters[0], false);
  bar(366, 240, g.fighters[1], true);
  g.fighters.forEach((f, i) => {
    const label = (human[i] ? 'P' + (i + 1) : 'CPU') + ' ' + NAMES[i];
    drawText(ctx, label, i === 0 ? 34 : 606, 62, 16, LOOKS[i]!.suit, i === 0 ? 'left' : 'right');
    for (let r = 0; r < 2; r++) {
      ctx.fillStyle = r < f.rounds ? '#ffd24a' : '#ffffff30';
      ctx.beginPath(); ctx.arc(i === 0 ? 254 - r * 18 : 386 + r * 18, 56, 6, 0, Math.PI * 2); ctx.fill();
    }
  });
  drawText(ctx, String(Math.max(0, Math.ceil(g.timer / 60))), W / 2, 44, 30, '#fcf1ce');
}

function drawInputs(ctx: CanvasRenderingContext2D, f: Fighter, x: number, align: CanvasTextAlign) {
  const out: string[] = [];
  let last = 5;
  for (const d of f.history.slice(-30)) { if (d !== last && d !== 5) out.push(ARROWS[d] ?? ''); last = d; }
  drawText(ctx, out.slice(-7).join(' '), x, H - 12, 16, '#ffffffaa', align);
}

function drawFrame(ctx: CanvasRenderingContext2D, g: Duel, human: [boolean, boolean], showHud: boolean) {
  drawBackdrop(ctx, g.frame);
  const order = [...g.fighters].sort((a, b) => Number(a.state === 'down' || a.state === 'ko') - Number(b.state === 'down' || b.state === 'ko') || a.side - b.side);
  for (const f of order) {
    ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.ellipse(f.x, STAGE.floor + 4, 28 - Math.min(f.h, 100) / 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    drawFigure(ctx, f.x, STAGE.floor, f.facing, LOOKS[f.side]!, poseOf(f, g, g.frame), 1.5);
  }
  for (const s of g.shots) {
    const color = s.owner === 0 ? '#ff7a8f' : '#7fe7f0';
    for (let i = 4; i > 0; i--) { ctx.fillStyle = color + (i * 18).toString(16).padStart(2, '0'); ctx.beginPath(); ctx.arc(s.x - Math.sign(s.vx) * i * 9, STAGE.floor - s.h, 11 - i, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(s.x, STAGE.floor - s.h, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(s.x, STAGE.floor - s.h, 6, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of g.sparks) {
    const r = (p.big ? 22 : 14) * (0.4 + p.t / 12);
    ctx.strokeStyle = p.guard ? '#9fd6ff' : '#fff2a8'; ctx.lineWidth = 3;
    for (let a = 0; a < 8; a++) {
      const ang = a * Math.PI / 4 + p.t * 0.1;
      ctx.beginPath(); ctx.moveTo(p.x + Math.cos(ang) * r * 0.45, STAGE.floor - p.h + Math.sin(ang) * r * 0.45); ctx.lineTo(p.x + Math.cos(ang) * r, STAGE.floor - p.h + Math.sin(ang) * r); ctx.stroke();
    }
  }
  for (const f of g.fighters) if (f.callout) {
    ctx.globalAlpha = Math.min(1, f.callout.t / 20);
    drawText(ctx, f.callout.name + '！', Math.max(60, Math.min(W - 60, f.x)), STAGE.floor - 190 - (70 - f.callout.t) / 4, 22, '#fff2a8');
    ctx.globalAlpha = 1;
  }
  if (!showHud) return;
  drawHud(ctx, g, human);
  if (human[0]) drawInputs(ctx, g.fighters[0], 12, 'left');
  if (human[1]) drawInputs(ctx, g.fighters[1], W - 12, 'right');
  if (g.phase === 'intro') {
    drawText(ctx, 'ROUND ' + g.round, W / 2, 190, 44, '#fcf1ce');
    if (g.phaseT > 60) drawText(ctx, 'FIGHT!', W / 2, 250, 56, '#ff5c94');
  } else if (g.phase === 'ko') {
    drawText(ctx, g.winner === -1 ? 'DRAW' : g.timer <= 0 ? 'TIME UP' : 'K.O.', W / 2, 230, 64, '#ff5c94');
  }
}

export function mount(canvas: HTMLCanvasElement, demo: boolean): () => void {
  const ctx = canvas.getContext('2d')!;
  const keys = demo ? NO_KEYS : trackKeys();
  type Scene = 'title' | 'fight' | 'end';
  let scene: Scene = 'title';
  let g = createDuel([true, true], Date.now() & 0xffff);
  let sceneT = 0;
  const publish = () => { canvas.dataset.duelScene = scene; canvas.dataset.duelPhase = g.phase; };
  publish();

  const start = (twoPlayers: boolean) => { g = createDuel([false, !twoPlayers], Date.now() & 0xffff); scene = 'fight'; sceneT = 0; publish(); };
  const step = () => {
    sceneT++;
    if (scene === 'title') {
      if (!demo) {
        if (keys.edge.has('Enter') || keys.edge.has('Space') || keys.edge.has('KeyJ')) start(false);
        else if (keys.edge.has('Comma') || keys.edge.has('ArrowDown') || keys.edge.has('ArrowUp')) start(true);
      }
      stepDuel(g, [{ dx: 0, dy: 0, punch: false, kick: false }, { dx: 0, dy: 0, punch: false, kick: false }]);
      if (g.phase === 'end') { g = createDuel([true, true], Date.now() & 0xffff); }
    } else if (scene === 'fight') {
      const b = g.fighters[1];
      const p2 = readInput(keys, 1);
      if (b.cpu && (p2.dx || p2.dy || p2.punch || p2.kick)) b.cpu = false; // second player walks up and joins
      stepDuel(g, [readInput(keys, 0), p2]);
      if (g.phase === 'end') { scene = 'end'; sceneT = 0; }
      canvas.dataset.duelPhase = g.phase;
    } else if (sceneT > 40 && (keys.edge.has('Enter') || keys.edge.has('Space'))) {
      g = createDuel([true, true], Date.now() & 0xffff); scene = 'title'; sceneT = 0; publish();
    }
    keys.endFrame();
  };
  const draw = () => {
    const human: [boolean, boolean] = [!g.fighters[0].cpu, !g.fighters[1].cpu];
    drawFrame(ctx, g, human, scene !== 'title');
    if (scene === 'title') {
      ctx.fillStyle = '#05070d99'; ctx.fillRect(0, 90, W, 190);
      drawText(ctx, 'NEON CIRCUIT', W / 2, 160, 58, '#7fe7f0');
      drawText(ctx, '霓街擂台', W / 2, 212, 40, '#ff5c94');
      if (!demo) {
        drawText(ctx, 'Enter：單人對電腦　　，（逗號）：雙人對戰', W / 2, 258, 20, '#fcf1ce');
        drawText(ctx, 'P1  WASD ＋ J 拳 / K 腳　　P2  方向鍵 ＋ , 拳 / . 腳', W / 2, H - 20, 15, '#ffffffaa');
      } else if (Math.floor(sceneT / 30) % 2 === 0) drawText(ctx, 'INSERT COIN', W / 2, 258, 24, '#ffd24a');
    } else if (scene === 'end') {
      ctx.fillStyle = '#05070dbb'; ctx.fillRect(0, 150, W, 150);
      const w = g.matchWinner!;
      drawText(ctx, (g.fighters[w].cpu ? 'CPU ' : 'P' + (w + 1) + ' ') + NAMES[w] + ' 獲勝', W / 2, 225, 44, LOOKS[w]!.suit);
      drawText(ctx, 'Enter 回標題', W / 2, 270, 20, '#fcf1ce');
    }
  };
  if (import.meta.env.DEV) (canvas as HTMLCanvasElement & { arcadeDebug?: () => unknown }).arcadeDebug = () => g; // 開發驗證用：瀏覽器測試直接讀遊戲狀態
  const stop = runLoop(step, draw);
  return () => { stop(); keys.stop(); delete canvas.dataset.duelScene; delete canvas.dataset.duelPhase; };
}
