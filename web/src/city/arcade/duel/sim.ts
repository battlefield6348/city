import { duelCommands, numpad, recognize, type DuelMoveId } from './moves';
import { rng } from '../input';

export const STAGE = { left: 52, right: 588, floor: 392 };
export const MAX_HP = 100;
export const ROUND_TIME = 60;
const GRAVITY = 0.55;

export type State = 'idle' | 'crouch' | 'jump' | 'attack' | 'hit' | 'block' | 'down' | 'getup' | 'ko';
export type MoveKey = 'punch' | 'kick' | 'cpunch' | 'ckick' | 'jpunch' | 'jkick' | 'rising' | 'spin' | 'fireball';

interface MoveData {
  startup: number; active: number; recover: number; dmg: number; reach: number; lo: number; hi: number;
  level: 'high' | 'mid' | 'low'; stun: number; blockStun: number; push: number;
  launch?: boolean; advance?: number; rise?: number; invuln?: [number, number]; special?: boolean;
}
export const MOVES: Record<MoveKey, MoveData> = {
  punch:   { startup: 4,  active: 3,  recover: 8,  dmg: 6,  reach: 56, lo: 62, hi: 100, level: 'mid',  stun: 15, blockStun: 9,  push: 2.4 },
  kick:    { startup: 7,  active: 4,  recover: 12, dmg: 9,  reach: 74, lo: 20, hi: 92,  level: 'mid',  stun: 19, blockStun: 11, push: 3.2 },
  cpunch:  { startup: 4,  active: 3,  recover: 9,  dmg: 5,  reach: 52, lo: 24, hi: 56,  level: 'mid',  stun: 14, blockStun: 9,  push: 2 },
  ckick:   { startup: 8,  active: 4,  recover: 16, dmg: 8,  reach: 72, lo: 0,  hi: 24,  level: 'low',  stun: 20, blockStun: 11, push: 3, launch: true },
  jpunch:  { startup: 3,  active: 14, recover: 0,  dmg: 7,  reach: 52, lo: 20, hi: 80,  level: 'high', stun: 16, blockStun: 10, push: 2.4 },
  jkick:   { startup: 4,  active: 16, recover: 0,  dmg: 9,  reach: 62, lo: 0,  hi: 60,  level: 'high', stun: 18, blockStun: 11, push: 3 },
  rising:  { startup: 3,  active: 12, recover: 40, dmg: 15, reach: 50, lo: 10, hi: 150, level: 'mid',  stun: 30, blockStun: 14, push: 1, launch: true, rise: 12, invuln: [0, 12], special: true },
  spin:    { startup: 6,  active: 20, recover: 20, dmg: 11, reach: 62, lo: 10, hi: 90,  level: 'mid',  stun: 22, blockStun: 12, push: 4, advance: 4.4, special: true },
  fireball:{ startup: 12, active: 1,  recover: 22, dmg: 12, reach: 0,  lo: 0,  hi: 0,   level: 'mid',  stun: 20, blockStun: 10, push: 3.5, special: true },
};

export interface Inp {
  dx: number; dy: number; punch: boolean; kick: boolean;
  /** CPU only: skip motion recognition. */
  force?: DuelMoveId;
}
export const NO_INPUT: Inp = { dx: 0, dy: 0, punch: false, kick: false };

export interface Fighter {
  side: 0 | 1; x: number; h: number; vx: number; vh: number; facing: 1 | -1; hp: number;
  state: State; t: number; move: MoveKey | null; hit: boolean; stun: number; launched: boolean; airborne: boolean;
  history: number[]; inp: Inp; flash: number; callout: { name: string; t: number } | null; fireballs: number;
  rounds: number; cpu: boolean; ai: { t: number; cur: Inp };
}
export interface Shot { x: number; h: number; vx: number; owner: 0 | 1; spent: boolean }
export interface Spark { x: number; h: number; t: number; big: boolean; guard: boolean }

export type Phase = 'intro' | 'fight' | 'ko' | 'end';
export interface Duel {
  fighters: [Fighter, Fighter]; shots: Shot[]; sparks: Spark[];
  phase: Phase; phaseT: number; round: number; timer: number; frame: number; freeze: number;
  winner: 0 | 1 | -1 | null; matchWinner: 0 | 1 | null; rand: () => number;
}

export function makeFighter(side: 0 | 1, cpu: boolean): Fighter {
  return {
    side, x: side === 0 ? 220 : 420, h: 0, vx: 0, vh: 0, facing: side === 0 ? 1 : -1, hp: MAX_HP,
    state: 'idle', t: 0, move: null, hit: false, stun: 0, launched: false, airborne: false,
    history: [], inp: NO_INPUT, flash: 0, callout: null, fireballs: 0, rounds: 0, cpu, ai: { t: 0, cur: NO_INPUT },
  };
}

export function createDuel(cpu: [boolean, boolean], seed = 7): Duel {
  return {
    fighters: [makeFighter(0, cpu[0]), makeFighter(1, cpu[1])], shots: [], sparks: [],
    phase: 'intro', phaseT: 0, round: 1, timer: ROUND_TIME * 60, frame: 0, freeze: 0,
    winner: null, matchWinner: null, rand: rng(seed),
  };
}

export function resetRound(g: Duel) {
  for (const f of g.fighters) {
    const cpu = f.cpu, rounds = f.rounds;
    Object.assign(f, makeFighter(f.side, cpu), { rounds });
  }
  g.shots = []; g.sparks = []; g.timer = ROUND_TIME * 60; g.phase = 'intro'; g.phaseT = 0; g.winner = null;
}

const actionable = (f: Fighter) => !f.airborne && (f.state === 'idle' || f.state === 'crouch');
const hurtTop = (f: Fighter) => f.h + (f.state === 'crouch' || (f.state === 'attack' && (f.move === 'cpunch' || f.move === 'ckick')) ? 62 : 104);

function startMove(f: Fighter, move: MoveKey) {
  f.state = 'attack'; f.move = move; f.t = 0; f.hit = false;
  if (move === 'rising') { f.vh = MOVES.rising.rise!; f.airborne = true; f.vx = f.facing * 1.6; }
}

function startFireball(g: Duel, f: Fighter) {
  f.fireballs++;
  g.shots.push({ x: f.x + f.facing * 52, h: 70, vx: f.facing * 6.2, owner: f.side, spent: false });
}

function blockedBy(o: Fighter, level: MoveData['level']): boolean {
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
  if (guarded) {
    to.state = 'block'; to.stun = data.blockStun; to.vx = from.facing * data.push * 1.4;
    if (data.special) to.hp = Math.max(1, to.hp - 1);
    return;
  }
  to.hp = Math.max(0, to.hp - data.dmg);
  to.flash = 5; to.move = null;
  const down = data.launch || to.hp <= 0 || to.airborne;
  to.state = 'hit'; to.stun = data.stun; to.launched = !!down;
  to.vx = from.facing * data.push * (down ? 1.6 : 1);
  if (down) { to.vh = to.airborne ? 4 : 7.5; to.airborne = true; }
}

function hurtbox(f: Fighter) { return { l: f.x - 17, r: f.x + 17, lo: f.h, hi: hurtTop(f) }; }
const untouchable = (f: Fighter) => f.state === 'down' || f.state === 'ko' || (f.state === 'getup' && f.t < 24) || (f.state === 'attack' && f.move === 'rising' && f.t <= MOVES.rising.invuln![1]);

function tickFighter(g: Duel, f: Fighter, o: Fighter, inp: Inp) {
  f.inp = inp;
  f.history.push(numpad(inp.dx, inp.dy, f.facing));
  if (f.history.length > 40) f.history.shift();
  if (f.flash > 0) f.flash--;
  if (f.callout && --f.callout.t <= 0) f.callout = null;

  if (f.state === 'hit' || f.state === 'block') {
    if (!f.airborne && --f.stun <= 0) { f.state = f.inp.dy > 0 ? 'crouch' : 'idle'; f.vx = 0; }
  } else if (f.state === 'down') {
    f.vx *= 0.88;
    if (--f.t <= 0) { f.state = 'getup'; f.t = 0; f.vx = 0; }
  } else if (f.state === 'getup') {
    if (++f.t >= 28) f.state = 'idle';
  } else if (f.state === 'attack') {
    const m = MOVES[f.move!];
    f.t++;
    if (f.move === 'fireball') {
      if (f.t === m.startup) startFireball(g, f);
      if (f.t >= m.startup + m.active + m.recover) { f.state = 'idle'; f.move = null; }
    } else {
      if (m.advance && f.t > m.startup) f.vx = f.facing * m.advance;
      else if (!f.airborne && !m.advance && f.move !== 'rising') f.vx *= 0.7;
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
      if (f.t >= m.startup + m.active + m.recover && !f.airborne) { f.state = 'idle'; f.move = null; }
    }
  }

  if (actionable(f)) {
    f.state = inp.dy > 0 ? 'crouch' : 'idle';
    if (inp.punch || inp.kick) {
      const button = inp.punch ? 'punch' : 'kick';
      const cmd = inp.force ? { id: inp.force } : recognize(f.history, button);
      if (cmd) {
        f.callout = { name: duelCommands.find(c => c.id === cmd.id)!.name, t: 70 };
        if (cmd.id === 'fireball') { if (f.fireballs < 1 && !g.shots.some(s => s.owner === f.side)) startMove(f, 'fireball'); }
        else startMove(f, cmd.id);
      } else if (inp.dy > 0) startMove(f, inp.punch ? 'cpunch' : 'ckick');
      else startMove(f, inp.punch ? 'punch' : 'kick');
    } else if (inp.dy < 0) {
      f.state = 'jump'; f.airborne = true; f.vh = 11.4; f.vx = inp.dx * 3.4;
    } else if (f.state === 'idle') {
      f.vx = inp.dx * (inp.dx * f.facing > 0 ? 2.7 : 2.1);
    } else f.vx = 0;
  } else if (f.state === 'jump' && f.airborne && (inp.punch || inp.kick)) {
    startMove(f, inp.punch ? 'jpunch' : 'jkick');
  }

  // physics
  f.x += f.vx;
  if (f.airborne) {
    f.h += f.vh; f.vh -= f.move === 'rising' && f.t > MOVES.rising.startup + MOVES.rising.active ? GRAVITY * 1.4 : GRAVITY;
    if (f.h <= 0) {
      f.h = 0; f.vh = 0; f.airborne = false;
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
  const gap = 36, d = a.x - b.x;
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
    const o = g.fighters[s.owner === 0 ? 1 : 0];
    const data = MOVES.fireball;
    const box = hurtbox(o);
    if (g.phase === 'fight' && !s.spent && !untouchable(o) && s.x >= box.l - 10 && s.x <= box.r + 10 && s.h >= box.lo - 14 && s.h <= box.hi) {
      s.spent = true;
      land(g, g.fighters[s.owner], o, data, { x: s.x, h: s.h });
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
  const ai = me.ai;
  const dist = Math.abs(o.x - me.x);
  const toward = o.x >= me.x ? 1 : -1;
  if (ai.t > 0) { ai.t--; const cur = ai.cur; ai.cur = { ...cur, punch: false, kick: false, force: undefined }; return cur; }
  const r = g.rand();
  let cur: Inp = NO_INPUT, hold = 6 + Math.floor(g.rand() * 8);
  const threat = o.state === 'attack' || g.shots.some(s => s.owner !== me.side && Math.abs(s.x - me.x) < 200);
  if (threat && dist < 150 && r < 0.55) cur = { dx: -toward, dy: 0, punch: false, kick: false };
  else if (o.airborne && dist < 120 && r < 0.6) { cur = { dx: 0, dy: 0, punch: true, kick: false, force: 'rising' }; hold = 14; }
  else if (dist > 250) cur = r < 0.2 && !g.shots.some(s => s.owner === me.side) ? { dx: 0, dy: 0, punch: true, kick: false, force: 'fireball' } : { dx: toward, dy: 0, punch: false, kick: false };
  else if (dist > 110) {
    if (r < 0.14) cur = { dx: 0, dy: 0, punch: true, kick: false, force: 'fireball' };
    else if (r < 0.28) cur = { dx: toward, dy: -1, punch: false, kick: false };
    else if (r < 0.42) cur = { dx: 0, dy: 0, punch: false, kick: true, force: 'spin' };
    else cur = { dx: toward, dy: 0, punch: false, kick: false };
  } else if (r < 0.3) cur = { dx: 0, dy: 0, punch: true, kick: false };
  else if (r < 0.55) cur = { dx: 0, dy: 0, punch: false, kick: true };
  else if (r < 0.65) cur = { dx: 0, dy: 1, punch: false, kick: true };
  else if (r < 0.8) cur = { dx: -toward, dy: 0, punch: false, kick: false };
  else cur = { dx: toward, dy: 0, punch: r < 0.9, kick: r >= 0.9 };
  ai.cur = { ...cur, punch: false, kick: false, force: undefined };
  ai.t = hold;
  return cur;
}

/** One 60 Hz tick. `human` supplies the keyboard input for each non-CPU fighter. */
export function stepDuel(g: Duel, human: [Inp, Inp]) {
  g.frame++;
  for (const s of g.sparks) s.t++;
  g.sparks = g.sparks.filter(s => s.t < 12);
  g.phaseT++;
  const [a, b] = g.fighters;
  if (g.freeze > 0) { g.freeze--; return; }

  if (g.phase === 'intro') {
    faceOpponent(a, b); faceOpponent(b, a);
    if (g.phaseT > 110) { g.phase = 'fight'; g.phaseT = 0; }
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

  if (g.phase === 'fight') {
    g.timer--;
    const aOut = a.hp <= 0, bOut = b.hp <= 0;
    if (aOut || bOut || g.timer <= 0) {
      g.winner = aOut && bOut ? -1 : aOut ? 1 : bOut ? 0 : a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
      if (g.winner === 0 || g.winner === 1) g.fighters[g.winner].rounds++;
      g.phase = 'ko'; g.phaseT = 0; g.freeze = 0;
    }
  } else if (g.phase === 'ko' && g.phaseT > 150) {
    const done = g.fighters.find(f => f.rounds >= 2);
    if (done) { g.matchWinner = done.side; g.phase = 'end'; g.phaseT = 0; }
    else { g.round++; resetRound(g); }
  }
}
