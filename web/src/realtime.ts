// 即時同步：連 /api/ws，別人改了資料就通知各頁面重新抓。
// 通知只說「哪種資料、哪張工單變了」（使用者決定），所以頁面自己決定要重抓什麼。
// 同一條連線也收送城市裡的多人狀態（S32，sendCity／onCity）。

import type { ElementCast, ElementEvent } from './city/spells/elements';

export interface ChangeEvent {
  type: 'changed' | 'resync';
  // issues、links、comments、attachments、sprints、users；resync 沒有
  resource?: string;
  key?: string;
  origin?: string;
}

// 每個分頁一個 id；api client 每個請求都帶 X-Client-Id，伺服器回傳的通知帶回來，自己造成的就忽略。
// crypto.randomUUID 只有 https 或 localhost 才有，內網用 http 部署時要退回亂數
export const clientId =
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const CLOSE_UNAUTHORIZED = 4401;
const handlers = new Set<(e: ChangeEvent) => void>();

// 城市多人在線：別人的狀態（from 是連線編號、user 是伺服器補的帳號 id，data 不可信）或某條連線斷了
export type CityEvent = { type: 'city'; from: number; user: number; data: unknown } | { type: 'left'; from: number } | { type: 'reset' };
const elementHandlers = new Set<(event: ElementEvent) => void>();
export function onElement(handler: (event: ElementEvent) => void) {
  elementHandlers.add(handler);
  return () => { elementHandlers.delete(handler); };
}
export function sendElement(data: ElementCast | { click: number }) {
  if (!socket || !ready || socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify({ type: 'element', room: cityRoom, data }));
  return true;
}

const cityHandlers = new Set<(e: CityEvent) => void>();
// 管理員在冒險者公會召回所有人（S136）：user 是誰召回的（伺服器補的）
const summonHandlers = new Set<(user: number) => void>();
// 工單標記（S240）：有人標記了自己、或自己在別的分頁標了已讀（伺服器只送給本人，不帶內容）
const mentionHandlers = new Set<() => void>();
// 公會地下城（S190）：同房的人互傳（伺服器只轉同房）；房號記著，重連後補送
export type BrawlEvent = { from: number; user: number; data: unknown };
const brawlHandlers = new Set<(e: BrawlEvent) => void>();
let brawlRoom = 0;
let ready = false;
let connId: number | null = null;
let socket: WebSocket | null = null;
let token: string | null = null;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let everConnected = false;

function emit(e: ChangeEvent) {
  handlers.forEach((h) => h(e));
}

function open() {
  if (!token) return;
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`;
  const ws = new WebSocket(url);
  socket = ws;
  // token 用第一則訊息送，不放網址（網址會進 access log）
  ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token }));
  ws.onmessage = (msg) => {
    if (socket !== ws) return;
    // 伺服器的 type 還有 ready（只在這裡處理），所以先當成任意字串
    const e = JSON.parse(msg.data) as Omit<ChangeEvent, 'type'> & { type: string };
    if (e.type === 'city' || e.type === 'left') {
      const ce = e as unknown as CityEvent;
      cityHandlers.forEach((h) => h(ce));
    } else if (e.type === 'element') {
      // 只收伺服器的獨立事件，玩家轉送的 city 資料不能宣告勝負。
      const { data } = e as unknown as { data: ElementEvent };
      elementHandlers.forEach(h => h(data));
    } else if (e.type === 'brawl') {
      const be = e as unknown as BrawlEvent;
      brawlHandlers.forEach((h) => h(be));
    } else if (e.type === 'summon') {
      const user = (e as { user?: number }).user;
      if (typeof user === 'number') summonHandlers.forEach((h) => h(user));
    } else if (e.type === 'mention') {
      mentionHandlers.forEach((h) => h());
    } else if (e.type === 'ready') {
      retry = 0;
      ready = true;
      connId = (e as { id?: number }).id ?? null;
      if (brawlRoom) ws.send(JSON.stringify({ type: 'brawl-room', room: brawlRoom }));
      // 重連成功：斷線期間可能漏了通知，叫各頁面整個重抓一次
      if (everConnected) {
        emit({ type: 'resync' });
        mentionHandlers.forEach((h) => h());
      }
      everConnected = true;
    } else if (e.type === 'changed' && e.origin !== clientId) {
      emit({ ...e, type: 'changed' });
    }
  };
  ws.onclose = (ev) => {
    if (socket !== ws) return;
    socket = null;
    ready = false;
    connId = null;
    cityHandlers.forEach((h) => h({ type: 'reset' }));
    // 只有 4401（token 失效：登出、被停用）不重連，等 start() 拿到新 token；
    // 4408（登入逾時）、1011（伺服器暫時出錯）、斷網都照常退避重連
    if (ev.code === CLOSE_UNAUTHORIZED || !token) return;
    retry = Math.min(retry + 1, 5);
    retryTimer = setTimeout(open, Math.min(1000 * 2 ** (retry - 1), 15000));
  };
}

// start 在登入後呼叫（換 token 會重連）；stop 在登出時呼叫
export function start(newToken: string) {
  if (import.meta.env.VITE_STATIC === 'on') return; // 展示版沒有後端，單人玩
  if (token === newToken && socket) return;
  stop();
  token = newToken;
  everConnected = false;
  open();
}

export function stop() {
  token = null;
  clearTimeout(retryTimer);
  const ws = socket;
  socket = null;
  ready = false;
  connId = null;
  ws?.close();
  cityHandlers.forEach((h) => h({ type: 'reset' }));
}

// 團隊城市（S225）：在哪座城市（團隊 id，0 預設城市）；每則 city 都帶，伺服器只轉給同一座城市的連線
let cityRoom = 0;
export function setCityRoom(room: number) {
  cityRoom = room;
}
// 冒險者公會全公司共用一間（S225 使用者決定）：公會的訊息走這個房間，不分團隊城市
export const GUILD_ROOM = -1;

// sendCity 送自己在城市裡的狀態；還沒登入好（連線中、斷線）就丟掉、回 false（帶著車流事件的話呼叫端要留著下次再送）
export function sendCity(data: object, room = cityRoom): boolean {
  if (!socket || !ready) return false;
  socket.send(JSON.stringify({ type: 'city', room, data }));
  return true;
}

// leaveCity 離開城市頁：伺服器不再轉別人的城市狀態過來（看板、Backlog 頁收了也只是丟掉）
export function leaveCity() {
  if (socket && ready) socket.send(JSON.stringify({ type: 'city-leave' }));
}

// connectionId 是自己這條連線的編號（伺服器在 ready 給的，從 1 起）；沒連上是 null。城市選車流主機用
export function connectionId(): number | null {
  return connId;
}

// 公會地下城（S190）：進房（0 離開）、送給同房的人、收同房的人送的（離開、斷線照樣走 onCity 的 left）
export function setBrawlRoom(room: number) {
  brawlRoom = room;
  if (socket && ready) socket.send(JSON.stringify({ type: 'brawl-room', room }));
}
export function sendBrawl(data: object): boolean {
  if (!socket || !ready || !brawlRoom) return false;
  socket.send(JSON.stringify({ type: 'brawl', data }));
  return true;
}
export function onBrawl(handler: (e: BrawlEvent) => void): () => void {
  brawlHandlers.add(handler);
  return () => brawlHandlers.delete(handler);
}

// onCity 收別人的城市狀態與離開；回傳取消訂閱
/** 管理員召回所有人到冒險者公會（S136）：在城市頁的 CityView 直接打開公會，其他頁的 SummonPrompt 跳通知。 */
export function onMention(handler: () => void): () => void {
  mentionHandlers.add(handler);
  return () => mentionHandlers.delete(handler);
}

export function onSummon(handler: (user: number) => void): () => void {
  summonHandlers.add(handler);
  return () => summonHandlers.delete(handler);
}

export function onCity(handler: (e: CityEvent) => void): () => void {
  cityHandlers.add(handler);
  return () => cityHandlers.delete(handler);
}

// notifyLocalChange：自己做了會影響很多張工單的操作（例如標籤改名）時，通知同一個分頁的頁面重抓；
// 自己造成的伺服器通知會被 origin 擋掉，所以要自己通知一次。沒帶單號：不會讓詳情面板跳「有人更新了」
export function notifyLocalChange(resource: string) {
  handlers.forEach((h) => h({ type: 'changed', resource }));
}

// onChange 收到別人造成的變更就呼叫 handler；回傳取消訂閱
export function onChange(handler: (e: ChangeEvent) => void): () => void {
  handlers.add(handler);
  return () => handlers.delete(handler);
}

// onDataChange：頁面用的版本，300ms 內的多個通知合併成一次重抓
export function onDataChange(reload: () => void, resources?: string[]): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const off = onChange((e) => {
    if (e.type === 'changed' && resources && !resources.includes(e.resource ?? '')) return;
    clearTimeout(timer);
    timer = setTimeout(reload, 300);
  });
  return () => {
    clearTimeout(timer);
    off();
  };
}
