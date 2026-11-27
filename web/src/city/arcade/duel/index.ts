import { drawFx, preloadFx, type FxName } from '../fx';
import { NO_KEYS, runLoop, trackKeys, type Keys } from '../input';
import { drawClip, imageOf, preload } from '../sprites';
import { drawText } from '../text';
import { assetPaths, clipOf, frameAt, frameOfProgress, HUE, SCALE, WHO, type DuelAnim } from './look';
import { createDuel, MAX_HP, MOVES, STAGE, stepDuel, type Duel, type Fighter, type Inp, type MoveKey } from './sim';

const W = 640, H = 480;
const COLORS = ['#ff7a8f', '#7fe7f0'];
const NAMES = ['塔森', '塔森・男'];
const ARROWS: Record<number, string> = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 6: '→', 7: '↖', 8: '↑', 9: '↗' };
const STAGE_IMG = 'stages/streets-of-fight.png';
const FX_NEEDED: FxName[] = ['impacts-punch-hit', 'impacts-hit-spark', 'impacts-block-guard', 'projectiles-fireball-flight', 'projectiles-fireball-impact', 'melee-uppercut', 'melee-spin-slash'];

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

const MOVE_ANIM: Record<MoveKey, DuelAnim> = {
  punch: 'punch', kick: 'kick', cpunch: 'cpunch', ckick: 'ckick', jpunch: 'jpunch', jkick: 'jkick', rising: 'rising', spin: 'spin', fireball: 'cast',
};

/** 遊戲狀態 → 精靈動畫與格數。 */
function shotOf(f: Fighter, g: Duel): { anim: DuelAnim; frame: number } {
  const c = (a: DuelAnim) => clipOf(WHO[f.side], a);
  switch (f.state) {
    case 'crouch': return { anim: 'crouch', frame: 1 };
    case 'jump': return { anim: 'jump', frame: frameOfProgress(c('jump'), Math.max(0, Math.min(0.99, 0.5 - f.vh / 24))) };
    case 'block': return f.inp.dy > 0 ? { anim: 'crouch', frame: 1 } : { anim: 'block', frame: 1 };
    case 'hit':
      if (f.airborne) return { anim: 'down', frame: f.vh > 0 ? 0 : 1 };
      return { anim: 'hit', frame: Math.max(0, c('hit').n - 1 - Math.min(c('hit').n - 1, Math.floor(f.stun / 5))) };
    case 'down': case 'ko': return { anim: 'down', frame: 2 };
    case 'getup': return { anim: 'getup', frame: frameOfProgress(c('getup'), f.t / 28) };
    case 'attack': {
      const m = MOVES[f.move!];
      const total = m.recover === 0 ? m.startup + m.active : m.startup + m.active + m.recover;
      const anim = MOVE_ANIM[f.move!];
      return { anim, frame: frameOfProgress(c(anim), f.t / total) };
    }
    default: {
      if (g.phase === 'ko' && g.winner === f.side) return { anim: 'win', frame: Math.min(c('win').n - 1, Math.floor(g.phaseT / 8)) };
      if (Math.abs(f.vx) > 0.5 && !f.airborne) {
        const back = f.vx * f.facing < 0;
        const n = c('walk').n, i = Math.floor(g.frame * 0.28);
        return { anim: 'walk', frame: back ? n - 1 - (i % n) : i % n };
      }
      return { anim: 'idle', frame: frameAt(c('idle'), g.frame, true) };
    }
  }
}

/** 街景是 Streets of Fight 官方預覽圖（1200×240）。畫面只露出一段，隨兩人位置左右平移。 */
function drawBackdrop(ctx: CanvasRenderingContext2D, g: Duel) {
  ctx.imageSmoothingEnabled = false;
  const img = imageOf(STAGE_IMG);
  if (!img) { ctx.fillStyle = '#1b2230'; ctx.fillRect(0, 0, W, H); return; }
  const s = H / img.height;
  const mid = (g.fighters[0].x + g.fighters[1].x) / 2;
  const t = Math.max(0, Math.min(1, (mid - STAGE.left) / (STAGE.right - STAGE.left)));
  const startNative = 470 + t * 150;
  ctx.drawImage(img, startNative, 0, W / s, img.height, 0, 0, W, H);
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
    drawText(ctx, label, i === 0 ? 34 : 606, 62, 16, COLORS[i]!, i === 0 ? 'left' : 'right');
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
  drawBackdrop(ctx, g);
  const order = [...g.fighters].sort((a, b) => Number(a.state === 'down' || a.state === 'ko') - Number(b.state === 'down' || b.state === 'ko') || a.side - b.side);
  for (const f of order) {
    ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.ellipse(f.x, STAGE.floor + 4, 34 - Math.min(f.h, 100) / 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    const s = shotOf(f, g);
    drawClip(ctx, clipOf(WHO[f.side], s.anim), s.frame, f.x, STAGE.floor, f.facing, SCALE, { flash: f.flash > 0, hue: HUE[f.side], lift: f.h });
    if (f.state === 'attack' && (f.move === 'rising' || f.move === 'spin')) {
      const name: FxName = f.move === 'rising' ? 'melee-uppercut' : 'melee-spin-slash';
      drawFx(ctx, name, f.t * 1.2, f.x + f.facing * 8, STAGE.floor - f.h - 40, 1.5, { flip: f.facing < 0, alpha: 0.9 });
    }
  }
  for (const s of g.shots) {
    drawFx(ctx, 'projectiles-fireball-flight', g.frame, s.x, STAGE.floor - s.h, 1.4, { loop: true, flip: s.vx < 0 });
  }
  for (const p of g.sparks) {
    const name: FxName = p.guard ? 'impacts-block-guard' : p.big ? 'impacts-hit-spark' : 'impacts-punch-hit';
    drawFx(ctx, name, p.t * 1.7, p.x, STAGE.floor - p.h, 1.6);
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
  let ready = false, alive = true;
  void Promise.all([preload([...assetPaths(), STAGE_IMG]), preloadFx(FX_NEEDED)]).then(() => { ready = alive; canvas.dataset.duelAssets = '1'; });
  const publish = () => { canvas.dataset.duelScene = scene; canvas.dataset.duelPhase = g.phase; };
  publish();

  const start = (twoPlayers: boolean) => { g = createDuel([false, !twoPlayers], Date.now() & 0xffff); scene = 'fight'; sceneT = 0; publish(); };
  const step = () => {
    if (!ready) { keys.endFrame(); return; }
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
    if (!ready) { ctx.fillStyle = '#0a0e18'; ctx.fillRect(0, 0, W, H); drawText(ctx, 'LOADING…', W / 2, H / 2, 26, '#fcf1ce'); return; }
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
      drawText(ctx, (g.fighters[w].cpu ? 'CPU ' : 'P' + (w + 1) + ' ') + NAMES[w] + ' 獲勝', W / 2, 225, 44, COLORS[w]!);
      drawText(ctx, 'Enter 回標題', W / 2, 270, 20, '#fcf1ce');
    }
  };
  if (import.meta.env.DEV) (canvas as HTMLCanvasElement & { arcadeDebug?: () => unknown }).arcadeDebug = () => g; // 開發驗證用：瀏覽器測試直接讀遊戲狀態
  const stop = runLoop(step, draw);
  return () => { alive = false; stop(); keys.stop(); delete canvas.dataset.duelAssets; delete canvas.dataset.duelScene; delete canvas.dataset.duelPhase; };
}
