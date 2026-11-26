// 公會地下城（S190）的物理與判定（純函式）：玩家移動與出招、敵人 AI、投射物、攻擊框、鏡頭。
// 座標：x 往右（像素、無限）、y 是地面深度 0～DEPTH（往下是靠近鏡頭）、z 是離地高度。
import { GHOST_SPEED, type EnemyKind, type Life, type Special, type Spawn, type Variant } from './rules';

export const VIEW_W = 320;
export const VIEW_H = 180;
export const DEPTH = 64;
export const ARENA = VIEW_W * 2; // 每段戰場寬兩個畫面：鏡頭各自跟著自己，隊友可以走出我的畫面（使用者要求）
export const SEG = ARENA + 80; // 每段的間距：第 n 段的戰場從 x = n*SEG 開始
export const WALK = 70; // 每秒像素（橫）；深度方向 0.65 倍
export const GRAVITY = 520;
export const JUMP_V = 160;
export const RUN = 2; // 跑步的速度倍率
export const COMBO_WINDOW = 0.35;
export const ATTACK_SECONDS = 0.28;
export const HIT_AT = 0.1; // 出手後第幾秒判定（只判一次）
export const HURT_SECONDS = 0.3;
export const REACH = 20;
export const Z_REACH = 16;
export const GRAB_REACH = 14;

export type Act = 'idle' | 'walk' | 'atk1' | 'atk2' | 'atk3' | 'jump' | 'jatk' | 'throw' | 'cast' | 'hurt' | 'down' | 'ghost';
export const ACTS: readonly Act[] = ['idle', 'walk', 'atk1', 'atk2', 'atk3', 'jump', 'jatk', 'throw', 'cast', 'hurt', 'down', 'ghost'];
export const DAMAGE: Partial<Record<Act, number>> = { atk1: 10, atk2: 10, atk3: 16, jatk: 14 };
export const KNOCK: Partial<Record<Act, number>> = { atk1: 6, atk2: 6, atk3: 28, jatk: 18 };
export const THROW_DAMAGE = 18;
// 遠程基本攻擊（使用者：只有近戰不夠）：A 丟飛鏢，比近戰弱、有冷卻、子彈無限
export const STAR_DAMAGE = 7;
export const STAR_COOLDOWN = 0.5;

export interface Body { x: number; y: number; z: number; face: 1 | -1 }
/** tap：這格剛按下的左右（1／-1，0 沒按）；run：那一下是連按第二下。按下放開可能落在同一格，所以不能只看 dx。 */
export interface Input { dx: number; dy: number; atk: boolean; jump: boolean; run: boolean; tap: number; shoot: boolean; special: boolean; swap?: boolean }
export type Held = 'crate' | 'rock' | null;
export interface Fighter extends Body {
  vz: number;
  hp: number;
  act: Act;
  actT: number;
  hitDone: boolean;
  combo: number; // 上一招是第幾段
  comboT: number; // 距離上一招結束多久
  run: 0 | 1 | -1; // 跑步中的方向（使用者：連按兩下持續跑，按反方向才停）
  downs: number;
  life: Life;
  downT: number;
  held: Held;
  special: Special | null;
  variant: Variant; // 絕招選哪一招（S 切換；換卷軸也記著）
  shieldT: number;
  shootCd: number;
}

export function makeFighter(x: number, y: number): Fighter {
  return { x, y, z: 0, vz: 0, face: 1, hp: 100, act: 'idle', actT: 0, hitDone: false, combo: 0, comboT: 9, run: 0, downs: 0, life: 'up', downT: 0, held: null, special: null, variant: 0, shieldT: 0, shootCd: 0 };
}

export const attacking = (a: Act) => a === 'atk1' || a === 'atk2' || a === 'atk3' || a === 'jatk' || a === 'throw' || a === 'cast';

/** 這一格發生的事：出手判定（melee）、丟出東西、放絕招。 */
export interface FighterEvents { melee?: Act; thrown?: Exclude<Held, null> | 'star'; cast?: Special; variant?: Variant }

/** 走一格：bounds 是可以走的 x 範圍（鏡頭左右緣）。speed 是升級後的移速倍率。 */
export function stepFighter(f: Fighter, inp: Input, speed: number, dt: number, minX: number, maxX: number): FighterEvents {
  const ev: FighterEvents = {};
  f.comboT += dt;
  f.shieldT = Math.max(0, f.shieldT - dt);
  f.shootCd = Math.max(0, f.shootCd - dt);
  if (f.life === 'down') {
    f.act = 'down';
    f.z = 0;
    return ev;
  }
  const ghost = f.life === 'ghost';
  if (inp.swap && f.special) f.variant = f.variant ? 0 : 1;
  if (f.act === 'hurt') {
    f.actT += dt;
    if (f.actT >= HURT_SECONDS) f.act = 'idle';
  } else if (attacking(f.act)) {
    f.actT += dt;
    if (!f.hitDone && f.actT >= HIT_AT) {
      f.hitDone = true;
      if (f.act === 'throw') ev.thrown = f.held ?? 'star';
      else if (f.act !== 'cast') ev.melee = f.act;
    }
    if (f.actT >= ATTACK_SECONDS) {
      if (f.act === 'throw') f.held = null;
      f.act = f.z > 0 ? 'jump' : 'idle';
      f.comboT = 0;
    }
  }
  const busy = f.act === 'hurt' || (attacking(f.act) && f.act !== 'jatk');
  if (!ghost && !busy) {
    if (inp.special && f.special) {
      ev.cast = f.special;
      ev.variant = f.variant;
      f.special = null;
      start(f, 'cast');
    } else if (inp.atk) {
      if (f.held) start(f, 'throw');
      else if (f.z > 0) { if (f.act !== 'jatk') start(f, 'jatk'); }
      else {
        const next = f.comboT < COMBO_WINDOW ? (f.combo % 3) + 1 : 1;
        f.combo = next;
        start(f, (`atk${next}`) as Act);
      }
    } else if (inp.shoot && (f.held || f.shootCd <= 0)) {
      if (!f.held) f.shootCd = STAR_COOLDOWN;
      start(f, 'throw');
    } else if (inp.jump && f.z === 0) {
      f.vz = JUMP_V;
      f.act = 'jump';
    }
  }
  // 移動：出手中（地面）不能走；跳躍攻擊照樣飄
  const canMove = ghost || !(f.act === 'hurt' || (attacking(f.act) && f.act !== 'jatk'));
  // 跑步：連按兩下開始、按反方向停（那一格不往反方向走）；被打、地面出手也停
  let dx = inp.dx;
  if (!canMove) f.run = 0;
  else if (inp.run && inp.tap) f.run = inp.tap > 0 ? 1 : -1;
  else if (f.run && (inp.tap === -f.run || inp.dx === -f.run)) { f.run = 0; dx = 0; }
  if (f.run) dx = f.run;
  if (canMove) {
    const k = WALK * speed * (ghost ? GHOST_SPEED : 1) * (f.run ? RUN : 1);
    f.x += dx * k * dt;
    f.y += inp.dy * k * 0.65 * dt;
    if (dx) f.face = dx > 0 ? 1 : -1;
  }
  f.x = Math.min(maxX, Math.max(minX, f.x));
  f.y = Math.min(DEPTH, Math.max(0, f.y));
  if (!ghost && (f.z > 0 || f.vz > 0)) {
    f.vz -= GRAVITY * dt;
    f.z = Math.max(0, f.z + f.vz * dt);
    if (f.z === 0) { f.vz = 0; if (f.act === 'jump' || f.act === 'jatk') f.act = 'idle'; }
  }
  if (ghost) f.act = 'ghost';
  else if (f.act === 'idle' || f.act === 'walk') f.act = dx || inp.dy ? 'walk' : 'idle';
  return ev;
}

function start(f: Fighter, a: Act) {
  f.act = a;
  f.actT = 0;
  f.hitDone = false;
}

/** 攻擊範圍：面前 reach、深度 ±8、離地高度差 Z_REACH 內。 */
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export function frontBox(b: Body, reach = REACH, depth = 8): Box {
  const x0 = b.face > 0 ? b.x : b.x - reach;
  return { x0, x1: x0 + reach, y0: b.y - depth, y1: b.y + depth, z0: b.z - Z_REACH, z1: b.z + Z_REACH };
}
export function aroundBox(b: Body, r: number): Box {
  return { x0: b.x - r, x1: b.x + r, y0: b.y - r * 0.4, y1: b.y + r * 0.4, z0: -Infinity, z1: Infinity };
}
/** 衝刺打的那一排：從 x0 到 x1（不分前後）、上下 depth。 */
export const lineBox = (x0: number, x1: number, y: number, depth = 12): Box => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: y - depth, y1: y + depth, z0: -Infinity, z1: Infinity });
export const inBox = (box: Box, b: Pick<Body, 'x' | 'y' | 'z'>) =>
  b.x >= box.x0 && b.x <= box.x1 && b.y >= box.y0 && b.y <= box.y1 && b.z >= box.z0 && b.z <= box.z1;

/** 被打到：扣好的血由呼叫端算（rules.hit）；這裡只做擊退與硬直。 */
export function knock(b: Body & { act?: Act; actT?: number }, fromX: number, k: number) {
  b.x += (b.x >= fromX ? 1 : -1) * k;
  b.face = b.x >= fromX ? -1 : 1;
  if (b.act !== undefined && b.act !== 'down' && b.act !== 'ghost') { b.act = 'hurt'; b.actT = 0; }
}

// ---------------------------------------------------------------- 敵人（主機才跑）

export interface Enemy extends Body {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  cd: number;
  hurtT: number;
  windT: number; // 出手前搖（>0 時站著不動，數到 0 判定）
}
/** left：還能飛多遠（豪火球；到 0 就在原地爆，stepShots 回傳 target null）；area：爆炸半徑。 */
export interface Shot { x: number; y: number; z: number; vx: number; dmg: number; kind: 'rock' | 'crate' | 'star' | 'fireball'; owner: number /*-1 敵人；玩家是連線編號*/; left?: number; area?: number }
export interface Target { id: number; x: number; y: number; z: number; life: Life }
export interface EnemyHit { enemy: number; to: number; dmg: number }

export const ENEMY_REACH = 18;
const COOLDOWN: Record<EnemyKind, number> = { grunt: 1.2, thrower: 2.2, brute: 2, boss: 1.4 };
const WINDUP = 0.35;
const THROW_RANGE = 90;

export function spawnEnemies(spawns: Spawn[], arenaX: number, firstId: number, rand: () => number): Enemy[] {
  return spawns.map((s, i) => {
    const right = s.kind === 'boss' || rand() < 0.7;
    return {
      id: firstId + i, kind: s.kind, hp: s.hp, maxHp: s.hp, dmg: s.dmg, speed: s.speed, cd: 0.8 + rand(), hurtT: 0, windT: 0,
      x: arenaX + (right ? ARENA + 10 + rand() * 60 : -10 - rand() * 40), y: rand() * DEPTH, z: 0, face: right ? -1 : 1,
    };
  });
}

/** 走一格：近戰走向最近站著的人出手，遠程保持距離丟石頭。回傳近戰打到誰；丟出的石頭加進 shots。 */
export function stepEnemies(es: Enemy[], targets: Target[], shots: Shot[], dt: number, minX: number, maxX: number): EnemyHit[] {
  const hits: EnemyHit[] = [];
  const alive = targets.filter((t) => t.life === 'up');
  for (const e of es) {
    if (e.hp <= 0) continue;
    e.cd -= dt;
    if (e.hurtT > 0) { e.hurtT -= dt; continue; }
    let best: Target | null = null;
    let bd = Infinity;
    for (const t of alive) {
      const d = Math.abs(t.x - e.x) + Math.abs(t.y - e.y) * 2;
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) continue;
    e.face = best.x >= e.x ? 1 : -1;
    const dx = best.x - e.x, dy = best.y - e.y;
    if (e.windT > 0) {
      e.windT -= dt;
      if (e.windT <= 0) {
        if (e.kind === 'thrower') shots.push({ x: e.x, y: e.y, z: 10, vx: e.face * 120, dmg: e.dmg, kind: 'rock', owner: -1 });
        else {
          const reach = e.kind === 'boss' ? ENEMY_REACH * 1.8 : ENEMY_REACH;
          for (const t of alive) if (inBox(frontBox(e, reach, 10), t)) hits.push({ enemy: e.id, to: t.id, dmg: e.dmg });
        }
        e.cd = COOLDOWN[e.kind];
      }
      continue;
    }
    const want = e.kind === 'thrower' ? THROW_RANGE : ENEMY_REACH * (e.kind === 'boss' ? 1.4 : 0.8);
    const inLane = Math.abs(dy) < 6;
    if (inLane && Math.abs(dx) <= want + (e.kind === 'thrower' ? 20 : 0) && Math.abs(dx) >= (e.kind === 'thrower' ? 40 : 0)) {
      if (e.cd <= 0) e.windT = WINDUP;
      continue;
    }
    const sx = e.kind === 'thrower' && Math.abs(dx) < 50 ? -Math.sign(dx) : Math.abs(dx) > want ? Math.sign(dx) : 0;
    const charge = e.kind === 'brute' && Math.abs(dx) < 80 ? 1.8 : 1;
    e.x += sx * e.speed * charge * dt;
    e.y += Math.sign(dy) * Math.min(Math.abs(dy), e.speed * 0.6 * dt);
    if (e.x > minX - 40 && e.x < maxX + 80) e.x = Math.min(maxX + 80, Math.max(minX - 40, e.x));
    e.y = Math.min(DEPTH, Math.max(0, e.y));
  }
  return hits;
}

/** 投射物走一格：碰到 hit 的東西就回傳並移掉；飛出畫面也移掉。 */
export function stepShots<T extends { x: number; y: number; z: number }>(shots: Shot[], dt: number, minX: number, maxX: number, others: T[], hit: (s: Shot, o: T) => boolean): { shot: Shot; target: T | null }[] {
  const out: { shot: Shot; target: T | null }[] = [];
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]!;
    s.x += s.vx * dt;
    if (s.left !== undefined) s.left -= Math.abs(s.vx * dt);
    const t = others.find((o) => hit(s, o) && Math.abs(o.x - s.x) < 10 && Math.abs(o.y - s.y) < 8 && Math.abs(o.z + 8 - s.z) < 16);
    const spent = s.left !== undefined && (s.left <= 0 || s.x < minX || s.x > maxX); // 飛到最遠（或撞牆）
    if (t || spent) out.push({ shot: s, target: t ?? null });
    if (t || spent || s.x < minX - 30 || s.x > maxX + 30) shots.splice(i, 1);
  }
  return out;
}

/** 我的鏡頭：跟著自己，夾在能走的範圍 lo～hi 裡。 */
export function viewX(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi - VIEW_W, x - VIEW_W / 2));
}
