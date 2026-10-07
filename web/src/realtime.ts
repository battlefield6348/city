// 即時同步：連 /api/ws，別人改了資料就通知各頁面重新抓。
// 通知只說「哪種資料、哪張單變了」（使用者決定），所以頁面自己決定要重抓什麼。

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
    // 伺服器的 type 還有 ready（只在這裡處理），所以先當成任意字串
    const e = JSON.parse(msg.data) as Omit<ChangeEvent, 'type'> & { type: string };
    if (e.type === 'ready') {
      retry = 0;
      // 重連成功：斷線期間可能漏了通知，叫各頁面整個重抓一次
      if (everConnected) emit({ type: 'resync' });
      everConnected = true;
    } else if (e.type === 'changed' && e.origin !== clientId) {
      emit({ ...e, type: 'changed' });
    }
  };
  ws.onclose = (ev) => {
    if (socket !== ws) return;
    socket = null;
    // 只有 4401（token 失效：登出、被停用）不重連，等 start() 拿到新 token；
    // 4408（登入逾時）、1011（伺服器暫時出錯）、斷網都照常退避重連
    if (ev.code === CLOSE_UNAUTHORIZED || !token) return;
    retry = Math.min(retry + 1, 5);
    retryTimer = setTimeout(open, Math.min(1000 * 2 ** (retry - 1), 15000));
  };
}

// start 在登入後呼叫（換 token 會重連）；stop 在登出時呼叫
export function start(newToken: string) {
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
  ws?.close();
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
