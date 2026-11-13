// @ts-nocheck — shortcut: 原型 store.js 搬進來（S130），還沒補型別
// 資料層：用網站的 api()（目前登入者的 token 與 X-Client-Id，權限照後端；原型是共用 IINI_TOKEN 經本機伺服器代理）
import { api as call } from '@/api/client';

import { draftActions } from './draft';

export const api = {
  get: (p) => call('GET', p),
  post: (p, b) => call('POST', p, b),
  patch: (p, b) => call('PATCH', p, b),
  // 布告欄擬稿：有 LLM 走後端代理，沒有或失敗用前端規則解析（draft.ts）
  draft: async (text) => {
    const res = await draftActions(text, state);
    state.config = { llm: res.source === 'llm' ? true : res.llm, llmModel: res.model ?? null };
    return res;
  },
};

export const state = {
  // 有沒有 LLM：第一次擬稿後才知道（null＝還沒問過）
  config: { llm: null, llmModel: null },
  me: null,
  people: [],
  peopleById: new Map(),
  epics: [],
  sprints: [],
  activeSprint: null,
  issues: [],
  sprintStats: null,
  boardFlash: 0,
};

const listeners = new Map();
export function on(evt, fn) {
  if (!listeners.has(evt)) listeners.set(evt, []);
  listeners.get(evt).push(fn);
}
export function emit(evt, payload) {
  for (const fn of listeners.get(evt) || []) fn(payload);
}

export const TYPE_LABEL = { epic: 'Epic', story: 'Story', task: 'Task', bug: 'Bug', feature: 'Feature', subtask: 'Sub-task' };
export const TYPE_ICON = { epic: '👑', story: '📗', task: '✅', bug: '🐞', feature: '✨', subtask: '🔹' };
export const TYPE_COLOR = { epic: '#9a45ef', story: '#2f8f4a', task: '#3a6fc4', bug: '#c43a3a', feature: '#d48a1a', subtask: '#5a6a8a' };
export const STATUS_LABEL = { idea: '💡 構想', todo: '📜 待辦', in_progress: '⚒ 進行中', in_review: '👑 驗收中', done: '🍺 完成' };
export const PRIO_LABEL = { highest: '最高', high: '高', medium: '中', low: '低', lowest: '最低' };
export const PRIO_COLOR = { highest: '#e8544e', high: '#f08a24', medium: '#ffcd4b', low: '#5ccf6a', lowest: '#4fa4f7' };

export const personName = (id) => (id == null ? '未指派' : state.peopleById.get(id)?.display_name || `#${id}`);
export const assignablePeople = () => state.people.filter((p) => p.assignable && p.active && !p.removed);

function computeSprintStats() {
  const sp = state.activeSprint;
  if (!sp) { state.sprintStats = null; return; }
  const parents = state.issues.filter((i) => i.type !== 'subtask' && i.type !== 'epic');
  const total = parents.reduce((s, i) => s + (i.story_points || 0), 0);
  const done = parents.filter((i) => i.status === 'done').reduce((s, i) => s + (i.story_points || 0), 0);
  const start = sp.start_date ? new Date(sp.start_date + 'T00:00:00+08:00') : null;
  const end = sp.end_date ? new Date(sp.end_date + 'T23:59:59+08:00') : null;
  const now = Date.now();
  const timeRatio = start && end ? Math.min(1, Math.max(0, (now - start) / (end - start))) : 0;
  const daysLeft = end ? Math.max(0, Math.ceil((end - now) / 86400000)) : null;
  state.sprintStats = {
    total, done, ratio: total ? done / total : 0, timeRatio, daysLeft,
    count: parents.length, doneCount: parents.filter((i) => i.status === 'done').length,
  };
}

export async function loadAll() {
  const [me, people, epics, sprints] = await Promise.all([
    api.get('/me'), api.get('/people'), api.get('/issues?type=epic'), api.get('/sprints'),
  ]);
  state.me = me;
  state.people = people.filter((p) => !p.removed);
  state.peopleById = new Map(people.map((p) => [p.id, p]));
  state.epics = epics.filter((e) => !e.deleted_at);
  state.sprints = sprints;
  state.activeSprint = sprints.find((s) => s.state === 'active') || null;
  await refreshIssues();
}

export async function refreshIssues() {
  state.issues = state.activeSprint ? await api.get('/issues?sprint=active') : [];
  computeSprintStats();
  emit('issues', state.issues);
}

export function openSprints() {
  return state.sprints.filter((s) => s.state !== 'closed');
}
