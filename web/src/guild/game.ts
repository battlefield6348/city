// @ts-nocheck — shortcut: 原型 forInterview/iini-pixel-office 的 game.js 照原樣搬進來（S130），還沒補型別；要大改這個檔時再補
// 遊戲引擎：鏡頭、角色、在線的人、搬運卷軸、特效、輸入、繪製

import './dom'; // 元素要先建好（見 dom.ts）
import { T, drawCharacter, drawEmote, drawFx, drawCat, drawItem, sheet, EMOTE, spriteOf } from './art';
import {
  W, H, COLS, ROWS, buildStatic, drawDynamic, drawTableItems, drawProp, sortedProps, findPath, walkable, nearestWalkable,
  INTERACTABLES, SEATS, DOOR, STATUES, ZARK_MOUND, digZarkMound, top, refreshStatue,
} from './world';
import { state } from './store';
import { thanksFor } from './thanks';
import * as sfx from './sfx';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const mini = document.getElementById('minimap');
const mctx = mini.getContext('2d');

let staticLayer = null;
let props = [];
let Z = 3;
let zoomBias = 0;
let fontPx = 18;
let cam = { x: 0, y: 0 };
let viewW = 0, viewH = 0;
let time = 0;
let paused = false;
let mouse = null;
const keys = new Set();
const particles = [];
const floaters = [];
const effects = [];
const flyers = [];

export const actors = [];
export let player = null;
let cat = null;
let dog = null;
let mySeat = null;

const hooks = { interact: () => {}, talk: () => {}, notify: null, myConnection: null, leave: null, statue: null, zarkMound: null };
export function setHooks(h) { Object.assign(hooks, h); }
export function setPaused(v) { paused = v; if (v) keys.clear(); }

const tileCenter = (tx, ty) => ({ x: tx * T + 8, y: ty * T + 13 });
const toTile = (x, y) => [Math.floor(x / T), Math.floor((y - 3) / T)];
const OPP = { left: 'right', right: 'left', up: 'down', down: 'up' };

// ---------------------------------------------------------------- actors

class Actor {
  constructor(opts) {
    Object.assign(this, {
      x: 0, y: 0, dir: 'down', row: 0, animT: 0, speed: 60, path: [], onArrive: null,
      bubble: null, bubbleUntil: 0, emote: null, emoteUntil: 0, seated: false, mode: 'idle', timer: 0,
      pose: null, poseUntil: 0, carrying: null, hop: 0,
    }, opts);
  }

  say(text, secs = 4) { this.bubble = text; this.bubbleUntil = time + secs; }
  showEmote(e, secs = 2.2) { this.emote = e; this.emoteUntil = time + secs; }
  doPose(row, secs = 0.4) { this.pose = row; this.poseUntil = time + secs; }

  walkTo(tx, ty, onArrive) {
    const [sx, sy] = toTile(this.x, this.y);
    const start = walkable(sx, sy) ? [sx, sy] : nearestWalkable(sx, sy);
    if (!start) return false;
    const path = findPath(start[0], start[1], tx, ty);
    if (!path) return false;
    this.seated = false;
    this.path = path;
    this.onArrive = onArrive || null;
    if (!path.length && onArrive) { this.onArrive = null; onArrive(); }
    return true;
  }

  update(dt) {
    if (this.path.length) {
      const [tx, ty] = this.path[0];
      const c = tileCenter(tx, ty);
      const dx = c.x - this.x, dy = c.y - this.y;
      const dist = Math.hypot(dx, dy);
      const step = this.speed * dt;
      if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
      else if (dist > 0.5) this.dir = dy > 0 ? 'down' : 'up';
      if (dist <= step) {
        this.x = c.x; this.y = c.y;
        this.path.shift();
        if (!this.path.length && this.onArrive) { const fn = this.onArrive; this.onArrive = null; fn(); }
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
      }
      this.moving = true;
    }
    if (this.moving) {
      this.animT += dt;
      this.row = Math.floor(this.animT * 8) % 4;
    } else {
      this.row = 0;
      this.animT = 0;
    }
    if (this.hop > 0) this.hop = Math.max(0, this.hop - dt);
  }
}

function blockedAt(x, y) {
  for (const [ox, oy] of [[-4, -4], [4, -4], [-4, 1], [4, 1]]) {
    const tx = Math.floor((x + ox) / T), ty = Math.floor((y + oy) / T);
    if (!walkable(tx, ty)) return true;
  }
  return false;
}

// ---------------------------------------------------------------- 自己

export { spriteOf }; // 在 art.ts（world.ts 的雕像也要用）

// 公會裡只有自己與此刻也開著公會的人（presence.ts）。原型把所有可指派成員塞進座位當 NPC；S130 試過「沒在線的人是會自己走動的 NPC」，
// 使用者看過後要求拿掉（2026-11-13），不要再加回來。「我的座位」固定是 SEATS[8]（站點 desk），其他椅子大家都能坐（S 坐下）。
const onlineUsers = () => new Set([...peerActors.values()].map((a) => a.personId));
/** 此刻在公會裡的帳號（含自己；勇者雕像園用）。 */
export const onlineUserIds = () => new Set([state.me?.id, ...onlineUsers()]);

export function syncSelf() {
  const me = state.me;
  if (!player) {
    const c = tileCenter(DOOR[0], 21);
    const sprite = spriteOf(me);
    player = new Actor({ ...c, sprite, name: me.display_name, personId: me.id, isPlayer: true, speed: 76, dir: 'up' });
    actors.push(player);
    cat = new Actor({ ...tileCenter(13, 9), isPet: 'cat', speed: 34, name: '公會貓' });
    dog = new Actor({ ...tileCenter(9, 21), isPet: 'dog', speed: 30, name: '酒館狗', sleepy: true });
    actors.push(cat, dog);
  }
  mySeat = SEATS[8];
  mySeat.owner = me.id;
  INTERACTABLES.desk = {
    name: '我的座位', spot: mySeat.tile, face: 'down',
    zone: [mySeat.tile[0] - 1, mySeat.tile[1], 3, 1], rect: [mySeat.table.x, mySeat.table.y, 3, 1], label: null,
  };
  mySeat.busy = state.issues.some((i) => i.assignee_id === me.id && i.status === 'in_progress');
}

// 換帳號（main.ts 的 reload）：拿掉自己與寵物，syncSelf 照新的人重建（別人留著）
export function resetSelf() {
  for (const a of actors.filter((x) => !x.isPeer)) actors.splice(actors.indexOf(a), 1);
  for (const st of SEATS) st.owner = null;
  player = null;
  playerSeat = null;
}

/** 某人的角色換了（自己換、或別人在線狀態帶來的）：成員名單（勇者名冊的頭像）與他的雕像跟著換。 */
export function avatarChanged(userId, avatar) {
  const p = state.peopleById.get(userId);
  if (!p || p.avatar === avatar) return;
  const next = { ...p, avatar };
  state.peopleById.set(userId, next);
  refreshStatue(next);
}

/** 換頭像（ui.ts 的 BUILDERS.avatar）。 */
export function setMySprite(sprite) {
  if (player) player.sprite = sprite;
}

export function spriteFor(personId) {
  return actors.find((a) => a.personId === personId)?.sprite || spriteOf({ id: personId, avatar: null });
}

function updatePet(p, dt) {
  p.timer -= dt;
  if (p.sleepy) { if (p.timer <= 0) { p.showEmote(EMOTE.dots, 2.5); p.timer = 12 + Math.random() * 10; } return; }
  if (p.timer <= 0 && !p.path.length) {
    const [tx, ty] = toTile(p.x, p.y);
    const nx = tx + Math.round((Math.random() - 0.5) * 10), ny = ty + Math.round((Math.random() - 0.5) * 6);
    p.walkTo(nx, ny);
    p.timer = 4 + Math.random() * 9;
    if (Math.random() < 0.2) p.showEmote(EMOTE.heart, 1.6);
  }
}

// ---------------------------------------------------------------- 公開動作

function stationPoint(id) {
  const it = INTERACTABLES[id];
  const [rx, ry, rw, rh] = it.rect;
  return { x: (rx + rw / 2) * T, y: (ry + rh / 2) * T };
}

export function goTo(id, onArrive) {
  const it = INTERACTABLES[id];
  if (!it || !player) return;
  const [tx, ty] = it.spot;
  const arrive = () => { player.dir = it.face; onArrive?.(); };
  if (inZone(id)) { player.path = []; arrive(); return; }
  if (!player.walkTo(tx, ty, arrive)) arrive();
}

// 走到物件前，做出「伸手」動作、冒一點煙，再打開
export function touch(id, then) {
  goTo(id, () => {
    player.doPose(4, 0.3);
    const p = stationPoint(id);
    effects.push({ kind: 'smoke', x: p.x, y: p.y, t: 0 });
    sfx.play('thud');
    setTimeout(() => then?.(), 260);
  });
}

// 從某站拿起任務卷軸，搬去另一站，抵達時放下並執行 onDrop
export function carry(issue, fromId, toId, onDrop) {
  if (!player) return;
  const go = () => {
    player.doPose(4, 0.3);
    const p = stationPoint(fromId);
    fly('scroll', p.x, p.y, player.x, player.y - 18, 0.35, () => {
      player.carrying = issue;
      player.hop = 0.2;
      sfx.play('pickup');
      const it = INTERACTABLES[toId];
      const arrive = () => {
        player.dir = it.face;
        player.doPose(4, 0.35);
        const q = stationPoint(toId);
        player.carrying = null;
        fly('scroll', player.x, player.y - 18, q.x, q.y, 0.3, () => {
          effects.push({ kind: 'spark', x: q.x, y: q.y - 4, t: 0 });
          sfx.play('stamp');
          onDrop?.();
        });
      };
      if (inZone(toId)) arrive();
      else if (!player.walkTo(it.spot[0], it.spot[1], arrive)) arrive();
    });
  };
  goTo(fromId, go);
}

function fly(sheetName, x0, y0, x1, y1, dur, done) {
  flyers.push({ sheet: sheetName, x0, y0, x1, y1, t: 0, dur, done });
}

// 張貼成功：卷軸一張張飛上布告欄
export function pinToBoard(count) {
  const p = stationPoint('board');
  const n = Math.min(count, 6);
  for (let i = 0; i < n; i++) {
    setTimeout(() => {
      player.doPose(4, 0.2);
      fly('scroll', player.x, player.y - 14, p.x - 30 + Math.random() * 60, p.y - 4, 0.32, () => {
        effects.push({ kind: 'smoke', x: p.x - 20 + Math.random() * 40, y: p.y, t: 0 });
        sfx.play('thud');
      });
    }, i * 220);
  }
  setTimeout(() => celebrate('board', `+${count} 委託`), n * 220 + 200);
}

// 被指派的人看到通知（S130）：對方此刻也在公會裡才播——他頭上冒驚嘆號，並請他自己的畫面讓他走去布告欄看一眼（presence 的 n）；
// 不在公會裡回 false（只留一般的成功提示）。
export function notifyAssignee(personId) {
  const peer = actors.find((a) => a.isPeer && a.personId === personId);
  if (peer) {
    peer.showEmote(EMOTE.exclaim, 1.5);
    peer.hop = 0.25;
    hooks.notify?.(personId);
    return true;
  }
  return false; // 不在公會裡：只留一般的成功提示
}

// 自己被開了委託、對方張貼時自己也在公會裡：驚嘆號 → 走去布告欄看一眼 → 開心（自己的角色，大家都看得到）
export function answerNotice() {
  if (!player || paused || player.path.length) return;
  const [bx, by] = INTERACTABLES.board.spot;
  const spots = [[bx - 2, by + 1], [bx + 2, by + 1], [bx - 1, by + 2], [bx + 1, by + 2], [bx + 3, by]];
  const [tx, ty] = spots[Math.floor(Math.random() * spots.length)];
  player.showEmote(EMOTE.exclaim, 1.5);
  player.hop = 0.25;
  setTimeout(() => {
    if (paused) return;
    leaveSeat();
    player.walkTo(tx, ty, () => {
      player.dir = 'up';
      setTimeout(() => { player.showEmote(EMOTE.happy, 2); player.hop = 0.25; }, 1500);
    });
  }, 900);
}

// ---------------------------------------------------------------- 在線的人（S130-4，資料由 presence.ts 收）

const peerActors = new Map(); // 連線編號 → Actor
const PEER_SNAP = 64; // 差太多（剛進來、瞬移）直接跳過去

export function upsertPeer(from, user, name, sprite, wire) {
  let a = peerActors.get(from);
  if (!a) {
    a = new Actor({ x: wire.x, y: wire.y, isPeer: true, personId: user, name, sprite, speed: 90 });
    peerActors.set(from, a);
    actors.push(a);
  }
  Object.assign(a, { personId: user, name, sprite, tx: wire.x, ty: wire.y, wdir: wire.d, seatIdx: wire.s });
  if (wire.s >= 0 && wire.s === playerSeat && from < (hooks.myConnection?.() ?? Infinity)) {
    // 同時坐同一張：連線編號小的留著
    leaveSeat();
    player.showEmote(EMOTE.question, 1.5);
  }
}

export function removePeer(from) {
  const a = peerActors.get(from);
  if (!a) return;
  peerActors.delete(from);
  actors.splice(actors.indexOf(a), 1);
}

function updatePeer(a, dt) {
  const seat = a.seatIdx >= 0 ? SEATS[a.seatIdx] : null;
  const tx = seat ? seat.x : a.tx, ty = seat ? seat.y : a.ty;
  a.seated = !!seat;
  const dx = tx - a.x, dy = ty - a.y, dist = Math.hypot(dx, dy);
  if (dist > PEER_SNAP) { a.x = tx; a.y = ty; }
  else if (dist > 0.5) {
    const step = Math.min(dist, a.speed * dt);
    a.x += (dx / dist) * step; a.y += (dy / dist) * step;
    if (!seat) a.moving = true;
  }
  a.dir = seat ? 'down' : a.wdir;
}

// ---------------------------------------------------------------- 坐下（S130-4：站在空椅子旁按 S 坐下，坐著再按 S 起立）

let playerSeat = null; // 坐在 SEATS 第幾張
const SIT_REACH = 22; // 離椅子多近算旁邊（像素）
const seatTaken = (i) => [...peerActors.values()].some((a) => a.seatIdx === i);

function leaveSeat() {
  if (playerSeat == null) return;
  const s = SEATS[playerSeat];
  playerSeat = null;
  player.seated = false;
  player.y = s.tile[1] * T + 13;
  player.x = s.tile[0] * T + 8;
}

function trySit() {
  if (!player) return false;
  if (playerSeat != null) { leaveSeat(); sfx.play('blip'); return true; }
  let best = -1, bd = SIT_REACH;
  SEATS.forEach((s, i) => {
    const c = tileCenter(s.tile[0], s.tile[1]);
    const d = Math.hypot(c.x - player.x, c.y - player.y);
    if (d < bd && !seatTaken(i)) { bd = d; best = i; }
  });
  if (best < 0) return false;
  const seat = SEATS[best];
  player.walkTo(seat.tile[0], seat.tile[1], () => {
    if (seatTaken(best)) { player.showEmote(EMOTE.question, 1.5); return; }
    playerSeat = best;
    player.seated = true;
    player.dir = 'down';
    sfx.play('thud');
  });
  return true;
}

/** 聊天泡泡（chat.ts）：from 是連線編號（null 是自己）；不在公會裡的人（城市裡說話）沒有角色，只進聊天紀錄。 */
export function chatBubble(from, text) {
  const a = from == null ? player : peerActors.get(from);
  a?.say(text, 6);
}

/** 自己的狀態（presence 送出去的）。 */
export function myWire() {
  if (!player) return null;
  return { x: Math.round(player.x), y: Math.round(player.y), d: player.dir, s: playerSeat ?? -1 };
}
export const seatCount = () => SEATS.length;

export function celebrate(id, text) {
  const p = stationPoint(id);
  const colors = ['#ffcd4b', '#e8544e', '#5ccf6a', '#4fa4f7', '#ff77a8', '#ffffff'];
  for (let i = 0; i < 50; i++) {
    particles.push({
      x: p.x + (Math.random() - 0.5) * 50, y: p.y - 6,
      vx: (Math.random() - 0.5) * 110, vy: -50 - Math.random() * 110,
      life: 1 + Math.random() * 0.8, color: colors[i % colors.length], size: Math.random() < 0.3 ? 2 : 1,
    });
  }
  effects.push({ kind: 'circle', x: p.x, y: p.y, t: 0 });
  if (text) floaters.push({ x: p.x, y: p.y - 12, text, life: 2, color: '#ffcd4b' });
  if (id === 'board') state.boardFlash = 1.2;
}

export function coinBurst(id) {
  const p = stationPoint(id);
  for (let i = 0; i < 10; i++) {
    particles.push({ x: p.x, y: p.y - 4, vx: (Math.random() - 0.5) * 80, vy: -80 - Math.random() * 60, life: 1.1, coin: true });
  }
}

export function playerSay(text, secs) { player?.say(text, secs); }
export function playerEmote(e) { player?.showEmote(e); }
export function npcSay(personId, text, secs = 5) {
  actors.find((a) => a.personId === personId && !a.isPlayer)?.say(text, secs);
}
export function npcEmote(personId, e) {
  const n = actors.find((a) => a.personId === personId && !a.isPlayer);
  if (n) { n.showEmote(e); n.hop = 0.25; }
}

function inZone(id) {
  if (!player || !INTERACTABLES[id]) return false;
  const [zx, zy, zw, zh] = INTERACTABLES[id].zone;
  const [tx, ty] = toTile(player.x, player.y);
  return tx >= zx && tx < zx + zw && ty >= zy && ty < zy + zh;
}

export function nearbyInteractable() {
  return Object.keys(INTERACTABLES).find(inZone) || null;
}

export function nearbyNpc() {
  if (!player) return null;
  let best = null, bd = 24;
  for (const a of actors) {
    if (a === player || !a.personId) continue;
    const d = Math.hypot(a.x - player.x, a.y - player.y);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

// ---------------------------------------------------------------- 輸入

const DIR_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

window.addEventListener('keydown', (e) => {
  if (paused || e.target.closest?.('input, textarea, select')) return;
  // S 在空椅子旁是坐下、坐著是起立；不在椅子旁照舊往下走
  if (e.code === 'KeyS' && !e.repeat && trySit()) { e.preventDefault(); return; }
  if (DIR_KEYS[e.code]) { keys.add(e.code); e.preventDefault(); }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// 勇者雕像園（S130）：站在雕像前（台座下面那格）或旁邊 STATUE_REACH 內
const STATUE_REACH = 22;
const statueFront = (st) => ({ x: st.x * T + 8, y: (st.y + 1) * T + 13 });
function nearbyStatue() {
  if (!player) return null;
  let best = null, bd = STATUE_REACH;
  for (const st of STATUES) {
    const f = statueFront(st);
    const d = Math.hypot(f.x - player.x, f.y - player.y);
    if (d < bd) { bd = d; best = st; }
  }
  return best;
}
function statueAt(w) {
  return STATUES.find((st) => w.x >= st.x * T && w.x < (st.x + 1) * T && w.y >= (st.y - 1) * T && w.y < (st.y + 1) * T) || null;
}
function moundAt(w) {
  if (!ZARK_MOUND.statue) return false;
  return w.x >= ZARK_MOUND.x * T && w.x < (ZARK_MOUND.x + 1) * T && w.y >= ZARK_MOUND.y * T && w.y < (ZARK_MOUND.y + 1) * T;
}
export function digMound() {
  if (!digZarkMound()) return false;
  const cx = ZARK_MOUND.x * T + 8;
  const cy = ZARK_MOUND.y * T + 8;
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
    const sp = 14 + Math.random() * 20;
    particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 18, life: 0.45 + Math.random() * 0.25, size: 2, color: i % 2 ? '#7a5230' : '#4a2e18' });
  }
  floaters.push({ x: cx, y: cy - 8, text: '📜 挖出神秘卷軸！', color: '#ffe07d', life: 1.5 });
  return true;
}
export function isZarkMoundDug() {
  return ZARK_MOUND.dug;
}

export function interactNearby() {
  const npc = nearbyNpc();
  if (npc) { faceEachOther(npc); hooks.talk(npc); return true; }
  const st = nearbyStatue();
  if (st) { player.dir = 'up'; hooks.statue?.(st); return true; }
  const id = nearbyInteractable();
  if (id) { player.dir = INTERACTABLES[id].face; hooks.interact(id); return true; }
  return false;
}

function faceEachOther(npc) {
  const dx = npc.x - player.x, dy = npc.y - player.y;
  player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  if (!npc.seated) npc.dir = OPP[player.dir];
  npc.showEmote(EMOTE.bang, 1);
}

function screenToWorld(e) {
  const r = canvas.getBoundingClientRect();
  const dpr = canvas.width / r.width;
  return { x: ((e.clientX - r.left) * dpr) / Z + cam.x, y: ((e.clientY - r.top) * dpr) / Z + cam.y };
}

function actorAt(w) {
  for (const a of [...actors].sort((p, q) => q.y - p.y)) {
    if (a === player || !a.personId) continue;
    if (w.x >= a.x - 8 && w.x <= a.x + 8 && w.y >= a.y - 18 && w.y <= a.y + 3) return a;
  }
  return null;
}

function stationAt(w) {
  for (const [id, it] of Object.entries(INTERACTABLES)) {
    const [rx, ry, rw, rh] = it.rect;
    if (w.x >= rx * T && w.x < (rx + rw) * T && w.y >= ry * T && w.y < (ry + rh) * T) return id;
  }
  return null;
}

canvas.addEventListener('mousemove', (e) => { mouse = screenToWorld(e); });
canvas.addEventListener('mouseleave', () => { mouse = null; });

canvas.addEventListener('click', (e) => {
  if (paused || !player) return;
  const w = screenToWorld(e);
  const a = actorAt(w);
  if (a) {
    sfx.play('select');
    const [tx, ty] = toTile(a.x, a.y);
    const near = [[tx, ty + 1], [tx - 1, ty], [tx + 1, ty], [tx, ty - 1], [tx, ty + 2]].find(([x, y]) => walkable(x, y)) || [tx, ty];
    player.walkTo(near[0], near[1], () => { faceEachOther(a); hooks.talk(a); });
    return;
  }
  const id = stationAt(w);
  if (id) { sfx.play('select'); hooks.interact(id); return; }
  const st = statueAt(w);
  if (st) {
    sfx.play('select');
    player.walkTo(st.x, st.y + 1, () => { player.dir = 'up'; hooks.statue?.(st); });
    return;
  }
  if (moundAt(w)) {
    sfx.play('select');
    player.walkTo(ZARK_MOUND.x, ZARK_MOUND.y, () => { player.dir = 'up'; hooks.zarkMound?.(); });
    return;
  }
  const [tx, ty] = toTile(w.x, w.y + 3);
  if (player.walkTo(tx, ty)) {
    sfx.play('blip');
    const c = tileCenter(...(nearestWalkable(tx, ty) || [tx, ty]));
    effects.push({ kind: 'marker', x: c.x, y: c.y - 2, t: 0 });
  }
});

canvas.addEventListener('wheel', (e) => {
  if (paused) return;
  e.preventDefault();
  zoomBias = Math.max(-2, Math.min(2, zoomBias + (e.deltaY < 0 ? 1 : -1)));
  resize();
}, { passive: false });

// ---------------------------------------------------------------- 繪製

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const base = Math.max(2, Math.round(canvas.height / (15 * T)));
  Z = Math.max(1, Math.min(9, base + zoomBias));
  fontPx = Math.max(12, Math.round((Z * T * 0.3) / 2) * 2);
  viewW = canvas.width / Z;
  viewH = canvas.height / Z;
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);

function updateCamera(dt, snap) {
  const tx = player.x - viewW / 2, ty = player.y - 8 - viewH / 2;
  const k = snap ? 1 : 1 - Math.pow(0.002, dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.x = viewW >= W ? (W - viewW) / 2 : Math.max(0, Math.min(W - viewW, cam.x));
  const minY = top(); // 北邊的雕像園在負的座標
  cam.y = viewH >= H - minY ? minY + (H - minY - viewH) / 2 : Math.max(minY, Math.min(H - viewH, cam.y));
}

const sx = (wx) => Math.round((wx - cam.x) * Z);
const sy = (wy) => Math.round((wy - cam.y) * Z);

function wrapText(text, maxW) {
  const lines = [];
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function drawBubble(x, y, text) {
  ctx.font = `${fontPx}px Cubic11`;
  const pad = Math.round(fontPx * 0.45);
  const lines = wrapText(text, fontPx * 12);
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2;
  const lh = Math.round(fontPx * 1.25);
  const h = lines.length * lh + pad * 1.2;
  const bx = Math.round(x - w / 2), by = Math.round(y - h);
  const b = Math.max(2, Math.round(fontPx / 8));
  ctx.fillStyle = '#3e2219';
  ctx.fillRect(bx - b, by - b, w + b * 2, h + b * 2);
  ctx.fillStyle = '#fff8e7';
  ctx.fillRect(bx, by, w, h);
  ctx.fillStyle = '#3e2219';
  ctx.fillRect(x - b * 2, by + h + b, b * 4, b);
  ctx.fillRect(x - b, by + h + b * 2, b * 2, b);
  ctx.fillStyle = '#3e2219';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, bx + pad, by + pad * 0.7 + i * lh));
}

function drawTag(x, y, text, color = '#ffffff', bg = 'rgba(30,18,12,0.72)') {
  const fs = Math.max(11, fontPx - 6);
  ctx.font = `${fs}px Cubic11`;
  const w = ctx.measureText(text).width + 8;
  const h = fs + 4;
  ctx.fillStyle = bg;
  ctx.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w), h);
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  ctx.fillText(text, Math.round(x - w / 2 + 4), Math.round(y + 2));
}

// 木牌樣式的區域名稱
function drawPlaque(wx, wy, text, hot) {
  const fs = Math.max(12, fontPx - 4);
  ctx.font = `${fs}px Cubic11`;
  const w = Math.round(ctx.measureText(text).width + fs * 1.2);
  const h = Math.round(fs * 1.6);
  const x = Math.round(sx(wx) - w / 2), y = Math.round(sy(wy) - h / 2);
  const b = Math.max(2, Math.round(Z / 1.5));
  ctx.fillStyle = '#3e2219';
  ctx.fillRect(x - b, y - b, w + b * 2, h + b * 2);
  ctx.fillStyle = hot ? '#e0a050' : '#a8673d';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = hot ? '#f4c070' : '#c27c4c';
  ctx.fillRect(x, y, w, b);
  ctx.fillStyle = '#5a3426';
  ctx.fillRect(x, y + h - b, w, b);
  ctx.fillStyle = '#3e2219';
  ctx.fillRect(x + b * 2, y + Math.round(h / 2) - 1, b, b);
  ctx.fillRect(x + w - b * 3, y + Math.round(h / 2) - 1, b, b);
  ctx.fillStyle = '#fff3d6';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, Math.round(x + (w - ctx.measureText(text).width) / 2), y + Math.round(h / 2) + 1);
}

function drawActor(a) {
  const x = Math.round(a.x);
  const hop = a.hop > 0 ? Math.round(Math.sin((a.hop / 0.25) * Math.PI) * 4) : 0;
  const y = Math.round(a.y) - hop;
  ctx.fillStyle = 'rgba(30,15,10,0.25)';
  if (a.isPet) {
    ctx.fillRect(x - 5, Math.round(a.y) - 1, 10, 2);
    const frame = a.sleepy ? 0 : (a.moving ? Math.floor(time * 6) % 2 : 0);
    drawCat(ctx, a.isPet, frame, a.dir === 'left', x - 8, y + 1);
    return;
  }
  if (!a.seated) { ctx.fillRect(x - 5, Math.round(a.y) - 1, 10, 2); ctx.fillRect(x - 4, Math.round(a.y) + 1, 8, 1); }
  const posing = a.pose != null && time < a.poseUntil;
  drawCharacter(ctx, a.sprite, a.dir, posing ? a.pose : a.row, x, y);
  if (a.carrying) {
    const bob = a.moving ? (a.row % 2) : 0;
    const img = sheet('scroll');
    if (img) ctx.drawImage(img, x - 6, y - 26 - bob, 12, 12);
  }
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#20140e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  cam.x = Math.round(cam.x * Z) / Z;
  cam.y = Math.round(cam.y * Z) / Z;
  ctx.setTransform(Z, 0, 0, Z, -cam.x * Z, -cam.y * Z);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(staticLayer, 0, top());
  drawDynamic(ctx, time, state);

  // Zark 紀念碑正下方的翻土痕跡（未翻開：發光鬆動土堆＋寶物閃光；翻開後：明顯土坑＋發光卷軸）
  if (ZARK_MOUND.statue) {
    const mx = ZARK_MOUND.x * T;
    const my = ZARK_MOUND.y * T;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
    const hoverMound = mouse && !paused && moundAt(mouse);
    // 柔和金色光暈（讓寶物位置在雕像園裡一眼就看得到）
    ctx.fillStyle = `rgba(255,220,90,${(ZARK_MOUND.dug ? 0.24 : 0.16) + pulse * 0.22})`;
    ctx.fillRect(mx, my + 3, 16, 12);
    ctx.fillStyle = `rgba(255,244,160,${0.14 + pulse * 0.2})`;
    ctx.fillRect(mx + 2, my + 4, 12, 10);

    if (!ZARK_MOUND.dug) {
      // 深色外框＋翻動土塊＋挖痕
      ctx.fillStyle = '#251307';
      ctx.fillRect(mx + 1, my + 5, 14, 9);
      ctx.fillStyle = '#5c381e';
      ctx.fillRect(mx + 2, my + 6, 12, 7);
      ctx.fillStyle = '#7e512d';
      ctx.fillRect(mx + 3, my + 5, 10, 5);
      ctx.fillStyle = '#a47244';
      ctx.fillRect(mx + 4, my + 6, 3, 2);
      ctx.fillRect(mx + 9, my + 7, 3, 2);
      // 中央淺挖洞凹痕＋四周散落土塊
      ctx.fillStyle = '#2c1608';
      ctx.fillRect(mx + 6, my + 8, 4, 3);
      ctx.fillStyle = '#4a2a14';
      ctx.fillRect(mx + 1, my + 12, 2, 2);
      ctx.fillRect(mx + 13, my + 11, 2, 2);
      // 交替閃爍的金色寶物星芒（✦）
      const s1 = Math.sin(time * 5.2);
      const s2 = Math.sin(time * 5.2 + 2.1);
      if (s1 > -0.1) {
        ctx.fillStyle = `rgba(255,248,185,${0.55 + 0.45 * Math.max(0, s1)})`;
        ctx.fillRect(mx + 7, my + 6, 2, 4);
        ctx.fillRect(mx + 6, my + 7, 4, 2);
      }
      if (s2 > 0.1) {
        ctx.fillStyle = `rgba(255,224,95,${0.5 + 0.5 * s2})`;
        ctx.fillRect(mx + 11, my + 4, 1, 3);
        ctx.fillRect(mx + 10, my + 5, 3, 1);
      }
    } else {
      // 挖開後的明顯深土坑＋兩側翻出的土堆
      ctx.fillStyle = '#6c4524';
      ctx.fillRect(mx, my + 7, 3, 6);
      ctx.fillRect(mx + 13, my + 7, 3, 6);
      ctx.fillRect(mx + 2, my + 12, 12, 3);
      ctx.fillStyle = '#1e0f06';
      ctx.fillRect(mx + 2, my + 5, 12, 8);
      ctx.fillStyle = '#361d0d';
      ctx.fillRect(mx + 3, my + 6, 10, 6);
      // 金色光柱＋發光浮動卷軸
      ctx.fillStyle = `rgba(255,232,120,${0.28 + pulse * 0.25})`;
      ctx.fillRect(mx + 3, my + 2, 10, 10);
      const sc = sheet('scroll');
      const bob = Math.round(Math.sin(time * 4.5) * 1.5);
      if (sc) ctx.drawImage(sc, mx + 1, my + 2 + bob, 14, 14);
      // 環繞閃光粒子
      ctx.fillStyle = `rgba(255,250,195,${0.6 + 0.4 * pulse})`;
      ctx.fillRect(mx + 2, my + 4 + ((Math.floor(time * 4) % 3)), 2, 2);
      ctx.fillRect(mx + 12, my + 3 + ((Math.floor(time * 4 + 1) % 3)), 2, 2);
    }

    if (hoverMound) {
      ctx.strokeStyle = 'rgba(255,236,130,0.95)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx + 0.5, my + 3.5, 15, 11);
    }
  }

  const hoverActor = mouse && !paused ? actorAt(mouse) : null;
  const hoverStation = mouse && !paused && !hoverActor ? stationAt(mouse) : null;
  if (hoverStation) {
    const [rx, ry, rw, rh] = INTERACTABLES[hoverStation].rect;
    const pulse = 0.35 + 0.25 * Math.sin(time * 6);
    ctx.fillStyle = `rgba(255,230,140,${pulse * 0.35})`;
    ctx.fillRect(rx * T - 1, ry * T - 1, rw * T + 2, rh * T + 2);
  }

  // 家具與角色一起依 y 排序
  const items = props.map((p) => ({ y: p.baseY, draw: () => drawProp(ctx, p) }));
  for (const a of actors) items.push({ y: a.y + (a.seated ? 0 : 0.5), draw: () => drawActor(a) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  drawTableItems(ctx, SEATS);

  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    if (e.kind === 'marker') {
      const k = 1 - e.t / 0.6;
      if (k <= 0) { effects.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(255,240,200,${k})`;
      const r = Math.round(3 + e.t * 10);
      ctx.fillRect(e.x - r, e.y, r * 2, 1);
      ctx.fillRect(e.x - 1, e.y - 1, 2, 3);
      continue;
    }
    if (!drawFx(ctx, e.kind, e.t, e.x, e.y)) effects.splice(i, 1);
  }

  for (const f of flyers) {
    const k = Math.min(1, f.t / f.dur);
    const x = f.x0 + (f.x1 - f.x0) * k;
    const y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 18;
    const img = sheet(f.sheet);
    if (img) ctx.drawImage(img, Math.round(x - 6), Math.round(y - 6), 12, 12);
  }

  for (const p of particles) {
    if (p.coin) drawItem(ctx, 'coin', p.x, p.y);
    else { ctx.fillStyle = p.color; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
  }

  for (const a of actors) {
    if (a.emote && time < a.emoteUntil) {
      const jump = Math.round(Math.abs(Math.sin(time * 7)) * 2);
      drawEmote(ctx, a.emote, a.x, a.y - 17 - jump - (a.carrying ? 12 : 0));
    }
  }

  // ------- 螢幕座標（文字）
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const near = !paused && player && !player.path.length ? nearbyInteractable() : null;
  for (const [id, it] of Object.entries(INTERACTABLES)) {
    if (!it.label) continue;
    drawPlaque(it.label[0] * T, it.label[1] * T, it.name, id === hoverStation || id === near);
  }
  drawPlaque(11 * T, 11.2 * T, '冒險者大廳', false);
  drawPlaque(23.5 * T, 23.6 * T, 'IINI 冒險者公會', false);
  drawPlaque(15 * T, 3.4 * T, '↑ 勇者雕像園', false); // 北牆後門（S130）
  drawPlaque((DOOR[0] + 1) * T, (ROWS - 2.6) * T, '↓ 回市政大樓', false);

  for (const a of actors) {
    if (a.isPet || !a.name) continue;
    const showName = a.isPlayer || a === hoverActor || !a.seated || Z <= 3;
    if (showName) drawTag(sx(a.x), sy(a.y + 2), a.name, a.isPlayer ? '#ffcd4b' : '#ffffff');
  }

  for (const a of actors) {
    if (!a.bubble || time >= a.bubbleUntil) continue;
    drawBubble(sx(a.x), sy(a.y - 18 - (a.emote && time < a.emoteUntil ? 14 : 0)) - 4, a.bubble);
  }

  // 有感謝信的雕像（thanks.ts）：頭上一顆上下飄的愛心泡泡、周圍閃金色星星（2026-12-01 使用者：遠看要明顯）
  ctx.save();
  ctx.setTransform(Z, 0, 0, Z, -cam.x * Z, -cam.y * Z);
  for (const st of STATUES) {
    if (!thanksFor(st.person)) continue;
    const cx = st.x * T + 8, topY = (st.y - 1) * T;
    drawEmote(ctx, EMOTE.heart, cx, topY + 6 + Math.round(Math.sin(time * 3 + st.x) * 2));
    for (let i = 0; i < 5; i++) {
      const p = (time * 0.6 + i * 0.2) % 1;
      if (Math.sin(time * 5 + i * 2.3) < 0.2) continue; // 一閃一閃
      ctx.fillStyle = i % 2 ? '#ffd86b' : '#ffffff';
      ctx.fillRect(Math.round(cx + Math.sin(i * 2.7 + time) * 9), Math.round(topY + 28 - p * 30), 1, 1);
    }
  }
  ctx.restore();

  // 雕像底下的名牌（使用者要求一直顯示）：只畫畫面上看得到的；雕像間隔 3 格，太長的名字截短（滑鼠指著才顯示全名）
  const hoverStatue = mouse && !paused && !hoverActor && !hoverStation ? statueAt(mouse) : null;
  ctx.font = `${Math.max(11, fontPx - 6)}px Cubic11`;
  const maxW = 3 * T * Z - 14;
  for (const st of STATUES) {
    const x = sx(st.x * T + 8), y = sy((st.y + 1) * T + 1);
    if (x < -maxW || x > canvas.width + maxW || y < -40 || y > canvas.height + 40) continue;
    let name = st.person.display_name;
    if (st !== hoverStatue && ctx.measureText(name).width > maxW) {
      while (name.length > 1 && ctx.measureText(name + '…').width > maxW) name = name.slice(0, -1);
      name += '…';
    }
    if (thanksFor(st.person)) drawTag(x, y, `💌 ${name}`, '#3e2219', '#ffcd4b'); // 有感謝信的名牌金底
    else drawTag(x, y, name, st.former ? '#c8c8b0' : '#ffffff');
  }

  if (hoverActor && !hoverActor.isPet) drawTag(sx(hoverActor.x), sy(hoverActor.y - 22) - fontPx, `點擊交談`, '#3e2219', '#ffcd4b');
  if (mouse && !paused && moundAt(mouse)) {
    drawTag(sx(ZARK_MOUND.x * T + 8), sy(ZARK_MOUND.y * T + 2) - fontPx, ZARK_MOUND.dug ? '📜 點擊打開卷軸' : '⛏ 點擊翻開泥土', '#3e2219', '#ffcd4b');
  }
  if (!paused && player && !player.path.length) {
    const npc = nearbyNpc();
    const statue = npc ? null : nearbyStatue();
    const label = npc ? `[E] 和 ${npc.name} 聊聊` : statue ? `[E] 看看 ${statue.person.display_name} 的雕像` : near ? `[E] ${INTERACTABLES[near].name}` : null;
    if (label && Math.floor(time * 2.2) % 2 === 0) drawTag(sx(player.x), sy(player.y + 2) + fontPx + 6, label, '#3e2219', '#ffcd4b');
  }

  for (const f of floaters) {
    ctx.font = `${fontPx + 6}px Cubic11`;
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(f.text).width;
    ctx.fillStyle = '#3e2219';
    ctx.fillText(f.text, sx(f.x) - w / 2 + 2, sy(f.y) + 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx(f.x) - w / 2, sy(f.y));
  }
}

function renderMinimap() {
  const s = mini.width / W;
  mctx.imageSmoothingEnabled = false;
  mctx.drawImage(staticLayer, 0, 0, mini.width, mini.height);
  for (const a of actors) {
    if (a.isPet) continue;
    mctx.fillStyle = a.isPlayer ? '#ffcd4b' : '#ffffff';
    const sz = a.isPlayer ? 4 : 2;
    mctx.fillRect(Math.round(a.x * s) - sz / 2, Math.round((a.y - top()) * s) - sz, sz, sz);
  }
  mctx.strokeStyle = '#ffcd4b';
  mctx.lineWidth = 1;
  mctx.strokeRect(Math.round(cam.x * s) + 0.5, Math.round((cam.y - top()) * s) + 0.5, Math.round(viewW * s), Math.round(viewH * s));
}

// ---------------------------------------------------------------- loop

let last = 0;
let stepT = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0);
  last = ts;
  time += dt;

  if (player) {
    let vx = 0, vy = 0;
    if (!paused) for (const k of keys) { const d = DIR_KEYS[k]; if (d) { vx += d[0]; vy += d[1]; } }
    for (const a of actors) a.moving = false;
    if (playerSeat != null && (vx || vy || player.path.length)) leaveSeat(); // 坐著按方向鍵、點地板、去站點就站起來走
    if (playerSeat != null) { const st = SEATS[playerSeat]; player.x = st.x; player.y = st.y; player.dir = 'down'; }
    if (vx || vy) {
      player.path = [];
      player.onArrive = null;
      const len = Math.hypot(vx, vy);
      const step = player.speed * dt;
      const nx = player.x + (vx / len) * step, ny = player.y + (vy / len) * step;
      if (!blockedAt(nx, player.y)) player.x = nx;
      if (!blockedAt(player.x, ny)) player.y = ny;
      player.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
      player.moving = true;
    }
    if (player.moving || player.path.length) {
      stepT += dt;
      if (stepT > 0.3) { stepT = 0; sfx.play('step'); }
    }
    for (const a of actors) {
      if (a.isPeer) updatePeer(a, dt);
      a.update(dt);
      if (a.isPet) updatePet(a, dt);
    }
    // 沿門外小徑走到地圖底就離開公會（S130，使用者要求；同 Esc、🚪）。人先站回大門內側，下次進來不會又被送出去
    if (!paused && toTile(player.x, player.y)[1] >= ROWS - 2) {
      leaveSeat();
      Object.assign(player, tileCenter(DOOR[0], 21), { path: [], onArrive: null, dir: 'up' });
      keys.clear();
      updateCamera(0, true);
      hooks.leave?.();
    }
    // 走上地下城樓梯就進去（使用者要求，不用點）。人先站回樓梯前，回來時不會又被送進去
    const [sx, sy] = INTERACTABLES.dungeon.rect;
    const [ptx, pty] = toTile(player.x, player.y);
    if (!paused && ptx === sx && pty === sy) {
      Object.assign(player, tileCenter(...INTERACTABLES.dungeon.spot), { path: [], onArrive: null, dir: 'up' });
      keys.clear();
      hooks.interact('dungeon');
    }
    // 走進異世界傳送門漩渦也直接觸發（S192，與地下城樓梯平行於同一列）
    if (INTERACTABLES.otherworld.rect) {
      const [ox, oy, ow] = INTERACTABLES.otherworld.rect;
      if (!paused && ptx >= ox && ptx < ox + ow && pty === oy) {
        Object.assign(player, tileCenter(...INTERACTABLES.otherworld.spot), { path: [], onArrive: null, dir: 'up' });
        keys.clear();
        hooks.interact('otherworld');
      }
    }
    updateCamera(dt, false);
  }

  for (const e of effects) e.t += dt;
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i];
    f.t += dt;
    if (f.t >= f.dur) { flyers.splice(i, 1); f.done?.(); }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.vy += 220 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 12 * dt; f.life -= dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }
  if (state.boardFlash > 0) state.boardFlash -= dt;

  render();
  renderMinimap();
  if (running) requestAnimationFrame(loop);
  else looping = false;
}

// 公會收起來時停掉迴圈（S130），打開再接著跑
let running = false;
let looping = false;
export function pause() { running = false; setPaused(true); }
export function resume() {
  setPaused(false);
  running = true;
  resize();
  if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(loop); }
}

export function start() {
  staticLayer = buildStatic([...state.peopleById.values()]);
  props = sortedProps();
  mini.width = W / 4;
  mini.height = (H - top()) / 4;
  resize();
  syncSelf();
  updateCamera(0, true);
}

export { COLS, ROWS };
export { SEATS as SEATS_DEBUG }; // playwright 用（S130-4）
export { STATUES as STATUES_DEBUG }; // playwright 用（S130）
