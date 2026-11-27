import { drawFx, FxPlayer, preloadFx, shakeOffset, type FxName } from '../fx';
import { NO_KEYS, runLoop, trackKeys, type Keys } from '../input';
import { drawClip, drawCrop, imageOf, preload, releaseRecolors } from '../sprites';
import { drawText } from '../text';
import { DUEL_KEYS, P1, PADS_DUEL, keyLabel } from '../keymap';
import { createAudio, voice, type VoiceLine } from '../audio';

const VOICE_LINES: VoiceLine[] = ['attack', 'hurt', 'ko', 'fire', 'wind'];
import atlas from './atlas.json';
import { chars, charIds, type CharId } from './chars';
import { duelCommands } from './moves';
import { assetPaths, clipOf, frameAt, frameOfPhase, frameOfProgress, SCALE, whoOf, type DuelAnim } from './look';
import { attackBox, createDuel, hurtbox, MOVES, STAGE, stepDuel, type Duel, type Fighter, type Inp, type MoveKey, type Stats } from './sim';

const W = 640, H = 480;
const COLORS = ['#ff7a8f', '#7fe7f0'];
const ARROWS: Record<number, string> = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 6: '→', 7: '↖', 8: '↑', 9: '↗' };

const FX_NEEDED: FxName[] = ['impacts-punch-hit', 'impacts-hit-spark', 'impacts-block-guard', 'projectiles-fireball-flight', 'projectiles-fireball-impact', 'melee-uppercut', 'melee-spin-slash',
  'fire-fire-cast', 'wind-whirlwind', 'smoke-landing-dust', 'smoke-dash-dust', 'impacts-ground-slam', 'impacts-crit-hit', 'impacts-shockwave-ring'];

/** 街景是 Streets of Fight 官方預覽圖（1200×240）；三個場地取不同位置的一段。 */
const STAGES = [
  // scripts/arcade_streets.py 用 Streets of Fight 分層原圖拼的三條街
  { name: '街角車庫', img: 'stages/streets/garage.png', tint: '' },
  { name: '披薩街', img: 'stages/streets/market.png', tint: '' },
  { name: '深夜巷弄', img: 'stages/streets/alley.png', tint: 'rgba(8,14,70,0.45)' },
];
type Mode = 'single' | 'versus' | 'practice' | 'arcade';
const MODES: { id: Mode; label: string; blurb: string }[] = [
  { id: 'single', label: '單人對電腦', blurb: '選角色，打贏兩回合' },
  { id: 'versus', label: '雙人對戰', blurb: '兩人各選角色與場地' },
  { id: 'practice', label: '練習模式', blurb: '沒有時間與勝負，木樁停手就回血' },
  { id: 'arcade', label: '街機挑戰', blurb: '連打四關，越打越強，結算分數' },
];

function readInput(keys: Keys, side: 0 | 1): Inp {
  const k = side === 0
    ? { l: P1.left, r: P1.right, u: P1.up, d: P1.down }
    : { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown' };
  const pad = DUEL_KEYS[side];
  const strength = (list: readonly string[]) => list.reduce((best, code, i) => (keys.edge.has(code) ? i + 1 : best), 0);
  const p = strength(pad.punch), kk = strength(pad.kick);
  return {
    dx: (keys.held.has(k.r) ? 1 : 0) - (keys.held.has(k.l) ? 1 : 0),
    dy: (keys.held.has(k.d) ? 1 : 0) - (keys.held.has(k.u) ? 1 : 0),
    punch: p > 0, kick: kk > 0, level: (Math.max(p, kk) || 2) as 1 | 2 | 3, grab: keys.edge.has(pad.grab),
  };
}
const idle = (i: Inp) => !(i.dx || i.dy || i.punch || i.kick || i.grab);

const MOVE_ANIM: Record<MoveKey, DuelAnim> = {
  jab: 'jab', punch: 'punch', hpunch: 'hpunch', lkick: 'lkick', kick: 'kick', hkick: 'hkick', cpunch: 'cpunch', ckick: 'ckick',
  jpunch: 'jpunch', jkick: 'jkick', rising: 'rising', spin: 'spin', fireball: 'cast', quake: 'cast', rush: 'rush', throw: 'throw',
};

/** 遊戲狀態 → 精靈動畫與格數。 */
function shotOf(f: Fighter, g: Duel): { anim: DuelAnim; frame: number } {
  const c = (a: DuelAnim) => clipOf(whoOf(f.char), a);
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
      const m = f.moves[f.move!];
      const anim = MOVE_ANIM[f.move!];
      // 連拳：判定期間整套動作連續轉，看得出一直在出拳
      if (f.move === 'rush' && f.t > m.startup && f.t <= m.startup + m.active) return { anim, frame: Math.floor(f.t / 2) % c(anim).n };
      return { anim, frame: frameOfPhase(c(anim), f.t, m.startup, m.active, m.recover) };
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

function drawBackdrop(ctx: CanvasRenderingContext2D, g: Duel, stage: number) {
  ctx.imageSmoothingEnabled = false;
  const st = STAGES[stage] ?? STAGES[0]!, img = imageOf(st.img);
  if (!img) { ctx.fillStyle = '#1b2230'; ctx.fillRect(0, 0, W, H); return; }
  const s = H / img.height;
  const mid = (g.fighters[0].x + g.fighters[1].x) / 2;
  const t = Math.max(0, Math.min(1, (mid - STAGE.left) / (STAGE.right - STAGE.left)));
  ctx.drawImage(img, t * Math.max(0, img.width - W / s), 0, W / s, img.height, 0, 0, W, H);
  if (st.tint) { ctx.fillStyle = st.tint; ctx.fillRect(0, 0, W, H); }
}

/** 頭像：取待機第一格頭部那一塊。 */
function drawPortrait(ctx: CanvasRenderingContext2D, id: CharId, x: number, y: number, size: number) {
  const who = whoOf(id), a = atlas[who], clip = clipOf(who, 'idle');
  const ax = a.anchor[0]!, top = a.anchor[1]! - a.height;
  ctx.fillStyle = '#0a0e18'; ctx.fillRect(x - 2, y - 2, size + 4, size + 4);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
  ctx.fillStyle = '#26324a'; ctx.fillRect(x, y, size, size);
  drawCrop(ctx, clip, 0, ax - 26, top - 4, 52, 52, x, y, size, size);
  ctx.restore();
}

function drawHud(ctx: CanvasRenderingContext2D, g: Duel, human: [boolean, boolean]) {
  const bar = (x: number, w: number, f: Fighter, rightAligned: boolean) => {
    ctx.fillStyle = '#05070d'; ctx.fillRect(x - 3, 17, w + 6, 24);
    ctx.fillStyle = '#4a1b2c'; ctx.fillRect(x, 20, w, 18);
    const fill = Math.round(w * Math.max(0, f.hp) / f.maxHp);
    ctx.fillStyle = f.hp / f.maxHp < 0.3 ? '#ff6f61' : '#ffd24a';
    ctx.fillRect(rightAligned ? x : x + w - fill, 20, fill, 18);
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(rightAligned ? x : x + w - fill, 20, fill, 5);
  };
  bar(66, 206, g.fighters[0], false);
  bar(368, 206, g.fighters[1], true);
  drawPortrait(ctx, g.fighters[0].char, 12, 10, 42);
  drawPortrait(ctx, g.fighters[1].char, W - 54, 10, 42);
  g.fighters.forEach((f, i) => {
    const label = (human[i] ? 'P' + (i + 1) : g.practice ? '木樁' : 'CPU') + ' ' + chars[f.char].name;
    drawText(ctx, label, i === 0 ? 66 : 574, 62, 16, COLORS[i]!, i === 0 ? 'left' : 'right');
    if (!g.practice) for (let r = 0; r < 2; r++) {
      ctx.fillStyle = r < f.rounds ? '#ffd24a' : '#ffffff30';
      ctx.beginPath(); ctx.arc(i === 0 ? 254 - r * 18 : 386 + r * 18, 56, 6, 0, Math.PI * 2); ctx.fill();
    }
    if (f.combo && f.combo.n >= 2) {
      ctx.globalAlpha = Math.min(1, f.combo.t / 30);
      drawText(ctx, f.combo.n + ' HIT!', i === 0 ? 66 : 574, 94, 26, '#fff2a8', i === 0 ? 'left' : 'right');
      ctx.globalAlpha = 1;
    }
  });
  drawText(ctx, g.practice ? '∞' : String(Math.max(0, Math.ceil(g.timer / 60))), W / 2, 44, 30, '#fcf1ce');
}

function drawInputs(ctx: CanvasRenderingContext2D, f: Fighter, x: number, align: CanvasTextAlign) {
  const out: string[] = [];
  let last = 5;
  for (const d of f.history.slice(-30)) { if (d !== last && d !== 5) out.push(ARROWS[d] ?? ''); last = d; }
  drawText(ctx, out.slice(-7).join(' '), x, H - 12, 16, '#ffffffaa', align);
}

/** 開發版按 H 畫出被打判定（青）與出招判定（紅），對精靈用。 */
let showBoxes = false;
function drawBoxes(ctx: CanvasRenderingContext2D, g: Duel) {
  ctx.lineWidth = 1;
  for (const f of g.fighters) {
    const h = hurtbox(f);
    ctx.strokeStyle = '#38e8ff'; ctx.strokeRect(h.l, STAGE.floor - h.hi, h.r - h.l, h.hi - h.lo);
    const a = attackBox(f);
    if (a) { ctx.strokeStyle = '#ff3b3b'; ctx.fillStyle = '#ff3b3b55'; ctx.fillRect(a.l, STAGE.floor - a.hi, a.r - a.l, a.hi - a.lo); ctx.strokeRect(a.l, STAGE.floor - a.hi, a.r - a.l, a.hi - a.lo); }
  }
}

function drawFrame(ctx: CanvasRenderingContext2D, g: Duel, fxp: FxPlayer, human: [boolean, boolean], showHud: boolean, stage: number) {
  const shake = shakeOffset(g.shake, g.frame);
  ctx.save();
  ctx.translate(shake.x, shake.y);
  drawBackdrop(ctx, g, stage);
  const order = [...g.fighters].sort((a, b) => Number(a.state === 'down' || a.state === 'ko') - Number(b.state === 'down' || b.state === 'ko') || a.side - b.side);
  for (const f of order) {
    ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.ellipse(f.x, STAGE.floor + 4, 34 - Math.min(f.h, 100) / 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    const s = shotOf(f, g);
    drawClip(ctx, clipOf(whoOf(f.char), s.anim), s.frame, f.x, STAGE.floor, f.facing, SCALE, { flash: f.flash > 0, lift: f.h });
    if (f.state === 'attack' && (f.move === 'rising' || f.move === 'spin')) {
      const name: FxName = f.move === 'rising' ? 'melee-uppercut' : 'melee-spin-slash';
      drawFx(ctx, name, f.t * 1.2, f.x + f.facing * 8, STAGE.floor - f.h - 40, 1.5, { flip: f.facing < 0, alpha: 0.9 });
    }
    if (f.state === 'attack' && f.move === 'spin') drawFx(ctx, 'wind-whirlwind', f.t * 1.4, f.x, STAGE.floor - f.h + 6, 2, { loop: true, alpha: 0.75 });
    // 蓄力：霓光彈出手前，掌心聚一團火；地裂波則是腳下震出一圈
    if (f.state === 'attack' && f.move === 'fireball' && f.t <= f.moves.fireball.startup) {
      drawFx(ctx, 'fire-fire-cast', f.t * 1.2, f.x + f.facing * 34, STAGE.floor - f.h - 66, 2, { loop: true, alpha: 0.95 });
    }
    if (f.state === 'attack' && f.move === 'quake' && f.t <= f.moves.quake.startup) {
      drawFx(ctx, 'impacts-shockwave-ring', f.t * 0.9, f.x + f.facing * 30, STAGE.floor, 1.3, { alpha: 0.9 });
    }
    if (f.state === 'attack' && f.move === 'rush') drawFx(ctx, 'smoke-dash-dust', f.t * 1.2, f.x - f.facing * 20, STAGE.floor, 1.4, { loop: true, flip: f.facing < 0, alpha: 0.8 });
  }
  fxp.draw(ctx, ev => ({ x: ev.x, y: STAGE.floor - ev.z }));
  if (showBoxes) drawBoxes(ctx, g);
  for (const s of g.shots) {
    if (s.move === 'quake') drawFx(ctx, 'impacts-ground-slam', g.frame * 0.8, s.x, STAGE.floor - 2, 1.2, { loop: true, flip: s.vx < 0 });
    else drawFx(ctx, 'projectiles-fireball-flight', g.frame, s.x, STAGE.floor - s.h, 1.4, { loop: true, flip: s.vx < 0 });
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
  ctx.restore();
  if (!showHud) return;
  drawHud(ctx, g, human);
  if (human[0]) drawInputs(ctx, g.fighters[0], 12, 'left');
  if (human[1]) drawInputs(ctx, g.fighters[1], W - 12, 'right');
  if (g.phase === 'intro' && !g.practice) {
    drawText(ctx, 'ROUND ' + g.round, W / 2, 190, 44, '#fcf1ce');
    if (g.phaseT > 60) drawText(ctx, 'FIGHT!', W / 2, 250, 56, '#ff5c94');
  } else if (g.phase === 'ko') {
    drawText(ctx, g.winner === -1 ? 'DRAW' : g.timer <= 0 ? 'TIME UP' : 'K.O.', W / 2, 230, 64, '#ff5c94');
  }
}

/** 練習模式的招式表：照目前這位角色實際的招式與按鍵列出來。 */
function drawMoveList(ctx: CanvasRenderingContext2D, f: Fighter) {
  const c = chars[f.char];
  ctx.fillStyle = '#05070dbb'; ctx.fillRect(W - 238, 100, 232, 108);
  drawText(ctx, c.name + '　招式', W - 228, 120, 14, '#7fe7f0', 'left');
  duelCommands.forEach((cmd, i) => {
    drawText(ctx, c.names[cmd.id], W - 228, 142 + i * 20, 13, '#fcf1ce', 'left');
    drawText(ctx, cmd.notation.replace(/[\[\]]/g, ''), W - 150, 142 + i * 20, 11, '#ffffffaa', 'left');
  });
  drawText(ctx, '輕中重拳 J K L　輕中重腳 U I O　投技 Space', W - 228, 202, 10, '#ffffff99', 'left');
}

const STAT_ROWS: [string, (s: Stats) => string][] = [
  ['命中', s => String(s.hits)], ['總傷害', s => String(Math.round(s.dmg))], ['最大連段', s => s.maxCombo + ' HIT'],
  ['必殺技', s => String(s.specials)], ['投技', s => String(s.throws)], ['防禦成功', s => String(s.blocks)],
];
function drawStats(ctx: CanvasRenderingContext2D, a: Stats, b: Stats | null, y: number) {
  STAT_ROWS.forEach(([label, fmt], i) => {
    const yy = y + i * 24;
    drawText(ctx, label, W / 2, yy, 15, '#c9d9d4');
    drawText(ctx, fmt(a), W / 2 - 110, yy, 17, COLORS[0]!, 'right');
    if (b) drawText(ctx, fmt(b), W / 2 + 110, yy, 17, COLORS[1]!, 'left');
  });
}

interface Run { p1: CharId; foes: CharId[]; i: number; wins: number; score: number; totals: Stats; clearT: number }
type Scene = 'title' | 'select' | 'stage' | 'fight' | 'end';
type EndKind = 'match' | 'clear' | 'allclear' | 'over';

const randomOther = (id: CharId, seed: number): CharId => { const rest = charIds.filter(c => c !== id); return rest[seed % rest.length]!; };

export function mount(canvas: HTMLCanvasElement, demo: boolean): () => void {
  const ctx = canvas.getContext('2d')!;
  const keys = demo ? NO_KEYS : trackKeys(undefined, PADS_DUEL);
  const audio = createAudio(!demo, 'duel');
  let scene: Scene = 'title';
  let g = createDuel([true, true], Date.now() & 0xffff);
  let sceneT = 0, mode: Mode = 'single', menu = 0, stage = 0, paused = false, endKind: EndKind = 'match';
  const pick: [{ idx: number; done: boolean }, { idx: number; done: boolean }] = [{ idx: 0, done: false }, { idx: 1, done: false }];
  let run: Run | null = null;
  const fxp = new FxPlayer();
  let ready = false, alive = true;
  void Promise.all([preload([...assetPaths(), ...STAGES.map(s => s.img)]), preloadFx(FX_NEEDED)]).then(() => { ready = alive; canvas.dataset.duelAssets = '1'; });
  const publish = () => { canvas.dataset.duelScene = scene; canvas.dataset.duelPhase = g.phase; canvas.dataset.duelMode = mode; };
  publish();
  const go = (next: Scene) => { scene = next; sceneT = 0; publish(); };

  const begin = (p1: CharId, p2: CharId, level: number, cpu: [boolean, boolean], practice = false) => {
    g = createDuel(cpu, Date.now() & 0xffff, { chars: [p1, p2], practice, level });
    if (practice) g.fighters[1].dummy = true;
    audio.preload(['hit', 'hit-kick', 'hit-heavy', 'guard', 'fall', 'ko', ...([p1, p2] as const).flatMap(id => VOICE_LINES.map(l => voice(chars[id].voice, l)))]);
    paused = false; fxp.clear(); go('fight');
  };
  const toPick = () => { pick[0] = { idx: pick[0].idx, done: false }; pick[1] = { idx: pick[1].idx, done: false }; audio.sfx('an-choose'); go('select'); };
  const finishPick = () => {
    const p1 = charIds[pick[0].idx]!, p2 = charIds[pick[1].idx]!, seed = Date.now();
    audio.sfx('menu-accept');
    if (mode === 'versus') go('stage');
    else if (mode === 'practice') go('stage');
    else if (mode === 'single') { stage = seed % STAGES.length; begin(p1, randomOther(p1, seed >> 3), 3, [false, true]); }
    else {
      const foes = [...charIds.filter(c => c !== p1), p1];
      run = { p1, foes, i: 0, wins: 0, score: 0, totals: { hits: 0, dmg: 0, maxCombo: 0, specials: 0, throws: 0, blocks: 0 }, clearT: 0 };
      stage = 0; begin(p1, foes[0]!, 2, [false, true]);
    }
    void p2;
  };
  const startStage = () => {
    const p1 = charIds[pick[0].idx]!, p2 = charIds[pick[1].idx]!;
    audio.sfx('menu-accept');
    if (mode === 'versus') begin(p1, p2, 3, [false, false]);
    else begin(p1, p2 === p1 ? randomOther(p1, Date.now()) : p2, 3, [false, true], true);
  };
  const onMatchEnd = () => {
    const me = g.fighters[0];
    if (mode === 'arcade' && run) {
      const t = run.totals, s = me.stats;
      t.hits += s.hits; t.dmg += s.dmg; t.maxCombo = Math.max(t.maxCombo, s.maxCombo); t.specials += s.specials; t.throws += s.throws; t.blocks += s.blocks;
      if (g.matchWinner === 0) {
        run.wins++; run.score += 1000 + Math.round(me.hp / me.maxHp * 600) + run.i * 250;
        endKind = run.i + 1 < run.foes.length ? 'clear' : 'allclear';
      } else endKind = 'over';
      if (endKind === 'allclear') run.score += 2000;
      run.score += Math.round(s.dmg * 5 + s.maxCombo * 60 + s.specials * 15 + s.throws * 80);
    } else endKind = 'match';
    go('end');
  };

  const step = () => {
    if (!ready) { keys.endFrame(); return; }
    sceneT++;
    const e = keys.edge;
    if (e.has('KeyM')) audio.toggleMute();
    if (import.meta.env.DEV && e.has('KeyH')) showBoxes = !showBoxes;
    const up = e.has('KeyW') || e.has('ArrowUp'), down = e.has('KeyS') || e.has('ArrowDown');
    const left = e.has('KeyA') || e.has('ArrowLeft'), right = e.has('KeyD') || e.has('ArrowRight');
    const ok = e.has('Enter') || e.has('Space') || e.has('KeyJ'), back = e.has('Backspace') || e.has('KeyB');
    if (scene === 'title') {
      if (!demo) {
        if (up || down) { menu = (menu + (down ? 1 : MODES.length - 1)) % MODES.length; audio.sfx('menu-move'); }
        if (ok || e.has('Comma')) { mode = MODES[menu]!.id; audio.sfx('menu-accept'); toPick(); publish(); }
      }
      stepDuel(g, [{ dx: 0, dy: 0, punch: false, kick: false }, { dx: 0, dy: 0, punch: false, kick: false }]);
      g.events.length = 0; // 標題背後的示範對戰不出聲
      fxp.take(g.fx); fxp.tick();
      if (g.phase === 'end') g = createDuel([true, true], Date.now() & 0xffff);
    } else if (scene === 'select') {
      const two = mode === 'versus';
      const move = (i: 0 | 1, dir: number) => { pick[i].idx = (pick[i].idx + dir + charIds.length) % charIds.length; audio.sfx('menu-move'); };
      if (!pick[0].done) {
        if (e.has('KeyA') || (!two && e.has('ArrowLeft'))) move(0, -1);
        if (e.has('KeyD') || (!two && e.has('ArrowRight'))) move(0, 1);
        if (e.has('KeyJ') || e.has('Space') || (!two && e.has('Enter'))) { pick[0].done = true; audio.sfx('menu-accept'); }
      }
      if (two && !pick[1].done) {
        if (e.has('ArrowLeft')) move(1, -1);
        if (e.has('ArrowRight')) move(1, 1);
        if (e.has('Comma') || e.has('Enter')) { pick[1].done = true; audio.sfx('menu-accept'); }
      }
      if (back) { audio.sfx('menu-cancel'); go('title'); }
      else if (sceneT > 12 && pick[0].done && (!two || pick[1].done)) finishPick();
    } else if (scene === 'stage') {
      if (left || right) { stage = (stage + (right ? 1 : STAGES.length - 1)) % STAGES.length; audio.sfx('menu-move'); }
      if (ok || e.has('Comma')) startStage();
      else if (back) { audio.sfx('menu-cancel'); toPick(); }
    } else if (scene === 'fight') {
      if (keys.blurred) paused = true;
      if (e.has('KeyP')) { paused = !paused; audio.sfx(paused ? 'menu-cancel' : 'menu-accept'); }
      if (paused) {
        if (back) { paused = false; audio.sfx('menu-cancel'); go('title'); }
      } else {
        const b = g.fighters[1];
        const p2 = readInput(keys, 1);
        if (mode === 'single' && b.cpu && !idle(p2)) b.cpu = false; // second player walks up and joins
        stepDuel(g, [readInput(keys, 0), p2]);
        audio.flush(g.events);
        fxp.take(g.fx); fxp.tick();
        if (g.phase === 'end') onMatchEnd();
        canvas.dataset.duelPhase = g.phase;
      }
    } else if (sceneT > 40 && (ok || e.has('Comma'))) {
      audio.sfx('menu-accept');
      if (endKind === 'clear' && run) {
        run.i++; stage = (stage + 1) % STAGES.length;
        begin(run.p1, run.foes[run.i]!, 2 + run.i, [false, true]);
      } else go('title');
    }
    keys.endFrame();
  };

  const statBar = (x: number, y: number, label: string, v: number, color: string) => {
    drawText(ctx, label, x, y + 9, 11, '#c9d9d4', 'left');
    ctx.fillStyle = '#ffffff22'; ctx.fillRect(x + 36, y, 74, 9);
    ctx.fillStyle = color; ctx.fillRect(x + 36, y, 74 * Math.max(0.08, Math.min(1, v)), 9);
  };
  const drawSelect = () => {
    ctx.fillStyle = '#05070de6'; ctx.fillRect(0, 0, W, H);
    drawText(ctx, mode === 'versus' ? '選角色（P1 WASD＋J　P2 方向鍵＋,）' : '選角色（←→ 選　J / Enter 確定）', W / 2, 40, 20, '#fcf1ce');
    const two = mode === 'versus';
    charIds.forEach((id, i) => {
      const x = 26 + i * 100, c = chars[id];
      const sel = pick.map((p, who) => p.idx === i && (who === 0 || two) ? who : -1).filter(v => v >= 0);
      ctx.fillStyle = '#ffffff10'; ctx.fillRect(x - 4, 64, 92, 92);
      for (const who of sel) { ctx.strokeStyle = COLORS[who]!; ctx.lineWidth = 3; ctx.strokeRect(x - 4 - who * 4, 64 - who * 4, 92 + who * 8, 92 + who * 8); }
      drawPortrait(ctx, id, x, 68, 84);
      drawText(ctx, c.name, x + 42, 184, 16, sel.length ? '#fff2a8' : '#c9d9d4');
    });
    const shown = ([0, two ? 1 : -1] as const).filter((v): v is 0 | 1 => v >= 0);
    shown.forEach(who => {
      const id = charIds[pick[who].idx]!, c = chars[id], bx = who === 0 ? 40 : 340;
      const clip = clipOf(whoOf(id), 'idle');
      drawClip(ctx, clip, frameAt(clip, sceneT, true), bx + 70, 400, 1, SCALE * 1.1);
      drawText(ctx, (two ? 'P' + (who + 1) + ' ' : '') + c.name + (pick[who].done ? ' ✔' : ''), bx, 250, 20, pick[who].done ? '#8fe3d2' : COLORS[who]!, 'left');
      drawText(ctx, c.role, bx, 270, 14, '#fff2a8', 'left');
      const mv = c.mods, kickReach = (mv.kick?.reach ?? MOVES.kick.reach) / 110;
      statBar(bx + 130, 286, '血量', c.hp / 130, '#ffd24a'); statBar(bx + 130, 302, '速度', c.walk / 3.6, '#7fe7f0');
      statBar(bx + 130, 318, '攻擊', c.dmg / 1.3, '#ff7a8f'); statBar(bx + 130, 334, '距離', kickReach, '#b79bff');
      const words = c.blurb.split('・');
      words.forEach((w, i) => drawText(ctx, w, bx + 130, 366 + i * 18, 12, '#ffffffbb', 'left'));
    });
    if (two) drawText(ctx, '兩位都確定後進入場地選擇', W / 2, H - 14, 12, '#ffffff88');
  };
  const drawStage = () => {
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
    drawText(ctx, '選場地（←→ 選　J / Enter 確定）', W / 2, 40, 20, '#fcf1ce');
    STAGES.forEach((s, i) => {
      const img = imageOf(s.img);
      const x = 28 + i * 204, sel = i === stage;
      ctx.save(); ctx.beginPath(); ctx.rect(x, 90, 188, 150); ctx.clip();
      if (img) ctx.drawImage(img, (img.width - 320) / 2, 0, 320, 240, x, 90, 188, 150);
      if (s.tint) { ctx.fillStyle = s.tint; ctx.fillRect(x, 90, 188, 150); }
      ctx.restore();
      ctx.strokeStyle = sel ? '#fff2a8' : '#ffffff33'; ctx.lineWidth = sel ? 4 : 1; ctx.strokeRect(x, 90, 188, 150);
      drawText(ctx, s.name, x + 94, 268, 17, sel ? '#fff2a8' : '#c9d9d4');
    });
  };

  const draw = () => {
    if (!ready) { ctx.fillStyle = '#0a0e18'; ctx.fillRect(0, 0, W, H); drawText(ctx, 'LOADING…', W / 2, H / 2, 26, '#fcf1ce'); return; }
    if (scene === 'select') { drawSelect(); return; }
    if (scene === 'stage') { drawStage(); return; }
    const human: [boolean, boolean] = [!g.fighters[0].cpu, !g.fighters[1].cpu];
    drawFrame(ctx, g, fxp, human, scene !== 'title', scene === 'title' ? 0 : stage);
    if (scene === 'title') {
      ctx.fillStyle = '#05070d99'; ctx.fillRect(0, 70, W, 250);
      drawText(ctx, 'NEON CIRCUIT', W / 2, 135, 58, '#7fe7f0');
      drawText(ctx, '霓街擂台', W / 2, 185, 40, '#ff5c94');
      if (!demo) {
        MODES.forEach((m, i) => drawText(ctx, (menu === i ? '▶ ' : '　') + m.label, W / 2, 226 + i * 26, 20, menu === i ? '#fff2a8' : '#c9d9d4'));
        drawText(ctx, MODES[menu]!.blurb, W / 2, 338, 14, '#ffffffbb');
        drawText(ctx, '↑↓ 選模式　J / Enter 確定　M 靜音　P 暫停', W / 2, H - 38, 14, '#ffffffaa');
        const L = DUEL_KEYS[0], R = DUEL_KEYS[1];
        drawText(ctx, `P1 WASD ＋ 拳 ${L.punch.map(keyLabel).join('')} 腳 ${L.kick.map(keyLabel).join('')} 投 Space　　P2 方向鍵 ＋ 拳 ${R.punch.map(keyLabel).join('')} 腳 ${R.kick.map(keyLabel).join('')} 投 Enter`, W / 2, H - 16, 11, '#ffffff88');
      } else if (Math.floor(sceneT / 30) % 2 === 0) drawText(ctx, 'INSERT COIN', W / 2, 258, 24, '#ffd24a');
    } else if (scene === 'fight') {
      if (g.practice) drawMoveList(ctx, g.fighters[0]);
      if (run) drawText(ctx, 'STAGE ' + (run.i + 1) + '/' + run.foes.length, W / 2, 70, 14, '#ffcf72');
      if (paused) {
        ctx.fillStyle = '#05070dcc'; ctx.fillRect(0, 150, W, 150);
        drawText(ctx, 'PAUSE', W / 2, 220, 48, '#fcf1ce');
        drawText(ctx, 'P 繼續　　Backspace 回標題', W / 2, 262, 18, '#c9d9d4');
      }
    } else if (scene === 'end') {
      ctx.fillStyle = '#05070de6'; ctx.fillRect(0, 60, W, 370);
      const w = g.matchWinner!, a = g.fighters[0], b = g.fighters[1];
      if (mode === 'arcade' && run) {
        const title = endKind === 'clear' ? 'STAGE ' + (run.i + 1) + ' CLEAR' : endKind === 'allclear' ? 'ALL CLEAR!' : 'GAME OVER';
        drawText(ctx, title, W / 2, 120, 44, endKind === 'over' ? '#ff8a7a' : '#ffd24a');
        drawText(ctx, chars[run.p1].name + '　通過 ' + run.wins + ' / ' + run.foes.length + ' 關', W / 2, 152, 18, '#c9d9d4');
        drawStats(ctx, run.totals, null, 196);
        drawText(ctx, 'SCORE ' + run.score, W / 2, 372, 34, '#fff2a8');
        drawText(ctx, endKind === 'clear' ? 'J / Enter 下一關' : 'J / Enter 回標題', W / 2, 410, 17, '#fcf1ce');
      } else {
        drawText(ctx, (b.cpu && w === 1 ? 'CPU ' : 'P' + (w + 1) + ' ') + chars[g.fighters[w].char].name + ' 獲勝', W / 2, 124, 40, COLORS[w]!);
        drawText(ctx, chars[a.char].name, W / 2 - 110, 170, 17, COLORS[0]!, 'right');
        drawText(ctx, chars[b.char].name, W / 2 + 110, 170, 17, COLORS[1]!, 'left');
        drawStats(ctx, a.stats, b.stats, 206);
        drawText(ctx, 'J / Enter 回標題', W / 2, 400, 18, '#fcf1ce');
      }
    }
  };
  if (import.meta.env.DEV) (canvas as HTMLCanvasElement & { arcadeDebug?: () => unknown }).arcadeDebug = () => g; // 開發驗證用：瀏覽器測試直接讀遊戲狀態
  const stop = runLoop(step, draw);
  return () => { alive = false; stop(); keys.stop(); audio.stop(); releaseRecolors(); showBoxes = false; delete canvas.dataset.duelAssets; delete canvas.dataset.duelScene; delete canvas.dataset.duelPhase; delete canvas.dataset.duelMode; };
}
