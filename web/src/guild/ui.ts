// @ts-nocheck — shortcut: 原型 forInterview/iini-pixel-office 的 ui.js 照原樣搬進來（S130），還沒補型別；要大改這個檔時再補
// DOM 視窗：布告欄（派發委託）、各站點清單、檔案室、會議桌、酒館、對話框

import './dom'; // 元素要先建好（見 dom.ts）
import {
  api, state, refreshIssues, openSprints, assignablePeople, personName,
  TYPE_LABEL, TYPE_ICON, TYPE_COLOR, STATUS_LABEL, PRIO_LABEL, PRIO_COLOR,
} from './store';
import { paintFace, EMOTE } from './art';
import * as sfx from './sfx';
import * as game from './game';
import { getDungeonRecord } from './dungeon';
import { AVATARS, avatarOf } from '@/city/avatars';
import { useAuthStore } from '@/stores/auth';
import { cityUserIds } from './presence';
import { OFFBOARDING_SCROLL, renderOffboardingScrollHtml } from '@/city/offboardingScroll';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const layer = $('#panel-layer');
const panel = $('#panel');
let current = null;

// ---------------------------------------------------------------- toast

export function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), kind === 'err' ? 6000 : 3500);
}

// ---------------------------------------------------------------- options

const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(label)}</option>`;
const typeOptions = (sel) => Object.keys(TYPE_LABEL).map((k) => opt(k, `${TYPE_ICON[k]} ${TYPE_LABEL[k]}`, sel)).join('');
const statusOptions = (sel) => Object.keys(STATUS_LABEL).map((k) => opt(k, STATUS_LABEL[k], sel)).join('');
const prioOptions = (sel) => Object.keys(PRIO_LABEL).map((k) => opt(k, PRIO_LABEL[k], sel)).join('');
const peopleOptions = (sel) => opt('', '— 未指派 —', sel ?? '') + assignablePeople().map((p) => opt(p.id, p.display_name, sel)).join('');
const epicOptions = (sel) => opt('', '— 無 —', sel ?? '') + state.epics.map((e) => opt(e.key, `${e.key} ${e.summary}`, sel)).join('');
const sprintOptions = (sel) => opt('', 'Backlog（不排）', sel ?? '') + openSprints().map((s) => opt(s.id, `${s.name}${s.state === 'active' ? '（進行中）' : ''}`, sel)).join('');
const keep = (inner) => opt('__keep', '（不變）', '__keep') + inner;

function md(src) {
  const inline = (s) => s
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => (/^https?:/.test(u) ? `<a href="${u}" target="_blank" rel="noopener">${t}</a>` : t)); // S130：附件要帶 token，站內 /api/ 連結只顯示文字
  const out = [];
  let inList = false;
  for (const raw of esc(src || '').split('\n')) {
    const line = raw.trimEnd();
    const li = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
    if (li) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${inline(li[1].replace(/^\[ \]/, '☐').replace(/^\[x\]/i, '☑'))}</li>`);
      continue;
    }
    if (inList) { out.push('</ul>'); inList = false; }
    const hd = line.match(/^#{1,6}\s+(.*)$/);
    if (hd) out.push(`<h3>${inline(hd[1])}</h3>`);
    else if (line) out.push(`<div>${inline(line)}</div>`);
    else out.push('<div style="height:6px"></div>');
  }
  if (inList) out.push('</ul>');
  return out.join('') || '<span class="muted">（沒有描述）</span>';
}

// ---------------------------------------------------------------- 視窗框架

export function isOpen() { return Boolean(current) || !$('#dialog').classList.contains('hidden'); }

const BUILDERS = {};

export function openPanel(id, opts = {}) {
  closeDialog(true);
  current = id;
  panel.innerHTML = '';
  panel.className = `panel panel-${id}`;
  layer.classList.remove('hidden');
  game.setPaused(true);
  sfx.play('open');
  BUILDERS[id](opts);
  $$('[data-close]', panel).forEach((b) => b.addEventListener('click', closePanel));
}

export function closePanel() {
  if (!current) return;
  current = null;
  layer.classList.add('hidden');
  panel.innerHTML = '';
  game.setPaused(false);
  sfx.play('close');
}

layer.addEventListener('mousedown', (e) => { if (e.target === layer) closePanel(); });

function head(title, sub) {
  return `<div class="panel-head"><div><span class="panel-title">${title}</span><span class="panel-sub">${sub}</span></div>
    <button class="px-btn small" data-close>✕ 關閉 (Esc)</button></div>`;
}

const shortSum = (s, n = 34) => (s.length > n ? s.slice(0, n) + '…' : s);

function issueRow(i, actions = '') {
  return `<div class="quest-row" data-key="${i.key}" style="--prio:${PRIO_COLOR[i.priority]}">
    <img class="quest-icon" src="${import.meta.env.BASE_URL}guild/assets/Items/Scroll/${i.type === 'bug' ? 'ScrollFire' : i.type === 'feature' ? 'ScrollThunder' : i.type === 'story' ? 'ScrollPlant' : 'ScrollEmpty'}.png" alt="">
    <div class="quest-main">
      <div class="quest-k"><span class="tag" style="background:${TYPE_COLOR[i.type]}">${TYPE_LABEL[i.type]}</span>${i.key} · ${PRIO_LABEL[i.priority]}${i.story_points != null ? ` · ${i.story_points} 點` : ''}${i.due_date ? ` · ⏰${i.due_date.slice(5)}` : ''}</div>
      <div class="quest-s">${esc(i.summary)}</div>
      <div class="quest-m">👤 ${esc(personName(i.assignee_id))}</div>
    </div>
    <div class="quest-act"><button class="px-btn small" data-detail="${i.key}">詳細</button>${actions}</div>
  </div>`;
}

function bindRows(root) {
  $$('[data-detail]', root).forEach((b) => b.addEventListener('click', () => openPanel('manage', { key: b.dataset.detail })));
}

// 搬運：關掉視窗 → 角色把卷軸從 A 站拿去 B 站 → 放下時更新 IINI
function carryIssue(issue, from, to, body, doneMsg) {
  closePanel();
  game.carry(issue, from, to, async () => {
    try {
      await api.patch(`/issues/${issue.key}`, body);
      toast(doneMsg, body.status === 'done' ? 'gold' : 'ok');
      if (body.status === 'done') { sfx.play('chest'); game.coinBurst('vault'); game.celebrate('vault', 'QUEST CLEAR!'); }
      else sfx.play('confirm');
      await refreshIssues().catch(() => {});
      game.syncSelf();
      if (issue.assignee_id && issue.assignee_id !== state.me.id) game.npcEmote(issue.assignee_id, body.status === 'done' ? EMOTE.heart : EMOTE.exclaim);
    } catch (e) {
      sfx.play('error');
      toast(`${issue.key} 更新失敗：${e.message}`, 'err');
      game.playerEmote(EMOTE.question);
    }
  });
}

// ---------------------------------------------------------------- 布告欄：派發委託

const EXAMPLES = [
  '請 ryan 修正數據平台 CSV 匯入 Location 失敗，緊急，週五前，3 點，排進這個 sprint',
  '幫我開一張單給 Julia：檢驗戰情室 帳號權限畫面設計 #UIUX',
  '把 IINI-1048 改成驗收中，留言：已在測試站驗證',
  'yuying 後端推播排程 API 下週三前',
];

let entries = [''];
let drafts = [];

BUILDERS.board = (opts) => {
  const llm = state.config?.llm;
  if (opts.prefill) entries = [opts.prefill];
  else if (!entries.some((e) => e.trim())) entries = [''];
  drafts = [];
  panel.innerHTML = head('📜 委託布告欄', '把需求寫在委託單上，可以一次寫很多張') + `
    <div class="board-scroll scroll" id="board-scroll">
      <section class="parch">
        <div class="parch-title"><span>✒ 新委託單</span><span class="ai-badge ${llm ? 'llm' : ''}">${llm ? `AI：${esc(state.config.llmModel || 'LLM')}` : llm === false ? 'AI：規則解析' : 'AI 擬稿'}</span></div>
        <div id="entries"></div>
        <button class="px-btn paper-add" id="btn-add">＋ 再寫一張委託單</button>
        <div class="examples">試試看：${EXAMPLES.map((e, i) => `<a href="#" data-ex="${i}">${esc(e.slice(0, 16))}…</a>`).join('')}</div>
        <div class="notes" id="draft-notes"></div>
      </section>
      <section id="drafts-wrap" class="hidden">
        <div class="sec-title">🔮 AI 擬好的委託卷軸（可以再修改）</div>
        <div id="drafts"></div>
      </section>
      <section>
        <div class="sec-title">📌 布告欄上的委託 <span class="muted" id="pinned-count"></span></div>
        <div id="pinned"></div>
      </section>
    </div>
    <div class="board-foot">
      <span class="muted" id="board-hint">Ctrl + Enter 交給 AI 擬稿</span>
      <button class="px-btn gold" id="btn-draft">🔮 交給 AI 擬稿</button>
      <button class="px-btn green hidden" id="btn-post">📌 張貼</button>
    </div>`;

  renderEntries();
  renderPinned();
  $('#btn-add').addEventListener('click', () => { entries.push(''); renderEntries(true); sfx.play('blip'); });
  $$('[data-ex]', panel).forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const empty = entries.findIndex((x) => !x.trim());
    if (empty >= 0) entries[empty] = EXAMPLES[a.dataset.ex]; else entries.push(EXAMPLES[a.dataset.ex]);
    renderEntries();
    sfx.play('blip');
  }));
  $('#btn-draft').addEventListener('click', runDraft);
  $('#btn-post').addEventListener('click', postDrafts);
};

function renderEntries(focusLast) {
  const box = $('#entries');
  box.innerHTML = entries.map((v, i) => `
    <div class="entry">
      <div class="entry-head"><span>委託單 #${i + 1}</span>${entries.length > 1 ? `<button class="px-btn small red" data-rm="${i}">撕掉</button>` : ''}</div>
      <textarea class="px-textarea entry-text" rows="3" data-i="${i}" placeholder="例如：請 ryan 修正 CSV 匯入失敗，緊急，週五前，3 點，排進這個 sprint">${esc(v)}</textarea>
    </div>`).join('');
  $$('.entry-text', box).forEach((t) => {
    const fit = () => { t.style.height = 'auto'; t.style.height = Math.min(320, t.scrollHeight + 4) + 'px'; };
    fit();
    t.addEventListener('input', () => { entries[+t.dataset.i] = t.value; fit(); });
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runDraft(); } });
  });
  $$('[data-rm]', box).forEach((b) => b.addEventListener('click', () => { entries.splice(+b.dataset.rm, 1); renderEntries(); sfx.play('close'); }));
  const list = $$('.entry-text', box);
  const target = focusLast ? list[list.length - 1] : list.find((t) => !t.value) || list[0];
  setTimeout(() => { target?.focus(); target?.setSelectionRange(target.value.length, target.value.length); if (focusLast) target?.scrollIntoView({ block: 'center' }); }, 30);
}

function renderPinned() {
  const box = $('#pinned');
  const pinned = state.issues.filter((i) => i.status === 'todo' || i.status === 'idea');
  $('#pinned-count').textContent = `（${pinned.length}）`;
  if (!pinned.length) { box.innerHTML = '<div class="empty-hint">布告欄目前是空的</div>'; return; }
  box.innerHTML = pinned.map((i) => issueRow(i, `<button class="px-btn small gold" data-take="${i.key}">接下 → 我的座位</button>`)).join('');
  bindRows(box);
  $$('[data-take]', box).forEach((b) => b.addEventListener('click', () => {
    const iss = state.issues.find((i) => i.key === b.dataset.take);
    const body = { status: 'in_progress' };
    if (iss.assignee_id == null) body.assignee_id = state.me.id;
    carryIssue(iss, 'board', 'desk', body, `⚒ ${iss.key} 開工`);
  }));
}

async function runDraft() {
  const texts = entries.map((e) => e.trim()).filter(Boolean);
  if (!texts.length) { toast('先在委託單上寫點東西', 'err'); sfx.play('error'); return; }
  const btn = $('#btn-draft');
  btn.disabled = true;
  btn.textContent = '🔮 擬稿中…';
  sfx.play('magic');
  const notes = [];
  const actions = [];
  try {
    for (const [n, text] of texts.entries()) {
      $('#board-hint').textContent = `擬稿中 ${n + 1}/${texts.length}…`;
      const res = await api.draft(text);
      if (!current) return;
      actions.push(...res.actions);
      for (const note of res.notes || []) notes.push(texts.length > 1 ? `#${n + 1} ${note}` : note);
      if (!res.actions.length) notes.push(`#${n + 1} 看不出要做什麼，可以寫得更具體一點`);
    }
    drafts = actions.map((a) => ({ action: a, status: 'pending' }));
    $('#draft-notes').innerHTML = notes.map((n) => `⚠ ${esc(n)}`).join('<br>');
    renderDrafts();
    sfx.play(actions.length ? 'confirm' : 'error');
    if (actions.length) $('#drafts-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    toast('AI 擬稿失敗：' + e.message, 'err');
    sfx.play('error');
  } finally {
    if (current === 'board') {
      btn.disabled = false;
      btn.textContent = '🔮 重新擬稿';
      $('#board-hint').textContent = 'Ctrl + Enter 交給 AI 擬稿';
    }
  }
}

function draftCardHtml(d, idx) {
  const a = d.action;
  const opLabel = { create: '新委託', update: '修改委託', comment: '留言' }[a.op];
  const stamp = d.status === 'ok' ? `<div class="stamp ok">已張貼 ${esc(d.resultKey || '')}</div>` : d.status === 'err' ? '<div class="stamp">失敗</div>' : '';
  let body = '';
  if (a.op === 'create') {
    const f = a.fields;
    body = `<div class="grid">
      <label class="fld wide">標題<input class="px-input" data-f="summary" value="${esc(f.summary)}"></label>
      <label class="fld">類型<select class="px-select" data-f="type">${typeOptions(f.type)}</select></label>
      <label class="fld">優先度<select class="px-select" data-f="priority">${prioOptions(f.priority)}</select></label>
      <label class="fld">負責人<select class="px-select" data-f="assignee_id">${peopleOptions(f.assignee_id)}</select></label>
      <label class="fld">點數<input class="px-input" type="number" step="0.5" min="0" data-f="story_points" value="${f.story_points ?? ''}"></label>
      <label class="fld half">所屬 Epic / 父單<select class="px-select" data-f="parent_key">${epicOptions(f.parent_key)}${f.parent_key && !state.epics.some((e) => e.key === f.parent_key) ? opt(f.parent_key, f.parent_key, f.parent_key) : ''}</select></label>
      <label class="fld">Sprint<select class="px-select" data-f="sprint_id">${sprintOptions(f.sprint_id)}</select></label>
      <label class="fld">截止日<input class="px-input" type="date" data-f="due_date" value="${f.due_date || ''}"></label>
      <label class="fld wide">標籤（逗號分隔）<input class="px-input" data-f="labels" value="${esc((f.labels || []).join(', '))}"></label>
      <label class="fld wide">描述（Markdown）<textarea class="px-textarea" rows="3" data-f="description">${esc(f.description)}</textarea></label>
    </div>`;
  } else if (a.op === 'update') {
    const f = a.fields;
    const cur = state.issues.find((i) => i.key === a.key);
    const sel = (k, fallback = '__keep') => (k in f ? (f[k] ?? '') : fallback);
    body = `<div style="margin-bottom:8px"><b>${esc(a.key)}</b> ${esc(cur?.summary || '')}</div>
      <div class="grid">
        <label class="fld">狀態<select class="px-select" data-f="status">${keep(statusOptions(sel('status')))}</select></label>
        <label class="fld">優先度<select class="px-select" data-f="priority">${keep(prioOptions(sel('priority')))}</select></label>
        <label class="fld">負責人<select class="px-select" data-f="assignee_id">${keep(peopleOptions(sel('assignee_id')))}</select></label>
        <label class="fld">Sprint<select class="px-select" data-f="sprint_id">${keep(sprintOptions(sel('sprint_id')))}</select></label>
        ${'summary' in f ? `<label class="fld wide">標題<input class="px-input" data-f="summary" value="${esc(f.summary)}"></label>` : ''}
        ${'story_points' in f ? `<label class="fld">點數<input class="px-input" type="number" step="0.5" data-f="story_points" value="${f.story_points ?? ''}"></label>` : ''}
        ${'due_date' in f ? `<label class="fld">截止日<input class="px-input" type="date" data-f="due_date" value="${f.due_date || ''}"></label>` : ''}
      </div>`;
  } else {
    body = `<div style="margin-bottom:8px"><b>${esc(a.key)}</b></div>
      <label class="fld">留言內容<textarea class="px-textarea" rows="3" data-f="body">${esc(a.body)}</textarea></label>`;
  }
  return `<div class="draft ${d.status === 'ok' ? 'done' : ''}" data-idx="${idx}">
    <div class="draft-head"><span class="draft-op ${a.op}">${opLabel}</span>
      <span>${d.status === 'pending' ? `<button class="px-btn small red" data-del="${idx}">撕掉</button>` : ''}</span></div>
    ${body}${stamp}<div class="draft-result">${esc(d.error || '')}</div></div>`;
}

function renderDrafts() {
  const wrap = $('#drafts-wrap');
  const box = $('#drafts');
  const pending = drafts.filter((d) => d.status !== 'ok').length;
  wrap.classList.toggle('hidden', !drafts.length);
  box.innerHTML = drafts.map(draftCardHtml).join('');
  $$('[data-del]', box).forEach((b) => b.addEventListener('click', () => { drafts.splice(+b.dataset.del, 1); sfx.play('close'); renderDrafts(); }));
  const post = $('#btn-post');
  post.classList.toggle('hidden', !pending);
  post.textContent = `📌 張貼 ${pending} 張`;
}

function readFields(card) {
  const out = {};
  for (const el of $$('[data-f]', card)) out[el.dataset.f] = el.value;
  return out;
}

function createPayload(f) {
  const body = { type: f.type, summary: f.summary.trim(), priority: f.priority };
  if (f.description.trim()) body.description = f.description;
  if (f.assignee_id) body.assignee_id = Number(f.assignee_id);
  if (f.parent_key) body.parent_key = f.parent_key;
  if (f.sprint_id && ['story', 'task', 'bug', 'feature'].includes(f.type)) body.sprint_id = Number(f.sprint_id);
  if (f.due_date) body.due_date = f.due_date;
  if (f.story_points !== '' && f.type !== 'epic') body.story_points = Number(f.story_points);
  const labels = f.labels.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
  if (labels.length) body.labels = labels;
  return body;
}

function updatePayload(f) {
  const body = {};
  for (const [k, v] of Object.entries(f)) {
    if (v === '__keep') continue;
    if (k === 'assignee_id' || k === 'sprint_id') body[k] = v === '' ? null : Number(v);
    else if (k === 'story_points') body[k] = v === '' ? null : Number(v);
    else if (k === 'due_date') body[k] = v || null;
    else body[k] = v;
  }
  return body;
}

async function postDrafts() {
  const btn = $('#btn-post');
  btn.disabled = true;
  btn.textContent = '📌 張貼中…';
  const cards = $$('.draft', panel);
  const assignees = new Set();
  for (const card of cards) {
    const d = drafts[+card.dataset.idx];
    if (!d || d.status === 'ok') continue;
    const f = readFields(card);
    try {
      if (d.action.op === 'create') {
        if (!f.summary.trim()) throw new Error('標題不能空白');
        const res = await api.post('/issues', createPayload(f));
        d.resultKey = res.key;
        if (res.assignee_id) assignees.add(res.assignee_id);
      } else if (d.action.op === 'update') {
        const body = updatePayload(f);
        if (!Object.keys(body).length) throw new Error('沒有要修改的欄位');
        await api.patch(`/issues/${d.action.key}`, body);
        d.resultKey = d.action.key;
        if (body.assignee_id) assignees.add(body.assignee_id);
      } else {
        await api.post(`/issues/${d.action.key}/comments`, { body: f.body });
        d.resultKey = d.action.key;
      }
      d.status = 'ok';
      d.error = '';
    } catch (e) {
      d.status = 'err';
      d.error = '✗ ' + e.message;
    }
  }
  if (!current) return;
  btn.disabled = false;
  renderDrafts();
  const ok = drafts.filter((d) => d.status === 'ok');
  const bad = drafts.filter((d) => d.status === 'err').length;
  if (!ok.length) { sfx.play('error'); return; }
  sfx.play('success');
  toast(`📌 已張貼：${ok.map((d) => d.resultKey).join('、')}${bad ? `（${bad} 張失敗）` : ''}`, bad ? '' : 'ok');
  await refreshIssues().catch(() => {});
  game.syncSelf();
  if (bad) { renderPinned(); return; }
  entries = [''];
  closePanel();
  game.pinToBoard(ok.length);
  for (const id of assignees) if (id !== state.me.id) setTimeout(() => game.notifyAssignee(id), 1600);
}

// ---------------------------------------------------------------- 站點：我的座位 / 驗收台 / 寶庫

function station(title, sub, html) {
  panel.innerHTML = head(title, sub) + `<div class="station-body scroll">${html}</div>`;
  bindRows(panel);
}

BUILDERS.desk = () => {
  const mine = state.issues.filter((i) => i.assignee_id === state.me.id);
  const doing = mine.filter((i) => i.status === 'in_progress');
  const todo = mine.filter((i) => i.status === 'todo' || i.status === 'idea');
  station('🪑 我的座位', '手上的卷軸：做完就帶去驗收台', `
    <div class="sec-title">⚒ 進行中（${doing.length}）</div>
    ${doing.map((i) => issueRow(i, `<button class="px-btn small gold" data-send="${i.key}">帶去驗收台 →</button>`)).join('') || '<div class="empty-hint">桌上沒有進行中的卷軸</div>'}
    <div class="sec-title">📜 指派給我、還在布告欄上（${todo.length}）</div>
    ${todo.map((i) => issueRow(i, `<button class="px-btn small" data-start="${i.key}">去布告欄拿 →</button>`)).join('') || '<div class="empty-hint">沒有</div>'}`);
  $$('[data-send]', panel).forEach((b) => b.addEventListener('click', () => {
    const iss = state.issues.find((i) => i.key === b.dataset.send);
    carryIssue(iss, 'desk', 'review', { status: 'in_review' }, `📨 ${iss.key} 送到驗收台`);
  }));
  $$('[data-start]', panel).forEach((b) => b.addEventListener('click', () => {
    const iss = state.issues.find((i) => i.key === b.dataset.start);
    carryIssue(iss, 'board', 'desk', { status: 'in_progress' }, `⚒ ${iss.key} 開工`);
  }));
};

BUILDERS.review = () => {
  const list = state.issues.filter((i) => i.status === 'in_review');
  station('🔖 驗收台', '送驗的卷軸：確認沒問題就蓋章送進寶庫', `
    ${list.map((i) => issueRow(i, `<button class="px-btn small gold" data-pass="${i.key}">蓋章 → 寶庫</button><button class="px-btn small" data-back="${i.key}">退回</button>`)).join('') || '<div class="empty-hint">驗收台上沒有卷軸</div>'}`);
  $$('[data-pass]', panel).forEach((b) => b.addEventListener('click', () => {
    const iss = state.issues.find((i) => i.key === b.dataset.pass);
    carryIssue(iss, 'review', 'vault', { status: 'done' }, `🏆 ${iss.key} 完成`);
  }));
  $$('[data-back]', panel).forEach((b) => b.addEventListener('click', async () => {
    const iss = state.issues.find((i) => i.key === b.dataset.back);
    try {
      await api.patch(`/issues/${iss.key}`, { status: 'in_progress' });
      toast(`↩ ${iss.key} 退回進行中`);
      sfx.play('close');
      await refreshIssues();
      game.syncSelf();
      openPanel('review');
    } catch (e) { toast('退回失敗：' + e.message, 'err'); sfx.play('error'); }
  }));
};

BUILDERS.vault = () => {
  const list = state.issues.filter((i) => i.status === 'done');
  const pts = list.reduce((s, i) => s + (i.story_points || 0), 0);
  sfx.play('chest');
  game.coinBurst('vault');
  station('🏆 榮譽寶庫', `本期完成 ${list.length} 張 · ${pts} 點`, `
    ${list.map((i) => issueRow(i)).join('') || '<div class="empty-hint">寶庫還是空的，一起加油</div>'}`);
};

// ---------------------------------------------------------------- 公會檔案室（看板）

const COLS = ['idea', 'todo', 'in_progress', 'in_review', 'done'];
let mgr = null;

BUILDERS.manage = (opts) => {
  mgr = { scope: opts.scope || 'active', type: '', assignee: opts.assignee ?? '', q: '', issues: [], selected: null };
  panel.innerHTML = head('📚 公會檔案室', '所有委託卷宗 · 拖曳卡片換狀態 · 點卡片看詳細、修改、留言') + `
    <div class="panel-body">
      <div class="manage-wrap">
        <div class="toolbar">
          <select class="px-select" id="m-scope">
            ${opt('active', '⚔ 進行中 Sprint', mgr.scope)}${opt('mine', '🧙 我的未完成', mgr.scope)}${opt('backlog', '📦 Backlog', mgr.scope)}${opt('search', '🔍 全部（搜尋）', mgr.scope)}
          </select>
          <select class="px-select" id="m-type">${opt('', '全部類型', '')}${Object.keys(TYPE_LABEL).map((k) => opt(k, `${TYPE_ICON[k]} ${TYPE_LABEL[k]}`, '')).join('')}</select>
          <select class="px-select" id="m-assignee">${opt('', '全部成員', mgr.assignee)}${opt('none', '未指派', mgr.assignee)}${assignablePeople().map((p) => opt(p.id, p.display_name, mgr.assignee)).join('')}</select>
          <input class="px-input" id="m-q" placeholder="關鍵字或單號" style="width:180px">
          <button class="px-btn small" id="m-refresh">🔄 重新整理</button>
          <span id="m-count" class="muted" style="font-size:13px"></span>
        </div>
        <div class="kanban" id="kanban"></div>
      </div>
      <div class="detail hidden" id="detail"></div>
    </div>`;
  $('#m-scope').addEventListener('change', (e) => { mgr.scope = e.target.value; loadManage(); });
  $('#m-type').addEventListener('change', (e) => { mgr.type = e.target.value; loadManage(); });
  $('#m-assignee').addEventListener('change', (e) => { mgr.assignee = e.target.value; loadManage(); });
  let qt;
  $('#m-q').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { mgr.q = e.target.value.trim(); loadManage(); }, 400); });
  $('#m-refresh').addEventListener('click', () => { sfx.play('blip'); loadManage(); });
  loadManage().then(() => { if (opts.key) openDetail(opts.key); });
};

async function loadManage() {
  const params = new URLSearchParams();
  if (mgr.scope === 'active') params.set('sprint', 'active');
  if (mgr.scope === 'backlog') { params.set('sprint', 'none'); params.set('status', 'idea,todo,in_progress,in_review'); }
  if (mgr.scope === 'mine') { params.set('assignee', state.me.id); params.set('status', 'idea,todo,in_progress,in_review'); }
  if (mgr.type) params.set('type', mgr.type);
  if (mgr.assignee && mgr.scope !== 'mine') params.set('assignee', mgr.assignee);
  if (mgr.q) params.set('q', mgr.q);
  const kb = $('#kanban');
  if (mgr.scope === 'search' && !mgr.q && !mgr.type && !mgr.assignee) {
    kb.innerHTML = '<div class="empty-hint" style="flex:1">輸入關鍵字、選類型或成員來搜尋全部工單</div>';
    $('#m-count').textContent = '';
    return;
  }
  kb.innerHTML = '<div class="empty-hint" style="flex:1">讀取中…</div>';
  try {
    let list = await api.get('/issues?' + params.toString());
    if (!mgr.type) list = list.filter((i) => i.type !== 'epic');
    mgr.issues = list;
    renderKanban();
  } catch (e) {
    kb.innerHTML = `<div class="empty-hint" style="flex:1">讀取失敗：${esc(e.message)}</div>`;
  }
}

function cardHtml(i) {
  const epic = i.epic_key ? state.epics.find((e) => e.key === i.epic_key) : null;
  return `<div class="card ${mgr.selected === i.key ? 'sel' : ''}" draggable="true" data-key="${i.key}" style="--prio:${PRIO_COLOR[i.priority]}">
    <div class="k"><span><span class="tag" style="background:${TYPE_COLOR[i.type]}">${TYPE_LABEL[i.type]}</span>${i.key}</span><span>${i.story_points != null ? i.story_points + ' 點' : ''}</span></div>
    <div class="s">${esc(i.summary)}</div>
    <div class="m"><span>👤 ${esc(personName(i.assignee_id))}</span><span>${i.children_total ? `☑ ${i.children_done}/${i.children_total}` : ''}${i.due_date ? ` ⏰${i.due_date.slice(5)}` : ''}</span></div>
    ${epic ? `<div class="m" style="margin-top:2px"><span>👑 ${esc(shortSum(epic.summary, 18))}</span></div>` : ''}
  </div>`;
}

function renderKanban() {
  const kb = $('#kanban');
  const cols = COLS.filter((c) => c !== 'idea' || mgr.issues.some((i) => i.status === 'idea'));
  $('#m-count').textContent = `共 ${mgr.issues.length} 張`;
  kb.innerHTML = cols.map((s) => {
    const items = mgr.issues.filter((i) => i.status === s);
    return `<div class="col" data-status="${s}"><div class="col-head"><span>${STATUS_LABEL[s]}</span><span>${items.length}</span></div>
      <div class="col-body scroll">${items.map(cardHtml).join('')}</div></div>`;
  }).join('');

  $$('.card', kb).forEach((c) => {
    c.addEventListener('click', () => openDetail(c.dataset.key));
    c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', c.dataset.key); c.style.opacity = '.5'; });
    c.addEventListener('dragend', () => { c.style.opacity = ''; });
  });
  $$('.col', kb).forEach((col) => {
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drop'); });
    col.addEventListener('dragleave', () => col.classList.remove('drop'));
    col.addEventListener('drop', async (e) => {
      e.preventDefault();
      col.classList.remove('drop');
      const key = e.dataTransfer.getData('text/plain');
      const iss = mgr.issues.find((i) => i.key === key);
      const status = col.dataset.status;
      if (!iss || iss.status === status) return;
      const prev = iss.status;
      iss.status = status;
      renderKanban();
      try {
        await api.patch(`/issues/${key}`, { status });
        sfx.play(status === 'done' ? 'coin' : 'confirm');
        toast(`${key} → ${STATUS_LABEL[status]}`, status === 'done' ? 'gold' : 'ok');
        if (status === 'done') game.celebrate('vault', 'QUEST CLEAR!');
        refreshIssues().then(() => game.syncSelf()).catch(() => {});
        if (mgr.selected === key) openDetail(key);
      } catch (err) {
        iss.status = prev;
        renderKanban();
        sfx.play('error');
        toast(`${key} 更新失敗：${err.message}`, 'err');
      }
    });
  });
}

async function openDetail(key) {
  mgr.selected = key;
  $$('.card', panel).forEach((c) => c.classList.toggle('sel', c.dataset.key === key));
  const box = $('#detail');
  box.classList.remove('hidden');
  box.innerHTML = '<div class="detail-body">讀取中…</div>';
  sfx.play('select');
  try {
    const [iss, comments] = await Promise.all([api.get(`/issues/${key}`), api.get(`/issues/${key}/comments`)]);
    if (mgr?.selected !== key) return;
    renderDetail(iss, comments);
  } catch (e) {
    box.innerHTML = `<div class="detail-body">讀取失敗：${esc(e.message)}</div>`;
  }
}

function renderDetail(iss, comments) {
  const box = $('#detail');
  const canChild = ['story', 'task', 'bug', 'feature'].includes(iss.type);
  box.innerHTML = `
    <div class="panel-head" style="padding:8px 12px">
      <span class="gold">${TYPE_ICON[iss.type]} ${iss.key}</span>
      <button class="px-btn small" id="d-close">✕</button>
    </div>
    <div class="detail-body scroll">
      ${iss.parent_key ? `<div class="muted" style="font-size:13px">↖ <a href="#" data-open="${iss.parent_key}">${iss.parent_key}</a> ${esc(iss.parent_summary || '')}</div>` : ''}
      <label class="fld">標題<input class="px-input" data-f="summary" value="${esc(iss.summary)}"></label>
      <div class="grid">
        <label class="fld">狀態<select class="px-select" data-f="status">${statusOptions(iss.status)}</select></label>
        <label class="fld">優先度<select class="px-select" data-f="priority">${prioOptions(iss.priority)}</select></label>
        <label class="fld">類型<select class="px-select" data-f="type">${typeOptions(iss.type)}</select></label>
        <label class="fld">負責人<select class="px-select" data-f="assignee_id">${peopleOptions(iss.assignee_id ?? '')}</select></label>
        <label class="fld">Sprint<select class="px-select" data-f="sprint_id">${sprintOptions(iss.sprint_id ?? '')}</select></label>
        <label class="fld">點數<input class="px-input" type="number" step="0.5" min="0" data-f="story_points" value="${iss.story_points ?? ''}"></label>
        <label class="fld">截止日<input class="px-input" type="date" data-f="due_date" value="${iss.due_date || ''}"></label>
        <label class="fld">標籤<input class="px-input" data-f="labels" value="${esc((iss.labels || []).join(', '))}"></label>
      </div>
      <h3>描述 <a href="#" id="d-edit-desc" style="font-size:12px">✎ 編輯</a></h3>
      <div class="md" id="d-md">${md(iss.description)}</div>
      <textarea class="px-textarea hidden" rows="10" data-f="description">${esc(iss.description || '')}</textarea>
      <button class="px-btn gold" id="d-save">💾 儲存修改</button>
      ${iss.children?.length || canChild ? `<h3>子任務 ${iss.children?.length ? `(${iss.children.filter((c) => c.status === 'done').length}/${iss.children.length})` : ''}</h3>` : ''}
      ${(iss.children || []).map((c) => `<div class="child" data-open="${c.key}"><span>${STATUS_LABEL[c.status].split(' ')[0]} ${c.key} ${esc(c.summary)}</span><span>${esc(personName(c.assignee_id))}</span></div>`).join('')}
      ${canChild ? `<div style="display:flex;gap:6px"><input class="px-input" id="d-child" placeholder="新增子任務標題…"><button class="px-btn small" id="d-add-child">＋</button></div>` : ''}
      ${iss.links?.length ? `<h3>關聯</h3>${iss.links.map((l) => `<div class="child" data-open="${l.issue.key}"><span>${l.direction === 'inward' ? '←' : '→'} ${l.type} ${l.issue.key} ${esc(l.issue.summary)}</span></div>`).join('')}` : ''}
      <h3>留言（${comments.length}）</h3>
      ${comments.map((c) => `<div class="comment"><div class="who">${esc(personName(c.author_id))} · ${new Date(c.created_at).toLocaleString('zh-TW', { hour12: false })}</div><div>${md(c.body)}</div></div>`).join('')}
      <textarea class="px-textarea" id="d-comment" rows="3" placeholder="寫下留言（Markdown）"></textarea>
      <button class="px-btn" id="d-send">💬 送出留言</button>
    </div>`;

  $('#d-close').addEventListener('click', () => { box.classList.add('hidden'); mgr.selected = null; $$('.card.sel', panel).forEach((c) => c.classList.remove('sel')); });
  $$('[data-open]', box).forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); openDetail(el.dataset.open); }));
  $('#d-edit-desc').addEventListener('click', (e) => {
    e.preventDefault();
    $('#d-md').classList.toggle('hidden');
    $('[data-f="description"]', box).classList.toggle('hidden');
  });

  $('#d-save').addEventListener('click', async () => {
    const f = readFields(box);
    const body = {};
    const cmp = (k, v, orig) => { if (String(v ?? '') !== String(orig ?? '')) body[k] = v; };
    cmp('summary', f.summary.trim(), iss.summary);
    cmp('status', f.status, iss.status);
    cmp('priority', f.priority, iss.priority);
    cmp('type', f.type, iss.type);
    cmp('assignee_id', f.assignee_id === '' ? null : Number(f.assignee_id), iss.assignee_id);
    cmp('sprint_id', f.sprint_id === '' ? null : Number(f.sprint_id), iss.sprint_id);
    cmp('story_points', f.story_points === '' ? null : Number(f.story_points), iss.story_points);
    cmp('due_date', f.due_date || null, iss.due_date);
    cmp('description', f.description, iss.description || '');
    const labels = f.labels.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    if (labels.join('\u0000') !== (iss.labels || []).join('\u0000')) body.labels = labels;
    if (!Object.keys(body).length) { toast('沒有變更'); return; }
    try {
      await api.patch(`/issues/${iss.key}`, body);
      sfx.play(body.status === 'done' ? 'coin' : 'confirm');
      toast(`💾 ${iss.key} 已更新`, 'ok');
      if (body.status === 'done') game.celebrate('vault', 'QUEST CLEAR!');
      if (body.assignee_id && body.assignee_id !== state.me.id) game.notifyAssignee(body.assignee_id);
      await loadManage();
      openDetail(iss.key);
      refreshIssues().then(() => game.syncSelf()).catch(() => {});
    } catch (e) {
      sfx.play('error');
      toast('更新失敗：' + e.message, 'err');
    }
  });

  $('#d-add-child')?.addEventListener('click', async () => {
    const summary = $('#d-child').value.trim();
    if (!summary) return;
    try {
      const res = await api.post('/issues', { type: 'subtask', summary, parent_key: iss.key, assignee_id: iss.assignee_id ?? undefined });
      sfx.play('success');
      toast(`＋ 子任務 ${res.key}`, 'ok');
      openDetail(iss.key);
    } catch (e) {
      sfx.play('error');
      toast('新增失敗：' + e.message, 'err');
    }
  });

  $('#d-send').addEventListener('click', async () => {
    const text = $('#d-comment').value.trim();
    if (!text) return;
    try {
      await api.post(`/issues/${iss.key}/comments`, { body: text });
      sfx.play('confirm');
      toast('💬 留言已送出', 'ok');
      openDetail(iss.key);
    } catch (e) {
      sfx.play('error');
      toast('留言失敗：' + e.message, 'err');
    }
  });
}

// ---------------------------------------------------------------- 作戰會議桌（Sprint）

BUILDERS.sprint = () => {
  const sp = state.activeSprint;
  const st = state.sprintStats;
  if (!sp || !st) {
    panel.innerHTML = head('🗺 作戰會議桌', '') + '<div class="help-body">目前沒有進行中的 Sprint。</div>';
    return;
  }
  const issues = state.issues.filter((i) => i.type !== 'epic');
  const by = (s) => issues.filter((i) => i.status === s).length;
  const members = new Map();
  for (const i of issues) {
    const k = i.assignee_id ?? 'none';
    if (!members.has(k)) members.set(k, { id: i.assignee_id, items: [] });
    members.get(k).items.push(i);
  }
  const memberRows = [...members.values()].sort((a, b) => b.items.length - a.items.length);
  const epics = new Map();
  for (const i of issues) {
    const k = i.epic_key || '—';
    if (!epics.has(k)) epics.set(k, []);
    epics.get(k).push(i);
  }
  const seg = (items, s, color) => {
    const n = items.filter((i) => i.status === s).length;
    return n ? `<i style="width:${(n / items.length) * 100}%;background:${color}" title="${STATUS_LABEL[s]} ${n}"></i>` : '';
  };
  const bar = (items) => `<div class="mini-bar">${seg(items, 'done', '#4caf50')}${seg(items, 'in_review', '#9a45ef')}${seg(items, 'in_progress', '#4fa4f7')}${seg(items, 'todo', '#c0b49a')}${seg(items, 'idea', '#ffe08a')}</div>`;

  panel.innerHTML = head('🗺 作戰會議桌', `${sp.start_date || ''} ~ ${sp.end_date || ''}`) + `
    <div class="sprint-body scroll">
      <div>
        <div class="wb-title">${esc(sp.name)}</div>
        <div class="wb-sub">${sp.goal ? esc(sp.goal) + ' · ' : ''}剩下 ${st.daysLeft ?? '?'} 天 · 時間進度 ${Math.round(st.timeRatio * 100)}%</div>
        <div>點數完成度</div>
        <div class="big-bar"><div style="width:${st.ratio * 100}%"></div><span>${st.done} / ${st.total} 點（${Math.round(st.ratio * 100)}%）</span></div>
        <div class="stat-row">
          <div class="stat">📜 待辦<b>${by('todo') + by('idea')}</b></div>
          <div class="stat">⚒ 進行中<b style="color:#2b6fc4">${by('in_progress')}</b></div>
          <div class="stat">🔖 驗收中<b style="color:#7a35c8">${by('in_review')}</b></div>
          <div class="stat">🏆 完成<b style="color:#2f8f4a">${by('done')}</b></div>
        </div>
        <div style="margin-bottom:8px">👑 Epic 進度</div>
        ${[...epics.entries()].map(([k, items]) => {
          const e = state.epics.find((x) => x.key === k);
          return `<div class="epic-row"><div style="display:flex;justify-content:space-between"><span>${esc(e ? e.summary : '未歸屬 Epic')}</span><span>${items.filter((i) => i.status === 'done').length}/${items.length}</span></div>${bar(items)}</div>`;
        }).join('')}
      </div>
      <div>
        <div style="margin-bottom:10px">🧭 夥伴們的進度（點名字看任務）</div>
        ${memberRows.map((m) => `<div class="member-row" data-person="${m.id ?? ''}" style="cursor:pointer">
            <canvas width="38" height="38" data-face="${m.id ?? ''}"></canvas>
            <span>${esc(personName(m.id))}</span>${bar(m.items)}
            <span style="text-align:right">${m.items.filter((i) => i.status === 'done').length}/${m.items.length} · ${m.items.reduce((s, i) => s + (i.story_points || 0), 0)}點</span>
          </div>`).join('')}
        <div style="font-size:12px;margin-top:12px"><span style="color:#4caf50">■</span> 完成　<span style="color:#9a45ef">■</span> 驗收中　<span style="color:#4fa4f7">■</span> 進行中　<span style="color:#c0b49a">■</span> 待辦</div>
      </div>
    </div>`;
  $$('canvas[data-face]', panel).forEach((c) => {
    if (c.dataset.face) paintFace(c, game.spriteFor(Number(c.dataset.face)));
  });
  $$('[data-person]', panel).forEach((r) => r.addEventListener('click', () => openPanel('manage', { assignee: r.dataset.person || 'none' })));
};

// ---------------------------------------------------------------- 酒館（匿名留言）

BUILDERS.pantry = async () => {
  panel.innerHTML = head('🍺 酒館', '匿名留言板 · 每人每分鐘一則 · 不能提到成員姓名') + `
    <div class="gossip-body">
      <div class="gossip-list scroll" id="g-list">讀取中…</div>
      <div class="gossip-side">
        <div>點杯飲料，看看大家在聊什麼</div>
        <textarea class="px-textarea" id="g-text" rows="5" maxlength="300" placeholder="想說的話（1～300 字）"></textarea>
        <button class="px-btn gold" id="g-send">🗣 匿名留言</button>
        <div class="notes">系統會擋下成員姓名、帳號與聯絡資訊。</div>
      </div>
    </div>`;
  const load = async () => {
    try {
      const res = await api.get('/city/gossip');
      const list = $('#g-list');
      if (!list) return;
      list.innerHTML = res.items.length
        ? res.items.map((g) => `<div class="gossip-item">${esc(g.body).replace(/\n/g, '<br>')}</div>`).join('')
        : '<div class="empty-hint">酒館今天很安靜</div>';
    } catch (e) {
      const list = $('#g-list');
      if (list) list.textContent = '讀取失敗：' + e.message;
    }
  };
  $('#g-send').addEventListener('click', async () => {
    const body = $('#g-text').value.trim();
    if (!body) return;
    try {
      await api.post('/city/gossip', { body });
      $('#g-text').value = '';
      sfx.play('coin');
      toast('🗣 留言已送出', 'ok');
      load();
    } catch (e) {
      sfx.play('error');
      toast(e.status === 429 ? '一分鐘只能留一則，稍等一下' : '送出失敗：' + e.message, 'err');
    }
  });
  load();
};

// 勇者雕像園的名冊（S130，使用者要求，站點 fame：北牆後門出去、雕像園入口的石碑）：所有待過這個系統的人，含停用、已移除（離職、帳號關閉）的，看得到以前有哪些夥伴。
// 資料是 /people（本來就含停用與移除的帳號，舊單才顯示得出名字）；頭像照他的城市角色（spriteOf）。
const FAME_TAG = { here: ['⚔ 在公會裡', '#3c6e34'], city: ['🏙 在城市中', '#2f6a8a'], active: ['在職', '#5a6a8a'], inactive: ['已停用', '#8a6a4a'], removed: ['已離開', '#7a2a24'] };
BUILDERS.fame = () => {
  panel.innerHTML = head('🗿 勇者雕像園', '所有待過公會的冒險者，包含已經離開的夥伴；花園裡每個人都有一座雕像') + '<div class="fame-wall scroll" id="g-fame" data-testid="guild-fame"></div>';
  renderFame();
  sfx.play('chest');
};

BUILDERS.offboardingScroll = () => {
  panel.innerHTML = head(`📜 ${OFFBOARDING_SCROLL.title}`, OFFBOARDING_SCROLL.subtitle)
    + `<div class="scroll" data-testid="guild-offboarding-scroll">${renderOffboardingScrollHtml()}</div>`;
  sfx.play('chest');
};

// 換頭像（S130，使用者要求）：12 個城市角色（avatars.ts）的像素頭像，點了用網站同一支 PUT /me/avatar 存（auth.setAvatar），
// 城市的 3D 角色也跟著換（CityView 監聽 auth.user）；公會裡自己的角色與 HUD 頭像馬上換，別人照下一則在線狀態的 a 換
BUILDERS.avatar = () => {
  const cur = avatarOf(state.me);
  panel.innerHTML = head('🪞 換頭像', '選一個角色：公會與城市都會換成它') + `<div class="fame-wall scroll"><div class="fame-grid">${AVATARS.map((a) => `
      <button class="fame-card avatar-pick ${a === cur ? 'sel' : ''}" data-avatar="${a}" aria-pressed="${a === cur}">
        <canvas width="38" height="38" data-face-of="${a}"></canvas>
        <div class="fame-name">${a === cur ? '✔ 現在用的' : '　'}</div>
      </button>`).join('')}</div></div>`;
  $$('[data-face-of]', panel).forEach((c) => paintFace(c, game.spriteOf({ id: state.me.id, avatar: c.dataset.faceOf })));
  $$('[data-avatar]', panel).forEach((b) => b.addEventListener('click', async () => {
    const a = b.dataset.avatar;
    if (a === avatarOf(state.me)) return closePanel();
    try {
      await useAuthStore().setAvatar(a);
      state.me = { ...state.me, avatar: a };
      game.setMySprite(game.spriteOf(state.me));
      game.avatarChanged(state.me.id, a);
      paintFace($('#hud-avatar'), game.player.sprite);
      sfx.play('success');
      toast('🪞 換好頭像了', 'ok');
      closePanel();
    } catch (e) {
      sfx.play('error');
      toast('換頭像失敗：' + e.message, 'err');
    }
  }));
};

/** 這個人現在的狀態文字（雕像的對話框用）。 */
export function fameStatus(p) {
  const here = game.onlineUserIds(), city = cityUserIds();
  if (here.has(p.id)) return '⚔ 正在公會裡';
  if (city.has(p.id)) return '🏙 正在城市中';
  return p.removed ? '已離開公會' : p.active ? '在職' : '帳號已停用';
}

function renderFame() {
  const box = $('#g-fame');
  const here = game.onlineUserIds();
  const city = cityUserIds();
  const rank = (p) => (here.has(p.id) ? 0 : city.has(p.id) ? 1 : p.removed ? 4 : p.active ? 2 : 3);
  const kind = (p) => ['here', 'city', 'active', 'inactive', 'removed'][rank(p)];
  const all = [...state.peopleById.values()].sort((a, b) => rank(a) - rank(b) || a.display_name.localeCompare(b.display_name, 'zh-Hant'));
  const former = all.filter((p) => p.removed || !p.active).length;
  box.innerHTML = `<div class="fame-title">🗿 勇者名冊 · ${all.length} 位冒險者${former ? `（其中 ${former} 位已離開或停用）` : ''}</div>
    <div class="fame-grid">${all.map((p) => `
      <div class="fame-card ${p.removed || !p.active ? 'former' : ''}">
        <canvas width="38" height="38" data-fame="${p.id}"></canvas>
        <div class="fame-name" title="${esc(p.username)}">${esc(p.display_name)}</div>
        <span class="tag" style="background:${FAME_TAG[kind(p)][1]}">${FAME_TAG[kind(p)][0]}</span>
      </div>`).join('')}</div>`;
  $$('[data-fame]', box).forEach((c) => paintFace(c, game.spriteOf(state.peopleById.get(Number(c.dataset.fame)))));
}

// 雕像的感謝信（2026-12-01，信在 thanks.ts）：信紙樣式，左上角是他的像素頭像
BUILDERS.thanks = ({ person, letter }) => {
  panel.innerHTML = head('💌 Thank you', esc(person.display_name))
    + `<div class="thanks-wrap scroll"><article class="thanks-letter" data-testid="guild-thanks">
      <header class="thanks-head"><canvas class="thanks-face" width="64" height="64"></canvas><h2 class="thanks-title">${esc(letter.title)}</h2></header>
      ${letter.paragraphs.map((t) => `<p>${esc(t)}</p>`).join('')}
    </article></div>`;
  paintFace(panel.querySelector('.thanks-face'), game.spriteOf(person));
};

// 地下城紀錄碑（S190）：前 10 名與自己的最佳（GET /city/brawl/records）
BUILDERS.records = async () => {
  panel.innerHTML = head('🏆 地下城紀錄碑', '每人只記最佳一局：先比段數，同段比擊倒') + '<div class="fame-wall scroll" data-testid="guild-records">讀取中…</div>';
  const box = panel.querySelector('[data-testid="guild-records"]');
  try {
    const { top, mine } = await api.get('/city/brawl/records');
    const row = (r, i) => `<div class="fame-title" style="text-align:left">${i == null ? '我' : `#${i + 1}`}　${esc(r.name)}　第 ${r.stage} 段　擊倒 ${r.kills}　最高連擊 ${r.max_combo}</div>`;
    box.innerHTML = (top.length ? top.map(row).join('') : '<p>還沒有人闖過地下城。樓梯就在旁邊！</p>')
      + `<hr style="opacity:.3;margin:8px 0">${mine ? row(mine, null) : '<p>你還沒有紀錄</p>'}`;
  } catch (e) {
    box.textContent = `讀不到紀錄：${e.message}`;
  }
  sfx.play('chest');
};

// 異世界闖關紀錄（S192）：顯示最高紀錄、歷次排行（先比層數再比擊殺）與近期挑戰紀錄
BUILDERS.otherworldRecords = () => {
  const rec = getDungeonRecord();
  const history = rec.history ?? [];
  const ranked = [...history]
    .sort((a, b) => b.floor - a.floor || b.kills - a.kills || b.durationSec - a.durationSec)
    .slice(0, 10);
  const fmtTime = (sec) => `${Math.floor(sec / 60)}分${String(sec % 60).padStart(2, '0')}秒`;
  const fmtDate = (iso) => {
    try {
      const d = new Date(iso);
      return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch { return ''; }
  };
  const row = (r, i) => `<div class="fame-title" style="text-align:left">#${i + 1}　${esc(r.playerName)}　B${r.floor}F　擊殺 ${r.kills}　${fmtTime(r.durationSec)}　${r.outcome === 'died' ? '💀 陣亡' : '🚪 撤退'}　<span style="opacity:.65">${fmtDate(r.at)}</span></div>`;
  panel.innerHTML = head('🌀 異世界闖關紀錄', `最高到達 B${rec.bestFloor}F · 最高擊殺 ${rec.bestKills} 隻 · 共挑戰 ${rec.totalRuns ?? history.length} 次`)
    + `<div class="fame-wall scroll" data-testid="guild-otherworld-records">${
      ranked.length ? ranked.map(row).join('') : '<p>還沒有異世界闖關紀錄。快踏入旋轉漩渦挑戰吧！</p>'
    }</div>`;
  sfx.play('chest');
};

// ---------------------------------------------------------------- 說明

BUILDERS.help = () => {
  panel.innerHTML = head('❓ 操作說明', '') + `<div class="help-body scroll">
    <p>🎮 <kbd>方向鍵</kbd> / <kbd>WASD</kbd> 移動，或直接<b>點地板</b>走過去；滾輪縮放。</p>
    <p>👆 <b>點畫面上的物件</b>（布告欄、驗收台、寶箱…）角色會走過去並打開；靠近時按 <kbd>E</kbd> / <kbd>空白鍵</kbd> 也可以。</p>
    <p>📜 <kbd>1</kbd> 委託布告欄：在委託單寫下需求（可寫很多張），AI 擬稿後確認張貼；也能把布告欄上的委託「接下」帶回座位。</p>
    <p>🪑 <kbd>5</kbd> 我的座位 → 🔖 驗收台 → 🏆 榮譽寶庫：角色會把卷軸一路搬過去，放下時就更新狀態（進行中 → 驗收中 → 完成）。</p>
    <p>📚 <kbd>2</kbd> 公會檔案室：完整看板，拖曳卡片換狀態、編輯欄位、留言、加子任務。</p>
    <p>🗺 <kbd>3</kbd> 作戰會議桌：Sprint 點數進度、Epic 進度、每位夥伴的進度。</p>
    <p>🍺 <kbd>4</kbd> 酒館：匿名留言板。</p>
    <p>🪞 點左上角自己的頭像可以換角色（城市裡的角色也會一起換）。</p>
    <p>💬 <kbd>Enter</kbd> 聊天（跟城市聊天同一個頻道，城市裡的人也看得到），Enter 送出、Esc 取消。</p>
    <p>🚪 離開：<kbd>Esc</kbd>、右上角🚪，或從大門沿小徑一直往下走出公會。</p>
    <p>🗿 <kbd>8</kbd> 勇者雕像園（從大廳北牆的後門出去）：每個待過公會的人都有一座自己角色的石像，在職的乾乾淨淨、已經離開的爬滿藤蔓；點雕像或站在前面按 <kbd>E</kbd> 看是誰，入口的石碑是完整名冊。</p>
    <p>⚔️ <kbd>9</kbd> 地下城（北牆後門出去，雕像園小徑走到底，走進往下的樓梯）：開房或加入別人的房（最多 4 人，等開局時可以在暖身區打木桶、撿卷軸試絕招，道具無限補充），往右一段一段打下去（Z 近戰、A 飛鏢、連按兩下左右跑步），每段過關三選一升級、撿卷軸放絕招，S 換招（例如雷電的雷閃、落雷，火焰的豪火球）；打到隊友會被碎嘴；按 Enter 打字跟隊友說話。旁邊的紀錄碑看排行。</p>
    <p>💬 公會裡的人都是此刻也開著公會的同事：點他可以聊聊、看他的任務、開委託給他。布告欄上的便條就是待辦委託。</p>
    <p>🪑 站在空椅子旁按 <kbd>S</kbd> 坐下，坐著再按 <kbd>S</kbd> 站起來（一張椅子只能坐一個人）。</p>
    <p>🔒 所有操作都是用你自己的帳號與權限；刪單等管理動作請到網站的工單頁操作。</p>
    <p class="muted">AI 擬稿：${state.config?.llm ? esc(state.config.llmModel || 'LLM') : state.config?.llm === false ? '規則解析（伺服器沒有設定 LLM_API_KEY）' : '第一次擬稿時才知道'} · Esc 或右上角🚪回市政大樓</p>
    <p class="muted">美術素材：Ninja Adventure Asset Pack（CC0）· 字型：俐方體 11 號（OFL）</p>
  </div>`;
};

// ---------------------------------------------------------------- 對話框

const dlg = $('#dialog');
let dlgChoices = [];
let dlgSel = 0;
let dlgTyping = false;
let dlgFull = '';

export function showDialog(name, text, choices = [], sprite = null) {
  game.setPaused(true);
  dlg.classList.remove('hidden');
  $('#dialog-name').textContent = name;
  const face = $('#dialog-face');
  face.classList.toggle('hidden', !sprite);
  if (sprite) paintFace(face, sprite);
  dlgChoices = choices.length ? choices : [{ label: '好', fn: () => {} }];
  dlgSel = 0;
  dlgFull = text;
  dlgTyping = true;
  $('#dialog-choices').innerHTML = '';
  const el = $('#dialog-text');
  el.textContent = '';
  let i = 0;
  clearInterval(dlg._tw);
  dlg._tw = setInterval(() => {
    el.textContent = text.slice(0, ++i);
    if (i % 2) sfx.play('talk');
    if (i >= text.length) finishTyping();
  }, 22);
}

function finishTyping() {
  clearInterval(dlg._tw);
  dlgTyping = false;
  $('#dialog-text').textContent = dlgFull;
  const box = $('#dialog-choices');
  box.innerHTML = dlgChoices.map((c, i) => `<button class="px-btn small ${i === dlgSel ? 'sel' : ''}" data-i="${i}">${esc(c.label)}</button>`).join('');
  $$('button', box).forEach((b) => b.addEventListener('click', () => pickChoice(+b.dataset.i)));
}

function pickChoice(i) {
  const c = dlgChoices[i];
  sfx.play('select');
  closeDialog(true);
  c?.fn();
}

export function closeDialog(silent) {
  if (dlg.classList.contains('hidden')) return;
  clearInterval(dlg._tw);
  dlg.classList.add('hidden');
  if (!current) game.setPaused(false);
  if (!silent) sfx.play('close');
}

export function dialogKey(e) {
  if (dlg.classList.contains('hidden')) return false;
  if (e.key === 'Escape') { closeDialog(); return true; }
  if (dlgTyping && ['Enter', ' ', 'e', 'E'].includes(e.key)) { finishTyping(); return true; }
  if (['ArrowLeft', 'ArrowUp', 'a', 'w'].includes(e.key)) { dlgSel = (dlgSel - 1 + dlgChoices.length) % dlgChoices.length; finishTyping(); sfx.play('blip'); return true; }
  if (['ArrowRight', 'ArrowDown', 'd', 's'].includes(e.key)) { dlgSel = (dlgSel + 1) % dlgChoices.length; finishTyping(); sfx.play('blip'); return true; }
  if (['Enter', ' ', 'e', 'E'].includes(e.key)) { pickChoice(dlgSel); return true; }
  return true;
}
