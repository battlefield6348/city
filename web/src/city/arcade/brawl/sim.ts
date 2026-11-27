import { heroes, baseRoster, type HeroId } from './heroes';
import { lowHealthRatio } from './secrets';
import { SKILLS, THROW, STICK_BONUS, type Element, type ItemKind, type ProjKind, type Skill } from './skills';
import { rng } from '../input';
import { voice, type SfxName, type VoiceLine } from '../sounds';
import type { FxEvent } from '../fx';

export const ARENA = { l: 16, r: 464, y0: 236, y1: 334 };
export const AWAKE_FRAMES = 600;
/** 收招前這麼多格內按的攻擊鍵不會被吃掉（約 0.1 秒）。 */
export const INPUT_BUFFER = 6;
/** coop 合作闖關、teams 隊伍對戰 4v4、ffa 自由混戰（8 人各自一隊）、solo 單人挑戰（輪流 1v1）、practice 練習（木樁不還手、不會結束）。 */
export type Mode = 'coop' | 'teams' | 'ffa' | 'solo' | 'practice';
/** 隊伍編號：0、1 是藍紅隊；自由混戰時每人一隊（0～7）。 */
export type Team = number;
/** 同場最多幾人（玩家、隊友、敵人合計）。 */
export const MAX_ON_FIELD = 8;
/** 難度：電腦的出手間隔倍率（簡單、普通、困難），只套在跟玩家不同隊的電腦。 */
export type Level = 0 | 1 | 2;
export const LEVEL_PACE = [1.7, 1, 0.6] as const;
export const MP_MAX = 100;
const MP_REGEN = 0.07;
/** 元素融合者能撐多久（60 Hz 格數，約 20 秒），時間到或被打倒就拆回赤燼與寒潮。 */
export const FUSE_FRAMES = 1200;
export type BState = 'idle' | 'walk' | 'run' | 'attack' | 'jump' | 'guard' | 'hurt' | 'down' | 'fused' | 'frozen' | 'use' | 'dizzy' | 'grab' | 'grabbed';
/** 小朋友齊打交式指令：依序按 防、方向（> 前、^ 上、v 下）、攻擊或跳。 */
export type Cmd = 'D>A' | 'D^A' | 'DvA' | 'D>J' | 'D^J' | 'DvJ';
/** 連按兩下方向的間隔、指令三鍵之間的間隔（格）。 */
export const TAP_GAP = 14, SEQ_GAP = 24;
/** 浮空值：累積到 DIZZY_AT 暈眩、超過 FALL_AT 倒地；每格慢慢降。 */
export const DIZZY_AT = 55, FALL_AT = 60;
const FALL_DECAY = 0.25, DIZZY_FRAMES = 56, GUARD_FRAMES = 14, GRAB_FRAMES = 100, GRAB_PUNCHES = 5;
export type MeleeKey = 'a1' | 'a2' | 'a3' | 'dash' | 'air';
/** 'skill' 表示正在施放 `Brawler.skill`（技能資料在 skills.ts）。 */
export type AttackKey = MeleeKey | 'skill';

/** `reach` 是加在英雄自己 `heroes[].reach` 上的增減。 */
export interface AttackData { mult: number; reach: number; start: number; active: number; recover: number; down?: boolean; adv?: number; /** 打中加多少浮空值（沒寫：down 是 70，否則 40） */ fall?: number }
export const ATTACKS: Record<MeleeKey, AttackData> = {
  a1: { mult: 1, reach: 0, start: 4, active: 3, recover: 10, fall: 20 },
  a2: { mult: 1, reach: 0, start: 4, active: 3, recover: 10, fall: 20 },
  /** 重拳：對方暈眩時普通攻擊自動變成這招，把人打飛。 */
  a3: { mult: 1.7, reach: 6, start: 6, active: 3, recover: 18, down: true },
  dash: { mult: 1.8, reach: 6, start: 2, active: 14, recover: 20, down: true, adv: 2.6 },
  air: { mult: 1.3, reach: -4, start: 2, active: 18, recover: 0, fall: 60 },
};

/** 每格的按鍵狀態。`cmd`、`run` 只給電腦與測試直接下指令用；玩家的指令與跑步由按鍵順序判斷。 */
export interface Inp { dx: number; dy: number; attack: boolean; jump: boolean; guard: boolean; cmd?: Cmd; run?: boolean }
export const NO_INPUT: Inp = { dx: 0, dy: 0, attack: false, jump: false, guard: false };

export interface Brawler {
  id: number; hero: HeroId; team: Team; slot: number; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  face: 1 | -1; hp: number; maxHp: number; state: BState; t: number; atk: AttackKey | null; hitDone: boolean;
  combo: number; comboT: number; buf: boolean; runDir: number; awake: number; slow: number; flash: number; invuln: number;
  dead: boolean; gone: number; launched: boolean; inp: Inp;
  ai: { t: number; cool: number; guard: number };
  /** 輸入緩衝：收招時按的攻擊鍵先記著（剩餘格數），一能動就出。 */
  pend: number;
  /** 技力（技能消耗，慢慢回復，打中敵人會多回一點）。 */
  mp: number;
  /** 手上拿著的道具（木棍、石頭）。 */
  held: Item | null;
  skill: Skill | null;
  /** 被凍住的剩餘格數。 */
  frozen: number;
  /** 冰火合流期間，赤燼與寒潮本人暫時收進融合者裡（不出現、不受攻擊）。 */
  merged: boolean;
  /** 融合者專用：剩餘格數與被收在裡面的兩個人。 */
  fuse: number;
  parts: [Brawler, Brawler] | null;
  /** 浮空值、上一次方向鍵（連按兩下起跑）、指令進行中（按下防的那格與已輸入的方向）。 */
  fall: number; tap: { dir: number; t: number }; seq: { t: number; dir: '>' | '^' | 'v' | null; face: number } | null;
  /** 抓人：抓住的對象 id、已經打了幾拳；被摔出去的人記著是誰摔的（飛行途中會撞到別人）。 */
  hold: number | null; grabHits: number; thrownBy: number | null; thrownHit: number[];
}
export interface Item { id: number; kind: ItemKind; x: number; y: number; z: number; vz: number; owner: number | null; dur: number }
export interface Proj { id: number; owner: number; team: Team; kind: ProjKind; x: number; y: number; z: number; vx: number; dmg: number; life: number; down: boolean; element: Element; pierce: boolean; hit: number[] }
export interface Zone { id: number; owner: number; team: Team; x: number; y: number; t: number; delay: number; dmg: number; radius: number; kind: 'pillar' }
export interface Burst { x: number; y: number; z: number; t: number; kind: 'hit' | 'guard' | 'fire' | 'ice' }
export interface Banner { text: string; t: number; color: string }
export interface Brawl {
  mode: Mode; level: Level; fighters: Brawler[]; bursts: Burst[]; banner: Banner | null;
  wave: number; waves: HeroId[][]; queue: HeroId[]; spawnT: number; frame: number; freeze: number;
  fusion: { t: number; x: number; y: number } | null; result: null | { win: boolean; team: Team }; resultT: number;
  rand: () => number; nextId: number;
  /** 這一格發生的音效，畫面層播完就清空（模擬器不碰音訊）。 */
  events: SfxName[];
  /** 這一格要播的 PVFX 特效與畫面震動剩餘格數。 */
  fx: FxEvent[]; shake: number;
  items: Item[]; projs: Proj[]; zones: Zone[]; itemT: number;
}
export interface Pick { slot: number; hero: HeroId; team: Team }
/** 選角畫面決定好的電腦名單（有給就不自動補位）與難度。 */
export interface Setup { coms?: Pick[]; level?: Level }

/** 這一隊站畫面左邊（0）還是右邊（1）：依隊伍出場順序輪流排。 */
export function sideOf(g: Brawl, team: Team): 0 | 1 {
  const order = [...new Set(g.fighters.map(f => f.team))];
  return (order.indexOf(team) % 2) as 0 | 1;
}

const WAVES: HeroId[][] = [
  ['thug', 'thug', 'thug'],
  ['thug', 'thug', 'thug', 'thug', 'brute'],
  ['thug', 'thug', 'brute', 'brute', 'thug', 'brute'],
];

export function makeBrawler(g: Brawl, hero: HeroId, team: Team, slot: number, x: number, y: number): Brawler {
  const h = heroes[hero];
  return {
    id: g.nextId++, hero, team, slot, x, y, z: 0, vx: 0, vy: 0, vz: 0, face: team === 0 ? 1 : -1, hp: h.hp, maxHp: h.hp,
    state: 'idle', t: 0, atk: null, hitDone: false, combo: 0, comboT: 0, buf: false, runDir: 0, awake: 0, slow: 0, flash: 0, invuln: 0,
    dead: false, gone: 0, launched: false, inp: NO_INPUT, ai: { t: 0, cool: 30, guard: 0 }, pend: 0,
    mp: MP_MAX / 2, held: null, skill: null, frozen: 0, merged: false, fuse: 0, parts: null,
    fall: 0, tap: { dir: 0, t: -99 }, seq: null, hold: null, grabHits: 0, thrownBy: null, thrownHit: [],
  };
}

/** 電腦補位：先補冰火搭檔，其次挑隊上還沒有的角色，都有了才重複。 */
function cpuPick(g: Brawl, taken: HeroId[]): HeroId {
  const partner = taken.includes('ember') ? 'tide' : taken.includes('tide') ? 'ember' : null;
  if (partner && !taken.includes(partner)) return partner;
  const fresh = baseRoster.filter(h => !taken.includes(h));
  const pool = fresh.length ? fresh : baseRoster;
  return pool[Math.floor(g.rand() * pool.length)]!;
}

/** Humans in `picks`; CPU fills the field per mode: coop 2 heroes, teams `teamSize` a side (the cabinet uses 4), ffa 8 singles, solo/practice only the humans. */
export function createBrawl(mode: Mode, picks: Pick[], seed = 11, teamSize = 2, setup: Setup = {}): Brawl {
  const g: Brawl = {
    mode, level: setup.level ?? 1, fighters: [], bursts: [], banner: null, wave: 0, waves: [], queue: [], spawnT: 0, frame: 0, freeze: 0,
    fusion: null, result: null, resultT: 0, rand: rng(seed), nextId: 1, events: [], fx: [], shake: 0,
    items: [], projs: [], zones: [], itemT: 150,
  };
  const rowY = (i: number, n: number) => ARENA.y0 + 10 + (i + 0.5) * (ARENA.y1 - ARENA.y0 - 20) / n;
  const fixed = setup.coms ? [...picks, ...setup.coms].slice(0, MAX_ON_FIELD) : null;
  if (mode === 'ffa') {
    const list = (fixed ?? picks).map((p, i) => ({ ...p, team: i }));
    if (!fixed) while (list.length < MAX_ON_FIELD) list.push({ slot: 0, hero: cpuPick(g, list.map(p => p.hero)), team: list.length });
    list.forEach((p, i) => {
      const left = i % 2 === 0;
      g.fighters.push(makeBrawler(g, p.hero, p.team, p.slot, left ? 60 + (i >> 1) * 36 : 420 - (i >> 1) * 36, rowY(i >> 1, 4)));
    });
  } else {
    const together = mode !== 'teams';
    const sides: [Pick[], Pick[]] = [[], []];
    if (fixed) {
      const order = [...new Set(fixed.map(p => p.team))];
      for (const p of fixed) sides[together ? 0 : (order.indexOf(p.team) % 2) as 0 | 1].push(together ? { ...p, team: 0 } : p);
    } else {
      for (const p of picks) sides[together ? 0 : p.team === 1 ? 1 : 0].push({ ...p, team: together ? 0 : p.team === 1 ? 1 : 0 });
      const n = mode === 'teams' ? Math.min(teamSize, MAX_ON_FIELD / 2) : mode === 'coop' ? 2 : 1;
      for (const side of [0, 1] as const) {
        if (mode === 'teams' || side === 0) while (sides[side].length < n) sides[side].push({ slot: 0, hero: cpuPick(g, sides[side].map(p => p.hero)), team: side });
      }
    }
    for (const side of [0, 1] as const) {
      const list = sides[side], x = side === 0 ? 70 : 410;
      list.forEach((p, i) => {
        const f = makeBrawler(g, p.hero, p.team, p.slot, x - (side === 0 ? 1 : -1) * (i % 2) * 24, list.length <= 2 ? 262 + i * 40 : rowY(i, list.length));
        f.face = side === 0 ? 1 : -1;
        g.fighters.push(f);
      });
    }
  }
  if (mode === 'practice') {
    g.fighters.push(makeBrawler(g, 'thug', 1, 0, 300, 285));
    g.banner = { text: '練習', t: 90, color: '#9fe8ff' };
  } else if (mode === 'coop' || mode === 'solo') {
    const own = picks.map(p => p.hero);
    g.waves = mode === 'coop' ? WAVES : [...baseRoster.filter(h => !own.includes(h)), 'brute' as HeroId].map(h => [h]);
    nextWave(g);
  } else g.events.push('an-ready', 'an-fight');
  return g;
}

function nextWave(g: Brawl) {
  g.wave++;
  if (g.mode === 'solo' && g.wave > 1) for (const f of g.fighters) if (f.team === 0 && alive(f)) f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.4));
  g.queue = [...g.waves[g.wave - 1]!];
  g.spawnT = 90;
  g.banner = { text: (g.mode === 'solo' ? 'ROUND ' : 'WAVE ') + g.wave, t: 110, color: '#ffcf72' };
  g.events.push('round-start', g.wave >= g.waves.length ? 'an-final' : `an-round-${Math.min(5, g.wave)}` as SfxName, 'an-fight');
}

/** 這一招打得到多遠（兩人中心點的水平距離）。拿著木棍會再長一截。 */
export const reachOf = (f: Brawler, key: AttackKey) =>
  heroes[f.hero].reach + (key === 'skill' ? f.skill?.reach ?? 0 : ATTACKS[key].reach + (f.held?.kind === 'stick' ? STICK_BONUS.reach : 0));
/** 目前這一招的判定資料（普通攻擊或正在施放的技能）。 */
export const dataOf = (f: Brawler): AttackData => (f.atk === 'skill' && f.skill ? f.skill : ATTACKS[(f.atk ?? 'a1') as MeleeKey]);
/** 上下（景深）站位差在這個範圍內才算打得到；比腳下陰影的橢圓略寬，看起來站在同一排就打得到。 */
export const DEPTH_HIT = 14;
const alive = (f: Brawler) => !f.dead && f.hp > 0 && !f.merged;
const lowHealth = (f: Brawler) => f.hp / f.maxHp < lowHealthRatio;
const grounded = (f: Brawler) => f.z <= 0;
const free = (f: Brawler) => grounded(f) && (f.state === 'idle' || f.state === 'walk' || f.state === 'run');
const speedOf = (f: Brawler) => heroes[f.hero].speed * (f.awake > 0 ? 1.25 : 1) * (f.slow > 0 ? 0.6 : 1);
const powerOf = (f: Brawler) => heroes[f.hero].power * (f.awake > 0 ? 1.8 : 1);
const elementOf = (f: Brawler): Element => (f.hero === 'ember' || f.hero === 'fusion' ? 'fire' : f.hero === 'tide' ? 'ice' : 'hit');
const clampX = (x: number) => Math.max(ARENA.l, Math.min(ARENA.r, x));
const byId = (g: Brawl, id: number) => g.fighters.find(f => f.id === id) ?? null;

/** 喊聲：小兵只在挨打時出聲，不然八個人一起叫會很吵。 */
const say = (g: Brawl, f: Brawler, line: VoiceLine) => g.events.push(voice(heroes[f.hero].voice, line));

function startAttack(g: Brawl, f: Brawler, key: MeleeKey) {
  g.events.push(key === 'a1' || key === 'a2' ? 'swing' : 'swing-heavy');
  if (key !== 'a1' && key !== 'a2' && !heroes[f.hero].foe) say(g, f, 'attack');
  f.state = 'attack'; f.atk = key; f.skill = null; f.t = 0; f.hitDone = false; f.buf = false;
  if (key === 'dash') { f.vx = f.face * 2.6 * speedOf(f) / 1.2; g.fx.push({ name: 'smoke-dash-dust', x: f.x - f.face * 12, y: f.y, z: 0, scale: 0.9, flip: f.face < 0 }); }
}

/** 開始施放技能（花技力；THROW 不花）。真正的效果在 `cast`，等招式的「出招格」才發生。 */
function startSkill(g: Brawl, f: Brawler, sk: Skill) {
  f.mp -= sk.cost;
  say(g, f, sk.element === 'fire' ? 'fire' : sk.element === 'ice' ? 'ice' : 'attack');
  f.state = 'attack'; f.atk = 'skill'; f.skill = sk; f.t = 0; f.hitDone = false; f.buf = false; f.pend = 0; f.vy = 0; f.runDir = 0;
  f.vx = sk.adv ? f.face * sk.adv * speedOf(f) / 1.2 : 0;
  if (sk.kind === 'melee' && sk.adv) g.fx.push({ name: 'smoke-dash-dust', x: f.x - f.face * 12, y: f.y, z: 0, scale: 0.9, flip: f.face < 0 });
}

function removeItem(g: Brawl, it: Item) { g.items = g.items.filter(i => i !== it); }
function dropHeld(g: Brawl, f: Brawler) {
  const it = f.held;
  if (!it) return;
  it.owner = null; it.x = f.x; it.y = f.y; it.z = f.z + 10; it.vz = 2;
  f.held = null;
}

interface Hit { dmg: number; down: boolean; element: Element; from: Brawler | null; dir: 1 | -1; freeze?: number; fall?: number }

/** 放開抓住的人（抓人的被打、時間到都會放開）；`drop` 表示被抓的人摔倒在地。 */
function release(g: Brawl, f: Brawler, drop: boolean) {
  const o = f.hold === null ? null : byId(g, f.hold);
  f.hold = null; f.grabHits = 0;
  if (f.state === 'grab') f.state = 'idle';
  if (o && o.state === 'grabbed') {
    if (drop) { o.state = 'down'; o.launched = true; o.vz = 2; o.vx = f.face * 1.2; o.t = 0; o.fall = 0; }
    else { o.state = 'idle'; o.invuln = 20; }
  }
}

/** 所有傷害的出口：近戰、飛行道具、冰柱、新星都走這裡。回傳 false 表示被擋下。 */
function dealHit(g: Brawl, t: Brawler, h: Hit): boolean {
  if (t.state === 'grab') release(g, t, false);
  const guarding = t.state === 'guard' && t.face === -h.dir;
  g.freeze = Math.max(g.freeze, guarding ? 1 : 3);
  if (guarding) {
    t.hp = Math.max(1, t.hp - h.dmg * (h.down ? 0.3 : 0.1));
    t.vx = h.dir * 1.2;
    g.bursts.push({ x: t.x, y: t.y, z: t.z + 22, t: 0, kind: 'guard' });
    g.events.push('guard');
    return false;
  }
  t.hp = Math.max(0, t.hp - h.dmg);
  t.flash = 5; t.atk = null; t.skill = null; t.buf = false;
  dropHeld(g, t);
  g.bursts.push({ x: t.x, y: t.y, z: t.z + 22, t: 0, kind: h.element });
  if (h.down) { g.fx.push({ name: 'impacts-crit-hit', x: t.x, y: t.y, z: t.z + 24, scale: 0.85 }); g.shake = Math.max(g.shake, 5); }
  g.events.push(t.hp <= 0 ? 'ko' : h.element === 'fire' ? 'fire-hit' : h.element === 'ice' ? 'ice-hit' : h.down ? 'hit-heavy' : 'hit');
  if (t.hp <= 0) say(g, t, 'ko');
  else if (h.down) say(g, t, 'hurt');
  if (h.element === 'ice') t.slow = 120;
  if (h.from) h.from.mp = Math.min(MP_MAX, h.from.mp + 2);
  if (h.freeze && t.hp > 0 && grounded(t)) {
    t.state = 'frozen'; t.frozen = h.freeze; t.t = 0; t.vx = 0; t.vy = 0;
    return true;
  }
  // 小朋友齊打交的浮空值：普通拳三下暈眩、再一下（或重招一下）就倒
  t.fall += h.fall ?? (h.down ? 70 : 40);
  if (t.fall > FALL_AT || t.hp <= 0 || !grounded(t)) {
    t.state = 'down'; t.launched = true; t.vz = 3.2; t.vx = h.dir * 2.2; t.t = 0; t.fall = 0;
  } else if (t.fall >= DIZZY_AT) {
    t.state = 'dizzy'; t.t = 0; t.vx = h.dir * 0.8;
  } else {
    t.state = 'hurt'; t.t = 0; t.vx = h.dir * 1.4;
  }
  return true;
}

/** 近戰／技能近戰打中：木棍加成、棍子磨損都在這裡算。 */
function attackHit(g: Brawl, a: Brawler, t: Brawler, data: AttackData) {
  const sk = a.atk === 'skill' ? a.skill : null;
  const armed = !sk && a.held?.kind === 'stick';
  dealHit(g, t, {
    dmg: powerOf(a) * data.mult * (armed ? STICK_BONUS.mult : 1),
    down: !!data.down, fall: armed && !data.down ? 40 : data.fall,
    element: sk ? sk.element : elementOf(a),
    from: a,
    dir: sk?.both ? ((Math.sign(t.x - a.x) || a.face) as 1 | -1) : a.face,
  });
  if (armed && a.held) {
    if (--a.held.dur <= 0) {
      removeItem(g, a.held); a.held = null;
      g.fx.push({ name: 'impacts-hit-spark', x: a.x + a.face * 30, y: a.y, z: 30, scale: 1.2 });
      g.events.push('hit-heavy');
    }
  }
}

function spawnProj(g: Brawl, f: Brawler, sk: Skill) {
  g.projs.push({
    id: g.nextId++, owner: f.id, team: f.team, kind: sk.proj!, x: f.x + f.face * 20, y: f.y, z: f.z + 34, vx: f.face * (sk.speed ?? 4),
    dmg: powerOf(f) * sk.mult, life: sk.life ?? 60, down: !!sk.down, element: sk.element, pierce: !!sk.pierce, hit: [],
  });
}

const enemiesOf = (g: Brawl, f: Brawler) => g.fighters.filter(o => o.team !== f.team && alive(o) && o.state !== 'down' && o.invuln <= 0);

/** 技能的「出招格」：發射、冰柱、新星、瞬步、起跳都在這一格發生。 */
function cast(g: Brawl, f: Brawler, sk: Skill) {
  switch (sk.kind) {
    case 'proj':
      spawnProj(g, f, sk);
      g.events.push(sk.element === 'fire' ? 'fireball' : sk.proj === 'slash' ? 'slash' : 'launch');
      if (sk.element === 'fire') g.fx.push({ name: 'fire-fire-cast', x: f.x + f.face * 18, y: f.y, z: 34, scale: 1 });
      break;
    case 'throw': {
      const it = f.held;
      if (it?.kind !== 'rock') break;
      removeItem(g, it); f.held = null;
      spawnProj(g, f, sk);
      g.events.push('swing');
      break;
    }
    case 'zone': {
      const x = clampX(f.x + f.face * (sk.range ?? 70));
      g.zones.push({ id: g.nextId++, owner: f.id, team: f.team, x, y: f.y, t: 0, delay: 14, dmg: powerOf(f) * sk.mult, radius: sk.radius ?? 26, kind: 'pillar' });
      g.fx.push({ name: 'ice-ice-cast', x, y: f.y, z: 4, scale: 1.2 });
      g.events.push('launch');
      break;
    }
    case 'nova': {
      const r = sk.radius ?? 60;
      g.fx.push({ name: sk.element === 'ice' ? 'ice-frost-nova' : 'fire-flame-ring', x: f.x, y: f.y, z: 4, scale: r / 48 });
      g.events.push('ice-hit');
      g.shake = Math.max(g.shake, sk.down ? 8 : 4);
      for (const o of enemiesOf(g, f)) {
        if (Math.abs(o.x - f.x) < r && Math.abs(o.y - f.y) < r * 0.35 + 8 && Math.abs(o.z - f.z) < 30) {
          dealHit(g, o, { dmg: powerOf(f) * sk.mult, down: !!sk.down, element: sk.element, from: f, dir: (Math.sign(o.x - f.x) || f.face) as 1 | -1, freeze: sk.freeze });
        }
      }
      break;
    }
    case 'teleport': {
      let best: Brawler | null = null, bd = Infinity;
      for (const o of enemiesOf(g, f)) { const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * 2; if (d < bd && Math.abs(o.x - f.x) <= sk.aiMax + 60) { bd = d; best = o; } }
      g.fx.push({ name: 'smoke-dash-dust', x: f.x, y: f.y, z: 0, scale: 1 });
      if (best) {
        f.x = clampX(best.x - best.face * 24); f.y = best.y; f.face = best.x >= f.x ? 1 : -1; f.invuln = Math.max(f.invuln, 10);
        g.fx.push({ name: 'smoke-dash-dust', x: f.x, y: f.y, z: 0, scale: 1, flip: f.face < 0 });
      }
      g.events.push('swing-heavy');
      break;
    }
    case 'melee':
      g.events.push('swing-heavy');
      if (sk.hop) { f.vz = sk.hop; g.fx.push({ name: 'melee-uppercut', x: f.x + f.face * 14, y: f.y, z: 16, scale: 1, flip: f.face < 0 }); }
      if (sk.spin) g.fx.push({ name: 'melee-spin-slash', x: f.x, y: f.y, z: 26, scale: 1.1 });
      break;
  }
}

function tickProjs(g: Brawl) {
  for (const p of g.projs) {
    p.x += p.vx; p.life--;
    if (p.x < ARENA.l - 30 || p.x > ARENA.r + 30) p.life = 0;
    if (p.life <= 0) continue;
    for (const o of g.fighters) {
      if (o.team === p.team || !alive(o) || o.state === 'down' || o.invuln > 0 || p.hit.includes(o.id)) continue;
      if (Math.abs(o.x - p.x) < 14 && Math.abs(o.y - p.y) < DEPTH_HIT && Math.abs(o.z + 22 - p.z) < 32) {
        dealHit(g, o, { dmg: p.dmg, down: p.down, element: p.element, from: byId(g, p.owner), dir: p.vx > 0 ? 1 : -1 });
        p.hit.push(o.id);
        if (!p.pierce) { p.life = 0; break; }
      }
    }
  }
  g.projs = g.projs.filter(p => p.life > 0);
}

function tickZones(g: Brawl) {
  for (const z of g.zones) {
    z.t++;
    if (z.t !== z.delay) continue;
    g.fx.push({ name: 'ice-frost-armor', x: z.x, y: z.y, z: 0, scale: 2.4 }, { name: 'ice-frost-nova', x: z.x, y: z.y, z: 2, scale: 0.9 });
    g.events.push('ice-hit');
    g.shake = Math.max(g.shake, 5);
    const owner = byId(g, z.owner);
    for (const o of g.fighters) {
      if (o.team === z.team || !alive(o) || o.state === 'down' || o.invuln > 0) continue;
      if (Math.abs(o.x - z.x) < z.radius && Math.abs(o.y - z.y) < DEPTH_HIT + 4) {
        dealHit(g, o, { dmg: z.dmg, down: true, element: 'ice', from: owner, dir: (Math.sign(o.x - z.x) || 1) as 1 | -1 });
      }
    }
  }
  g.zones = g.zones.filter(z => z.t <= z.delay);
}

const ITEM_WEIGHTS: [ItemKind, number][] = [['stick', 3], ['rock', 3], ['bun', 2], ['tonic', 2]];
function spawnItem(g: Brawl) {
  if (g.items.filter(i => i.owner === null).length >= 3) return;
  let r = g.rand() * ITEM_WEIGHTS.reduce((s, [, w]) => s + w, 0), kind: ItemKind = 'stick';
  for (const [k, w] of ITEM_WEIGHTS) { if ((r -= w) < 0) { kind = k; break; } }
  g.items.push({
    id: g.nextId++, kind, x: ARENA.l + 40 + g.rand() * (ARENA.r - ARENA.l - 80), y: ARENA.y0 + 6 + g.rand() * (ARENA.y1 - ARENA.y0 - 12),
    z: 150, vz: 0, owner: null, dur: kind === 'stick' ? STICK_BONUS.durability : 1,
  });
}

function tickItems(g: Brawl) {
  for (const it of g.items) {
    if (it.owner !== null) continue;
    if (it.z > 0 || it.vz > 0) {
      it.z += it.vz; it.vz -= 0.3;
      if (it.z <= 0) { it.z = 0; it.vz = 0; g.fx.push({ name: 'smoke-landing-dust', x: it.x, y: it.y, z: 0, scale: 0.5 }); }
    }
  }
}

const pickable = (it: Item, f: Brawler) => it.owner === null && it.z < 6 && Math.abs(it.x - f.x) < 24 && Math.abs(it.y - f.y) < 12;
/** 站在道具上按攻擊：能撿就撿（補給當場用掉），回傳是否用掉這次按鍵。 */
function tryPickup(g: Brawl, f: Brawler): boolean {
  if (f.held) return false;
  const it = g.items.find(i => pickable(i, f));
  if (!it) return false;
  f.state = 'use'; f.t = 0; f.vx = 0; f.vy = 0; f.pend = 0;
  if (it.kind === 'stick' || it.kind === 'rock') { it.owner = f.id; f.held = it; g.events.push('menu-move'); return true; }
  if (it.kind === 'bun') f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.35);
  else f.mp = Math.min(MP_MAX, f.mp + 60);
  removeItem(g, it);
  g.fx.push({ name: 'status-power-up-aura', x: f.x, y: f.y, z: 0, scale: 0.8 });
  g.events.push('menu-accept');
  return true;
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

function wantedItem(g: Brawl, f: Brawler): Item | null {
  let best: Item | null = null, bd = 110;
  for (const it of g.items) {
    if (it.owner !== null || it.z > 6) continue;
    if (it.kind === 'bun' && f.hp > f.maxHp * 0.75) continue;
    if (it.kind === 'tonic' && (f.mp > 50 || !SKILLS[f.hero])) continue;
    const d = Math.abs(it.x - f.x) + Math.abs(it.y - f.y);
    if (d < bd) { bd = d; best = it; }
  }
  return best;
}

function cpuInput(g: Brawl, f: Brawler): Inp {
  if (g.mode === 'practice') return NO_INPUT;
  const ai = f.ai;
  const tgt = target(g, f);
  if (!tgt) return NO_INPUT;
  const inp: Inp = { dx: 0, dy: 0, attack: false, jump: false, guard: false };
  const ally = f.team === 0;
  const pace = g.fighters.some(h => h.slot > 0 && h.team === f.team) ? 1 : LEVEL_PACE[g.level];
  if (ai.guard > 0) { ai.guard--; inp.guard = true; return inp; }
  const dx = tgt.x - f.x, dy = tgt.y - f.y;
  const reach = reachOf(f, 'a1');
  const standoff = reach - 9;
  const rowGap = Math.abs(dy);
  if (rowGap > 6) inp.dy = Math.sign(dy);
  if (Math.abs(dx) > standoff) { inp.dx = Math.sign(dx); inp.run = Math.abs(dx) > 170 && rowGap <= 30; }
  else if (Math.abs(dx) < 15) inp.dx = -Math.sign(dx || 1);
  const near = Math.abs(dx) <= reach && rowGap <= 8;
  if (ai.cool > 0) ai.cool--;
  const dist = Math.abs(dx);
  const sks = SKILLS[f.hero];
  // 技能：輸出 防→前→攻（A）或 防→↓→攻（B）指令，距離對了才放
  if (sks && rowGap <= 8 && ai.cool <= 0 && g.rand() < 0.06) {
    for (const s of [sks.b, sks.a]) {
      if (f.mp >= s.cost && dist >= s.aiMin && dist <= s.aiMax) {
        f.face = dx >= 0 ? 1 : -1;
        ai.cool = Math.round(((ally ? 24 : 50) + Math.floor(g.rand() * 30)) * pace);
        return { ...NO_INPUT, cmd: s === sks.b ? 'D^A' : 'D>A' };
      }
    }
  }
  if (f.held?.kind === 'rock' && dist > 70 && dist < 200 && rowGap <= 8 && ai.cool <= 0) {
    f.face = dx >= 0 ? 1 : -1; ai.cool = 40; inp.attack = true; inp.dx = 0; inp.dy = 0; return inp;
  }
  if (!heroes[f.hero].foe && !f.held && !near) {
    const it = wantedItem(g, f);
    if (it) {
      inp.dx = Math.abs(it.x - f.x) > 10 ? Math.sign(it.x - f.x) : 0;
      inp.dy = Math.abs(it.y - f.y) > 4 ? Math.sign(it.y - f.y) : 0;
      if (pickable(it, f)) inp.attack = true;
      return inp;
    }
  }
  if (near) {
    f.face = dx >= 0 ? 1 : -1;
    inp.dx = 0; inp.dy = 0;
    if (tgt.state === 'attack' && g.rand() < (ally ? 0.04 : 0.02) / pace && tgt.atk !== 'a1') { ai.guard = 20; return inp; }
    if (ai.cool <= 0) { inp.attack = true; ai.cool = Math.round((ally ? 12 + Math.floor(g.rand() * 24) : 30 + Math.floor(g.rand() * 50)) * pace); }
  } else if (Math.abs(dx) > 110 && g.rand() < 0.01) inp.jump = true;
  return inp;
}

/** 面前、同一排、正在暈眩的敵人（普通攻擊會變重拳；走過去會抓住）。 */
function dizzyAhead(g: Brawl, f: Brawler, reach: number): Brawler | null {
  for (const o of g.fighters) {
    if (o.team === f.team || o.state !== 'dizzy' || !alive(o)) continue;
    const fwd = (o.x - f.x) * f.face;
    if (fwd > -4 && fwd < reach && Math.abs(o.y - f.y) < 8) return o;
  }
  return null;
}

/** 把這格的按鍵跟上一格比，判斷剛按下的鍵、連按兩下起跑、防→方向→攻擊／跳 指令。 */
function readKeys(g: Brawl, f: Brawler, inp: Inp, was: Inp) {
  const press = (k: 'attack' | 'jump' | 'guard') => inp[k] && !was[k];
  const tapX = inp.dx !== 0 && inp.dx !== was.dx;
  if (press('guard')) f.seq = { t: g.frame, dir: null, face: f.face };
  if (f.seq && g.frame - f.seq.t > SEQ_GAP) f.seq = null;
  if (f.seq) {
    if (tapX) { f.seq.dir = '>'; f.seq.face = inp.dx; f.seq.t = g.frame; }
    else if (inp.dy < 0 && was.dy >= 0) { f.seq.dir = '^'; f.seq.t = g.frame; }
    else if (inp.dy > 0 && was.dy <= 0) { f.seq.dir = 'v'; f.seq.t = g.frame; }
  }
  let cmd: Cmd | null = inp.cmd ?? null;
  if (!cmd && f.seq?.dir && (press('attack') || press('jump'))) {
    cmd = `D${f.seq.dir}${press('attack') ? 'A' : 'J'}` as Cmd;
    if (f.seq.dir === '>') f.face = f.seq.face > 0 ? 1 : -1;
    f.seq = null;
  }
  let run = false;
  if (inp.run && inp.dx !== 0) run = true;
  else if (tapX && !f.seq) {
    run = f.tap.dir === inp.dx && g.frame - f.tap.t <= TAP_GAP;
    f.tap = { dir: inp.dx, t: g.frame };
  }
  return { cmd, run, attack: !cmd && (press('attack') || (f.slot === 0 && inp.attack)), jump: !cmd && press('jump'), guard: press('guard') || (f.slot === 0 && inp.guard) };
}

/** 抓人中：A 連打（最多 GRAB_PUNCHES 下）、方向＋A 摔出去（往後摔，按著前方才往前摔）；時間到自動放開。 */
function tickGrab(g: Brawl, f: Brawler, inp: Inp, attack: boolean) {
  const o = f.hold === null ? null : byId(g, f.hold);
  if (!o || o.state !== 'grabbed' || !alive(f)) { release(g, f, false); return; }
  f.t++; f.vx = 0; f.vy = 0;
  o.x = f.x + f.face * 20; o.y = f.y; o.face = (-f.face) as 1 | -1;
  const cpu = f.slot === 0;
  const wantThrow = cpu ? f.t > 46 : attack && (inp.dx !== 0 || inp.dy !== 0);
  const wantPunch = cpu ? f.t % 12 === 0 : attack && !wantThrow;
  if (wantThrow || (wantPunch && f.grabHits >= GRAB_PUNCHES)) {
    const dir = (cpu || inp.dx * f.face > 0 ? f.face : -f.face) as 1 | -1;
    f.face = dir; f.hold = null; f.grabHits = 0;
    o.state = 'down'; o.launched = true; o.vz = 3.8; o.vx = dir * 4.2; o.t = 0; o.fall = 0; o.x = f.x + dir * 10;
    o.thrownBy = f.id; o.thrownHit = [];
    f.state = 'attack'; f.atk = 'a2'; f.t = 0; f.hitDone = true;
    g.events.push('swing-heavy'); if (!heroes[f.hero].foe) say(g, f, 'attack');
    return;
  }
  if (wantPunch) {
    f.grabHits++;
    o.hp = Math.max(1, o.hp - powerOf(f) * 0.6); o.flash = 4;
    g.bursts.push({ x: o.x, y: o.y, z: 24, t: 0, kind: 'hit' }); g.events.push('hit');
    if (f.hold !== null) f.t = Math.min(f.t, GRAB_FRAMES - 30);
  }
  if (f.t > GRAB_FRAMES) release(g, f, true);
}

/** 被摔出去的人在空中撞到別人：撞到的人也倒；落地自己再吃一次傷害。 */
function tickThrown(g: Brawl, f: Brawler) {
  const by = f.thrownBy === null ? null : byId(g, f.thrownBy);
  for (const o of g.fighters) {
    if (o === f || o === by || !alive(o) || o.state === 'down' || f.thrownHit.includes(o.id) || (by && o.team === by.team)) continue;
    if (Math.abs(o.x - f.x) < 22 && Math.abs(o.y - f.y) < DEPTH_HIT) {
      f.thrownHit.push(o.id);
      dealHit(g, o, { dmg: 8, down: true, element: 'hit', from: by, dir: f.vx > 0 ? 1 : -1 });
    }
  }
}

function tickFighter(g: Brawl, f: Brawler, inp: Inp) {
  const was = f.inp;
  f.inp = inp;
  const keys = readKeys(g, f, inp, was);
  if (f.fall > 0 && f.state !== 'hurt' && f.state !== 'dizzy') f.fall = Math.max(0, f.fall - FALL_DECAY);
  if (f.flash > 0) f.flash--;
  if (f.slow > 0) f.slow--;
  if (f.invuln > 0) f.invuln--;
  if (f.fuse > 0) f.fuse--;
  if (alive(f)) f.mp = Math.min(MP_MAX, f.mp + MP_REGEN * (f.awake > 0 ? 2 : 1));
  if (f.awake > 0) {
    f.awake--; f.hp = Math.min(f.maxHp, f.hp + 0.03);
    if (f.awake === 0 && f.hero === 'awake') f.hero = 'cloud';
  }
  if (f.comboT > 0 && --f.comboT === 0) f.combo = 0;
  if (f.pend > 0 && f.state !== 'attack') f.pend--;
  if (f.dead) { f.gone++; return; }

  if (f.state === 'hurt') {
    if (++f.t > 16) { f.state = 'idle'; f.vx = 0; }
  } else if (f.state === 'dizzy') {
    f.vx *= 0.8;
    if (++f.t > DIZZY_FRAMES) { f.state = 'idle'; f.vx = 0; f.fall = Math.min(f.fall, DIZZY_AT - 25); }
  } else if (f.state === 'grabbed') {
    f.vx = 0; f.vy = 0;
    if (++f.t > GRAB_FRAMES + 20) { f.state = 'idle'; f.fall = 0; }
  } else if (f.state === 'grab') {
    tickGrab(g, f, inp, keys.attack);
  } else if (f.state === 'frozen') {
    f.vx = 0; f.vy = 0;
    if (--f.frozen <= 0) { f.state = 'idle'; f.invuln = 20; }
  } else if (f.state === 'use') {
    f.vx = 0; f.vy = 0;
    if (++f.t > 14) f.state = 'idle';
  } else if (f.state === 'down') {
    f.t++;
    if (grounded(f) && f.t > 4) {
      f.vx *= 0.8;
      if (f.hp <= 0) { f.dead = true; f.vx = 0; g.fx.push({ name: 'impacts-death-poof', x: f.x, y: f.y, z: 14, scale: 1.4 }); return; }
      if (f.t > 56) { f.state = 'idle'; f.invuln = 40; f.vx = 0; f.launched = false; }
    }
  } else if (f.state === 'fused') {
    if (++f.t > 50) { f.state = 'idle'; f.vx = 0; }
  } else if (f.state === 'attack') {
    const data = dataOf(f);
    const sk = f.atk === 'skill' ? f.skill : null;
    f.t++;
    if ((f.atk === 'dash' || sk?.adv) && f.t > data.start + 6) f.vx *= 0.93;
    else if (f.atk !== 'air' && !(sk?.adv)) f.vx *= 0.6;
    if (keys.attack) { f.buf = true; f.pend = INPUT_BUFFER; }
    if (sk && f.t === data.start) cast(g, f, sk);
    if (sk?.multi && f.t > data.start && (f.t - data.start) % sk.multi === 0) f.hitDone = false;
    const active = data.active > 0 && f.t > data.start && f.t <= data.start + data.active;
    if (active && !f.hitDone) {
      let hit = false;
      for (const o of g.fighters) {
        if (o.team === f.team || !alive(o) || o.state === 'down' || o.invuln > 0 || o.state === 'fused') continue;
        const forward = (o.x - f.x) * f.face;
        const reach = reachOf(f, f.atk!);
        const inRange = sk?.both ? Math.abs(forward) < reach : forward > -6 && forward < reach;
        if (inRange && Math.abs(o.y - f.y) < DEPTH_HIT && Math.abs(o.z - f.z) < (sk?.hop ? 44 : 26)) {
          attackHit(g, f, o, data);
          hit = true;
          if (!sk?.both) break;
        }
      }
      if (hit) f.hitDone = true;
    }
    if (f.atk === 'air') { if (f.t > data.start + data.active) f.hitDone = true; }
    else if (f.t >= data.start + data.active + data.recover) {
      const prev = f.atk!;
      const chain = f.buf && (prev === 'a1' || prev === 'a2');
      f.comboT = sk ? 0 : 24; f.state = 'idle'; f.atk = null; f.skill = null;
      if (chain) { f.pend = 0; startAttack(g, f, dizzyAhead(g, f, reachOf(f, 'a3') + 8) ? 'a3' : prev === 'a1' ? 'a2' : 'a1'); f.combo = 0; }
    }
  }

  // 覺醒：雲掌低血量時輸入 防 ↑ 跳（D^J）→ 覺醒戰士（換成另一套技能）
  if (keys.cmd === 'D^J' && f.hero === 'cloud' && (free(f) || f.state === 'guard') && lowHealth(f) && f.awake === 0 && alive(f)) {
    f.awake = AWAKE_FRAMES; f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.2); f.mp = MP_MAX;
    f.hero = 'awake';
    f.state = 'idle'; f.invuln = 30; f.flash = 8;
    g.banner = { text: '雲掌・覺醒', t: 120, color: '#f4efd2' };
    g.events.push('awaken');
    g.fx.push({ name: 'impacts-shockwave-ring', x: f.x, y: f.y, z: 0, scale: 1.6 });
    g.shake = Math.max(g.shake, 8);
    g.bursts.push({ x: f.x, y: f.y, z: 26, t: 0, kind: 'hit' });
    return;
  }

  if (free(f) || (f.state === 'guard' && grounded(f))) {
    const hs = SKILLS[f.hero];
    const skill = hs && keys.cmd ? (keys.cmd === 'D>A' ? hs.a : keys.cmd === 'D^A' || keys.cmd === 'DvA' ? hs.b : null) : null;
    if (f.state === 'guard') f.t++;
    if (skill && f.mp >= skill.cost) { f.runDir = 0; startSkill(g, f, skill); }
    else if (keys.cmd) { /* 指令按完但放不出來（技力不夠或沒有這招）：維持原狀 */ }
    else if (keys.guard && f.state !== 'guard') { f.state = 'guard'; f.t = 0; f.vx = 0; f.vy = 0; f.runDir = 0; }
    else if (f.state === 'guard' && (inp.guard || f.t < GUARD_FRAMES)) { f.vx = 0; f.vy = 0; }
    else {
      if (f.state === 'guard') f.state = 'idle';
      const mx = inp.dx, my = inp.dy;
      if (keys.run) f.runDir = mx;
      else if (f.runDir !== 0 && mx === -f.runDir) f.runDir = 0; // 跑步中按反方向煞車
      const running = f.runDir !== 0;
      if (running) f.face = f.runDir > 0 ? 1 : -1;
      else if (mx !== 0) f.face = mx > 0 ? 1 : -1;
      const sp = speedOf(f);
      f.vx = running ? f.runDir * sp * 1.9 : mx * sp; f.vy = my * sp * (running ? 0.4 : 0.6);
      f.state = running ? 'run' : (mx || my) ? 'walk' : 'idle';
      const attack = keys.attack || (f.pend > 0 && !keys.jump);
      if (attack) f.pend = 0;
      const victim = !running && mx !== 0 && !attack && !keys.jump ? dizzyAhead(g, f, 26) : null;
      if (victim) {
        // 走進暈眩的人 → 抓住
        f.state = 'grab'; f.t = 0; f.hold = victim.id; f.grabHits = 0; f.vx = 0; f.vy = 0;
        victim.state = 'grabbed'; victim.t = 0; victim.vx = 0; victim.atk = null; victim.skill = null;
      } else if (keys.jump) {
        f.state = 'jump'; f.vz = running ? 4.2 : 4.6; g.events.push('jump');
        if (running) f.vx = f.runDir * sp * 2.2; // 跑跳：跳得又低又遠
        f.runDir = 0;
      } else if (attack) {
        if (f.held?.kind === 'rock') startSkill(g, f, THROW);
        else if (tryPickup(g, f)) { /* 撿起來或用掉 */ }
        else if (running) startAttack(g, f, 'dash');
        else if (dizzyAhead(g, f, reachOf(f, 'a3') + 8)) startAttack(g, f, 'a3');
        else {
          const n = f.comboT > 0 ? f.combo : 0;
          startAttack(g, f, n === 1 ? 'a2' : 'a1');
          f.combo = (n + 1) % 2;
        }
        f.runDir = 0;
      }
    }
  } else if (f.state === 'jump' && keys.attack && f.atk === null) startAttack(g, f, 'air');
  if (f.state !== 'run' && f.state !== 'walk' && f.state !== 'idle' && f.state !== 'attack') f.runDir = 0;

  // physics
  f.x += f.vx; f.y += f.vy;
  if (f.z > 0 || f.vz > 0) {
    f.z += f.vz; f.vz -= 0.3;
    if (f.z <= 0) {
      f.z = 0; f.vz = 0;
      g.fx.push({ name: f.launched ? 'impacts-ground-slam' : 'smoke-landing-dust', x: f.x, y: f.y, z: 0, scale: f.launched ? 0.6 : 0.8 });
      if (f.state === 'jump' || (f.state === 'attack' && f.atk === 'air')) { f.state = 'idle'; f.atk = null; f.vx = 0; f.vy = 0; }
      else if (f.state === 'down' && f.launched) {
        f.t = 0; f.launched = false; g.events.push('fall');
        if (f.thrownBy !== null) { f.hp = Math.max(0, f.hp - 12); f.thrownBy = null; g.shake = Math.max(g.shake, 4); }
      }
    }
  }
  if (f.state === 'down' && f.thrownBy !== null && !grounded(f)) tickThrown(g, f);
  if (f.state === 'hurt' || (f.state === 'down' && grounded(f))) f.vx *= 0.85;
  f.x = Math.max(ARENA.l, Math.min(ARENA.r, f.x));
  f.y = Math.max(ARENA.y0, Math.min(ARENA.y1, f.y));
  if (f.held) { f.held.x = f.x; f.held.y = f.y; f.held.z = f.z; }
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

/**
 * 冰火合流：赤燼＋寒潮同隊、兩人血量都低、面對面奔跑碰在一起 →
 * 兩人收進一個新的「元素融合者」（有自己的血量、技能與技力）。
 * 控制權：兩人裡編號較小的玩家操作融合者；兩人都是 CPU 就由 CPU 操作；
 * 另一位玩家等融合結束再拿回自己的角色。血量：融合者血量上限 240，合流當下回到 70%；
 * 時間到（約 20 秒）拆回兩人，各帶融合者剩餘血量比例（至少 30%）；融合者被打倒則兩人以 15% 血量被震出。
 */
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
        g.events.push('fusion');
        g.fx.push({ name: 'impacts-shockwave-ring', x: mx, y: my, z: 0, scale: 3 }, { name: 'fire-flame-ring', x: mx, y: my, z: 6, scale: 1.6 });
        g.shake = 16;
        g.freeze = 8;
        dropHeld(g, a); dropHeld(g, b);
        const ctrl = [a, b].filter(p => p.slot > 0).sort((p, q) => p.slot - q.slot)[0];
        const fz = makeBrawler(g, 'fusion', a.team, ctrl?.slot ?? 0, mx, my);
        fz.hp = fz.maxHp * 0.7; fz.mp = MP_MAX; fz.state = 'fused'; fz.t = 0; fz.invuln = 120; fz.fuse = FUSE_FRAMES; fz.parts = [a, b]; fz.face = a.face;
        for (const p of [a, b]) { p.merged = true; p.state = 'idle'; p.vx = 0; p.vy = 0; p.atk = null; p.skill = null; }
        g.fighters.push(fz);
        for (const o of g.fighters) {
          if (o.team === a.team || !alive(o)) continue;
          o.hp = Math.max(0, o.hp - 45); o.state = 'down'; o.launched = true; o.vz = 4; o.vx = Math.sign(o.x - mx) * 2.4; o.t = 0; o.atk = null; o.skill = null;
          dropHeld(g, o);
          g.bursts.push({ x: o.x, y: o.y, z: 24, t: 0, kind: o.x < mx ? 'ice' : 'fire' });
        }
        return;
      }
    }
  }
}

/** 融合者時間到或被打倒：拆回赤燼與寒潮。 */
function checkUnfuse(g: Brawl) {
  for (const fz of g.fighters) {
    if (!fz.parts || (fz.hp > 0 && fz.fuse > 0)) continue;
    const [a, b] = fz.parts;
    const broken = fz.hp <= 0;
    const ratio = broken ? 0.15 : Math.max(0.3, fz.hp / fz.maxHp);
    a.merged = b.merged = false;
    a.hp = a.maxHp * ratio; b.hp = b.maxHp * ratio;
    a.x = clampX(fz.x - 18); b.x = clampX(fz.x + 18); a.y = b.y = fz.y; a.z = b.z = 0;
    for (const p of [a, b]) {
      p.invuln = 90; p.flash = 6; p.mp = MP_MAX / 2;
      if (broken) { p.state = 'down'; p.launched = true; p.vz = 3; p.vx = (p === a ? -1 : 1) * 2; p.t = 0; } else { p.state = 'idle'; }
    }
    dropHeld(g, fz);
    g.fighters = g.fighters.filter(f => f !== fz);
    g.fx.push({ name: 'impacts-shockwave-ring', x: fz.x, y: fz.y, z: 0, scale: 2 });
    g.events.push('launch');
    g.banner = { text: broken ? '融合被打破！' : '融合解除', t: 90, color: '#d6e6ff' };
    return;
  }
}

function spawn(g: Brawl) {
  if ((g.mode !== 'coop' && g.mode !== 'solo') || g.result || g.queue.length === 0) return;
  const onScreen = g.fighters.filter(f => f.team === 1 && alive(f)).length;
  const room = MAX_ON_FIELD - g.fighters.filter(f => f.team === 0 && !f.dead && !f.merged).length;
  if (--g.spawnT > 0 || onScreen >= Math.min(room, g.mode === 'solo' ? 1 : MAX_ON_FIELD)) return;
  const hero = g.queue.shift()!;
  const side = g.rand() < 0.5;
  g.fighters.push(makeBrawler(g, hero, 1, 0, side ? ARENA.r - 8 : ARENA.l + 8, ARENA.y0 + Math.floor(g.rand() * (ARENA.y1 - ARENA.y0))));
  g.spawnT = 70;
}

export function stepBrawl(g: Brawl, humans: Record<number, Inp>) {
  g.frame++;
  if (g.shake > 0) g.shake--;
  for (const b of g.bursts) b.t++;
  g.bursts = g.bursts.filter(b => b.t < 24);
  if (g.banner && --g.banner.t <= 0) g.banner = null;
  if (g.fusion && ++g.fusion.t > 60) g.fusion = null;
  if (g.result) { g.resultT++; }
  if (g.freeze > 0) { g.freeze--; return; }

  for (const f of g.fighters.slice()) {
    if (f.merged) continue;
    const busy = f.state === 'hurt' || f.state === 'down' || f.state === 'frozen' || f.state === 'dizzy' || f.state === 'grabbed';
    const inp = g.result ? NO_INPUT : f.slot > 0 ? humans[f.slot] ?? NO_INPUT : alive(f) && !busy ? cpuInput(g, f) : NO_INPUT;
    tickFighter(g, f, inp);
  }
  tickProjs(g);
  tickZones(g);
  tickItems(g);
  separate(g);
  if (!g.result) {
    checkFusion(g);
    checkUnfuse(g);
    if (--g.itemT <= 0) { spawnItem(g); g.itemT = 600 + Math.floor(g.rand() * 300); }
    spawn(g);
    if (g.mode === 'practice') { practiceTick(g); return; }
    g.fighters = g.fighters.filter(f => !(f.team === 1 && f.slot === 0 && f.dead && f.gone > 70) && !(g.mode === 'ffa' && f.slot === 0 && f.dead && f.gone > 70));
    const left = (team: Team) => g.fighters.some(f => f.team === team && alive(f));
    const end = (win: boolean, team: Team) => { g.result = { win, team }; g.resultT = 0; g.events.push('an-ko', win ? 'win' : 'lose', win ? 'an-you-win' : 'an-game-over'); };
    const humans = g.fighters.filter(f => f.slot > 0);
    if (g.mode === 'teams' || g.mode === 'ffa') {
      const standing = [...new Set(g.fighters.filter(alive).map(f => f.team))];
      const humanUp = humans.some(alive);
      if (standing.length <= 1) end(humans.length === 0 || humans.some(h => h.team === standing[0]), standing[0] ?? 0);
      else if (g.mode === 'ffa' && humans.length && !humanUp) end(false, standing[0]!);
    } else if (!left(0) && g.fighters.some(f => f.team === 0)) end(false, 1);
    else if (g.queue.length === 0 && !left(1)) {
      if (g.wave >= g.waves.length) end(true, 0);
      else nextWave(g);
    }
  }
}

/** 練習：沒有勝負；木樁倒下後原地站回來，玩家血量技力一直補滿。 */
function practiceTick(g: Brawl) {
  for (const f of g.fighters) {
    if (f.team === 0 && alive(f)) { f.hp = f.maxHp; f.mp = MP_MAX; }
    if (f.team === 1 && f.dead && f.gone > 50) Object.assign(f, makeBrawler(g, f.hero, 1, 0, 300, 285), { id: f.id });
  }
}
