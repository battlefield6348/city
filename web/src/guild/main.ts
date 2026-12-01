// @ts-nocheck — shortcut: 原型 main.js 改寫（S130），還沒補型別
// 冒險者公會的進出點（S130）：CityView 從市政大樓選單打開（open）、公會裡 Esc 或🚪回選單（hooks.exit）。
// 原型的標題畫面拿掉；第一次打開才載資料、建地圖，之後再開只重新抓工單、接著跑。
import { root } from './dom';
import { state, loadAll, refreshIssues, on, personName, STATUS_LABEL, api } from './store';
import { preload, paintFace, CHARACTERS, EMOTE } from './art';
import * as game from './game';
import * as ui from './ui';
import * as sfx from './sfx';
import { onDataChange } from '@/realtime';
import { useAuthStore } from '@/stores/auth';
import { W, H, top } from './world';
import { initPresence, startPresence, stopPresence, notify, myConnection } from './presence';
import { thanksFor } from './thanks';
import { initChat, startChat, stopChat, openInput, chatOpen } from './chat';
import * as brawl from './brawl/main';
import { openDungeon, closeDungeon, isDungeonOpen, getDungeonRecord } from './dungeon';

const $ = (s) => root.querySelector(s);
let active = false;
let booted = null; // 第一次載入的 promise
let exitHook = () => {};
let offData = null;
let refreshTimer = null;

function updateHud() {
  const me = state.me;
  $('#hud-name').textContent = `${me.display_name}`;
  const sp = state.activeSprint, st = state.sprintStats;
  const mine = state.issues.filter((i) => i.assignee_id === me.id && i.status !== 'done').length;
  $('#hud-sprint').textContent = sp ? `${sp.name} · 剩 ${st?.daysLeft ?? '?'} 天 · 手上 ${mine} 張` : '目前沒有進行中的 Sprint';
  $('#hud-exp').style.width = `${Math.round((st?.ratio || 0) * 100)}%`;
  $('#hud-exp-text').textContent = st ? `Sprint ${st.done}/${st.total} 點` : 'Sprint';
}

// 點到在線的人：看他手上的任務、開一張委託給他（不在公會裡的人不會出現，點不到）
function talkTo(npc) {
  sfx.play('select');
  if (npc.isPet) return;
  const mine = state.issues.filter((i) => i.assignee_id === npc.personId && i.status !== 'done');
  const doing = mine.filter((i) => i.status === 'in_progress');
  const review = mine.filter((i) => i.status === 'in_review');
  const lines = [];
  if (doing.length) lines.push(`正在做：${doing.slice(0, 2).map((i) => `${i.key}「${i.summary}」`).join('、')}${doing.length > 2 ? ` 等 ${doing.length} 張` : ''}`);
  if (review.length) lines.push(`送驗中：${review.map((i) => i.key).join('、')}`);
  lines.push(mine.length ? `這期手上還有 ${mine.length} 張。` : '這期的任務都完成了。');
  ui.showDialog(npc.name, lines.join('\n'), [
    { label: '📋 看他的任務', fn: () => ui.openPanel('manage', { assignee: String(npc.personId) }) },
    { label: '📜 開一張委託給他', fn: () => game.touch('board', () => ui.openPanel('board', { prefill: `請 ${npc.name} ` })) },
    ...(review.length ? [{ label: '🔖 去驗收台看看', fn: () => go('review') }] : []),
    { label: '👋 先這樣', fn: () => game.npcEmote(npc.personId, EMOTE.smile) },
  ], npc.sprite);
}

// 勇者雕像園的雕像（S130）：誰、現在在哪；在職的可以看他的任務、開委託給他
function lookStatue(st) {
  sfx.play('select');
  const p = st.person;
  const where = ui.fameStatus(p);
  const letter = thanksFor(p);
  const quoteLine = st.quote ? `\n碑文：「${st.quote}」` : '';
  const baseText = st.isZark
    ? `${where}。${quoteLine}\n藤蔓爬滿了台座——仔細一看，紀念碑正下方的泥土似乎有被翻動過的痕跡…`
    : st.former
      ? `${where}。\n藤蔓爬滿了台座——曾經一起在公會裡奮戰過的冒險者。`
      : `${where}。\n雕像擦得亮亮的，台座上刻著他的名字。`;
  const text = baseText + (letter ? '\n台座前擺著花束和一封感謝信。' : '');
  ui.showDialog(`🗿 ${p.display_name}`, text, [
    ...(letter ? [{ label: '💌 Thank you', fn: () => ui.openPanel('thanks', { person: p, letter }) }] : []),
    ...(st.isZark ? [
      game.isZarkMoundDug()
        ? { label: '📜 打開土裡的神秘卷軸', fn: () => ui.openPanel('offboardingScroll') }
        : { label: '⛏ 翻開紀念碑下的泥土', fn: () => inspectZarkMound() },
    ] : []),
    ...(!st.former ? [
      { label: '📋 看他的任務', fn: () => ui.openPanel('manage', { assignee: String(p.id) }) },
      { label: '📜 開一張委託給他', fn: () => game.touch('board', () => ui.openPanel('board', { prefill: `請 ${p.display_name} ` })) },
    ] : []),
    { label: '📖 看完整名冊', fn: () => go('fame') },
    { label: '👋 先這樣', fn: () => {} },
  ], game.spriteOf(p));
}

function inspectZarkMound() {
  if (!game.isZarkMoundDug()) {
    game.digMound();
    sfx.play('chest');
    ui.showDialog('⛏ 翻動的泥土', '撥開紀念碑下鬆動的泥土，一卷發著微光的古卷軸露了出來！', [
      { label: '📜 展開神秘卷軸', fn: () => ui.openPanel('offboardingScroll') },
      { label: '先放著', fn: () => {} },
    ]);
    return;
  }
  ui.openPanel('offboardingScroll');
}

function go(id) {
  if (!active || !state.me) return;
  if (ui.isOpen()) ui.closePanel();
  sfx.play('select');
  if (id === 'avatar') return ui.openPanel('avatar'); // 不是站點，不用走過去
  game.touch(id, () => station(id));
}

// 異世界傳送門（S192）：雕像園北端東側的漩渦門，進入第一人稱奇幻 DOOM 迷宮
function enterOtherworldPrompt() {
  sfx.play('select');
  const rec = getDungeonRecord();
  const formerCount = [...state.peopleById.values()].filter((p) => p.removed || !p.active).length;
  const lore = formerCount > 0
    ? `旋轉的奇幻漩渦通往公會背後的異世界迷宮……據說有 ${formerCount} 位離去勇者的殘影仍徘徊其中。`
    : '旋轉的奇幻漩渦通往公會背後的異世界迷宮……準備好展開第一人稱冒險了嗎？';
  ui.showDialog(
    '🌀 異世界傳送門',
    `${lore}\n本機最高紀錄：B${rec.bestFloor}F · 擊殺 ${rec.bestKills} 隻魔物（已挑戰 ${rec.totalRuns ?? 0} 次）。`,
    [
      { label: '🌀 踏入異世界', fn: () => launchOtherworld() },
      { label: '🏆 異世界闖關紀錄', fn: () => ui.openPanel('otherworldRecords') },
      { label: '👋 先等等', fn: () => {} },
    ],
    game.player.sprite,
  );
}

function launchOtherworld() {
  if (!active || !state.me) return;
  const formerHeroes = [...state.peopleById.values()]
    .filter((p) => p.removed || !p.active)
    .map((p) => ({ id: p.id, name: p.display_name, sprite: game.spriteOf(p) }));
  game.pause();
  sfx.silence();
  openDungeon({
    container: root,
    playerName: state.me.display_name || '冒險者',
    playerSprite: game.spriteOf(state.me),
    formerHeroes,
    onExit: () => {
      if (!active) return;
      game.resume();
      sfx.unlock();
    },
  });
}

// 站點：地下城樓梯（S190）開橫向闖關、異世界傳送門（S192）開第一人稱奇幻迷宮，其他開公會視窗
function station(id) {
  if (id === 'otherworld') return enterOtherworldPrompt();
  if (id !== 'dungeon') return ui.openPanel(id);
  game.setPaused(true);
  brawl.open({ exit: () => game.setPaused(false) });
}

let hudBound = false; // 只綁一次（第一次 boot 失敗再開時 boot 會重跑）
function bindHud() {
  if (hudBound) return;
  hudBound = true;
  on('issues', updateHud);
  root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  const sfxBtn = $('#btn-sfx'), bgmBtn = $('#btn-bgm');
  sfxBtn.classList.toggle('off', !sfx.isSfxOn());
  bgmBtn.classList.toggle('off', !sfx.isBgmOn());
  sfxBtn.addEventListener('click', () => sfxBtn.classList.toggle('off', !sfx.toggleSfx()));
  bgmBtn.addEventListener('click', () => bgmBtn.classList.toggle('off', !sfx.toggleBgm()));
  $('#btn-help').addEventListener('click', () => ui.openPanel('help'));
  $('#btn-exit').addEventListener('click', () => exitHook());
  $('#btn-summon').addEventListener('click', summonAll);
  $('#hud-avatar').addEventListener('click', () => go('avatar'));
}

// 召回所有人（S136，管理員）：後端 POST /city/guild/summon 發即時同步的 summon，城市頁的人直接進公會、別頁的人跳通知
async function summonAll() {
  if (!window.confirm('把所有在線的人召回冒險者公會？\n（在城市裡的人會直接被帶進公會，在其他頁面的人會收到通知）')) return;
  try {
    await api.post('/city/guild/summon');
    ui.toast('📣 已召回所有在線的人', 'gold');
  } catch (e) {
    ui.toast(`召回失敗：${e.message}`, 'err');
  }
}

// 公會開著時才收按鍵（掛在 window 的 capture，城市自己的按鍵處理在城市暫停時本來就不動）
function onKey(e) {
  if (!active || isDungeonOpen()) return;
  if (ui.dialogKey(e)) { e.preventDefault(); return; }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (ui.isOpen()) ui.closePanel(); else exitHook(); // 沒有視窗時 Esc 回市政大樓選單
    return;
  }
  if (e.target.closest?.('input, textarea, select')) return;
  if (!state.me) return;
  const map = { 1: 'board', 2: 'manage', 3: 'sprint', 4: 'pantry', 5: 'desk', 6: 'review', 7: 'vault', 8: 'fame', 9: 'dungeon' };
  if (map[e.key]) { go(map[e.key]); return; }
  if (ui.isOpen()) return;
  // Enter 是聊天（同城市）；調查用 E 或空白鍵
  if (e.key === 'Enter' && !e.isComposing && !chatOpen()) { e.preventDefault(); openInput(); return; }
  if (['e', 'E', ' '].includes(e.key)) {
    e.preventDefault();
    if (!game.interactNearby()) game.playerEmote(EMOTE.question);
    return;
  }
  if (e.key === '?' || e.key === 'h') ui.openPanel('help');
}
window.addEventListener('keydown', onKey);
// 開發時給 playwright 讀（同 CityView 的 window.__city）
if (import.meta.env.DEV) window.__guild = { game, state };

function diffNotify(before, after) {
  const prev = new Map(before.map((i) => [i.key, i]));
  for (const i of after) {
    const p = prev.get(i.key);
    if (!p) { ui.toast(`📜 新委託 ${i.key}：${i.summary.slice(0, 24)}`); continue; }
    if (p.status !== i.status) {
      if (i.assignee_id) game.npcSay(i.assignee_id, `${i.key} → ${STATUS_LABEL[i.status]}`, 5);
      if (i.status === 'done') ui.toast(`🏆 ${personName(i.assignee_id)} 完成了 ${i.key}`, 'gold');
    }
  }
}

async function refresh() {
  if (!active || !state.me) return;
  const before = state.issues;
  try {
    await refreshIssues();
    game.syncSelf();
    diffNotify(before, state.issues);
  } catch { /* 下次再試 */ }
}

async function boot() {
  bindHud();
  await document.fonts.load('16px Cubic11').catch(() => {});
  await Promise.all([loadAll(), preload(CHARACTERS)]);
  game.setHooks({ interact: (id) => game.touch(id, () => station(id)), talk: talkTo, notify, myConnection, leave: () => exitHook(), statue: lookStatue, zarkMound: inspectZarkMound });
  // 在線的人（S130-4）：名字照伺服器補的帳號 id 查成員名單（不信對方送的），角色照他送的城市角色
  initPresence({
    mine: () => (state.me ? { ...game.myWire(), a: state.me.avatar ?? null } : null),
    // 角色先照他送的（已照 AVATARS 驗過；換頭像後成員名單要重抓才會變，照名單的話別人看不到他換），沒送才照成員名單
    upsert: (from, user, wire) => (wire.a && game.avatarChanged(user, wire.a), game.upsertPeer(from, user, personName(user), game.spriteOf({ id: user, avatar: wire.a ?? state.peopleById.get(user)?.avatar ?? null }), wire)),
    remove: game.removePeer,
    noticed: game.answerNotice,
    myUserId: () => state.me?.id ?? null,
    bounds: () => ({ w: W, h: H, seats: game.seatCount(), minY: top() }),
  });
  initChat({
    nameOf: personName,
    myName: () => state.me?.display_name ?? '我',
    bubble: game.chatBubble,
    toast: (m) => ui.toast(m, 'err'),
  });
  game.start();
  paintFace($('#hud-avatar'), game.player.sprite);
  updateHud();
}

// 同一分頁登出換帳號（SPA 不重新整理）：重抓資料、換掉自己的角色
async function reload() {
  await loadAll();
  game.resetSelf();
  game.syncSelf();
  paintFace($('#hud-avatar'), game.player.sprite);
  updateHud();
}

let generation = 0; // 開關的次數：await 回來時已經被關掉（或又開了一次）就不接著做

/** 打開公會（S130）。hooks.exit：公會裡要離開時呼叫（CityView 收起公會、回到市政大樓選單）。 */
export async function open(hooks) {
  exitHook = hooks.exit;
  if (active) return;
  const gen = ++generation;
  active = true;
  root.style.display = '';
  const loading = $('#guild-loading');
  loading.classList.remove('err');
  loading.classList.toggle('hidden', !!state.me);
  sfx.unlock();
  try {
    if (!booted) booted = boot();
    await booted;
    const uid = useAuthStore().user?.id;
    if (uid != null && uid !== state.me?.id) await (booted = reload());
  } catch (e) {
    booted = null; // 下次打開再試
    loading.textContent = `進不了公會：${e.message}（Esc 回市政大樓）`;
    loading.classList.add('err');
    return;
  }
  if (gen !== generation || !active) return;
  $('#btn-summon').hidden = !useAuthStore().isAdmin; // 換帳號時也跟著變
  loading.classList.add('hidden');
  game.resume();
  startPresence();
  startChat();
  // 別人改了工單（看板、Backlog、其他公會的人）跟著重抓；再加 30 秒一次保底
  offData = onDataChange(refresh, ['issues', 'sprints']);
  refreshTimer = setInterval(refresh, 30000);
  void refresh();
  game.playerEmote(EMOTE.happy);
  const review = state.issues.filter((i) => i.reporter_id === state.me.id && i.status === 'in_review');
  if (review.length) setTimeout(() => ui.toast(`🔖 驗收台上有 ${review.length} 張你開的單`, 'gold'), 1200);
}

/** 收起公會：停掉畫面與背景音樂（之後 open 從原位接著跑）。 */
export function close() {
  if (!active) return;
  generation++;
  active = false;
  root.style.display = 'none';
  ui.closePanel();
  ui.closeDialog(true);
  if (brawl.isOpen()) brawl.close();
  closeDungeon();
  game.pause();
  if (booted) stopPresence();
  stopChat();
  sfx.silence();
  offData?.();
  offData = null;
  clearInterval(refreshTimer);
}
