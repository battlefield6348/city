import { drawFx, preloadFx, type FxName } from '../fx';
import { drawText } from '../text';
import { drawClip, frameAt, frameOfProgress, preload } from '../sprites';
import { NO_KEYS, runLoop, trackKeys, type Keys } from '../input';
import { heroes, rosterFor, type HeroId } from './heroes';
import { loadUnlocked, pushTyped, saveUnlocked, typedUnlock } from './secrets';
import { assetPaths, rigs, type Anim } from './look';
import { drawStage, stageIds, stagePaths, type StageId } from './stages';
import { ATTACKS, AWAKE_FRAMES, ARENA, createBrawl, stepBrawl, type Brawl, type Brawler, type Inp, type Mode, type Pick } from './sim';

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

function scaleAt(y: number) { return 0.9 + (y - ARENA.y0) / (ARENA.y1 - ARENA.y0) * 0.2; }

interface Shot { anim: Anim; frame: number; rot: number; lift: number }

/** 遊戲狀態 → 真實精靈動畫與格數。 */
function shotOf(f: Brawler, g: Brawl): Shot {
  const rig = rigs[f.hero], c = rig.clips;
  const tick = g.frame + f.id * 7;
  const lie = rig.lieRotation ?? 0;
  const still = { rot: 0, lift: f.z };
  if (f.dead) return lie ? { anim: 'lie', frame: 0, rot: lie, lift: 0 } : { anim: 'death', frame: frameOfProgress(c.death, f.gone / 36), rot: 0, lift: 0 };
  switch (f.state) {
    case 'walk': return { anim: 'walk', frame: frameAt(c.walk, tick), ...still };
    case 'run': return { anim: 'run', frame: frameAt(c.run, tick), ...still };
    case 'jump': {
      if (f.vz > 0.6) return { anim: 'jump', frame: 0, ...still };
      if (f.vz > -1.4) return { anim: 'jump', frame: Math.min(1, c.jump.n - 1), ...still };
      return { anim: 'fall', frame: Math.min(c.fall.n - 1, 1), ...still };
    }
    case 'guard': return { anim: 'idle', frame: 0, ...still };
    case 'hurt': return { anim: 'hurt', frame: frameOfProgress(c.hurt, f.t / 16), ...still };
    case 'down':
      if (f.z > 0 || f.launched) return lie ? { anim: 'hurt', frame: 0, rot: lie * 0.6, lift: f.z } : { anim: 'fall', frame: f.vz > 0 ? 0 : Math.min(c.fall.n - 1, 1), ...still };
      return lie ? { anim: 'lie', frame: 0, rot: lie, lift: 0 } : { anim: 'lie', frame: c.lie.n - 1, rot: 0, lift: 0 };
    case 'fused': return { anim: 'idle', frame: frameAt(c.idle, tick), ...still };
    case 'attack': {
      const key = f.atk!, d = ATTACKS[key], anim = key as Anim;
      const total = key === 'air' ? d.start + d.active : d.start + d.active + d.recover;
      return { anim, frame: frameOfProgress(c[anim], f.t / total), ...still };
    }
    default: return { anim: 'idle', frame: frameAt(c.idle, tick), ...still };
  }
}

const BURST_FX: Record<'hit' | 'guard' | 'fire' | 'ice', FxName> = {
  hit: 'impacts-punch-hit', guard: 'impacts-block-guard', fire: 'projectiles-fireball-impact', ice: 'ice-ice-cast',
};
const FX_NEEDED: FxName[] = ['impacts-punch-hit', 'impacts-block-guard', 'projectiles-fireball-impact', 'ice-ice-cast', 'fire-phoenix-burst', 'ice-frost-nova',
  'status-power-up-aura', 'status-frozen-chill', 'ice-frost-armor'];

function stageOf(g: Brawl, scene: string): StageId {
  if (scene !== 'play') return 'forest';
  if (g.mode === 'teams') return 'fort';
  return stageIds[Math.min(2, Math.max(0, g.wave - 1))]!;
}

function drawFighter(ctx: CanvasRenderingContext2D, f: Brawler, g: Brawl, alpha = 1) {
  const sc = scaleAt(f.y), rig = rigs[f.hero];
  const fade = f.dead ? Math.max(0.25, 1 - f.gone / 90) : 1;
  ctx.globalAlpha = fade * alpha;
  if (alpha === 1) {
    ctx.fillStyle = '#0000004d'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, 19 * sc - f.z / 10, 5.5 * sc, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = TEAM_COLOR[f.team]!; ctx.lineWidth = 2; ctx.globalAlpha *= 0.8;
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, 23 * sc, 6.5 * sc, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = fade * alpha;
  }
  if (f.awake > 0 && alpha === 1) drawFx(ctx, 'status-power-up-aura', g.frame, f.x, f.y - f.z + 4, 1.3, { loop: true, alpha: 0.9 });
  const s = shotOf(f, g);
  drawClip(ctx, rig.clips[s.anim], s.frame, f.x, f.y, f.face, rig.scale * sc, { flash: f.flash > 0, hue: rig.hue, rot: s.rot, lift: s.lift });
  if (alpha === 1) {
    if (f.state === 'guard') drawFx(ctx, 'ice-frost-armor', g.frame + f.id * 5, f.x, f.y - f.z + 6, 0.9, { loop: true, alpha: 0.75 });
    if (f.slow > 0) drawFx(ctx, 'status-frozen-chill', g.frame + f.id * 3, f.x, f.y - f.z + 4, 0.9, { loop: true, alpha: 0.85 });
  }
  ctx.globalAlpha = 1;
}

/** True when somebody standing nearer the camera covers this fighter's body. */
function covered(g: Brawl, f: Brawler): boolean {
  return g.fighters.some(o => o !== f && !o.dead && o.y > f.y + 2 && Math.abs(o.x - f.x) < 20 && Math.abs(o.z - f.z) < 40);
}

function drawGame(ctx: CanvasRenderingContext2D, g: Brawl, scene: string) {
  drawStage(ctx, stageOf(g, scene), g.frame, W, H);
  const order = [...g.fighters].sort((a, b) => Number(!a.dead) - Number(!b.dead) || a.y - b.y);
  for (const f of order) drawFighter(ctx, f, g);
  // anyone a player controls stays readable behind a crowd: ghost outline and a marker on top of everything
  for (const f of g.fighters) {
    if (f.slot === 0) continue;
    if (!f.dead && covered(g, f)) drawFighter(ctx, f, g, 0.4);
    const sc = scaleAt(f.y), x = f.x, y = f.y - f.z - 92 * sc;
    ctx.globalAlpha = f.dead ? 0.35 : 1;
    ctx.fillStyle = f.slot === 1 ? '#ff4f6a' : '#4f8bff';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y - 8); ctx.lineTo(x + 6, y - 8); ctx.fill();
    drawText(ctx, f.slot + 'P', x, y - 11, 12, f.slot === 1 ? '#ff9aa8' : '#9ab9ff');
    ctx.globalAlpha = 1;
  }
  for (const b of g.bursts) {
    const sc = scaleAt(b.y);
    drawFx(ctx, BURST_FX[b.kind], b.t * 1.6, b.x, b.y - b.z * sc, 1.25 * sc);
  }
  if (g.fusion) {
    const t = g.fusion.t, fx = g.fusion.x, fy = g.fusion.y;
    drawFx(ctx, 'fire-phoenix-burst', t * 0.9, fx - 34, fy + 10, 1.9);
    drawFx(ctx, 'ice-frost-nova', t * 0.9, fx + 34, fy + 10, 1.9);
    if (t < 14) { ctx.globalAlpha = (1 - t / 14) * 0.8; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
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
  let ready = false, alive = true;
  void Promise.all([preload([...assetPaths(), ...stagePaths()]), preloadFx(FX_NEEDED)]).then(() => { ready = alive; canvas.dataset.brawlAssets = '1'; });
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
    if (!ready) { keys.endFrame(); return; }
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
    } else if (sceneT > 20 && confirm) go('title');
    keys.endFrame();
  };

  const draw = () => {
    if (!ready) { ctx.fillStyle = '#05100e'; ctx.fillRect(0, 0, W, H); drawText(ctx, 'LOADING…', W / 2, H / 2, 22, '#fcf1ce'); return; }
    drawGame(ctx, g, scene);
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
        const rig = rigs[id];
        drawClip(ctx, rig.clips.idle, frameAt(rig.clips.idle, sceneT), x, 196, 1, rig.scale * 1.35, { hue: rig.hue });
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
  return () => { alive = false; stop(); keys.stop(); delete canvas.dataset.brawlAssets; delete canvas.dataset.brawlScene; delete canvas.dataset.brawlUnlocked; };
}
