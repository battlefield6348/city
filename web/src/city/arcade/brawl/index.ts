import { drawFigure, drawText, IDLE, type Pose } from '../figure';
import { NO_KEYS, runLoop, trackKeys, type Keys } from '../input';
import { heroes, rosterFor, type HeroId } from './heroes';
import { loadUnlocked, pushTyped, saveUnlocked, typedUnlock } from './secrets';
import { AWAKE_FRAMES, ARENA, createBrawl, stepBrawl, type Brawl, type Brawler, type Inp, type Mode, type Pick } from './sim';

const W = 480, H = 360;
const TEAM_COLOR = ['#4cc4ff', '#ff6a4c'];

function readInput(keys: Keys, slot: 1 | 2): Inp {
  const k = slot === 1
    ? { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', a: 'KeyJ', j: 'KeyK', g: 'KeyL' }
    : { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', a: 'Comma', j: 'Period', g: 'Slash' };
  return {
    dx: (keys.held.has(k.r) ? 1 : 0) - (keys.held.has(k.l) ? 1 : 0),
    dy: (keys.held.has(k.d) ? 1 : 0) - (keys.held.has(k.u) ? 1 : 0),
    attack: keys.edge.has(k.a), jump: keys.edge.has(k.j), guard: keys.held.has(k.g),
  };
}

function poseOf(f: Brawler, frame: number): Pose {
  const base: Pose = { ...IDLE, flash: f.flash > 0, lift: f.z };
  const swing = Math.sin(frame * 0.3 + f.id) * 0.55;
  switch (f.state) {
    case 'walk': return { ...base, armF: 0.4 + swing, armB: 0.3 - swing, legF: swing, legB: -swing };
    case 'run': { const s = Math.sin(frame * 0.5 + f.id) * 0.9; return { ...base, lean: 0.35, armF: 0.7 + s, armB: 0.7 - s, legF: s, legB: -s }; }
    case 'jump': return { ...base, armF: 1.6, armB: 1.2, legF: 0.8, legB: -0.3 };
    case 'guard': return { ...base, crouch: 0.3, lean: -0.1, armF: 1.9, armB: 1.7 };
    case 'hurt': return { ...base, lean: -0.35, armF: -0.6, armB: -0.9 };
    case 'down': return f.z > 0 ? { ...base, tilt: -0.9, armF: -0.8, armB: -0.6 } : { ...base, tilt: -1.5, lift: 0, armF: 0.2, armB: 0.1 };
    case 'fused': return { ...base, armF: 2.8, armB: 2.5, legF: 0.3, legB: -0.3 };
    case 'attack': {
      const p = Math.min(1, f.t / 5);
      if (f.atk === 'a1') return { ...base, lean: 0.15, armF: 1.57 * p + 0.2, armB: 0.9 };
      if (f.atk === 'a2') return { ...base, lean: 0.2, armF: 0.5, armB: 1.57 * p + 0.2, legB: -0.3 };
      if (f.atk === 'a3') return { ...base, lean: -0.2, armF: 0.2, legF: 1.6 * p, legB: -0.2 };
      if (f.atk === 'dash') return { ...base, lean: 0.55, armF: 1.7, armB: 1.5, legF: 0.9, legB: -0.5 };
      return { ...base, lean: -0.2, armF: 0.4, legF: 1.5, legB: 0.2 };
    }
    default: return { ...base, armF: 0.5 + Math.sin(frame * 0.08 + f.id) * 0.05 };
  }
}

function scaleAt(y: number) { return 0.6 + (y - ARENA.y0) / (ARENA.y1 - ARENA.y0) * 0.13; }

function drawBackdrop(ctx: CanvasRenderingContext2D, frame: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, 230);
  sky.addColorStop(0, '#b9d5d1'); sky.addColorStop(1, '#6a9b95');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 230);
  ctx.fillStyle = '#7ba9a3';
  ctx.beginPath(); ctx.moveTo(0, 190); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 100 + Math.abs(Math.sin(x * 0.021)) * 70); ctx.lineTo(W, 190); ctx.fill();
  ctx.fillStyle = '#4f827d';
  ctx.beginPath(); ctx.moveTo(0, 200); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, 140 + Math.abs(Math.sin(x * 0.033 + 1)) * 56); ctx.lineTo(W, 200); ctx.fill();
  // eight-gate frame
  ctx.fillStyle = '#7a2e2a';
  for (const x of [70, 200, 280, 410]) ctx.fillRect(x - 6, 96, 12, 140);
  ctx.fillStyle = '#5d211f'; ctx.fillRect(48, 92, 384, 12); ctx.fillRect(60, 112, 360, 8);
  ctx.fillStyle = '#e8c872'; for (let i = 0; i < 8; i++) ctx.fillRect(70 + i * 44, 100, 10, 4);
  // pines
  ctx.fillStyle = '#2d554f';
  for (const x of [20, 120, 360, 450]) { for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x, 130 + i * 24); ctx.lineTo(x + 28 - i * 3, 160 + i * 24); ctx.lineTo(x - 28 + i * 3, 160 + i * 24); ctx.fill(); } }
  ctx.fillStyle = '#9c8566'; ctx.fillRect(0, 226, W, H - 226);
  ctx.strokeStyle = '#7d694e'; ctx.lineWidth = 1;
  for (let i = 0; i < 10; i++) { const y = 226 + i * i * 1.4; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 22, 226); ctx.lineTo(W / 2 + i * 60, H); ctx.stroke(); }
  // mist
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#ffffff22';
    const x = ((frame * (0.2 + i * 0.1) + i * 170) % (W + 240)) - 120;
    ctx.beginPath(); ctx.ellipse(x, 214 + i * 6, 130, 12 + i * 3, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFighter(ctx: CanvasRenderingContext2D, f: Brawler, frame: number, alpha = 1) {
  const sc = scaleAt(f.y);
  const hero = heroes[f.hero];
  ctx.globalAlpha = (f.dead ? Math.max(0.25, 1 - f.gone / 90) : 1) * alpha;
  if (alpha === 1) {
    ctx.fillStyle = '#0000004d'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, 17 * sc - f.z / 10, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = TEAM_COLOR[f.team]!; ctx.lineWidth = 2; ctx.globalAlpha *= 0.8;
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, 21 * sc, 6 * sc, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = f.dead ? Math.max(0.25, 1 - f.gone / 90) : 1;
  }
  if (f.awake > 0 && alpha === 1) {
    const pulse = 0.35 + Math.sin(frame * 0.3) * 0.15;
    ctx.fillStyle = `rgba(255,250,210,${pulse})`; ctx.beginPath(); ctx.ellipse(f.x, f.y - 30 * sc - f.z, 26 * sc, 46 * sc, 0, 0, Math.PI * 2); ctx.fill();
  }
  drawFigure(ctx, f.x, f.y, f.face, hero.look, poseOf(f, frame), sc);
  if (f.slow > 0 && alpha === 1) { ctx.fillStyle = '#9fe0ff55'; ctx.fillRect(f.x - 9 * sc, f.y - f.z - 80 * sc, 18 * sc, 80 * sc); }
  ctx.globalAlpha = 1;
}

/** True when somebody standing nearer the camera covers this fighter's body. */
function covered(g: Brawl, f: Brawler): boolean {
  return g.fighters.some(o => o !== f && !o.dead && o.y > f.y + 2 && Math.abs(o.x - f.x) < 20 && Math.abs(o.z - f.z) < 40);
}

function drawGame(ctx: CanvasRenderingContext2D, g: Brawl) {
  drawBackdrop(ctx, g.frame);
  const order = [...g.fighters].sort((a, b) => Number(!a.dead) - Number(!b.dead) || a.y - b.y);
  for (const f of order) drawFighter(ctx, f, g.frame);
  // anyone a player controls stays readable behind a crowd: ghost outline and a marker on top of everything
  for (const f of g.fighters) {
    if (f.slot === 0) continue;
    if (!f.dead && covered(g, f)) drawFighter(ctx, f, g.frame, 0.4);
    const sc = scaleAt(f.y), x = f.x, y = f.y - f.z - 92 * sc;
    ctx.globalAlpha = f.dead ? 0.35 : 1;
    ctx.fillStyle = f.slot === 1 ? '#ff4f6a' : '#4f8bff';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y - 8); ctx.lineTo(x + 6, y - 8); ctx.fill();
    drawText(ctx, f.slot + 'P', x, y - 11, 12, f.slot === 1 ? '#ff9aa8' : '#9ab9ff');
    ctx.globalAlpha = 1;
  }
  for (const b of g.bursts) {
    const sc = scaleAt(b.y), r = (6 + b.t * 1.4) * sc * 1.4, cx = b.x, cy = b.y - b.z * sc;
    const color = { hit: '#fff2a8', guard: '#9fd6ff', fire: '#ff9a3c', ice: '#a8ecff' }[b.kind];
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    for (let a = 0; a < 7; a++) { const ang = a * 0.9 + b.t * 0.12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * r * 0.4, cy + Math.sin(ang) * r * 0.4); ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r); ctx.stroke(); }
  }
  if (g.fusion) {
    const t = g.fusion.t, r = t * 9;
    const grad = ctx.createRadialGradient(g.fusion.x, g.fusion.y - 20, 4, g.fusion.x, g.fusion.y - 20, r + 8);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)'); grad.addColorStop(0.5, 'rgba(255,160,70,0.5)'); grad.addColorStop(0.75, 'rgba(120,220,255,0.4)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = Math.max(0, 1 - t / 60); ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
}

function drawHud(ctx: CanvasRenderingContext2D, g: Brawl) {
  const rows = (team: 0 | 1, x: number, align: CanvasTextAlign) => {
    g.fighters.filter(f => f.team === team && (g.mode === 'teams' || team === 0)).slice(0, 2).forEach((f, i) => {
      const y = 8 + i * 24, w = 150, fill = Math.max(0, f.hp / f.maxHp);
      const bx = align === 'left' ? x : x - w;
      ctx.fillStyle = '#05070d'; ctx.fillRect(bx - 2, y + 9, w + 4, 11);
      ctx.fillStyle = '#4a1b2c'; ctx.fillRect(bx, y + 11, w, 7);
      ctx.fillStyle = fill < 0.25 ? '#ff6f61' : TEAM_COLOR[team]!;
      ctx.fillRect(align === 'left' ? bx : bx + w * (1 - fill), y + 11, w * fill, 7);
      const tag = f.slot ? f.slot + 'P ' : 'CPU ';
      drawText(ctx, tag + heroes[f.hero].name + (f.awake > 0 ? ' ★' : ''), x, y + 8, 11, '#fcf1ce', align);
      if (f.awake > 0) { ctx.fillStyle = '#fff2a8'; ctx.fillRect(bx, y + 19, w * f.awake / AWAKE_FRAMES, 2); }
    });
  };
  rows(0, 8, 'left');
  if (g.mode === 'teams') rows(1, W - 8, 'right');
  else drawText(ctx, 'WAVE ' + g.wave + '/3　敵 ' + (g.queue.length + g.fighters.filter(f => f.team === 1 && !f.dead).length), W - 8, 18, 12, '#ffcf72', 'right');
  if (g.banner) {
    ctx.globalAlpha = Math.min(1, g.banner.t / 24);
    drawText(ctx, g.banner.text, W / 2, 96, 34, g.banner.color);
    ctx.globalAlpha = 1;
  }
}

interface PickState { joined: boolean; idx: number; team: 0 | 1; done: boolean }

export function mount(canvas: HTMLCanvasElement, demo: boolean): () => void {
  const ctx = canvas.getContext('2d')!;
  let typed = '';
  let unlocked = loadUnlocked();
  let toast = 0;
  const keys = demo ? NO_KEYS : trackKeys(ch => {
    if (scene !== 'title') return;
    typed = pushTyped(typed, ch);
    if (typedUnlock(typed) && !unlocked) { unlocked = true; saveUnlocked(); toast = 180; canvas.dataset.brawlUnlocked = '1'; }
  });
  type Scene = 'title' | 'pick' | 'play' | 'result';
  let scene: Scene = 'title';
  let g = createBrawl('coop', [], 5);
  let mode: Mode = 'coop';
  let menu = 0, sceneT = 0, wantP2 = false;
  let picks: [PickState, PickState] = [{ joined: true, idx: 0, team: 0, done: false }, { joined: false, idx: 1, team: 1, done: false }];
  const publish = () => { canvas.dataset.brawlScene = scene; };
  publish();
  const go = (next: Scene) => { scene = next; sceneT = 0; publish(); };

  const startPick = () => {
    mode = menu === 0 ? 'coop' : 'teams';
    picks = [{ joined: true, idx: 0, team: 0, done: false }, { joined: wantP2, idx: 1, team: 1, done: false }];
    go('pick');
  };
  const startGame = () => {
    const roster = rosterFor(unlocked);
    const list: Pick[] = [];
    picks.forEach((p, i) => { if (p.joined) list.push({ slot: i + 1, hero: roster[p.idx % roster.length]!, team: mode === 'coop' ? 0 : p.team }); });
    g = createBrawl(mode, list, Date.now() & 0xffff);
    go('play');
  };

  const step = () => {
    sceneT++;
    if (toast > 0) toast--;
    const e = keys.edge;
    const confirm = e.has('Enter') || e.has('Space') || e.has('KeyJ');
    if (scene === 'title') {
      stepBrawl(g, {});
      if (g.result && g.resultT > 150) g = createBrawl('coop', [], Date.now() & 0xffff);
      if (e.has('KeyW') || e.has('ArrowUp')) menu = (menu + 1) % 2;
      if (e.has('KeyS') || e.has('ArrowDown')) menu = (menu + 1) % 2;
      if (confirm) { wantP2 = false; startPick(); }
      else if (e.has('Comma')) { wantP2 = true; startPick(); }
    } else if (scene === 'pick') {
      const roster = rosterFor(unlocked);
      const move = (p: PickState, left: boolean, right: boolean, up: boolean, down: boolean) => {
        if (p.done) return;
        if (left) p.idx = (p.idx + roster.length - 1) % roster.length;
        if (right) p.idx = (p.idx + 1) % roster.length;
        if ((up || down) && mode === 'teams') p.team = p.team === 0 ? 1 : 0;
      };
      move(picks[0], e.has('KeyA'), e.has('KeyD'), e.has('KeyW'), e.has('KeyS'));
      move(picks[1], e.has('ArrowLeft'), e.has('ArrowRight'), e.has('ArrowUp'), e.has('ArrowDown'));
      if (e.has('KeyJ') || e.has('Enter') || e.has('Space')) picks[0].done = true;
      if (e.has('Comma')) { if (!picks[1].joined) picks[1].joined = true; else picks[1].done = true; }
      if (sceneT > 20 && picks.every(p => !p.joined || p.done)) startGame();
    } else if (scene === 'play') {
      stepBrawl(g, { 1: readInput(keys, 1), 2: readInput(keys, 2) });
      if (g.result && g.resultT > 40 && confirm) go('result');
    } else if (sceneT > 20 && (confirm || e.has('Enter'))) go('title');
    keys.endFrame();
  };

  const draw = () => {
    drawGame(ctx, g);
    if (scene !== 'title') drawHud(ctx, g);
    if (scene === 'title') {
      ctx.fillStyle = '#05100ecc'; ctx.fillRect(0, 70, W, 220);
      drawText(ctx, 'MIST VALE', W / 2, 124, 44, '#ffcf72');
      drawText(ctx, '霧嶺八門', W / 2, 160, 28, '#8fe3d2');
      if (demo) { if (Math.floor(sceneT / 30) % 2 === 0) drawText(ctx, 'INSERT COIN', W / 2, 220, 20, '#fcf1ce'); }
      else {
        ['合作闖關（三波）', '隊伍混戰（二對二）'].forEach((label, i) => {
          drawText(ctx, (menu === i ? '▶ ' : '　') + label, W / 2, 205 + i * 30, 20, menu === i ? '#fff2a8' : '#c9d9d4');
        });
        drawText(ctx, 'Enter / J：單人　　, ：雙人', W / 2, 270, 13, '#ffffffaa');
        if (toast > 0) drawText(ctx, '隱藏人物「霧影」解鎖！', W / 2, 52, 22, '#c9b8ff');
      }
    } else if (scene === 'pick') {
      ctx.fillStyle = '#05100ecc'; ctx.fillRect(0, 0, W, H);
      drawText(ctx, mode === 'coop' ? '選人物 ‧ 合作闖關' : '選人物 ‧ 隊伍混戰（↑↓ 換隊）', W / 2, 30, 18, '#fcf1ce');
      const roster = rosterFor(unlocked);
      picks.forEach((p, i) => {
        const x = i === 0 ? 120 : 360;
        if (!p.joined) { drawText(ctx, 'P2 按 , 加入', x, 190, 16, '#ffffff88'); return; }
        const id: HeroId = roster[p.idx % roster.length]!;
        const hero = heroes[id];
        drawFigure(ctx, x, 190, 1, hero.look, { ...IDLE, armF: 0.6 + Math.sin(sceneT * 0.1) * 0.05 }, 1.6);
        drawText(ctx, (i + 1) + 'P ' + hero.name + (p.done ? ' ✔' : ''), x, 232, 20, p.done ? '#8fe3d2' : '#fff2a8');
        drawText(ctx, hero.blurb, x, 254, 13, '#c9d9d4');
        if (mode === 'teams') drawText(ctx, p.team === 0 ? '藍隊' : '紅隊', x, 276, 16, TEAM_COLOR[p.team]!);
      });
      drawText(ctx, '←→ 選人物　J / ,（逗號）確定', W / 2, H - 16, 13, '#ffffffaa');
    } else if (scene === 'play') {
      if (g.result && g.resultT > 20) {
        ctx.fillStyle = '#05100ebb'; ctx.fillRect(0, 120, W, 100);
        const text = g.mode === 'coop' ? (g.result.win ? 'CLEAR!' : 'GAME OVER') : g.result.team === 0 ? '藍隊獲勝' : '紅隊獲勝';
        drawText(ctx, text, W / 2, 178, 40, g.result.win ? '#ffcf72' : '#ff8a7a');
        drawText(ctx, '按 J / Enter', W / 2, 206, 14, '#fcf1ce');
      }
    } else {
      ctx.fillStyle = '#05100ecc'; ctx.fillRect(0, 0, W, H);
      drawText(ctx, '謝謝遊玩', W / 2, 170, 30, '#ffcf72');
      drawText(ctx, 'Enter 回標題', W / 2, 206, 16, '#fcf1ce');
    }
  };
  if (import.meta.env.DEV) (canvas as HTMLCanvasElement & { arcadeDebug?: () => unknown }).arcadeDebug = () => g; // 開發驗證用：瀏覽器測試直接讀遊戲狀態
  const stop = runLoop(step, draw);
  return () => { stop(); keys.stop(); delete canvas.dataset.brawlScene; delete canvas.dataset.brawlUnlocked; };
}
