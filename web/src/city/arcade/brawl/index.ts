import { drawFx, FxPlayer, preloadFx, shakeOffset, type FxName } from '../fx';
import { drawText } from '../text';
import { P1, PADS_BRAWL } from '../keymap';
import { createAudio, voice } from '../audio';
import { drawClip, frameAt, frameOfPhase, frameOfProgress, preload, releaseRecolors, type Clip } from '../sprites';
import { NO_KEYS, runLoop, trackKeys, type Keys } from '../input';
import { heroes, rosterFor, type HeroId } from './heroes';
import { drawItem, drawProj } from './items';
import { SKILLS } from './skills';
import { loadUnlocked, pushTyped, saveUnlocked, typedUnlock } from './secrets';
import { assetPaths, rigs, type Anim, type Extra } from './look';
import { drawStage, stageIds, stagePaths, type StageId } from './stages';
import { AWAKE_FRAMES, ARENA, DEPTH_HIT, FUSE_FRAMES, MP_MAX, createBrawl, dataOf, reachOf, stepBrawl, type Brawl, type Brawler, type Inp, type Mode, type Pick } from './sim';

const W = 480, H = 360;
const TEAM_COLOR = ['#4cc4ff', '#ff6a4c', '#7be36a', '#ffd34c', '#c98cff', '#ff8ad0', '#5ff0e0', '#f0f0f0'];
const MODES: [Mode, string][] = [['coop', '合作闖關（三波）'], ['teams', '隊伍對戰（四對四）'], ['ffa', '自由混戰（八人）'], ['solo', '單人挑戰（連戰）'], ['practice', '練習']];
const MODE_TITLE: Record<Mode, string> = { coop: '合作闖關', teams: '隊伍對戰（↑↓ 換隊）', ffa: '自由混戰', solo: '單人挑戰', practice: '練習' };

function readInput(keys: Keys, slot: 1 | 2): Inp {
  const k = slot === 1
    ? { l: P1.left, r: P1.right, u: P1.up, d: P1.down, a: P1.attack, j: P1.jump, g: P1.guard }
    : { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', a: 'Comma', j: 'Period', g: 'Slash' };
  return {
    dx: (keys.held.has(k.r) ? 1 : 0) - (keys.held.has(k.l) ? 1 : 0),
    dy: (keys.held.has(k.d) ? 1 : 0) - (keys.held.has(k.u) ? 1 : 0),
    attack: keys.edge.has(k.a), jump: keys.edge.has(k.j), guard: keys.held.has(k.g),
  };
}

function scaleAt(y: number) { return 0.9 + (y - ARENA.y0) / (ARENA.y1 - ARENA.y0) * 0.2; }

interface Shot { anim: Anim | Extra; frame: number; rot: number; lift: number }
const clipIn = (c: Record<Anim, Clip>, x: Partial<Record<Extra, Clip>>, a: Anim | Extra): Clip =>
  (x as Record<string, Clip | undefined>)[a] ?? (c as Record<string, Clip | undefined>)[a] ?? c[a === 'cast' ? 'a1' : a === 'rising' ? 'a2' : 'idle'];

/** 遊戲狀態 → 真實精靈動畫與格數。 */
function shotOf(f: Brawler, g: Brawl, c = rigs[f.hero].clips): Shot {
  const rig = rigs[f.hero], x = c === rig.clips ? rig.extra ?? {} : {};
  const tick = g.frame + f.id * 7;
  const still = { rot: 0, lift: f.z };
  if (f.dead) return { anim: 'death', frame: frameOfProgress(c.death, f.gone / 36), rot: 0, lift: 0 };
  switch (f.state) {
    case 'walk': return { anim: 'walk', frame: frameAt(c.walk, tick), ...still };
    case 'run': return { anim: 'run', frame: frameAt(c.run, tick), ...still };
    case 'jump': {
      if (f.vz > 0.6) return { anim: 'jump', frame: 0, ...still };
      if (f.vz > -1.4) return { anim: 'jump', frame: Math.min(1, c.jump.n - 1), ...still };
      return { anim: 'fall', frame: Math.min(c.fall.n - 1, 1), ...still };
    }
    case 'guard': return x.guard ? { anim: 'guard', frame: Math.min(x.guard.n - 1, Math.floor(f.t / 3)), ...still } : { anim: 'idle', frame: frameAt(c.idle, tick), ...still };
    case 'hurt': return { anim: 'hurt', frame: frameOfProgress(c.hurt, f.t / 16), ...still };
    case 'down':
      if (f.z > 0 || f.launched) return { anim: 'fall', frame: f.vz > 0 ? 0 : Math.min(c.fall.n - 1, 1), ...still };
      // 倒地播到躺平那格；起身用素材自己的起身動作，沒有就把倒地倒著播
      if (f.t >= 40 && x.getup) return { anim: 'getup', frame: frameOfProgress(x.getup, (f.t - 40) / 16), rot: 0, lift: 0 };
      return { anim: 'lie', frame: frameOfProgress(c.lie, f.t < 40 ? f.t / 14 : (56 - f.t) / 14), rot: 0, lift: 0 };
    case 'fused': return { anim: 'idle', frame: frameAt(c.idle, tick), ...still };
    case 'frozen': return { anim: 'hurt', frame: 0, ...still };
    // 暈眩：受傷姿勢前後搖晃（頭上另畫轉圈星星）
    case 'dizzy': return { anim: 'hurt', frame: Math.floor(tick / 12) % 2 ? c.hurt.n - 1 : 0, rot: Math.sin(tick / 7) * 0.09, lift: f.z };
    case 'grab': return { anim: 'a1', frame: Math.min(c.a1.n - 1, f.t % 12 < 4 && f.grabHits > 0 ? 2 : 1), ...still };
    case 'grabbed': return { anim: 'hurt', frame: c.hurt.n - 1, rot: 0, lift: 3 };
    case 'use': return x.use ? { anim: 'use', frame: Math.min(x.use.n - 1, Math.floor(f.t / 3)), ...still } : { anim: 'jump', frame: 0, ...still }; // 沒有蹲下格的素材借跳躍起手格
    case 'attack': {
      const sk = f.atk === 'skill' ? f.skill : null, d = dataOf(f), anim = (sk ? sk.anim : f.atk) as Anim | Extra, clip = clipIn(c, x, anim);
      if (sk?.spin && f.t > d.start && f.t <= d.start + d.active) return { anim, frame: Math.floor(f.t / 3) % clip.n, ...still }; // 旋風斬：整套動作連續轉
      // 沒有「持續判定」的技能（發射、冰柱）給 5 格的出招姿勢，不然畫面會跳過揮出那格
      const act = Math.max(d.active, 5);
      return { anim, frame: frameOfPhase(clip, f.t, d.start, act, Math.max(1, d.start + d.active + d.recover - d.start - act)), ...still };
    }
    default: return { anim: 'idle', frame: frameAt(c.idle, tick), ...still };
  }
}

const BURST_FX: Record<'hit' | 'guard' | 'fire' | 'ice', FxName> = {
  hit: 'impacts-punch-hit', guard: 'impacts-block-guard', fire: 'projectiles-fireball-impact', ice: 'ice-ice-cast',
};
const FX_NEEDED: FxName[] = ['projectiles-fireball-flight', 'fire-fire-cast', 'melee-uppercut', 'melee-spin-slash', 'impacts-hit-spark','impacts-punch-hit', 'impacts-block-guard', 'projectiles-fireball-impact', 'ice-ice-cast', 'fire-phoenix-burst', 'ice-frost-nova',
  'status-power-up-aura', 'status-frozen-chill', 'ice-frost-armor',
  'smoke-landing-dust', 'smoke-dash-dust', 'impacts-ground-slam', 'impacts-crit-hit', 'impacts-shockwave-ring', 'impacts-death-poof', 'status-berserk', 'fire-flame-ring'];

function stageOf(g: Brawl, scene: string): StageId {
  if (scene !== 'play') return 'forest';
  if (g.mode === 'teams' || g.mode === 'ffa') return 'fort';
  if (g.mode === 'practice') return 'forest';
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
  if (f.awake > 0 && alpha === 1) {
    drawFx(ctx, 'status-power-up-aura', g.frame, f.x, f.y - f.z + 4, 1.3, { loop: true, alpha: 0.9 });
    drawFx(ctx, 'status-berserk', g.frame, f.x, f.y - f.z + 6, 1.4 * scaleAt(f.y), { loop: true, alpha: 0.8 });
  }
  const s = shotOf(f, g);
  const opts = { flash: f.flash > 0, hue: rig.hue, rot: s.rot, lift: s.lift, tint: undefined as string | undefined };
  if (rig.alt) {
    // 元素融合者：畫面左半是赤燼、右半是寒潮
    const s2 = shotOf(f, g, rig.alt);
    ctx.save(); ctx.beginPath(); ctx.rect(f.x - 300, f.y - 500, 300, 700); ctx.clip();
    drawClip(ctx, clipIn(rig.clips, {}, s.anim), s.frame, f.x, f.y, f.face, rig.scale * sc, { ...opts, tint: 'rgba(255,100,30,0.5)' });
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(f.x, f.y - 500, 300, 700); ctx.clip();
    drawClip(ctx, clipIn(rig.alt, {}, s2.anim), s2.frame, f.x, f.y, f.face, rig.scale * sc, { ...opts, hue: rig.altHue, tint: 'rgba(70,190,255,0.5)' });
    ctx.restore();
    if (alpha === 1) {
      drawFx(ctx, 'fire-flame-ring', g.frame + f.id, f.x - 12, f.y - f.z + 2, 0.7 * sc, { loop: true, alpha: 0.7 });
      drawFx(ctx, 'ice-frost-nova', g.frame + f.id, f.x + 12, f.y - f.z + 2, 0.55 * sc, { loop: true, alpha: 0.7 });
    }
  } else drawClip(ctx, clipIn(rig.clips, rig.extra ?? {}, s.anim), s.frame, f.x, f.y, f.face, rig.scale * sc, opts);
  if (f.state === 'guard' && alpha === 1 && !rig.extra?.guard) {
    // 素材都沒有防禦姿勢：身前立一道護盾弧
    const cx = f.x + f.face * 16 * sc, cy = f.y - f.z - 30 * sc, pulse = 0.55 + 0.2 * Math.sin(g.frame / 5);
    ctx.save(); ctx.globalAlpha = pulse; ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 3 * sc; ctx.shadowColor = '#4cc4ff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.ellipse(cx, cy, 8 * sc, 30 * sc, 0, f.face > 0 ? -Math.PI / 2 : Math.PI / 2, f.face > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.stroke();
    ctx.restore();
  }
  if (f.held && alpha === 1) {
    const hx = f.x + f.face * 14 * sc, hy = f.y - f.z - 36 * sc;
    if (f.held.kind === 'stick') {
      const swing = f.state === 'attack' && f.atk && f.atk !== 'skill' ? Math.min(1, f.t / 14) : -0.3;
      drawItem(ctx, 'stick', hx + f.face * 8 * sc, hy, sc, f.face * (-1.2 + swing * 2.2));
    } else drawItem(ctx, f.held.kind, hx, hy + 8 * sc, sc, 0, g.frame);
  }
  if (f.state === 'frozen' && alpha === 1) {
    drawFx(ctx, 'ice-frost-armor', g.frame + f.id, f.x, f.y - f.z + 6, 1.2 * sc, { loop: true, alpha: 0.7 });
    drawFx(ctx, 'status-frozen-chill', g.frame + f.id * 3, f.x, f.y - f.z + 4, 1.1, { loop: true, alpha: 0.9 });
  }
  if (f.state === 'dizzy' && alpha === 1) {
    // 頭上三顆星繞圈
    const cy = f.y - f.z - 78 * sc * rig.scale;
    ctx.save(); ctx.fillStyle = '#ffe14a'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const a = g.frame / 9 + k * (Math.PI * 2 / 3), sx = f.x + Math.cos(a) * 13 * sc, sy = cy + Math.sin(a) * 4 * sc;
      ctx.beginPath();
      for (let p = 0; p < 10; p++) { const r = (p % 2 ? 1.6 : 4) * sc, t = p * Math.PI / 5 - Math.PI / 2; ctx.lineTo(sx + Math.cos(t) * r, sy + Math.sin(t) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  if (alpha === 1) {
    if (f.state === 'guard') drawFx(ctx, 'ice-frost-armor', g.frame + f.id * 5, f.x, f.y - f.z + 6, 0.9, { loop: true, alpha: 0.75 });
    if (f.slow > 0) drawFx(ctx, 'status-frozen-chill', g.frame + f.id * 3, f.x, f.y - f.z + 4, 0.9, { loop: true, alpha: 0.85 });
  }
  ctx.globalAlpha = 1;
}

/** True when somebody standing nearer the camera covers this fighter's body. */
function covered(g: Brawl, f: Brawler): boolean {
  return g.fighters.some(o => o !== f && !o.dead && !o.merged && o.y > f.y + 2 && Math.abs(o.x - f.x) < 20 && Math.abs(o.z - f.z) < 40);
}

/** 開發版按 H 畫出出招判定：前方 reach 的範圍與上下（景深）可打到的帶狀區域。 */
let showBoxes = false;
function drawBoxes(ctx: CanvasRenderingContext2D, g: Brawl) {
  ctx.lineWidth = 1;
  for (const f of g.fighters) {
    if (f.dead || f.merged) continue;
    const key = f.atk ?? 'a1', reach = reachOf(f, key), d = dataOf(f);
    const active = f.state === 'attack' && f.atk && f.t > d.start && f.t <= d.start + d.active;
    ctx.strokeStyle = active ? '#ff3b3b' : '#38e8ff66'; ctx.fillStyle = active ? '#ff3b3b55' : '#38e8ff14';
    const x0 = f.face === 1 ? f.x - 6 : f.x - reach, w = reach + 6;
    ctx.fillRect(x0, f.y - DEPTH_HIT, w, DEPTH_HIT * 2); ctx.strokeRect(x0, f.y - DEPTH_HIT, w, DEPTH_HIT * 2);
  }
}

function drawGame(ctx: CanvasRenderingContext2D, g: Brawl, fxp: FxPlayer, scene: string) {
  const shake = shakeOffset(g.shake, g.frame);
  ctx.save();
  ctx.translate(shake.x, shake.y);
  drawStage(ctx, stageOf(g, scene), g.frame, W, H);
  for (const it of g.items) {
    if (it.owner !== null) continue;
    const sc = scaleAt(it.y);
    ctx.fillStyle = '#0000004d'; ctx.beginPath(); ctx.ellipse(it.x, it.y + 1, 12 * sc, 3.5 * sc, 0, 0, Math.PI * 2); ctx.fill();
    drawItem(ctx, it.kind, it.x, it.y - it.z * sc, sc * 1.5, 0, g.frame + it.id);
  }
  const order = g.fighters.filter(f => !f.merged).sort((a, b) => Number(!a.dead) - Number(!b.dead) || a.y - b.y);
  for (const f of order) drawFighter(ctx, f, g);
  // anyone a player controls stays readable behind a crowd: ghost outline and a marker on top of everything
  for (const f of g.fighters) {
    if (f.slot === 0 || f.merged) continue;
    if (!f.dead && covered(g, f)) drawFighter(ctx, f, g, 0.4);
    const sc = scaleAt(f.y), x = f.x, y = f.y - f.z - 92 * sc;
    ctx.globalAlpha = f.dead ? 0.35 : 1;
    ctx.fillStyle = f.slot === 1 ? '#ff4f6a' : '#4f8bff';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y - 8); ctx.lineTo(x + 6, y - 8); ctx.fill();
    drawText(ctx, f.slot + 'P', x, y - 11, 12, f.slot === 1 ? '#ff9aa8' : '#9ab9ff');
    ctx.globalAlpha = 1;
  }
  for (const p of g.projs) {
    const sc = scaleAt(p.y);
    ctx.fillStyle = '#00000040'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 8 * sc, 2.5 * sc, 0, 0, Math.PI * 2); ctx.fill();
    drawProj(ctx, p.kind, p.x, p.y - p.z * sc, p.vx > 0 ? 1 : -1, g.frame + p.id, sc, p.down && p.kind !== 'wave');
  }
  for (const b of g.bursts) {
    const sc = scaleAt(b.y);
    drawFx(ctx, BURST_FX[b.kind], b.t * 1.6, b.x, b.y - b.z * sc, 1.25 * sc);
  }
  fxp.draw(ctx, ev => { const sc = scaleAt(ev.y); return { x: ev.x, y: ev.y - ev.z * sc, scale: sc }; });
  if (g.fusion) {
    const t = g.fusion.t, fx = g.fusion.x, fy = g.fusion.y;
    drawFx(ctx, 'fire-phoenix-burst', t * 0.9, fx - 34, fy + 10, 1.9);
    drawFx(ctx, 'ice-frost-nova', t * 0.9, fx + 34, fy + 10, 1.9);
    ctx.restore();
    if (t < 14) { ctx.globalAlpha = (1 - t / 14) * 0.8; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  } else ctx.restore();
  if (showBoxes) drawBoxes(ctx, g);
}

function drawHud(ctx: CanvasRenderingContext2D, g: Brawl) {
  const rows = (list: Brawler[], x: number, align: CanvasTextAlign) => {
    const tight = list.length > 2;
    list.slice(0, 4).forEach((f, i) => {
      const y = tight ? 2 + i * 19 : 8 + i * 24, w = tight ? 120 : 150, fill = Math.max(0, f.hp / f.maxHp);
      const bx = align === 'left' ? x : x - w;
      ctx.fillStyle = '#05070d'; ctx.fillRect(bx - 2, y + 9, w + 4, 11);
      ctx.fillStyle = '#4a1b2c'; ctx.fillRect(bx, y + 11, w, 7);
      ctx.fillStyle = fill < 0.25 ? '#ff6f61' : TEAM_COLOR[f.team]!;
      ctx.fillRect(align === 'left' ? bx : bx + w * (1 - fill), y + 11, w * fill, 7);
      const tag = f.slot ? f.slot + 'P ' : 'CPU ';
      drawText(ctx, tag + heroes[f.hero].name + (f.awake > 0 ? ' ★' : ''), x, y + 8, tight ? 10 : 11, '#fcf1ce', align);
      ctx.fillStyle = '#0a1d33'; ctx.fillRect(bx, y + 19, w, 3);
      ctx.fillStyle = '#4db8ff'; ctx.fillRect(align === 'left' ? bx : bx + w * (1 - f.mp / MP_MAX), y + 19, w * Math.max(0, f.mp) / MP_MAX, 3);
      if (f.awake > 0) { ctx.fillStyle = '#fff2a8'; ctx.fillRect(bx, y + 22, w * f.awake / AWAKE_FRAMES, 1); }
      if (f.fuse > 0) { ctx.fillStyle = '#ff9a4d'; ctx.fillRect(bx, y + 22, w * f.fuse / FUSE_FRAMES, 1); }
    });
  };
  const shown = g.fighters.filter(f => !f.merged);
  if (g.mode === 'ffa') {
    rows(shown.filter((_, i) => i % 2 === 0), 8, 'left');
    rows(shown.filter((_, i) => i % 2 === 1), W - 8, 'right');
  } else {
    rows(shown.filter(f => f.team === 0), 8, 'left');
    if (g.mode === 'teams') rows(shown.filter(f => f.team === 1), W - 8, 'right');
    else if (g.mode === 'practice') drawText(ctx, '練習　P 暫停 → Backspace 離開', W - 8, 18, 12, '#9fe8ff', 'right');
    else drawText(ctx, (g.mode === 'solo' ? 'ROUND ' : 'WAVE ') + g.wave + '/' + g.waves.length + '　敵 ' + (g.queue.length + g.fighters.filter(f => f.team === 1 && !f.dead).length), W - 8, 18, 12, '#ffcf72', 'right');
  }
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
  const audio = createAudio(!demo, 'brawl');
  const keys = demo ? NO_KEYS : trackKeys(ch => {
    if (scene !== 'title') return;
    typed = pushTyped(typed, ch);
    if (typedUnlock(typed) && !unlocked) { unlocked = true; saveUnlocked(); toast = 180; canvas.dataset.brawlUnlocked = '1'; audio.sfx('secret'); }
  }, PADS_BRAWL);
  type Scene = 'title' | 'pick' | 'play' | 'result';
  let scene: Scene = 'title';
  let g = createBrawl('coop', [], 5);
  let mode: Mode = 'coop';
  let menu = 0, sceneT = 0, wantP2 = false, paused = false;
  let picks: [PickState, PickState] = [{ joined: true, idx: 0, team: 0, done: false }, { joined: false, idx: 1, team: 1, done: false }];
  const fxp = new FxPlayer();
  let ready = false, alive = true;
  void Promise.all([preload([...assetPaths(), ...stagePaths()]), preloadFx(FX_NEEDED)]).then(() => { ready = alive; canvas.dataset.brawlAssets = '1'; });
  const publish = () => { canvas.dataset.brawlScene = scene; };
  publish();
  const go = (next: Scene) => { scene = next; sceneT = 0; paused = false; publish(); };

  const startPick = () => {
    mode = MODES[menu]![0];
    picks = [{ joined: true, idx: 0, team: 0, done: false }, { joined: wantP2, idx: 1, team: 1, done: false }];
    audio.sfx('an-choose');
    go('pick');
  };
  const startGame = () => {
    const roster = rosterFor(unlocked);
    const list: Pick[] = [];
    picks.forEach((p, i) => { if (p.joined) list.push({ slot: i + 1, hero: roster[p.idx % roster.length]!, team: mode === 'coop' ? 0 : p.team }); });
    g = createBrawl(mode, list, Date.now() & 0xffff, 4);
    const voices = new Set(Object.values(heroes).map(h => h.voice));
    audio.preload(['hit', 'hit-heavy', 'guard', 'fall', 'ko', ...[...voices].flatMap(v => (['attack', 'hurt', 'ko', 'fire', 'ice'] as const).map(l => voice(v, l)))]);
    fxp.clear();
    go('play');
  };

  const step = () => {
    if (!ready) { keys.endFrame(); return; }
    sceneT++;
    if (toast > 0) toast--;
    const e = keys.edge;
    const confirm = e.has('Enter') || e.has('Space') || e.has('KeyJ');
    if (e.has('KeyM')) audio.toggleMute();
    if (import.meta.env.DEV && e.has('KeyH')) showBoxes = !showBoxes;
    if (scene === 'title') {
      stepBrawl(g, {});
      g.events.length = 0; // 標題背後的示範對戰不出聲
      fxp.take(g.fx); fxp.tick();
      if (g.result && g.resultT > 150) g = createBrawl('coop', [], Date.now() & 0xffff);
      if (e.has('KeyW') || e.has('ArrowUp') || e.has('KeyS') || e.has('ArrowDown')) { menu = (menu + MODES.length + (e.has('KeyW') || e.has('ArrowUp') ? -1 : 1)) % MODES.length; audio.sfx('menu-move'); }
      if (confirm) { wantP2 = false; audio.sfx('menu-accept'); startPick(); }
      else if (e.has('Comma')) { wantP2 = true; audio.sfx('menu-accept'); startPick(); }
    } else if (scene === 'pick') {
      const roster = rosterFor(unlocked);
      const move = (p: PickState, left: boolean, right: boolean, up: boolean, down: boolean) => {
        if (p.done) return;
        if (left) p.idx = (p.idx + roster.length - 1) % roster.length;
        if (right) p.idx = (p.idx + 1) % roster.length;
        if ((up || down) && mode === 'teams') p.team = p.team === 0 ? 1 : 0;
        if (left || right || ((up || down) && mode === 'teams')) audio.sfx('menu-move');
      };
      move(picks[0], e.has('KeyA'), e.has('KeyD'), e.has('KeyW'), e.has('KeyS'));
      move(picks[1], e.has('ArrowLeft'), e.has('ArrowRight'), e.has('ArrowUp'), e.has('ArrowDown'));
      if (e.has('KeyJ') || e.has('Enter') || e.has('Space')) { if (!picks[0].done) audio.sfx('menu-accept'); picks[0].done = true; }
      if (e.has('Comma')) { audio.sfx('menu-accept'); if (!picks[1].joined) picks[1].joined = true; else picks[1].done = true; }
      if (sceneT > 20 && picks.every(p => !p.joined || p.done)) startGame();
    } else if (scene === 'play') {
      if (keys.blurred && !g.result) paused = true;
      if (e.has('KeyP') && !g.result) { paused = !paused; audio.sfx(paused ? 'menu-cancel' : 'menu-accept'); }
      if (paused) {
        if (e.has('Backspace')) { paused = false; audio.sfx('menu-cancel'); g = createBrawl('coop', [], Date.now() & 0xffff); go('title'); }
      } else {
        stepBrawl(g, { 1: readInput(keys, 1), 2: readInput(keys, 2) });
        audio.flush(g.events);
        fxp.take(g.fx); fxp.tick();
        if (g.result && g.resultT > 40 && confirm) go('result');
      }
    } else if (sceneT > 20 && confirm) { audio.sfx('menu-cancel'); go('title'); }
    keys.endFrame();
  };

  const draw = () => {
    if (!ready) { ctx.fillStyle = '#05100e'; ctx.fillRect(0, 0, W, H); drawText(ctx, 'LOADING…', W / 2, H / 2, 22, '#fcf1ce'); return; }
    drawGame(ctx, g, fxp, scene);
    if (scene !== 'title') drawHud(ctx, g);
    if (scene === 'title') {
      ctx.fillStyle = '#05100ecc'; ctx.fillRect(0, 70, W, 250);
      drawText(ctx, 'MIST VALE', W / 2, 124, 44, '#ffcf72');
      drawText(ctx, '霧嶺八門', W / 2, 160, 28, '#8fe3d2');
      if (demo) { if (Math.floor(sceneT / 30) % 2 === 0) drawText(ctx, 'INSERT COIN', W / 2, 220, 20, '#fcf1ce'); }
      else {
        MODES.forEach(([, label], i) => {
          drawText(ctx, (menu === i ? '▶ ' : '　') + label, W / 2, 196 + i * 22, 17, menu === i ? '#fff2a8' : '#c9d9d4');
        });
        drawText(ctx, 'Enter / J：單人　　, ：雙人　　M 靜音　P 暫停', W / 2, 308, 13, '#ffffffaa');
        if (toast > 0) drawText(ctx, '隱藏人物「霧影」解鎖！', W / 2, 52, 22, '#c9b8ff');
      }
    } else if (scene === 'pick') {
      ctx.fillStyle = '#05100ecc'; ctx.fillRect(0, 0, W, H);
      drawText(ctx, '選人物 ‧ ' + MODE_TITLE[mode], W / 2, 30, 18, '#fcf1ce');
      const roster = rosterFor(unlocked);
      picks.forEach((p, i) => {
        const x = i === 0 ? 120 : 360;
        if (!p.joined) { drawText(ctx, 'P2 按 , 加入', x, 190, 16, '#ffffff88'); return; }
        const id: HeroId = roster[p.idx % roster.length]!;
        const hero = heroes[id];
        const rig = rigs[id];
        drawClip(ctx, rig.clips.idle, frameAt(rig.clips.idle, sceneT), x, 196, 1, rig.scale * 1.35, { hue: rig.hue });
        drawText(ctx, (i + 1) + 'P ' + hero.name + (p.done ? ' ✔' : ''), x, 232, 20, p.done ? '#8fe3d2' : '#fff2a8');
        drawText(ctx, hero.role + '・' + (hero.blurb.split('・')[0] ?? ''), x, 254, 13, '#c9d9d4');
        const sk = SKILLS[id];
        if (sk) drawText(ctx, '技A ' + sk.a.name + '　技B ' + sk.b.name, x, 272, 12, '#8fe3d2');
        if (mode === 'teams') drawText(ctx, p.team === 0 ? '藍隊' : '紅隊', x, 296, 16, TEAM_COLOR[p.team]!);
      });
      drawText(ctx, '←→ 選人物　J / ,（逗號）確定', W / 2, H - 16, 13, '#ffffffaa');
    } else if (scene === 'play') {
      if (g.result && g.resultT > 20) {
        ctx.fillStyle = '#05100ebb'; ctx.fillRect(0, 120, W, 100);
        const top = g.fighters.find(f => f.team === g.result!.team);
        const text = g.mode === 'coop' || g.mode === 'solo' ? (g.result.win ? 'CLEAR!' : 'GAME OVER')
          : g.mode === 'ffa' ? (top ? (top.slot ? top.slot + 'P' : heroes[top.hero].name) + ' 獲勝' : 'GAME OVER')
          : g.result.team === 0 ? '藍隊獲勝' : '紅隊獲勝';
        drawText(ctx, text, W / 2, 178, 40, g.result.win ? '#ffcf72' : '#ff8a7a');
        drawText(ctx, '按 J / Enter', W / 2, 206, 14, '#fcf1ce');
      }
      if (paused) {
        ctx.fillStyle = '#05100ecc'; ctx.fillRect(0, 110, W, 120);
        drawText(ctx, 'PAUSE', W / 2, 168, 40, '#fcf1ce');
        drawText(ctx, 'P 繼續　　Backspace 回標題', W / 2, 202, 15, '#c9d9d4');
      }
    } else {
      ctx.fillStyle = '#05100ecc'; ctx.fillRect(0, 0, W, H);
      drawText(ctx, '謝謝遊玩', W / 2, 170, 30, '#ffcf72');
      drawText(ctx, 'Enter 回標題', W / 2, 206, 16, '#fcf1ce');
    }
  };
  if (import.meta.env.DEV) (canvas as HTMLCanvasElement & { arcadeDebug?: () => unknown }).arcadeDebug = () => g; // 開發驗證用：瀏覽器測試直接讀遊戲狀態
  const stop = runLoop(step, draw);
  return () => { alive = false; stop(); keys.stop(); audio.stop(); releaseRecolors(); showBoxes = false; delete canvas.dataset.brawlAssets; delete canvas.dataset.brawlScene; delete canvas.dataset.brawlUnlocked; };
}
