// 公會裡的聊天（S130，使用者要求保留聊天）：跟城市聊天同一個頻道——城市 WebSocket 的 {chat: 文字}（不保存，伺服器只轉給在城市頁的人），
// 公會裡講的城市裡的人看得到、城市裡講的公會裡也看得到；遊玩模式關閉時城市頁沒有聊天，公會裡照樣能聊。
// Enter 開輸入框、Enter 送出、Esc 取消（攔在輸入框上，不會順便關掉公會）；說話的人頭上冒泡泡（在公會裡的真人、或城市裡那個人的 NPC）。
import { CHAT_MAX, parseChat } from '@/city/peers';
import { onCity, sendCity } from '@/realtime';

import { root } from './dom';

const KEEP = 50; // 記憶體裡留幾則
const SHOW_MS = 10000; // 沒在打字時每則顯示多久

export interface ChatHooks {
  nameOf(user: number): string;
  myName(): string;
  /** 在說話的人頭上冒泡泡：from 是連線編號（null 是自己）。 */
  bubble(from: number | null, user: number | null, text: string): void;
  toast(msg: string): void;
}

const log = root.querySelector<HTMLDivElement>('#guild-chat-log')!;
const input = root.querySelector<HTMLInputElement>('#guild-chat-input')!;
input.maxLength = CHAT_MAX;
let hooks: ChatHooks | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const lines: { name: string; text: string; at: number }[] = [];

function render() {
  const now = Date.now();
  const typing = !input.classList.contains('hidden');
  log.replaceChildren(
    ...lines
      .filter((l) => typing || now - l.at < SHOW_MS)
      .slice(-8)
      .map((l) => {
        const row = document.createElement('div');
        row.className = 'guild-chat-line';
        const who = document.createElement('b');
        who.textContent = `${l.name}：`;
        row.append(who, l.text); // textContent：不當 HTML
        return row;
      })
  );
}

function add(name: string, text: string) {
  lines.push({ name, text, at: Date.now() });
  if (lines.length > KEEP) lines.shift();
  render();
}

/** 註冊收訊息（只做一次；公會收起來時也照樣記，打開時看得到剛剛的）。 */
export function initChat(h: ChatHooks) {
  if (hooks) return;
  hooks = h;
  onCity((e) => {
    if (e.type !== 'city') return;
    const text = parseChat(e.data);
    if (!text) return;
    add(h.nameOf(e.user), text);
    h.bubble(e.from, e.user, text);
  });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // 打字時的按鍵（含 Esc、數字、WASD）不給公會與城市
    if (e.isComposing) return; // 注音選字中的 Enter 不算
    if (e.key === 'Escape') closeInput();
    else if (e.key === 'Enter') {
      const text = input.value.trim().slice(0, CHAT_MAX);
      if (text) {
        if (!sendCity({ chat: text })) h.toast('連線中斷，訊息沒送出去');
        else {
          add(h.myName(), text);
          h.bubble(null, null, text);
        }
      }
      closeInput();
    }
  });
  input.addEventListener('blur', () => closeInput());
}

export function chatOpen() {
  return !input.classList.contains('hidden');
}

export function openInput() {
  input.classList.remove('hidden');
  input.value = '';
  input.focus();
  render();
}

function closeInput() {
  if (input.classList.contains('hidden')) return;
  input.classList.add('hidden');
  input.blur();
  render();
}

/** 公會打開時：每秒收掉過期的行。 */
export function startChat() {
  clearInterval(timer);
  timer = setInterval(render, 1000);
  render();
}

export function stopChat() {
  clearInterval(timer);
  closeInput();
}
