// 公會地下城（S190）的進出點：公會大廳樓梯按 E 打開（open），Esc 或結算後回公會（hooks.exit）。
// 畫面掛在 #guild-root 裡（沿用公會的字型與按鈕樣式），自己一張畫布、自己一個迴圈；按鍵在開著時全部吃掉，公會收不到。
import { root } from '../dom';
import { personName } from '../store';
import { esc } from '../ui';
import { api } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import * as sfx from '../sfx';
import { UPGRADE_LABEL, MAX_PLAYERS, isBoss, type Upgrade } from './rules';
import { VIEW_H, VIEW_W, type Input } from './sim';
import { SAY_MAX } from './wire';
import * as ses from './session';
import { draw } from './view';

const el = document.createElement('div');
el.id = 'brawl-root';
el.style.cssText = 'position:absolute;inset:0;z-index:60;display:none;background:#120c10;align-items:center;justify-content:center;';
el.innerHTML = `
  <canvas width="${VIEW_W}" height="${VIEW_H}" style="image-rendering:pixelated;display:block"></canvas>
  <div data-panel class="hud-box" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:320px;max-width:90vw;padding:16px;display:none;text-align:center;line-height:1.8"></div>
  <input data-say class="hud-box" placeholder="說點什麼，Enter 送出、Esc 取消" style="position:absolute;left:50%;bottom:34px;transform:translateX(-50%);width:min(360px,90vw);padding:6px 10px;display:none;font:inherit;color:#fff8e0">
  <div data-hint style="position:absolute;left:0;right:0;bottom:8px;text-align:center;color:#d8c8b0;font-size:13px;pointer-events:none">
    方向鍵移動　Z 攻擊／撿起丟出　A 飛鏢　X 跳　連按兩下左右跑步（按反方向停）　C 絕招（S 換招）　Enter 打字　按住 E 救人　Esc 離開
  </div>`;
root.appendChild(el);
const canvas = el.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
const panel = el.querySelector<HTMLDivElement>('[data-panel]')!;
const sayBox = el.querySelector<HTMLInputElement>('[data-say]')!;
sayBox.maxLength = SAY_MAX;
const typing = () => sayBox.style.display !== 'none';
function closeSay() { sayBox.value = ''; sayBox.style.display = 'none'; sayBox.blur(); }

let active = false;
let raf = 0;
let last = 0;
let exitHook = () => {};
const held = new Set<string>();
const pressed = new Set<string>();
const lastTap: Record<string, number> = {};
let run = false;
let tap = 0;
let panelKey = '';

export const isOpen = () => active;

// 畫布用螢幕實際解析度（不是 320×180 再放大）：像素圖關掉平滑照樣方方正正，文字才不會被放大成糊糊的方塊
let scale = 1;
function fit() {
  const k = Math.max(1, Math.floor(Math.min(innerWidth / VIEW_W, (innerHeight - 40) / VIEW_H)));
  scale = k * (window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW_W * scale);
  canvas.height = Math.round(VIEW_H * scale);
  canvas.style.width = `${VIEW_W * k}px`;
  canvas.style.height = `${VIEW_H * k}px`;
}

/** 打開地下城（樓梯按 E）：先看房間清單。 */
export function open(hooks: { exit(): void }) {
  exitHook = hooks.exit;
  if (active) return;
  active = true;
  ses.init();
  const me = useAuthStore().user;
  ses.s.myUser = me?.id ?? 0;
  ses.s.avatar = me?.avatar ?? null;
  ses.setHooks({ onOver: report, sfx: (n) => sfx.play(n) });
  el.style.display = 'flex';
  fit();
  last = performance.now();
  panelKey = '';
  raf = requestAnimationFrame(loop);
  sfx.play('open');
}

export function close() {
  if (!active) return;
  closeSay();
  active = false;
  ses.leave();
  cancelAnimationFrame(raf);
  el.style.display = 'none';
  held.clear();
  exitHook();
}

function input(): Input {
  const inp: Input = {
    dx: (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0),
    dy: (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0),
    atk: pressed.has('z'), jump: pressed.has('x'), special: pressed.has('c'), shoot: pressed.has('a'), swap: pressed.has('s'), run, tap,
  };
  pressed.clear();
  run = false;
  tap = 0;
  return inp;
}

function loop(now: number) {
  if (!active) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ses.step(ses.s.screen === 'play' && !ses.s.pick ? input() : (pressed.clear(), { dx: 0, dy: 0, atk: false, jump: false, run: false, tap: 0, shoot: false, special: false }), held.has('e'), dt);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (ses.s.screen === 'play') draw(ctx);
  else { ctx.fillStyle = '#120c10'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  renderPanel();
  raf = requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- 選單（房間、升級、結算）

let result: { stage: number; kills: number; maxCombo: number; best: boolean | null; err: string } | null = null;

async function report(stage: number, kills: number, maxCombo: number) {
  result = { stage, kills, maxCombo, best: null, err: '' };
  sfx.play('chest');
  try {
    const r = await api<{ best: boolean }>('POST', '/city/brawl/records', { stage, kills, max_combo: maxCombo });
    if (result) result.best = r.best;
  } catch (e) {
    if (result) result.err = `紀錄沒存到：${(e as Error).message}`;
  }
}

function renderPanel() {
  const s = ses.s;
  let key: string;
  let html = '';
  const waiting = s.world?.ph === 'wait';
  if (s.screen === 'lobby' || waiting) {
    const rooms = ses.lobbyList();
    key = `lobby|${s.room}|${s.members.join(',')}|${s.room ? '' : rooms.map((r) => `${r.room}:${r.host}:${r.n}`).join(',')}|${s.notice}`; // 進房後不看清單，不然清單一變就重畫、按鈕點不到
    if (key !== panelKey) {
      if (!s.room) {
        html = `<h3>⚔️ 地下城</h3>${s.notice ? `<p style="color:#ff9a7a">${esc(s.notice)}</p>` : ''}
          <p>最多 ${MAX_PLAYERS} 人一起闖；一個人也能直接開打。</p>
          <div style="margin:8px 0">${rooms.length ? rooms.map((r) => `<div>${esc(personName(r.user))} 的房（${r.n}/${MAX_PLAYERS}）
            <button class="px-btn" data-join="${r.room}:${r.host}" ${r.n >= MAX_PLAYERS ? 'disabled' : ''}>加入</button></div>`).join('') : '<p style="opacity:.7">目前沒有等待中的房</p>'}</div>
          <button class="px-btn action" data-act="create">🚪 開新房</button> <button class="px-btn" data-act="exit">離開</button>`;
      } else {
        const names = s.members.map((c) => (c === s.me ? '我' : esc(personName(s.peers.get(c)?.user ?? 0))));
        const waiting = !s.members.includes(s.me);
        html = `<h3>⚔️ ${ses.isHost() ? '我的房' : '等待開局'}</h3>
          <p>${waiting ? '加入中…' : `隊伍（${s.members.length}/${MAX_PLAYERS}）：${names.join('、')}`}</p>
          ${ses.isHost() ? '<button class="px-btn action" data-act="start">▶ 開始</button> ' : '<p style="opacity:.7">等房主按開始</p>'}
          <button class="px-btn" data-act="leave">離開房間</button>`;
      }
    }
  } else if (s.pick) {
    key = `pick|${s.world?.s}|${s.pick.join(',')}`;
    if (key !== panelKey) {
      html = `<h3>第 ${s.world?.s} 段過關！選一個升級${s.world && isBoss(s.world.s) ? '（Boss 段，效果加倍）' : ''}</h3>
        <div style="display:flex;gap:8px;justify-content:center;margin-top:8px">${s.pick.map((u, i) => `<button class="px-btn action" data-pick="${u}"><span class="key">${i + 1}</span>${UPGRADE_LABEL[u]}</button>`).join('')}</div>`;
    }
  } else if (s.over && result) {
    key = `over|${result.best}|${result.err}`;
    if (key !== panelKey) {
      html = `<h3>💀 全隊倒下</h3><p>到達第 ${result.stage} 段　擊倒 ${result.kills}　最高連擊 ${result.maxCombo}</p>
        <p>${result.err ? esc(result.err) : result.best === null ? '存紀錄中…' : result.best ? '🏆 新紀錄！' : '沒破自己的紀錄'}</p>
        <button class="px-btn action" data-act="again">回房間清單</button> <button class="px-btn" data-act="exit">回公會</button>`;
    }
  } else {
    key = '';
  }
  if (key === panelKey) return;
  panelKey = key;
  panel.style.display = key ? 'block' : 'none';
  panel.style.top = waiting ? '8px' : '50%'; // 暖身區：房間面板移到上方，不擋場地
  panel.style.transform = waiting ? 'translateX(-50%)' : 'translate(-50%,-50%)';
  panel.innerHTML = html;
  panel.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => click(b)));
}

function click(b: HTMLButtonElement) {
  sfx.play('select');
  const s = ses.s;
  if (b.dataset.join) {
    const [room, host] = b.dataset.join.split(':').map(Number);
    if (!ses.joinRoom(room!, host!)) s.notice = '連線中，稍後再試';
    return;
  }
  if (b.dataset.pick) { ses.choose(b.dataset.pick as Upgrade); return; }
  switch (b.dataset.act) {
    case 'create': if (!ses.createRoom()) s.notice = '連線中，稍後再試'; break;
    case 'start': ses.start(); break;
    case 'leave': case 'again': result = null; ses.leave(); break;
    case 'exit': close(); break;
  }
}

// ---------------------------------------------------------------- 按鍵（開著時全部吃掉，公會收不到）

function onKey(e: KeyboardEvent) {
  if (!active) return;
  if (e.target === sayBox) { // 打字中：Enter 送出、Esc 取消，按鍵不給公會（公會的 Enter 也是聊天）
    e.stopImmediatePropagation();
    if (e.type !== 'keydown' || e.isComposing) return;
    if (e.key === 'Enter') { ses.say(sayBox.value); closeSay(); e.preventDefault(); }
    else if (e.key === 'Escape') { closeSay(); e.preventDefault(); }
    return;
  }
  if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select')) return;
  e.stopImmediatePropagation();
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (e.type === 'keyup') { held.delete(k); return; }
  e.preventDefault();
  if (k === 'Enter' && ses.s.screen === 'play' && ses.s.room && !typing()) {
    held.clear();
    sayBox.style.display = 'block';
    sayBox.focus();
    return;
  }
  if (k === 'Escape') {
    if (ses.s.screen === 'play' && !ses.s.over && ses.s.world?.ph !== 'wait' && !window.confirm('離開地下城？這局不會存紀錄')) return;
    close();
    return;
  }
  if (ses.s.pick && ['1', '2', '3'].includes(k)) {
    const u = ses.s.pick[Number(k) - 1];
    if (u) ses.choose(u);
    return;
  }
  if (e.repeat) return;
  if (k === 'ArrowLeft' || k === 'ArrowRight') {
    const now = performance.now();
    tap = k === 'ArrowRight' ? 1 : -1;
    if (now - (lastTap[k] ?? 0) < 250) run = true;
    lastTap[k] = now;
  }
  held.add(k);
  pressed.add(k);
}
window.addEventListener('keydown', onKey, true);
window.addEventListener('keyup', onKey, true);
window.addEventListener('resize', () => active && fit());
// 開發時給 playwright 讀（同公會的 window.__guild）
if (import.meta.env.DEV) (window as unknown as { __brawl: unknown }).__brawl = ses;
