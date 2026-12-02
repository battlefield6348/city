// 公會地下城（S190）的一局：房間、主機（開房的人；離開時連線編號最小的接手）、自己的角色、同步。
// 主機算敵人、投射物、掉落與段數流程，每 100 毫秒廣播 WorldWire；每個人算自己的角色，打中敵人送 hits 給主機、
// 打到隊友送 ff 給對方自己扣（友軍 30%、冒碎嘴）；被敵人打到由主機判定、放在 WorldWire.hit 通知那個人。
import { connectionId, onBrawl, onCity, sendBrawl, sendCity, setBrawlRoom, GUILD_ROOM } from '@/realtime';
import {
  BASE, CHATTER, CHATTER_GAP, DOWN_SECONDS, MAX_PLAYERS, PICK_SECONDS, RESPAWN_HP, REVIVE_HP, REVIVE_SECONDS, SPECIALS,
  VARIANT_SHAPE, applyUpgrade, hit, isBoss, pickChatter, rng, rollDrop, rollUpgrades, specialPower, stageSpawns, wiped, zeroHp,
  type Life, type Special, type Stats, type Upgrade, type Variant,
} from './rules';
import {
  ARENA, DAMAGE, DEPTH, KNOCK, SEG, STAR_DAMAGE, THROW_DAMAGE, VIEW_W, GRAB_REACH, aroundBox, frontBox, inBox, knock, lineBox, makeFighter, viewX,
  spawnEnemies, stepEnemies, stepFighter, stepShots, type Enemy, type Fighter, type Input, type Shot,
} from './sim';
import { ENEMY_KINDS, FOOD, PROP_KINDS, SAY_MAX, packWorld, parseLobby, parseMsg, type Lobby, type Msg, type PlayerWire, type WorldWire } from './wire';

const SEND_EVERY = 0.1;
const LOBBY_EVERY = 1;
const STALE = 5; // 秒：房間清單、主機多久沒消息算不在
const REVIVE_REACH = 22;
const FOOD_HEAL = 0.25;
const FOOD_CHANCE = 0.3;
const BUBBLE_SECONDS = 2.2;
const SAY_SECONDS = 4; // 打字說的話泡泡停久一點
// 暖身區（開房等待時能活動，使用者要求）：所有道具擺好，被拿走、打破就原地補回。[種類, x, y]；卷軸與食物誰都能撿
const WARMUP_PROPS: [number, number, number][] = [[0, 70, 14], [0, 100, 50], [1, 140, 20], [1, 160, 44], [2, 190, 14], [2, 210, 50]];
const WARMUP_DROPS: [number, number, number][] = [...SPECIALS.map((_, i): [number, number, number] => [i, 240 + i * 16, 24]), [FOOD, 260, 48], [FOOD, 290, 48]];
/** 丟出去的東西在線上的編號（PlayerWire.pj 第 4 欄、break 特效的 range）。 */
export const SHOT_KIND = { crate: 1, rock: 2, star: 3, fireball: 4 } as const;

export interface Peer { conn: number; user: number; p: PlayerWire | null; at: number; bubble: { text: string; until: number } | null }
/** 特效：pts 是雷電打到的位置（畫面上的敵人）。 */
/** v：絕招第幾招；衝刺類 x 是起點、range 是衝多遠。num 的 range 是扣多少（負的是補血）。 */
export interface Fx { kind: Special | 'hit' | 'break' | 'num'; x: number; y: number; t: number; face: 1 | -1; range: number; v?: Variant; pts?: [number, number][]; color?: string; h?: number }
const NUM_SECONDS = 0.9;
/** 頭上飄扣血數字（使用者要求）：range 是扣多少，h 是頭頂離地多高。 */
function dmgNum(x: number, y: number, amount: number, color: string, h = 28) {
  if (amount > 0) s.fx.push({ kind: 'num', x, y, t: 0, face: 1, range: Math.round(amount), color, h });
}
// 敵人上一份血量：每份世界跟它比，掉了就冒數字（誰打的都看得到，主機、非主機一樣）
const enemyHp = new Map<number, [hp: number, x: number, y: number, h: number]>();
interface HostState {
  enemies: Enemy[]; shots: Shot[]; props: WorldWire['pr']; drops: WorldWire['d']; nextId: number;
  rand: () => number; kills: Map<number, number>; lastHitter: Map<number, number>; picked: Set<number>; hits: WorldWire['hit'];
}

export const s = {
  screen: 'lobby' as 'lobby' | 'play',
  me: 0, // 自己的連線編號
  myUser: 0,
  room: 0,
  host: 0,
  members: [] as number[],
  open: true,
  joinedAt: 0,
  lobbies: new Map<number, Lobby & { user: number; at: number }>(),
  peers: new Map<number, Peer>(),
  f: makeFighter(40, DEPTH / 2),
  stats: { ...BASE } as Stats,
  avatar: null as string | null,
  world: null as WorldWire | null,
  view: 0, // 我的鏡頭左緣（各自跟著自己）
  hostState: null as HostState | null,
  stage: 0,
  pick: null as Upgrade[] | null,
  pickedStage: 0,
  combo: 0,
  comboT: 0,
  maxCombo: 0,
  reviveT: 0,
  reviveTarget: 0,
  chatterAt: -99,
  bubble: null as { text: string; until: number } | null,
  myShots: [] as Shot[],
  fx: [] as Fx[],
  time: 0,
  over: false,
  reported: false,
  notice: '' as string,
};

// 下一則要送的
let out: Msg = {};
let sendT = 0;
let lobbyT = 0;
let joinT = 0;
let pendingChatter: number | null = null; // 剛被隊友打到抽的碎嘴，下一則 PlayerWire 帶一次
let pendingBoom: [number, number, number] | null = null; // 豪火球爆炸的位置與半徑，下一則帶一次給隊友畫
let pendingCast: number | null = null; // 剛放的絕招（SPECIALS 第幾個），下一則帶一次給隊友畫特效
let hooks: { onOver(stage: number, kills: number, maxCombo: number): void; sfx(name: string): void } = { onOver: () => {}, sfx: () => {} };

export function setHooks(h: typeof hooks) { hooks = h; }

export const isHost = () => s.room !== 0 && s.host === s.me;
export const myKills = () => s.world?.kc.find(([c]) => c === s.me)?.[1] ?? 0;
// 隊友 STALE 秒沒消息（分頁切到背景）當作不在場，不然他最後送的 'up' 會讓這局永遠不結算
export const lives = (): Life[] => s.members.map((c) => {
  if (c === s.me) return s.f.life;
  const p = s.peers.get(c);
  return p && s.time - p.at > STALE ? 'ghost' : p?.p?.l ?? 'up';
});
// 非主機自己撿走、打掉的 id：主機的快照還沒反映前先藏起來，不然下一格又撿一次
const gone = new Set<number>();
/** 這時候能走的範圍：戰鬥、選升級在這段戰場裡；GO 可以一路走到下一段戰場的盡頭。 */
const bounds = (w: WorldWire): [number, number] => [w.cam, w.ph === 'go' ? (w.s + 1) * SEG + ARENA : w.cam + ARENA];

// ---------------------------------------------------------------- 收

let inited = false;
export function init() {
  if (inited) return;
  inited = true;
  onCity((e) => {
    if (e.type === 'reset') { s.lobbies.clear(); return; }
    if (e.type === 'left') { s.lobbies.delete(e.from); return memberLeft(e.from); }
    const l = parseLobby(e.data);
    if (l === undefined) return;
    if (l === null || !l.open) s.lobbies.delete(e.from);
    else s.lobbies.set(e.from, { ...l, user: e.user, at: s.time });
  });
  onBrawl((e) => {
    if (!s.room) return;
    const m = parseMsg(e.data);
    if (!m) return;
    receive(e.from, e.user, m);
  });
}

function peer(conn: number, user: number): Peer {
  let p = s.peers.get(conn);
  if (!p) s.peers.set(conn, (p = { conn, user, p: null, at: s.time, bubble: null }));
  p.at = s.time;
  return p;
}

function receive(from: number, user: number, m: Msg) {
  const p = peer(from, user);
  if (m.room && from !== s.host) {
    // 有別人在當主機：我是主機但名單裡沒有我（分頁在背景太久被換掉）→ 退出；我的主機已經不在他的名單裡 → 跟新主機
    if (isHost() && !m.room.members.includes(s.me)) return leave('你離開太久，這局已經換人主持');
    if (!isHost() && !m.room.members.includes(s.host)) s.host = from;
  }
  if (m.room && from === s.host) {
    s.members = m.room.members;
    s.open = m.room.open;
    const inRoom = s.members.includes(s.me);
    if (!inRoom && s.time - s.joinedAt > 3) return leave('房間已滿或已經開打');
    if (inRoom && !s.open && (s.screen === 'lobby' || s.world?.ph === 'wait')) startPlay();
    else if (inRoom && s.open && s.screen === 'lobby') warmup();
  }
  if (m.p) {
    const sp = m.p.k === undefined ? undefined : SPECIALS[m.p.k % SPECIALS.length];
    const v: Variant = (m.p.k ?? 0) >= SPECIALS.length ? 1 : 0;
    if (sp && VARIANT_SHAPE[sp][v] !== 'ball') { // 隊友放的絕招：照基本範圍畫；衝刺的話他送來的位置已經是停止點（豪火球看 pj 與 bm）
      const r = specialPower(sp, 0, v).range;
      castFx(sp, v, VARIANT_SHAPE[sp][v] === 'dash' ? m.p.x - m.p.f * r : m.p.x, m.p.x, m.p.y, m.p.f, r);
    }
    if (p.p && p.p.l === 'up' && m.p.hp < p.p.hp) dmgNum(m.p.x, m.p.y, p.p.hp - m.p.hp, '#ffb060');
    if (m.p.bm) s.fx.push({ kind: 'fire', v: 1, x: m.p.bm[0], y: m.p.bm[1], t: 0, face: 1, range: m.p.bm[2] }); // 隊友的豪火球爆了
    if (m.p.c !== undefined && m.p.c !== p.p?.c) p.bubble = { text: CHATTER[m.p.c % CHATTER.length]!, until: s.time + BUBBLE_SECONDS };
    p.p = m.p;
  }
  if (m.w && from === s.host && !isHost()) applyWorld(m.w);
  if (m.say) p.bubble = { text: m.say, until: s.time + SAY_SECONDS };
  if (m.ff) for (const [to, dmg] of m.ff) if (to === s.me) hurtMe(dmg, p.p?.x ?? s.f.x, true);
  if (m.rv === s.me && s.f.life === 'down') {
    s.f.life = 'up';
    s.f.act = 'idle'; // 不然救起來還是倒地的動作、躺著移動
    s.f.hp = Math.round(s.stats.maxHp * REVIVE_HP);
    hooks.sfx('magic');
  }
  if (m.lv) return memberLeft(from);
  if (!isHost()) return;
  // 以下是主機收的；只收成員送的（被換掉的舊主機、重連前的舊連線不算）
  const h = s.hostState;
  if (m.j && s.open && !s.members.includes(from) && s.members.length < MAX_PLAYERS) s.members = [...s.members, from];
  if (!h || !s.members.includes(from)) return;
  if (m.hits) for (const [id, dmg, k] of m.hits) damageEnemy(h, id, dmg, k, from);
  if (m.take) h.drops = h.drops.filter((d) => !m.take!.includes(d[0]));
  if (m.grab) h.props = h.props.filter((pr) => !m.grab!.includes(pr[0]));
  for (const id of m.brk ?? []) breakBarrel(h, id);
  if (m.toss) addToss(h, m.toss);
  if (m.pick !== undefined && s.world && m.pick === s.world.s) h.picked.add(from);
}

function memberLeft(conn: number) {
  if (!s.members.includes(conn)) return;
  s.peers.delete(conn);
  s.members = s.members.filter((c) => c !== conn);
  if (conn === s.host) migrate();
}

/** 主機不在了：剩下的人裡連線編號最小的接手，從最後一份世界接著跑。 */
function migrate() {
  s.host = Math.min(...s.members.filter((c) => c !== s.host), s.me);
  if (!s.members.includes(s.me)) s.members = [...s.members, s.me];
  if (isHost() && s.screen === 'play' && s.world && !s.hostState) s.hostState = hostFromWorld(s.world);
  s.notice = isHost() ? '房主離開了，由你接手主持' : '房主離開了，換人主持';
}

function hostFromWorld(w: WorldWire): HostState {
  return {
    enemies: w.e.map(([id, k, x, y, z, hp, maxHp, face]) => {
      const kind = ENEMY_KINDS[k] ?? 'grunt';
      const sp = stageSpawns(w.s, s.members.length, () => 0).find((x) => x.kind === kind);
      return { id, kind, x, y, z, hp, maxHp, face: face >= 0 ? 1 : -1, dmg: sp?.dmg ?? 10, speed: sp?.speed ?? 35, cd: 1, hurtT: 0, windT: 0 };
    }),
    shots: [], // 在飛的石頭沒有速度與傷害資料，換手時直接清掉
    props: w.pr, drops: w.d, nextId: 1 + Math.max(0, ...w.e.map((e) => e[0]), ...w.pr.map((p) => p[0]), ...w.d.map((d) => d[0])),
    rand: rng(w.seed + w.s * 7919), kills: new Map(w.kc), lastHitter: new Map(), picked: new Set(), hits: [],
  };
}

// ---------------------------------------------------------------- 房間

export function lobbyList() {
  for (const [k, l] of s.lobbies) if (s.time - l.at > STALE) s.lobbies.delete(k);
  return [...s.lobbies.values()];
}

export function createRoom(): boolean {
  const me = connectionId();
  if (!me) return false;
  reset(me);
  s.room = me;
  s.host = me;
  s.members = [me];
  s.open = true;
  setBrawlRoom(me);
  warmup();
  return true;
}

export function joinRoom(room: number, host: number): boolean {
  const me = connectionId();
  if (!me) return false;
  reset(me);
  s.room = room;
  s.host = host;
  s.members = [host];
  s.joinedAt = s.time;
  setBrawlRoom(room);
  return true;
}

export function start() {
  if (!isHost() || !s.open) return;
  s.open = false;
  sendCity({ brawlLobby: null }, GUILD_ROOM);
  startPlay();
}

/** 開房等待：進第 0 段的暖身區，可以走動、打木桶、互丟道具；主機負責補道具。 */
function warmup() {
  s.screen = 'play';
  s.f = makeFighter(40 + (s.members.indexOf(s.me) % 4) * 18, 12 + (s.members.indexOf(s.me) % 4) * 14);
  if (!isHost()) return;
  s.hostState = { enemies: [], shots: [], props: [], drops: [], nextId: 1, rand: rng(Date.now() & 0xffffff), kills: new Map(), lastHitter: new Map(), picked: new Set(), hits: [] };
  s.world = { s: 0, ph: 'wait', cam: 0, seed: 0, t: 0, e: [], sh: [], pr: [], d: [], hit: [], kc: [] };
  const h = s.hostState; // 一開房就擺好，之後被拿走才等 REFILL_SECONDS
  for (const [k, x, y] of WARMUP_PROPS) h.props.push([h.nextId++, k, x, y]);
  for (const [k, x, y] of WARMUP_DROPS) h.drops.push([h.nextId++, k, x, y, -1]);
}

const REFILL_SECONDS = 1; // 被拿走、打破後隔多久補（使用者要求）
const emptySince = new Map<string, number>(); // 哪個位置從什麼時候開始空著
/** 暖身區的道具：該在的位置上沒有同種類的，空了 REFILL_SECONDS 秒就補一個（照位置比對，換主機也不會重複補）。 */
function refill(h: HostState) {
  const at = (x: number, y: number, px: number, py: number) => Math.abs(x - px) < 1 && Math.abs(y - py) < 1;
  const due = (key: string, there: boolean) => {
    if (there) { emptySince.delete(key); return false; }
    const since = emptySince.get(key);
    if (since === undefined) { emptySince.set(key, s.time); return false; }
    if (s.time - since < REFILL_SECONDS) return false;
    emptySince.delete(key);
    return true;
  };
  WARMUP_PROPS.forEach(([k, x, y], i) => { if (due(`p${i}`, h.props.some((p) => p[1] === k && at(p[2], p[3], x, y)))) h.props.push([h.nextId++, k, x, y]); });
  WARMUP_DROPS.forEach(([k, x, y], i) => { if (due(`d${i}`, h.drops.some((d) => d[1] === k && at(d[2], d[3], x, y)))) h.drops.push([h.nextId++, k, x, y, -1]); });
}

function startPlay() {
  s.screen = 'play';
  s.f = makeFighter(40 + s.members.indexOf(s.me) * 18 + SEG, 12 + (s.members.indexOf(s.me) % 4) * 14);
  if (isHost()) {
    s.hostState = { enemies: [], shots: [], props: [], drops: [], nextId: 1, rand: rng(Date.now() & 0xffffff), kills: new Map(), lastHitter: new Map(), picked: new Set(), hits: [] };
    s.world = { s: 0, ph: 'go', cam: SEG, seed: Math.floor(s.hostState.rand() * 2 ** 31), t: 0, e: [], sh: [], pr: [], d: [], hit: [], kc: [] };
    nextStage(s.hostState, s.world);
  }
}

export function leave(notice = '') {
  if (s.room) {
    sendBrawl({ lv: 1 });
    if (isHost() && s.open) sendCity({ brawlLobby: null }, GUILD_ROOM);
  }
  setBrawlRoom(0);
  reset(s.me);
  s.notice = notice;
}

function reset(me: number) {
  Object.assign(s, {
    screen: 'lobby', me, room: 0, host: 0, members: [], open: true, world: null, hostState: null, stage: 0, pick: null, pickedStage: 0,
    view: 0, combo: 0, comboT: 0, maxCombo: 0, reviveT: 0, reviveTarget: 0, bubble: null, myShots: [], fx: [], over: false, reported: false, notice: '',
    f: makeFighter(40, DEPTH / 2), stats: { ...BASE },
  });
  s.peers.clear();
  gone.clear();
  enemyHp.clear();
  emptySince.clear();
  out = {};
}

/** 打字說話（Enter）：自己頭上冒泡泡，送給同房的人。 */
export function say(text: string) {
  const t = text.trim().slice(0, SAY_MAX);
  if (!t || !s.room) return;
  s.bubble = { text: t, until: s.time + SAY_SECONDS };
  out.say = t;
}

export function choose(u: Upgrade) {
  if (!s.pick || !s.world) return;
  const was = s.stats.maxHp;
  s.stats = applyUpgrade(s.stats, u, isBoss(s.world.s));
  if (s.f.life === 'up') s.f.hp += s.stats.maxHp - was;
  s.pick = null;
  s.pickedStage = s.world.s;
  out.pick = s.world.s;
  if (isHost()) s.hostState?.picked.add(s.me);
  hooks.sfx('confirm');
}

// ---------------------------------------------------------------- 主機

function nextStage(h: HostState, w: WorldWire) {
  w.s += 1;
  w.ph = 'fight';
  w.cam = w.s * SEG;
  h.picked.clear();
  h.enemies = spawnEnemies(stageSpawns(w.s, s.members.length, h.rand), w.cam, h.nextId, h.rand);
  h.nextId += h.enemies.length;
  h.props = [];
  for (const k of [0, 0, 1, 2]) h.props.push([h.nextId++, k, w.cam + 40 + h.rand() * (ARENA - 80), h.rand() * DEPTH]); // 兩個木桶、一個箱子、一個罐子
  h.drops = h.drops.filter((d) => d[2] >= w.cam);
}

function damageEnemy(h: HostState, id: number, dmg: number, k: number, from: number) {
  const e = h.enemies.find((x) => x.id === id);
  if (!e || e.hp <= 0) return;
  e.hp -= dmg;
  e.windT = 0;
  if (e.kind !== 'boss') { e.x += k; e.hurtT = 0.3; }
  h.lastHitter.set(id, from);
  if (e.hp > 0) return;
  h.kills.set(from, (h.kills.get(from) ?? 0) + 1);
  // 各自掉落：每個還站著的人各擲一次，卷軸只有他撿得到
  for (const c of s.members) {
    const life = c === s.me ? s.f.life : s.peers.get(c)?.p?.l;
    if (life !== 'up') continue;
    const sp = rollDrop(e.kind === 'boss' ? 'boss' : 'minion', h.rand);
    if (sp) h.drops.push([h.nextId++, SPECIALS.indexOf(sp), e.x + (h.rand() - 0.5) * 16, e.y, c]);
  }
}

const TOSS_BACK = 22; // 拋到身後多遠（撿的範圍是 10，不會馬上又撿回來）
/** 拋出的舊卷軸變成誰都能撿的掉落；掉落太多先丟最舊的（暖身區一直換會越堆越多，線上最多 40 個）。 */
function addToss(h: HostState, [k, x, y]: [number, number, number]) {
  if (h.drops.length >= 36) h.drops.shift();
  h.drops.push([h.nextId++, k, x, y, -1]);
}

function breakBarrel(h: HostState, id: number) {
  const b = h.props.find((p) => p[0] === id && p[1] === 0);
  if (!b) return;
  h.props = h.props.filter((p) => p !== b);
  if (s.world?.ph === 'wait') return; // 暖身區不掉東西（道具本來就無限）
  if (h.rand() < FOOD_CHANCE) h.drops.push([h.nextId++, FOOD, b[2], b[3], -1]);
  for (const c of s.members) {
    const sp = rollDrop('barrel', h.rand);
    if (sp) h.drops.push([h.nextId++, SPECIALS.indexOf(sp), b[2] + 6, b[3], c]);
  }
}

function stepHost(dt: number) {
  const h = s.hostState, w = s.world;
  if (!h || !w || w.ph === 'over') return;
  const targets = s.members.map((c) => {
    const p = c === s.me ? { x: s.f.x, y: s.f.y, z: s.f.z, l: s.f.life } : s.peers.get(c)?.p;
    return { id: c, x: p?.x ?? 0, y: p?.y ?? 0, z: p?.z ?? 0, life: (p?.l ?? 'ghost') as Life };
  });
  const [minX, maxX] = bounds(w);
  if (w.ph === 'wait') refill(h);
  else if (w.ph === 'fight') {
    for (const hit of stepEnemies(h.enemies, targets, h.shots, dt, minX, maxX)) {
      const e = h.enemies.find((x) => x.id === hit.enemy);
      h.hits.push([hit.to, hit.dmg, e?.x ?? 0]);
    }
    for (const { shot, target } of stepShots(h.shots, dt, minX, maxX, targets, (_, t) => t.life === 'up')) if (target) h.hits.push([target.id, shot.dmg, shot.x]);
    h.enemies = h.enemies.filter((e) => e.hp > 0);
    if (!h.enemies.length) {
      w.ph = 'pick';
      w.t = PICK_SECONDS;
    }
  } else if (w.ph === 'pick') {
    w.t = Math.max(0, w.t - dt);
    if (w.t === 0 || s.members.every((c) => h.picked.has(c))) w.ph = 'go';
  } else if (w.ph === 'go') {
    const up = targets.filter((t) => t.life !== 'ghost' && t.life !== 'down');
    const next = (w.s + 1) * SEG;
    if (up.length && up.reduce((a, t) => a + t.x, 0) / up.length >= next + 60) nextStage(h, w);
  }
  if (w.ph !== 'pick' && w.ph !== 'wait' && wiped(lives())) w.ph = 'over';
  w.e = h.enemies.map((e) => [e.id, ENEMY_KINDS.indexOf(e.kind), e.x, e.y, e.z, e.hp, e.maxHp, e.face, e.windT > 0 ? 1 : 0]);
  w.sh = h.shots.map((x) => [x.x, x.y, x.z]);
  w.pr = h.props;
  w.d = h.drops;
  w.kc = [...h.kills.entries()];
  // 打到自己的直接處理；別人的跟著下一則世界送出去
  for (const [to, dmg, fx] of h.hits) if (to === s.me) hurtMe(dmg, fx, false);
  h.hits = h.hits.filter(([to]) => to !== s.me);
  applyWorld(w);
}

// ---------------------------------------------------------------- 自己

function applyWorld(w: WorldWire) {
  if (!isHost()) {
    for (const [to, dmg, fx] of w.hit) if (to === s.me) hurtMe(dmg, fx, false);
    for (const id of gone) if (!w.d.some((d) => d[0] === id) && !w.pr.some((p) => p[0] === id)) gone.delete(id);
    if (gone.size) { w.d = w.d.filter((d) => !gone.has(d[0])); w.pr = w.pr.filter((p) => !gone.has(p[0])); }
  }
  // 主機的 w 跟 s.world 是同一份，所以上一份的位置也要自己記
  for (const [id, [was, x, y, h]] of enemyHp) {
    const now = w.e.find((e) => e[0] === id);
    const hp = now ? Math.max(0, now[5]) : 0; // 不在了＝這下打死
    if (hp < was) dmgNum(now?.[2] ?? x, now?.[3] ?? y, was - hp, '#ffffff', h);
  }
  enemyHp.clear();
  for (const e of w.e) if (e[5] > 0) enemyHp.set(e[0], [e[5], e[2], e[3], ENEMY_KINDS[e[1]] === 'boss' ? 52 : 28]);
  s.world = w;
  if (w.s !== s.stage) onNewStage(w);
  if (w.ph === 'pick' && s.pickedStage !== w.s && !s.pick) s.pick = rollUpgrades(s.stats, Math.random);
  if (w.ph !== 'pick') s.pick = null;
  if (w.ph === 'over') s.over = true;
}

function onNewStage(w: WorldWire) {
  s.stage = w.s;
  s.f.downs = 0;
  if (s.f.life !== 'up') {
    s.f.life = 'up';
    s.f.hp = Math.round(s.stats.maxHp * RESPAWN_HP);
    s.f.x = w.cam + 30;
    s.f.act = 'idle';
  }
  if (w.s > 1) hooks.sfx('success');
}

function hurtMe(dmg: number, fromX: number, friendly: boolean) {
  const f = s.f;
  if (f.life !== 'up' || f.shieldT > 0) return;
  dmgNum(f.x, f.y, Math.min(dmg, f.hp), '#ff5050');
  f.hp -= dmg;
  knock(f, fromX, friendly ? 4 : 10);
  s.combo = 0;
  hooks.sfx('thud');
  if (friendly && s.time - s.chatterAt >= CHATTER_GAP) {
    s.chatterAt = s.time;
    const c = pickChatter(Math.random);
    s.bubble = { text: CHATTER[c]!, until: s.time + BUBBLE_SECONDS };
    pendingChatter = c;
  }
  if (f.hp > 0) return;
  if (s.world?.ph === 'wait') { f.hp = s.stats.maxHp; return; } // 暖身區打不死，直接補滿
  f.hp = 0;
  f.life = zeroHp(f.downs);
  f.downs += 1;
  f.held = null;
  if (f.life === 'down') f.downT = DOWN_SECONDS;
  hooks.sfx('error');
}

/** 自己的一格：輸入、出招判定、撿東西、救人。revive：這格有沒有按住 E。 */
function stepMe(inp: Input, revive: boolean, dt: number) {
  const w = s.world;
  if (!w) return;
  const f = s.f;
  const [lo, hi] = bounds(w);
  const minX = lo + 8, maxX = hi - 8;
  // 撿地上的箱子、罐子：站在旁邊按 Z 是撿（不是打）
  if (inp.atk && f.life === 'up' && !f.held && f.z === 0 && (f.act === 'idle' || f.act === 'walk')) {
    const pr = w.pr.find((p) => p[1] !== 0 && Math.abs(p[2] - f.x) < GRAB_REACH && Math.abs(p[3] - f.y) < 8);
    if (pr) {
      f.held = PROP_KINDS[pr[1]] === 'crate' ? 'crate' : 'rock';
      w.pr = w.pr.filter((p) => p !== pr);
      if (isHost()) s.hostState!.props = s.hostState!.props.filter((p) => p[0] !== pr[0]);
      else { out.grab = [...(out.grab ?? []), pr[0]]; gone.add(pr[0]); }
      hooks.sfx('pickup');
      inp = { ...inp, atk: false };
    }
  }
  if (f.life === 'down') {
    f.downT -= dt;
    if (f.downT <= 0) { f.life = 'ghost'; hooks.sfx('close'); }
  }
  if (inp.swap && f.special) hooks.sfx('select');
  const ev = stepFighter(f, inp, s.stats.speed, dt, minX, maxX);
  s.view = viewX(f.x, lo, hi);
  const atk = s.stats.atk;
  const hits: [number, number, number][] = [];
  const ff: [number, number][] = [];
  const strike = (box: ReturnType<typeof frontBox>, dmg: number, k: number) => {
    for (const e of w.e) if (e[5] > 0 && inBox(box, { x: e[2], y: e[3], z: e[4] })) hits.push([e[0], hit(dmg, atk, false), k]);
    for (const p of w.pr) if (p[1] === 0 && inBox(box, { x: p[2], y: p[3], z: 0 })) breakIt(p[0]);
    for (const peerP of teammates()) if (inBox(box, peerP.p!)) ff.push([peerP.conn, hit(dmg, atk, true)]);
  };
  if (ev.melee) strike(frontBox(f), DAMAGE[ev.melee] ?? 10, (KNOCK[ev.melee] ?? 6) * f.face);
  if (ev.thrown) {
    const star = ev.thrown === 'star';
    s.myShots.push({ x: f.x + f.face * 8, y: f.y, z: 10, vx: f.face * (star ? 280 : 220), dmg: star ? STAR_DAMAGE : THROW_DAMAGE, kind: ev.thrown, owner: s.me });
    hooks.sfx('blip');
  }
  if (ev.cast) {
    const v = ev.variant ?? 0, shape = VARIANT_SHAPE[ev.cast][v];
    const pw = specialPower(ev.cast, s.stats.special, v);
    const from = f.x;
    if (shape === 'dash') f.x = Math.min(maxX, Math.max(minX, f.x + f.face * pw.range)); // 一閃到停止點
    if (shape === 'ball') s.myShots.push({ x: f.x + f.face * 10, y: f.y, z: 10, vx: f.face * 190, dmg: pw.damage, kind: 'fireball', owner: s.me, left: pw.range, area: pw.area });
    else castFx(ev.cast, v, from, f.x, f.y, f.face, pw.range);
    pendingCast = SPECIALS.indexOf(ev.cast) + v * SPECIALS.length;
    hooks.sfx('magic');
    if (shape === 'guard') f.shieldT = pw.seconds;
    else if (shape === 'heal') {
      const add = Math.min(s.stats.maxHp - f.hp, Math.round(s.stats.maxHp * pw.heal));
      f.hp += add;
      if (add > 0) s.fx.push({ kind: 'num', x: f.x, y: f.y, t: 0, face: 1, range: -add, color: '#7ee08a', h: 28 });
    } else if (shape === 'push') {
      // 狂風：畫面裡的敵人照在我哪一邊，推到畫面那一邊的邊緣（Boss 主機那邊本來就不擊退）
      for (const e of w.e) {
        if (e[5] <= 0 || e[2] < s.view || e[2] > s.view + VIEW_W) continue;
        const edge = e[2] < f.x ? s.view + 10 : s.view + VIEW_W - 10;
        hits.push([e[0], hit(pw.damage, atk, false), edge - e[2]]);
      }
    } else if (shape !== 'ball') {
      const box = shape === 'line' ? frontBox(f, pw.range, 12) : shape === 'dash' ? lineBox(from, f.x, f.y) : aroundBox(f, pw.range);
      strike(box, pw.damage, (ev.cast === 'whirl' ? 30 : 12) * f.face);
    }
  }
  // 自己丟出去的東西
  const enemyBodies = w.e.filter((e) => e[5] > 0).map((e) => ({ id: e[0], x: e[2], y: e[3], z: e[4], mate: 0 }));
  const mates = teammates().map((m) => ({ id: -1, x: m.p!.x, y: m.p!.y, z: m.p!.z, mate: m.conn }));
  for (const { shot, target } of stepShots(s.myShots, dt, lo, hi, [...enemyBodies, ...mates], () => true)) {
    if (shot.kind === 'fireball') { // 碰到人或飛到最遠：原地爆，範圍內都打
      const r = shot.area ?? 40, face = shot.vx > 0 ? 1 : -1;
      s.fx.push({ kind: 'fire', v: 1, x: shot.x, y: shot.y, t: 0, face, range: r });
      pendingBoom = [Math.round(shot.x), Math.round(shot.y), Math.round(r)];
      strike(aroundBox({ x: shot.x, y: shot.y, z: 0, face }, r), shot.dmg, 16 * face);
      hooks.sfx('thud');
      continue;
    }
    if (!target) continue;
    s.fx.push({ kind: 'break', x: shot.x, y: shot.y, t: 0, face: shot.vx > 0 ? 1 : -1, range: SHOT_KIND[shot.kind] });
    if (target.mate) ff.push([target.mate, hit(shot.dmg, atk, true)]);
    else hits.push([target.id, hit(shot.dmg, atk, false), Math.sign(shot.vx) * 20]);
  }
  if (hits.length) {
    s.combo = s.comboT < 1.5 ? s.combo + 1 : 1;
    s.comboT = 0;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    hooks.sfx('thud');
    for (const [id] of hits) {
      const e = w.e.find((x) => x[0] === id);
      if (e) s.fx.push({ kind: 'hit', x: e[2], y: e[3], t: 0, face: 1, range: 0 });
    }
    if (isHost()) for (const [id, dmg, k] of hits) damageEnemy(s.hostState!, id, dmg, k, s.me);
    else out.hits = [...(out.hits ?? []), ...hits].slice(0, 40); // 線上格式上限 40，超過的這下就不算
  }
  if (ff.length) out.ff = [...(out.ff ?? []), ...ff];
  s.comboT += dt;
  // 撿掉落：自己的卷軸、誰都能吃的食物
  if (f.life === 'up') {
    for (const d of w.d) {
      if ((d[4] !== s.me && d[4] !== -1) || Math.abs(d[2] - f.x) > 10 || Math.abs(d[3] - f.y) > 8) continue;
      if (d[1] === FOOD) f.hp = Math.min(s.stats.maxHp, f.hp + Math.round(s.stats.maxHp * FOOD_HEAL));
      else {
        if (f.special) { // 手上已經有卷軸：舊的往身後拋出去
          const toss: [number, number, number] = [SPECIALS.indexOf(f.special), Math.min(hi - 8, Math.max(lo + 8, f.x - f.face * TOSS_BACK)), f.y];
          s.fx.push({ kind: 'break', x: toss[1], y: toss[2], t: 0, face: f.face, range: SHOT_KIND.star });
          if (isHost()) addToss(s.hostState!, toss);
          else out.toss = toss;
        }
        f.special = SPECIALS[d[1]] ?? null;
      }
      w.d = w.d.filter((x) => x !== d);
      if (isHost()) s.hostState!.drops = s.hostState!.drops.filter((x) => x[0] !== d[0]);
      else { out.take = [...(out.take ?? []), d[0]]; gone.add(d[0]); }
      hooks.sfx('coin');
      break;
    }
  }
  // 救人：站在倒地的隊友旁按住 E
  const downed = f.life === 'up' && revive ? teammates('down').find((m) => Math.abs(m.p!.x - f.x) < REVIVE_REACH && Math.abs(m.p!.y - f.y) < 12) : undefined;
  if (downed && downed.conn === s.reviveTarget) s.reviveT += dt;
  else { s.reviveT = 0; s.reviveTarget = downed?.conn ?? 0; }
  if (downed && s.reviveT >= REVIVE_SECONDS) {
    out.rv = downed.conn;
    s.reviveT = 0;
    hooks.sfx('magic');
  }
}

/** from：施放的位置（衝刺的起點）；x：現在的位置（衝刺的停止點）。 */
function castFx(kind: Special, v: Variant, from: number, x: number, y: number, face: 1 | -1, range: number) {
  const w = s.world;
  if (VARIANT_SHAPE[kind][v] === 'dash') { s.fx.push({ kind, v, x: from, y, t: 0, face, range: Math.abs(x - from) }); return; }
  const box = aroundBox({ x, y, z: 0, face }, range);
  const pts = kind === 'thunder' && w ? w.e.filter((e) => e[5] > 0 && inBox(box, { x: e[2], y: e[3], z: 0 })).map((e) => [e[2], e[3]] as [number, number]) : undefined; // 落雷打到的位置
  s.fx.push({ kind, v, x, y, t: 0, face, range, pts });
}

function breakIt(id: number) {
  if (isHost()) breakBarrel(s.hostState!, id);
  else { out.brk = [...(out.brk ?? []), id]; gone.add(id); }
}

/** 同房、此刻站著（或指定狀態）的隊友。 */
export function teammates(life: Life = 'up'): Peer[] {
  return s.members.filter((c) => c !== s.me).map((c) => s.peers.get(c)).filter((p): p is Peer => !!p?.p && p.p.l === life);
}

function myWire(): PlayerWire {
  const f = s.f;
  const p: PlayerWire = {
    x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10, z: Math.round(f.z * 10) / 10, f: f.face, a: f.act,
    hp: Math.round(f.hp), mh: s.stats.maxHp, l: f.life, av: s.avatar, sp: f.special, held: f.held === 'crate' ? 1 : f.held === 'rock' ? 2 : 0,
  };
  if (pendingChatter !== null) { p.c = pendingChatter; pendingChatter = null; }
  if (pendingCast !== null) { p.k = pendingCast; pendingCast = null; }
  if (pendingBoom) { p.bm = pendingBoom; pendingBoom = null; }
  if (f.shieldT > 0) p.sh = 1;
  if (s.reviveT > 0) p.rv = Math.min(1, s.reviveT / REVIVE_SECONDS);
  if (s.myShots.length) p.pj = s.myShots.slice(0, 6).map((x) => [Math.round(x.x), Math.round(x.y), Math.round(x.z), SHOT_KIND[x.kind] * Math.sign(x.vx)]);
  return p;
}

// ---------------------------------------------------------------- 每格

export function step(inp: Input, revive: boolean, dt: number) {
  s.time += dt;
  if (!s.room) return;
  // 斷線重連後連線編號換了：伺服器上的房間與別人的名單都對不上，這局直接結束
  const conn = connectionId();
  if (conn && conn !== s.me) return leave('連線中斷，這局結束了');
  if (s.screen === 'play') {
    if (!s.over) stepMe(inp, revive, dt);
    if (isHost()) stepHost(dt);
    s.fx = s.fx.filter((x) => (x.t += dt) < (x.kind === 'num' ? NUM_SECONDS : 0.6));
    if (s.over && !s.reported && s.world) {
      s.reported = true;
      hooks.onOver(Math.max(1, s.world.s), myKills(), s.maxCombo);
    }
  }
  // 主機太久沒消息（沒收到 left 的斷線）
  if (!isHost() && s.screen === 'play' && (s.peers.get(s.host)?.at ?? s.time) < s.time - STALE) memberLeft(s.host);
  sendT += dt;
  lobbyT += dt;
  joinT += dt;
  if (isHost() && s.open && lobbyT >= LOBBY_EVERY) {
    lobbyT = 0;
    sendCity({ brawlLobby: { room: s.room, host: s.me, open: true, n: s.members.length } }, GUILD_ROOM);
  }
  if (!isHost() && s.screen === 'lobby' && !s.members.includes(s.me) && joinT >= 0.5) {
    joinT = 0;
    sendBrawl({ j: 1 });
  }
  if (sendT < SEND_EVERY) return;
  sendT = 0;
  const msg: Msg = out;
  out = {};
  if (s.screen === 'play') msg.p = myWire();
  if (isHost()) {
    msg.room = { members: s.members, open: s.open };
    if (s.world && s.hostState) {
      msg.w = packWorld({ ...s.world, hit: s.hostState.hits });
      s.hostState.hits = [];
    }
  }
  if (Object.keys(msg).length) sendBrawl(msg);
}
