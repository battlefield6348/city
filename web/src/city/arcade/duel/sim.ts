import { numpad, recognize, type DuelMoveId } from './moves';
import { CANCELABLE, MOVES, NORMALS, type MoveData, type MoveKey } from './movedata';
import { chars, movesFor, type CharId } from './chars';
import { rng } from '../input';
import { voice, type SfxName, type VoiceLine } from '../sounds';
import type { FxEvent } from '../fx';

export { MOVES };
export type { MoveKey, MoveData };
export const STAGE = { left: 52, right: 588, floor: 372 };
export const MAX_HP = 100;
export const ROUND_TIME = 60;
const GRAVITY = 0.55;
/** 收招前這麼多格內按的攻擊鍵不會被吃掉（約 0.1 秒）。 */
export const INPUT_BUFFER = 6;

export type State = 'idle' | 'crouch' | 'jump' | 'attack' | 'hit' | 'block' | 'down' | 'getup' | 'ko';

export interface Inp {
  dx: number; dy: number; punch: boolean; kick: boolean;
  /** 按鍵力道 1 輕、2 中（預設）、3 重；只影響站著的普通拳腳。 */
  level?: 1 | 2 | 3;
  /** 投技鍵。 */
  grab?: boolean;
  /** CPU only: skip motion recognition. */
  force?: DuelMoveId;
}
export const NO_INPUT: Inp = { dx: 0, dy: 0, punch: false, kick: false };

export interface Stats { hits: number; dmg: number; maxCombo: number; specials: number; throws: number; blocks: number }
export const newStats = (): Stats => ({ hits: 0, dmg: 0, maxCombo: 0, specials: 0, throws: 0, blocks: 0 });

export interface Fighter {
  side: 0 | 1; char: CharId; moves: Record<MoveKey, MoveData>; maxHp: number;
  x: number; h: number; vx: number; vh: number; facing: 1 | -1; hp: number;
  state: State; t: number; move: MoveKey | null; hit: boolean; stun: number; launched: boolean; airborne: boolean;
  history: number[]; inp: Inp; flash: number; callout: { name: string; t: number } | null; fireballs: number;
  rounds: number; cpu: boolean; ai: { t: number; cur: Inp }; dummy: boolean;
  /** 輸入緩衝：出招收招時按的攻擊鍵先記著，一能動就出（t 是剩餘格數）。 */
  buf: { punch: boolean; kick: boolean; t: number; level: 1 | 2 | 3; grab: boolean };
  /** 被連續打中的第幾下（0＝沒在被連），以及自己打出的連段顯示。 */
  chain: number; combo: { n: number; t: number } | null; sinceHit: number; stats: Stats;
}
export interface Shot { x: number; h: number; vx: number; owner: 0 | 1; spent: boolean; move: MoveKey }
export interface Spark { x: number; h: number; t: number; big: boolean; guard: boolean }

export type Phase = 'intro' | 'fight' | 'ko' | 'end';
export interface Duel {
  fighters: [Fighter, Fighter]; shots: Shot[]; sparks: Spark[];
  phase: Phase; phaseT: number; round: number; timer: number; frame: number; freeze: number;
  /** 練習模式：不計時、不會 KO，血量停手一下就回滿。 */
  practice: boolean;
  /** CPU 強度 1～5（預設 3）。 */
  level: number;
  /** 這一格發生的音效，畫面層播完就清空（模擬器不碰音訊）。 */
  events: SfxName[];
  /** 這一格要播的 PVFX 特效與畫面震動剩餘格數。 */
  fx: FxEvent[]; shake: number;
  winner: 0 | 1 | -1 | null; matchWinner: 0 | 1 | null; rand: () => number;
}

export function makeFighter(side: 0 | 1, cpu: boolean, char: CharId = side === 0 ? 'tasen' : 'gang'): Fighter {
  const c = chars[char];
  return {
    side, char, moves: movesFor(char), maxHp: c.hp,
    x: side === 0 ? 220 : 420, h: 0, vx: 0, vh: 0, facing: side === 0 ? 1 : -1, hp: c.hp,
    state: 'idle', t: 0, move: null, hit: false, stun: 0, launched: false, airborne: false,
    history: [], inp: NO_INPUT, flash: 0, callout: null, fireballs: 0, rounds: 0, cpu, ai: { t: 0, cur: NO_INPUT }, dummy: false,
    buf: { punch: false, kick: false, t: 0, level: 2, grab: false }, chain: 0, combo: null, sinceHit: 0, stats: newStats(),
  };
}

export interface DuelOptions { chars?: [CharId, CharId]; practice?: boolean; level?: number }

export function createDuel(cpu: [boolean, boolean], seed = 7, opts: DuelOptions = {}): Duel {
  const pick = opts.chars ?? ['tasen', 'gang'];
  return {
    fighters: [makeFighter(0, cpu[0], pick[0]), makeFighter(1, cpu[1], pick[1])], shots: [], sparks: [],
    phase: 'intro', phaseT: 0, round: 1, timer: ROUND_TIME * 60, frame: 0, freeze: 0, events: [], fx: [], shake: 0,
    practice: !!opts.practice, level: opts.level ?? 3,
    winner: null, matchWinner: null, rand: rng(seed),
  };
}

export function resetRound(g: Duel) {
  for (const f of g.fighters) {
    const { cpu, rounds, stats, char, dummy } = f;
    Object.assign(f, makeFighter(f.side, cpu, char), { rounds, stats, dummy });
  }
  g.shots = []; g.sparks = []; g.timer = ROUND_TIME * 60; g.phase = 'intro'; g.phaseT = 0; g.winner = null;
}

const actionable = (f: Fighter) => !f.airborne && (f.state === 'idle' || f.state === 'crouch');
/** 被打判定的尺寸照畫面上的人量過（精靈 1.65 倍：站姿身高約 127～144、蹲姿約 90～97、身體寬約 ±24 且重心略靠後）。 */
export const BODY = { half: 24, back: 6, stand: 128, crouch: 92 };
const hurtTop = (f: Fighter) => f.h + (f.state === 'crouch' || (f.state === 'attack' && (f.move === 'cpunch' || f.move === 'ckick')) ? BODY.crouch : BODY.stand);

const SWING: Record<MoveKey, SfxName> = {
  jab: 'swing', punch: 'swing', hpunch: 'swing-heavy', lkick: 'swing', kick: 'swing-heavy', hkick: 'swing-heavy',
  cpunch: 'swing', ckick: 'swing-heavy', jpunch: 'swing', jkick: 'swing-heavy', rising: 'launch', spin: 'slash',
  fireball: 'fireball', quake: 'launch', rush: 'swing', throw: 'swing-heavy',
};
const isShot = (m: MoveKey) => m === 'fireball' || m === 'quake';
/** 出招時喊的聲音：輕、中招不出聲（不然整場一直叫），重招與必殺技才喊。 */
const SHOUT: Partial<Record<MoveKey, VoiceLine>> = {
  hpunch: 'attack', hkick: 'attack', throw: 'attack', rush: 'attack', rising: 'attack', quake: 'attack', spin: 'wind', fireball: 'fire',
};
const say = (g: Duel, f: Fighter, line: VoiceLine) => g.events.push(voice(chars[f.char].voice, line));

function startMove(g: Duel, f: Fighter, move: MoveKey) {
  if (!isShot(move)) g.events.push(SWING[move]);
  const shout = SHOUT[move];
  if (shout) say(g, f, shout);
  if (move === 'rising') g.fx.push({ name: 'smoke-dash-dust', x: f.x - f.facing * 8, y: 0, z: 0, scale: 1.4, flip: f.facing < 0 });
  f.state = 'attack'; f.move = move; f.t = 0; f.hit = false;
  if (move === 'rising') { f.vh = f.moves.rising.rise!; f.airborne = true; f.vx = f.facing * 1.6; }
}

function startShot(g: Duel, f: Fighter, move: MoveKey) {
  f.fireballs++;
  g.events.push(move === 'quake' ? 'launch' : 'fireball');
  if (move === 'quake') g.fx.push({ name: 'impacts-ground-slam', x: f.x + f.facing * 40, y: 0, z: 0, scale: 0.8 });
  g.shots.push({ x: f.x + f.facing * 52, h: move === 'quake' ? 10 : 70, vx: f.facing * (f.moves[move].speed ?? 6.2), owner: f.side, spent: false, move });
}

function blockedBy(o: Fighter, level: MoveData['level']): boolean {
  if (level === 'throw') return false;
  if (!(actionable(o) || o.state === 'block') || o.airborne || o.inp.dx * o.facing >= 0) return false;
  const crouching = o.inp.dy > 0;
  if (level === 'low') return crouching;
  if (level === 'high') return !crouching;
  return true;
}

function land(g: Duel, from: Fighter, to: Fighter, data: MoveData, at: { x: number; h: number }) {
  const guarded = blockedBy(to, data.level);
  g.freeze = Math.max(g.freeze, guarded ? 3 : 5);
  g.sparks.push({ x: at.x, h: at.h, t: 0, big: !!data.launch || !!data.special, guard: guarded });
  if (!guarded && (data.launch || data.special)) { g.fx.push({ name: 'impacts-crit-hit', x: at.x, y: 0, z: at.h, scale: 1.1 }); g.shake = Math.max(g.shake, 8); }
  g.events.push(guarded ? 'guard' : data.reach === 0 ? 'fire-hit' : data.launch ? 'hit-heavy' : data.dmg >= 9 ? 'hit-kick' : 'hit');
  if (guarded) {
    to.state = 'block'; to.stun = data.blockStun; to.vx = from.facing * data.push * 1.4;
    to.stats.blocks++;
    if (data.special) to.hp = Math.max(1, to.hp - 1);
    return;
  }
  // 連段：對方還在受擊硬直中又被打到就算連段，每多一下傷害打折（避免無限連）
  const chain = to.state === 'hit' ? to.chain + 1 : 1;
  to.chain = chain; to.sinceHit = 0;
  const dmg = Math.max(1, Math.round(data.dmg * Math.max(0.4, 1 - 0.12 * (chain - 1)) * 10) / 10);
  to.hp = Math.max(g.practice ? 1 : 0, to.hp - dmg);
  from.stats.hits++; from.stats.dmg += dmg; from.stats.maxCombo = Math.max(from.stats.maxCombo, chain);
  from.combo = { n: chain, t: 100 };
  to.flash = 5; to.move = null;
  const down = data.launch || to.hp <= 0 || to.airborne;
  to.state = 'hit'; to.stun = data.stun; to.launched = !!down;
  if (to.hp <= 0) say(g, to, 'ko');
  else if (down || data.dmg >= 9) say(g, to, 'hurt');
  to.vx = from.facing * data.push * (down ? 1.6 : 1);
  if (down) { to.vh = to.airborne ? 4 : 7.5; to.airborne = true; }
}

export function hurtbox(f: Fighter) { const cx = f.x - f.facing * BODY.back; return { l: cx - BODY.half, r: cx + BODY.half, lo: f.h, hi: hurtTop(f) }; }
/** 出招中、判定生效時的攻擊範圍（只給除錯畫框用）。 */
export function attackBox(f: Fighter) {
  if (f.state !== 'attack' || !f.move || isShot(f.move)) return null;
  const m = f.moves[f.move];
  if (f.t <= m.startup || f.t > m.startup + m.active) return null;
  const a = f.x + f.facing * 6, b = f.x + f.facing * m.reach;
  return { l: Math.min(a, b), r: Math.max(a, b), lo: f.h + m.lo, hi: f.h + m.hi };
}
const untouchable = (f: Fighter) => f.state === 'down' || f.state === 'ko' || (f.state === 'getup' && f.t < 24) || (f.state === 'attack' && f.move === 'rising' && f.t <= f.moves.rising.invuln![1]);

/** 放必殺技（依角色對應到實際招式）；飛行物同時只能有一發。回傳是否真的出招。 */
function special(g: Duel, f: Fighter, id: DuelMoveId): boolean {
  const move = chars[f.char].specials[id];
  if (isShot(move) && (f.fireballs >= 1 || g.shots.some(s => s.owner === f.side))) return false;
  f.callout = { name: chars[f.char].names[id], t: 70 };
  f.stats.specials++;
  startMove(g, f, move);
  return true;
}

function doThrow(g: Duel, f: Fighter, o: Fighter, m: MoveData) {
  f.hit = true; f.stats.throws++; f.stats.hits++; f.stats.dmg += m.dmg;
  o.hp = Math.max(g.practice ? 1 : 0, o.hp - m.dmg); o.flash = 5; o.move = null; o.chain = 0; o.sinceHit = 0;
  o.state = 'hit'; o.stun = m.stun; o.launched = true; o.airborne = true; o.vh = 7.5; o.vx = f.facing * m.push;
  say(g, o, o.hp <= 0 ? 'ko' : 'hurt');
  g.freeze = Math.max(g.freeze, 6); g.shake = Math.max(g.shake, 10);
  g.sparks.push({ x: o.x, h: 70, t: 0, big: true, guard: false });
  g.fx.push({ name: 'impacts-crit-hit', x: o.x, y: 0, z: 70, scale: 1.3 }, { name: 'impacts-ground-slam', x: o.x, y: 0, z: 0, scale: 0.9 });
  g.events.push('hit-heavy');
  f.callout = { name: '投技', t: 60 };
}

function tickFighter(g: Duel, f: Fighter, o: Fighter, inp: Inp) {
  f.inp = inp;
  f.history.push(numpad(inp.dx, inp.dy, f.facing));
  if (f.history.length > 40) f.history.shift();
  if (f.flash > 0) f.flash--;
  if (f.callout && --f.callout.t <= 0) f.callout = null;
  if (f.combo && --f.combo.t <= 0) f.combo = null;
  if (f.state !== 'hit') f.chain = 0;
  f.sinceHit++;
  const c = chars[f.char];

  if (f.state === 'hit' || f.state === 'block') {
    if (!f.airborne && --f.stun <= 0) { f.state = f.inp.dy > 0 ? 'crouch' : 'idle'; f.vx = 0; }
  } else if (f.state === 'down') {
    f.vx *= 0.88;
    if (--f.t <= 0) { f.state = 'getup'; f.t = 0; f.vx = 0; }
  } else if (f.state === 'getup') {
    if (++f.t >= 28) f.state = 'idle';
  } else if (f.state === 'attack') {
    const m = f.moves[f.move!];
    f.t++;
    if (isShot(f.move!)) {
      if (f.t === m.startup) startShot(g, f, f.move!);
      if (f.t >= m.startup + m.active + m.recover) { f.state = 'idle'; f.move = null; }
    } else {
      if (m.advance && f.t > m.startup) f.vx = f.facing * m.advance;
      else if (!f.airborne && !m.advance && f.move !== 'rising') f.vx *= 0.7;
      if (f.move === 'throw') {
        if (f.t === m.startup + 1 && g.phase === 'fight' && !untouchable(o) && !o.airborne) {
          const gap = Math.abs(o.x - f.x);
          if (gap <= m.reach && (o.x - f.x) * f.facing > -10) doThrow(g, f, o, m);
        }
      } else {
        if (m.multi && f.hit && f.t > m.startup && (f.t - m.startup) % m.multi === 0) f.hit = false;
        const active = f.t > m.startup && f.t <= m.startup + m.active;
        if (g.phase === 'fight' && active && !f.hit && !untouchable(o)) {
          const box = hurtbox(o);
          const reachX = f.x + f.facing * m.reach, nearX = f.x + f.facing * 6;
          const l = Math.min(reachX, nearX), r = Math.max(reachX, nearX);
          if (r >= box.l && l <= box.r && f.h + m.hi >= box.lo && f.h + m.lo <= box.hi) {
            f.hit = true;
            land(g, f, o, m, { x: (reachX + o.x) / 2, h: Math.max(f.h + m.lo, box.lo) + 20 });
          }
        }
      }
      if (f.t >= m.startup + m.active + m.recover && !f.airborne) { f.state = 'idle'; f.move = null; }
    }
  }

  // 取消：普通攻擊打中（或被擋）之後，趁收招直接接必殺技
  if (f.state === 'attack' && f.hit && f.move && CANCELABLE.has(f.move) && (inp.punch || inp.kick || (f.buf.t > 0 && (f.buf.punch || f.buf.kick)))) {
    const useBuf = !(inp.punch || inp.kick);
    const cmd = inp.force ? { id: inp.force } : recognize(f.history, (useBuf ? f.buf.punch : inp.punch) ? 'punch' : 'kick');
    if (cmd && special(g, f, cmd.id) && useBuf) f.buf.t = 0;
  }

  // 輸入緩衝：還在出招（收招中）按的攻擊鍵先記著，能動的那一格自動接出去
  const pressed = inp.punch || inp.kick || !!inp.grab;
  if (pressed && f.state === 'attack') f.buf = { punch: inp.punch, kick: inp.kick, t: INPUT_BUFFER, level: inp.level ?? 2, grab: !!inp.grab };
  else if (f.buf.t > 0) f.buf.t--;
  const fromBuffer = actionable(f) && !pressed && f.buf.t > 0;
  const punch = inp.punch || (fromBuffer && f.buf.punch), kick = inp.kick || (fromBuffer && f.buf.kick), grab = !!inp.grab || (fromBuffer && f.buf.grab);
  const level = fromBuffer ? f.buf.level : inp.level ?? 2;
  if (fromBuffer) f.buf.t = 0;
  if (actionable(f)) {
    f.state = inp.dy > 0 ? 'crouch' : 'idle';
    if (grab) {
      startMove(g, f, 'throw');
    } else if (punch || kick) {
      const button = punch ? 'punch' : 'kick';
      const cmd = inp.force ? { id: inp.force } : recognize(f.history, button);
      if (cmd) special(g, f, cmd.id);
      else if (inp.dy > 0) startMove(g, f, punch ? 'cpunch' : 'ckick');
      else startMove(g, f, NORMALS[button][level - 1]!);
    } else if (inp.dy < 0) {
      g.events.push('jump');
      f.state = 'jump'; f.airborne = true; f.vh = c.jump; f.vx = inp.dx * c.jumpX;
    } else if (f.state === 'idle') {
      f.vx = inp.dx * (inp.dx * f.facing > 0 ? c.walk : c.back);
    } else f.vx = 0;
  } else if (f.state === 'jump' && f.airborne && (inp.punch || inp.kick)) {
    startMove(g, f, inp.punch ? 'jpunch' : 'jkick');
  }

  // physics
  f.x += f.vx;
  if (f.airborne) {
    f.h += f.vh; f.vh -= f.move === 'rising' && f.t > f.moves.rising.startup + f.moves.rising.active ? GRAVITY * 1.4 : GRAVITY;
    if (f.h <= 0) {
      f.h = 0; f.vh = 0; f.airborne = false;
      g.fx.push({ name: f.launched ? 'impacts-ground-slam' : 'smoke-landing-dust', x: f.x, y: 0, z: 0, scale: f.launched ? 1.1 : 1.2 });
      if (f.launched) { g.shake = Math.max(g.shake, 8); g.events.push('fall'); }
      if (f.launched) { f.state = f.hp <= 0 ? 'ko' : 'down'; f.t = 38; f.launched = false; f.move = null; g.freeze = Math.max(g.freeze, 2); }
      else if (f.state === 'jump' || (f.state === 'attack' && f.move !== 'rising')) { f.state = 'idle'; f.move = null; f.vx = 0; }
      else if (f.move === 'rising') f.vx = 0;
    }
  } else if (f.state === 'hit' || f.state === 'block') f.vx *= 0.84;
  else if (f.state === 'ko') f.vx *= 0.88;
  f.x = Math.max(STAGE.left, Math.min(STAGE.right, f.x));
  if (f.state === 'hit' && f.hp <= 0) f.launched = true;
}

function faceOpponent(f: Fighter, o: Fighter) {
  if (!f.airborne && (f.state === 'idle' || f.state === 'crouch' || f.state === 'block')) f.facing = o.x >= f.x ? 1 : -1;
}

function separate(a: Fighter, b: Fighter) {
  const gap = 44, d = a.x - b.x;
  if (Math.abs(d) < gap && Math.abs(a.h - b.h) < 70) {
    const dir = d === 0 ? (a.side === 0 ? -1 : 1) : Math.sign(d);
    const push = (gap - Math.abs(d)) / 2;
    a.x += dir * push; b.x -= dir * push;
    for (const [f, o] of [[a, b], [b, a]] as const) {
      if (f.x < STAGE.left) { o.x += STAGE.left - f.x; f.x = STAGE.left; }
      if (f.x > STAGE.right) { o.x -= f.x - STAGE.right; f.x = STAGE.right; }
    }
  }
}

function tickShots(g: Duel) {
  for (const s of g.shots) {
    s.x += s.vx;
    const owner = g.fighters[s.owner], o = g.fighters[s.owner === 0 ? 1 : 0];
    const data = owner.moves[s.move];
    const box = hurtbox(o);
    if (g.phase === 'fight' && !s.spent && !untouchable(o) && s.x >= box.l - 10 && s.x <= box.r + 10 && s.h >= box.lo - 14 && s.h <= box.hi) {
      s.spent = true;
      land(g, owner, o, data, { x: s.x, h: s.h });
    }
    if (s.x < -30 || s.x > 670) s.spent = true;
  }
  for (const a of g.shots) for (const b of g.shots) {
    if (a !== b && a.owner !== b.owner && !a.spent && !b.spent && Math.abs(a.x - b.x) < 20) { a.spent = true; b.spent = true; g.sparks.push({ x: (a.x + b.x) / 2, h: a.h, t: 0, big: true, guard: false }); }
  }
  g.shots = g.shots.filter(s => !s.spent);
  for (const f of g.fighters) f.fireballs = g.shots.some(s => s.owner === f.side) ? 1 : 0;
}

function cpuInput(g: Duel, me: Fighter, o: Fighter): Inp {
  if (me.dummy) return NO_INPUT;
  const ai = me.ai;
  const dist = Math.abs(o.x - me.x);
  const toward = o.x >= me.x ? 1 : -1;
  if (ai.t > 0) { ai.t--; const cur = ai.cur; ai.cur = { ...cur, punch: false, kick: false, grab: false, force: undefined }; return cur; }
  const lv = g.level;
  const r = g.rand();
  const level = (1 + Math.floor(g.rand() * 3)) as 1 | 2 | 3;
  let cur: Inp = NO_INPUT, hold = Math.max(3, Math.round((6 + Math.floor(g.rand() * 8)) * (1.3 - 0.1 * lv)));
  const threat = o.state === 'attack' || g.shots.some(s => s.owner !== me.side && Math.abs(s.x - me.x) < 200);
  const grabber = me.moves.throw.reach >= 70;
  if (threat && dist < 150 && r < 0.25 + 0.1 * lv) cur = { dx: -toward, dy: 0, punch: false, kick: false };
  else if (o.airborne && dist < 120 && r < 0.6) { cur = { dx: 0, dy: 0, punch: true, kick: false, force: 'rising' }; hold = 14; }
  else if (dist < 64 && lv >= 2 && r < (grabber ? 0.2 : 0.08)) cur = { dx: 0, dy: 0, punch: false, kick: false, grab: true };
  else if (dist > 250) cur = r < 0.2 && !g.shots.some(s => s.owner === me.side) ? { dx: 0, dy: 0, punch: true, kick: false, force: 'fireball' } : { dx: toward, dy: 0, punch: false, kick: false };
  else if (dist > 110) {
    if (r < 0.14) cur = { dx: 0, dy: 0, punch: true, kick: false, force: 'fireball' };
    else if (r < 0.28) cur = { dx: toward, dy: -1, punch: false, kick: false };
    else if (r < 0.42) cur = { dx: 0, dy: 0, punch: false, kick: true, force: 'spin' };
    else cur = { dx: toward, dy: 0, punch: false, kick: false };
  } else if (r < 0.3) cur = { dx: 0, dy: 0, punch: true, kick: false, level };
  else if (r < 0.55) cur = { dx: 0, dy: 0, punch: false, kick: true, level };
  else if (r < 0.65) cur = { dx: 0, dy: 1, punch: false, kick: true };
  else if (r < 0.8) cur = { dx: -toward, dy: 0, punch: false, kick: false };
  else cur = { dx: toward, dy: 0, punch: r < 0.9, kick: r >= 0.9, level };
  ai.cur = { ...cur, punch: false, kick: false, grab: false, force: undefined };
  ai.t = hold;
  return cur;
}

/** One 60 Hz tick. `human` supplies the keyboard input for each non-CPU fighter. */
export function stepDuel(g: Duel, human: [Inp, Inp]) {
  g.frame++;
  if (g.shake > 0) g.shake--;
  for (const s of g.sparks) s.t++;
  g.sparks = g.sparks.filter(s => s.t < 24);
  g.phaseT++;
  const [a, b] = g.fighters;
  if (g.freeze > 0) {
    // 打擊停頓期間輸入照樣記：搖桿軌跡進歷史、攻擊鍵進緩衝，不然停頓一過指令就斷了
    g.freeze--;
    g.fighters.forEach((f, i) => {
      if (f.cpu || g.phase !== 'fight') return;
      const inp = human[i]!;
      f.history.push(numpad(inp.dx, inp.dy, f.facing));
      if (f.history.length > 40) f.history.shift();
      if ((inp.punch || inp.kick || inp.grab) && f.state === 'attack') f.buf = { punch: inp.punch, kick: inp.kick, t: INPUT_BUFFER, level: inp.level ?? 2, grab: !!inp.grab };
    });
    return;
  }

  if (g.phase === 'intro') {
    faceOpponent(a, b); faceOpponent(b, a);
    if (g.phaseT === 1 && !g.practice) g.events.push(a.rounds === 1 && b.rounds === 1 ? 'an-final' : `an-round-${Math.min(5, g.round)}` as SfxName);
    if (g.phaseT > (g.practice ? 20 : 110)) { g.phase = 'fight'; g.phaseT = 0; if (!g.practice) g.events.push('an-fight'); }
    return;
  }
  const live = g.phase === 'fight';
  const inA = live ? (a.cpu ? cpuInput(g, a, b) : human[0]) : NO_INPUT;
  const inB = live ? (b.cpu ? cpuInput(g, b, a) : human[1]) : NO_INPUT;
  tickFighter(g, a, b, inA);
  tickFighter(g, b, a, inB);
  separate(a, b);
  tickShots(g);
  faceOpponent(a, b); faceOpponent(b, a);

  if (g.practice) {
    // 練習模式：停手一下血量就回滿，方便反覆試招
    for (const f of g.fighters) if (f.sinceHit > 70 && f.hp < f.maxHp && actionable(f)) f.hp = f.maxHp;
    return;
  }
  if (g.phase === 'fight') {
    g.timer--;
    const aOut = a.hp <= 0, bOut = b.hp <= 0;
    if (aOut || bOut || g.timer <= 0) {
      // 時間到：比血量比例（角色血量不同，不能比絕對值）
      const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp;
      g.winner = aOut && bOut ? -1 : aOut ? 1 : bOut ? 0 : ra === rb ? -1 : ra > rb ? 0 : 1;
      if (g.winner === 0 || g.winner === 1) g.fighters[g.winner].rounds++;
      g.phase = 'ko'; g.phaseT = 0; g.freeze = 0;
      g.events.push(...(aOut || bOut ? ['ko', 'an-ko'] as const : ['an-time'] as const));
      g.shake = aOut || bOut ? 18 : 0;
      for (const f of g.fighters) if (f.hp <= 0) {
        g.fx.push({ name: 'impacts-shockwave-ring', x: f.x, y: 0, z: 0, scale: 2.4 }, { name: 'impacts-crit-hit', x: f.x, y: 0, z: 60, scale: 1.6 });
      }
    }
  } else if (g.phase === 'ko' && g.phaseT === 70) {
    const w = g.winner === -1 || g.winner === null ? null : g.fighters[g.winner];
    if (!w) g.events.push('an-tie');
    else if (w.hp >= w.maxHp) g.events.push('an-perfect');
  } else if (g.phase === 'ko' && g.phaseT > 150) {
    const done = g.fighters.find(f => f.rounds >= 2);
    if (done) {
      g.matchWinner = done.side; g.phase = 'end'; g.phaseT = 0;
      const other = g.fighters[done.side === 0 ? 1 : 0];
      // 對電腦講你贏／你輸；兩個人對打講「Player 1……Winner」
      if (done.cpu === other.cpu) g.events.push('win', done.side === 0 ? 'an-p1' : 'an-p2', 'an-winner');
      else g.events.push(done.cpu ? 'lose' : 'win', done.cpu ? 'an-you-lose' : 'an-you-win');
    }
    else { g.round++; resetRound(g); }
  }
}

