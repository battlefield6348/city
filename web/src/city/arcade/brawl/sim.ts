import { heroes, baseRoster, type HeroId } from './heroes';
import { lowHealthRatio } from './secrets';
import { rng } from '../input';

export const ARENA = { l: 16, r: 464, y0: 236, y1: 334 };
export const AWAKE_FRAMES = 600;
export type Mode = 'coop' | 'teams';
export type BState = 'idle' | 'walk' | 'run' | 'attack' | 'jump' | 'guard' | 'hurt' | 'down' | 'fused';
export type AttackKey = 'a1' | 'a2' | 'a3' | 'dash' | 'air';

interface AttackData { mult: number; reach: number; start: number; active: number; recover: number; down?: boolean; adv?: number }
export const ATTACKS: Record<AttackKey, AttackData> = {
  a1: { mult: 1, reach: 42, start: 4, active: 3, recover: 10 },
  a2: { mult: 1, reach: 42, start: 4, active: 3, recover: 10 },
  a3: { mult: 1.7, reach: 48, start: 6, active: 3, recover: 18, down: true },
  dash: { mult: 1.8, reach: 48, start: 2, active: 14, recover: 20, down: true, adv: 2.6 },
  air: { mult: 1.3, reach: 40, start: 2, active: 18, recover: 0 },
};

export interface Inp { dx: number; dy: number; attack: boolean; jump: boolean; guard: boolean }
export const NO_INPUT: Inp = { dx: 0, dy: 0, attack: false, jump: false, guard: false };

export interface Brawler {
  id: number; hero: HeroId; team: 0 | 1; slot: number; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  face: 1 | -1; hp: number; maxHp: number; state: BState; t: number; atk: AttackKey | null; hitDone: boolean;
  combo: number; comboT: number; buf: boolean; runT: number; awake: number; slow: number; flash: number; invuln: number;
  dead: boolean; gone: number; launched: boolean; inp: Inp;
  ai: { t: number; cool: number; guard: number };
}
export interface Burst { x: number; y: number; z: number; t: number; kind: 'hit' | 'guard' | 'fire' | 'ice' }
export interface Banner { text: string; t: number; color: string }
export interface Brawl {
  mode: Mode; fighters: Brawler[]; bursts: Burst[]; banner: Banner | null;
  wave: number; queue: HeroId[]; spawnT: number; frame: number; freeze: number;
  fusion: { t: number; x: number; y: number } | null; result: null | { win: boolean; team: 0 | 1 }; resultT: number;
  rand: () => number; nextId: number;
}
export interface Pick { slot: number; hero: HeroId; team: 0 | 1 }

const WAVES: HeroId[][] = [
  ['thug', 'thug', 'thug'],
  ['thug', 'thug', 'thug', 'thug', 'brute'],
  ['thug', 'thug', 'brute', 'brute', 'thug', 'brute'],
];

export function makeBrawler(g: Brawl, hero: HeroId, team: 0 | 1, slot: number, x: number, y: number): Brawler {
  const h = heroes[hero];
  return {
    id: g.nextId++, hero, team, slot, x, y, z: 0, vx: 0, vy: 0, vz: 0, face: team === 0 ? 1 : -1, hp: h.hp, maxHp: h.hp,
    state: 'idle', t: 0, atk: null, hitDone: false, combo: 0, comboT: 0, buf: false, runT: 0, awake: 0, slow: 0, flash: 0, invuln: 0,
    dead: false, gone: 0, launched: false, inp: NO_INPUT, ai: { t: 0, cool: 30, guard: 0 },
  };
}

/** Humans in `picks`; CPU fills each side to two, and the CPU ally rounds out the fire/ice pair when it can. */
export function createBrawl(mode: Mode, picks: Pick[], seed = 11): Brawl {
  const g: Brawl = {
    mode, fighters: [], bursts: [], banner: null, wave: 0, queue: [], spawnT: 0, frame: 0, freeze: 0,
    fusion: null, result: null, resultT: 0, rand: rng(seed), nextId: 1,
  };
  const sides: [Pick[], Pick[]] = [[], []];
  for (const p of picks) sides[mode === 'coop' ? 0 : p.team].push(p);
  for (const team of [0, 1] as const) {
    const list = sides[team];
    let y = 262;
    for (const p of list) { g.fighters.push(makeBrawler(g, p.hero, team, p.slot, team === 0 ? 70 : 410, y)); y += 40; }
    if (mode === 'teams' || team === 0) {
      while (list.length < 2) {
        const taken = list.map(p => p.hero);
        const mate = taken[0] === 'ember' ? 'tide' : taken[0] === 'tide' ? 'ember' : baseRoster.filter(h => !taken.includes(h))[Math.floor(g.rand() * 3)]!;
        const pick = { slot: 0, hero: mate, team };
        list.push(pick);
        g.fighters.push(makeBrawler(g, mate, team, 0, team === 0 ? 70 : 410, y)); y += 40;
      }
    }
  }
  if (mode === 'coop') nextWave(g);
  return g;
}

function nextWave(g: Brawl) {
  g.wave++;
  g.queue = [...WAVES[g.wave - 1]!];
  g.spawnT = 90;
  g.banner = { text: 'WAVE ' + g.wave, t: 110, color: '#ffcf72' };
}

const alive = (f: Brawler) => !f.dead && f.hp > 0;
const lowHealth = (f: Brawler) => f.hp / f.maxHp < lowHealthRatio;
const grounded = (f: Brawler) => f.z <= 0;
const free = (f: Brawler) => grounded(f) && (f.state === 'idle' || f.state === 'walk' || f.state === 'run');
const speedOf = (f: Brawler) => heroes[f.hero].speed * (f.awake > 0 ? 1.25 : 1) * (f.slow > 0 ? 0.6 : 1);
const powerOf = (f: Brawler) => heroes[f.hero].power * (f.awake > 0 ? 1.8 : 1);

function startAttack(f: Brawler, key: AttackKey) {
  f.state = 'attack'; f.atk = key; f.t = 0; f.hitDone = false; f.buf = false;
  if (key === 'dash') f.vx = f.face * 2.6 * speedOf(f) / 1.2;
}

function hurt(g2: Brawl, a: Brawler, t: Brawler, data: AttackData) {
  const faced = (a.x - t.x) * t.face > 0;
  const guarding = t.state === 'guard' && faced;
  const base = powerOf(a) * data.mult;
  g2.freeze = Math.max(g2.freeze, guarding ? 1 : 3);
  if (guarding) {
    t.hp = Math.max(1, t.hp - base * (data.down ? 0.3 : 0.1));
    t.vx = a.face * 1.2;
    g2.bursts.push({ x: t.x, y: t.y, z: t.z + 22, t: 0, kind: 'guard' });
    return;
  }
  t.hp = Math.max(0, t.hp - base);
  t.flash = 5; t.atk = null; t.buf = false;
  const element = a.hero === 'ember' ? 'fire' : a.hero === 'tide' ? 'ice' : 'hit';
  g2.bursts.push({ x: t.x, y: t.y, z: t.z + 22, t: 0, kind: element });
  if (a.hero === 'tide') t.slow = 120;
  if (data.down || t.hp <= 0 || !grounded(t)) {
    t.state = 'down'; t.launched = true; t.vz = 3.2; t.vx = a.face * 2.2; t.t = 0;
  } else {
    t.state = 'hurt'; t.t = 0; t.vx = a.face * 1.4;
  }
}

function target(g: Brawl, f: Brawler): Brawler | null {
  let best: Brawler | null = null, bd = Infinity;
  for (const o of g.fighters) {
    if (o.team === f.team || !alive(o)) continue;
    const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * 2;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function cpuInput(g: Brawl, f: Brawler): Inp {
  const ai = f.ai;
  const tgt = target(g, f);
  if (!tgt) return NO_INPUT;
  const inp: Inp = { dx: 0, dy: 0, attack: false, jump: false, guard: false };
  const ally = f.team === 0;
  if (ai.guard > 0) { ai.guard--; inp.guard = true; return inp; }
  const dx = tgt.x - f.x, dy = tgt.y - f.y;
  const reach = ATTACKS.a1.reach;
  const standoff = reach - 9;
  const rowGap = Math.abs(dy);
  if (rowGap > 6) inp.dy = Math.sign(dy);
  if (Math.abs(dx) > standoff) inp.dx = Math.sign(dx);
  else if (Math.abs(dx) < 15) inp.dx = -Math.sign(dx || 1);
  const near = Math.abs(dx) <= reach && rowGap <= 8;
  if (ai.cool > 0) ai.cool--;
  if (near) {
    f.face = dx >= 0 ? 1 : -1;
    inp.dx = 0; inp.dy = 0;
    if (tgt.state === 'attack' && g.rand() < (ally ? 0.04 : 0.02) && tgt.atk !== 'a1') { ai.guard = 20; return inp; }
    if (ai.cool <= 0) { inp.attack = true; ai.cool = ally ? 12 + Math.floor(g.rand() * 24) : 30 + Math.floor(g.rand() * 50); }
  } else if (Math.abs(dx) > 110 && g.rand() < 0.01) inp.jump = true;
  return inp;
}

function tickFighter(g: Brawl, f: Brawler, inp: Inp) {
  f.inp = inp;
  if (f.flash > 0) f.flash--;
  if (f.slow > 0) f.slow--;
  if (f.invuln > 0) f.invuln--;
  if (f.awake > 0) { f.awake--; f.hp = Math.min(f.maxHp, f.hp + 0.03); }
  if (f.comboT > 0 && --f.comboT === 0) f.combo = 0;
  if (f.dead) { f.gone++; return; }

  if (f.state === 'hurt') {
    if (++f.t > 16) { f.state = 'idle'; f.vx = 0; }
  } else if (f.state === 'down') {
    f.t++;
    if (grounded(f) && f.t > 4) {
      f.vx *= 0.8;
      if (f.hp <= 0) { f.dead = true; f.vx = 0; return; }
      if (f.t > 56) { f.state = 'idle'; f.invuln = 40; f.vx = 0; f.launched = false; }
    }
  } else if (f.state === 'fused') {
    if (++f.t > 50) { f.state = 'idle'; f.vx = 0; }
  } else if (f.state === 'attack') {
    const data = ATTACKS[f.atk!];
    f.t++;
    if (f.atk === 'dash' && f.t > data.start + 6) f.vx *= 0.93;
    else if (f.atk !== 'air') f.vx *= 0.6;
    if (inp.attack) f.buf = true;
    const active = f.t > data.start && f.t <= data.start + data.active;
    if (active && !f.hitDone) {
      for (const o of g.fighters) {
        if (o.team === f.team || !alive(o) || o.state === 'down' || o.invuln > 0 || o.state === 'fused') continue;
        const forward = (o.x - f.x) * f.face;
        if (forward > -6 && forward < data.reach && Math.abs(o.y - f.y) < 11 && Math.abs(o.z - f.z) < 26) {
          hurt(g, f, o, data);
          f.hitDone = true;
          break;
        }
      }
    }
    if (f.atk === 'air') { if (f.t > data.start + data.active) f.hitDone = true; }
    else if (f.t >= data.start + data.active + data.recover) {
      const prev = f.atk!;
      const chain = f.buf && (prev === 'a1' || prev === 'a2');
      f.comboT = 24; f.state = 'idle'; f.atk = null;
      if (chain) { const next = prev === 'a1' ? 'a2' : 'a3'; startAttack(f, next); f.combo = next === 'a2' ? 2 : 0; }
    }
  }

  // awakening: 雲掌 hurt badly, holding guard, then ↑ + jump
  if (f.hero === 'cloud' && f.state === 'guard' && inp.guard && inp.dy < 0 && inp.jump && lowHealth(f) && f.awake === 0 && alive(f)) {
    f.awake = AWAKE_FRAMES; f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.2);
    f.state = 'idle'; f.invuln = 30; f.flash = 8;
    g.banner = { text: '雲掌・覺醒', t: 120, color: '#f4efd2' };
    g.bursts.push({ x: f.x, y: f.y, z: 26, t: 0, kind: 'hit' });
    return;
  }

  if (free(f) || (f.state === 'guard' && grounded(f))) {
    if (inp.guard && grounded(f)) { f.state = 'guard'; f.vx = 0; f.vy = 0; f.runT = 0; }
    else {
      if (f.state === 'guard') f.state = 'idle';
      const mx = inp.dx, my = inp.dy;
      if (mx !== 0) { f.face = mx > 0 ? 1 : -1; f.runT++; } else if (my === 0) f.runT = 0;
      const running = f.runT > 26 && mx !== 0;
      const sp = speedOf(f) * (running ? 1.9 : 1);
      f.vx = mx * sp; f.vy = my * sp * 0.6;
      f.state = running ? 'run' : (mx || my) ? 'walk' : 'idle';
      if (inp.jump) { f.state = 'jump'; f.vz = 4.6; f.runT = 0; }
      else if (inp.attack) {
        if (running) startAttack(f, 'dash');
        else {
          const n = f.comboT > 0 ? f.combo : 0;
          startAttack(f, n === 1 ? 'a2' : n === 2 ? 'a3' : 'a1');
          f.combo = (n + 1) % 3;
        }
      }
    }
  } else if (f.state === 'jump' && inp.attack && f.atk === null) startAttack(f, 'air');

  // physics
  f.x += f.vx; f.y += f.vy;
  if (f.z > 0 || f.vz > 0) {
    f.z += f.vz; f.vz -= 0.3;
    if (f.z <= 0) {
      f.z = 0; f.vz = 0;
      if (f.state === 'jump' || (f.state === 'attack' && f.atk === 'air')) { f.state = 'idle'; f.atk = null; f.vx = 0; f.vy = 0; }
      else if (f.state === 'down' && f.launched) { f.t = 0; f.launched = false; }
    }
  }
  if (f.state === 'hurt' || (f.state === 'down' && grounded(f))) f.vx *= 0.85;
  f.x = Math.max(ARENA.l, Math.min(ARENA.r, f.x));
  f.y = Math.max(ARENA.y0, Math.min(ARENA.y1, f.y));
}

function separate(g: Brawl) {
  const list = g.fighters.filter(f => alive(f) && grounded(f) && f.state !== 'down');
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i]!, b = list[j]!;
    const dx = a.x - b.x, dy = a.y - b.y;
    if (Math.abs(dx) < 16 && Math.abs(dy) < 6) {
      const s = dx === 0 ? (a.id < b.id ? -1 : 1) : Math.sign(dx);
      a.x += s * 0.6; b.x -= s * 0.6;
    }
  }
}

/** 冰火合流：赤燼＋寒潮同隊、兩人血量都低、面對面奔跑碰在一起。 */
function checkFusion(g: Brawl) {
  for (const a of g.fighters) {
    if (a.hero !== 'ember' || !alive(a) || a.state !== 'run' || !lowHealth(a)) continue;
    for (const b of g.fighters) {
      if (b.hero !== 'tide' || b.team !== a.team || !alive(b) || b.state !== 'run' || !lowHealth(b)) continue;
      const toward = Math.sign(b.x - a.x) === Math.sign(a.vx) && Math.sign(a.x - b.x) === Math.sign(b.vx);
      if (toward && Math.abs(a.x - b.x) < 24 && Math.abs(a.y - b.y) < 12) {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        g.fusion = { t: 0, x: mx, y: my };
        g.banner = { text: '冰火合流！', t: 130, color: '#ffe9a8' };
        g.freeze = 8;
        for (const f of [a, b]) { f.hp = f.maxHp * 0.5; f.state = 'fused'; f.t = 0; f.vx = 0; f.vy = 0; f.invuln = 90; }
        for (const o of g.fighters) {
          if (o.team === a.team || !alive(o)) continue;
          o.hp = Math.max(0, o.hp - 45); o.state = 'down'; o.launched = true; o.vz = 4; o.vx = Math.sign(o.x - mx) * 2.4; o.t = 0; o.atk = null;
          g.bursts.push({ x: o.x, y: o.y, z: 24, t: 0, kind: o.x < mx ? 'ice' : 'fire' });
        }
        return;
      }
    }
  }
}

function spawn(g: Brawl) {
  if (g.mode !== 'coop' || g.result || g.queue.length === 0) return;
  const onScreen = g.fighters.filter(f => f.team === 1 && alive(f)).length;
  if (--g.spawnT > 0 || onScreen >= 4) return;
  const hero = g.queue.shift()!;
  const side = g.rand() < 0.5;
  g.fighters.push(makeBrawler(g, hero, 1, 0, side ? ARENA.r - 8 : ARENA.l + 8, ARENA.y0 + Math.floor(g.rand() * (ARENA.y1 - ARENA.y0))));
  g.spawnT = 70;
}

export function stepBrawl(g: Brawl, humans: Record<number, Inp>) {
  g.frame++;
  for (const b of g.bursts) b.t++;
  g.bursts = g.bursts.filter(b => b.t < 24);
  if (g.banner && --g.banner.t <= 0) g.banner = null;
  if (g.fusion && ++g.fusion.t > 60) g.fusion = null;
  if (g.result) { g.resultT++; }
  if (g.freeze > 0) { g.freeze--; return; }

  for (const f of g.fighters) {
    const inp = g.result ? NO_INPUT : f.slot > 0 ? humans[f.slot] ?? NO_INPUT : alive(f) && f.state !== 'hurt' && f.state !== 'down' ? cpuInput(g, f) : NO_INPUT;
    tickFighter(g, f, inp);
  }
  separate(g);
  if (!g.result) {
    checkFusion(g);
    spawn(g);
    g.fighters = g.fighters.filter(f => !(f.team === 1 && f.slot === 0 && f.dead && f.gone > 70));
    const left = (team: 0 | 1) => g.fighters.some(f => f.team === team && alive(f));
    if (!left(0) && g.fighters.some(f => f.team === 0)) { g.result = { win: false, team: 1 }; g.resultT = 0; }
    else if (g.mode === 'teams' && !left(1)) { g.result = { win: true, team: 0 }; g.resultT = 0; }
    else if (g.mode === 'coop' && g.queue.length === 0 && !left(1)) {
      if (g.wave >= WAVES.length) { g.result = { win: true, team: 0 }; g.resultT = 0; }
      else nextWave(g);
    }
  }
}
