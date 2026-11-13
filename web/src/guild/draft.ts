// @ts-nocheck — shortcut: 原型 server.js 的規則解析與正規化照原樣搬進來（S130），還沒補型別
// 布告欄擬稿：有 LLM 時交給後端 POST /city/guild/draft（金鑰在伺服器），沒有或失敗用這裡的規則解析；
// 兩種結果都經 normalizeActions 驗過（LLM 回的是不可信資料：負責人、Epic、Sprint 要在清單裡，欄位值要合法）。
// 只產生草稿，不寫入；布告欄確認後才用一般工單 API 建立。
import { api } from '@/api/client';

const ENUMS = {
  type: ['epic', 'story', 'task', 'bug', 'feature', 'subtask'],
  status: ['todo', 'idea', 'in_progress', 'in_review', 'done'],
  priority: ['highest', 'high', 'medium', 'low', 'lowest'],
};
const SPRINTABLE = ['story', 'task', 'bug', 'feature'];

// ---------------------------------------------------------------- dates

function taipeiToday() {
  const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
const fmtDate = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const WEEKDAY = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7 };

export function parseDueDate(text) {
  const today = taipeiToday();
  const dow = today.getUTCDay() || 7;
  let m;
  if ((m = text.match(/(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/))) {
    return { date: fmtDate(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))), match: m[0] };
  }
  if ((m = text.match(/(\d{1,2})\s*(?:\/|月)\s*(\d{1,2})\s*(?:日|號)?(?:前|之前)?/))) {
    let d = new Date(Date.UTC(today.getUTCFullYear(), +m[1] - 1, +m[2]));
    if (d < addDays(today, -30)) d = new Date(Date.UTC(today.getUTCFullYear() + 1, +m[1] - 1, +m[2]));
    return { date: fmtDate(d), match: m[0] };
  }
  if ((m = text.match(/今天|今日/))) return { date: fmtDate(today), match: m[0] };
  if ((m = text.match(/明天|明日/))) return { date: fmtDate(addDays(today, 1)), match: m[0] };
  if ((m = text.match(/後天/))) return { date: fmtDate(addDays(today, 2)), match: m[0] };
  if ((m = text.match(/(\d+)\s*(?:天|日)(?:後|內|之內)/))) return { date: fmtDate(addDays(today, +m[1])), match: m[0] };
  if ((m = text.match(/下(?:個)?(?:週|周|星期|禮拜)([一二三四五六日天])(?:前|之前)?/))) {
    return { date: fmtDate(addDays(today, 7 - dow + WEEKDAY[m[1]])), match: m[0] };
  }
  if ((m = text.match(/(?:這|本)?(?:週|周|星期|禮拜)([一二三四五六日天])(?:前|之前)?/))) {
    let delta = WEEKDAY[m[1]] - dow;
    if (delta < 0) delta += 7;
    return { date: fmtDate(addDays(today, delta)), match: m[0] };
  }
  if ((m = text.match(/月底(?:前)?/))) {
    return { date: fmtDate(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0))), match: m[0] };
  }
  return null;
}

// ---------------------------------------------------------------- rule-based parser (no LLM)

function bigrams(s) {
  const clean = s.toLowerCase().replace(/[\s\-–—_()（）\[\]【】:：,，.。/、]+/g, '');
  const set = new Set();
  for (let i = 0; i < clean.length - 1; i++) set.add(clean.slice(i, i + 2));
  return set;
}

function matchPerson(text, ctx) {
  const lower = text.toLowerCase();
  if (/(給|派給|指派給|交給)\s*我(自己)?|我來|我自己/.test(text)) {
    return { person: ctx.people.find((p) => p.id === ctx.me.id), match: '' };
  }
  const candidates = [];
  for (const p of ctx.people.filter((x) => x.assignable)) {
    const names = new Set([p.display_name, p.username, p.username.split('.')[0], p.display_name.split(/[ .]/)[0]]
      .filter((n) => n && n.length >= 2).map((n) => n.toLowerCase()));
    for (const n of names) {
      const idx = lower.indexOf(n);
      if (idx >= 0) candidates.push({ person: p, name: n, idx, full: n === p.username.toLowerCase() || n === p.display_name.toLowerCase() });
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.name.length - a.name.length);
  const best = candidates[0];
  const ambiguous = candidates.filter((c) => c.name === best.name && c.person.id !== best.person.id);
  if (ambiguous.length) {
    return { ambiguous: [best.person, ...ambiguous.map((c) => c.person)], match: text.substr(best.idx, best.name.length) };
  }
  return { person: best.person, match: text.substr(best.idx, best.name.length) };
}

function matchEpic(text, ctx) {
  const key = text.match(/IINI-\d+/i);
  if (key) {
    const epic = ctx.epics.find((e) => e.key.toLowerCase() === key[0].toLowerCase());
    if (epic) return { epic, match: key[0] };
  }
  const tb = bigrams(text);
  let best = null;
  for (const e of ctx.epics) {
    const name = e.summary.replace(/^[^-–—]{1,6}\s*[-–—]\s*/, '');
    const eb = bigrams(name);
    let hit = 0;
    for (const g of eb) if (tb.has(g)) hit++;
    const score = eb.size ? hit / eb.size : 0;
    if (hit >= 2 && (!best || hit > best.hit || (hit === best.hit && score > best.score))) best = { epic: e, score, hit };
  }
  return best && (best.score >= 0.34 || best.hit >= 3) ? { epic: best.epic, match: '' } : null;
}

function ruleCreate(text, ctx) {
  const notes = [];
  let rest = text;
  const strip = (s) => { if (s) rest = rest.replace(s, ' '); };

  let type = 'task';
  if (/\b(bug)\b|錯誤|壞掉|異常|修復|修正|閃退|crash|當機|失敗|報錯/i.test(text)) type = 'bug';
  else if (/\bepic\b|開(一個)?專案/i.test(text)) type = 'epic';
  else if (/\bstory\b|使用者故事|身為/i.test(text)) type = 'story';
  else if (/\bfeature\b|新功能/i.test(text)) type = 'feature';
  else if (/\bsub-?task\b|子任務/i.test(text)) type = 'subtask';

  let priority = 'medium';
  let pm;
  if ((pm = text.match(/最高優先|非常緊急|超急|十萬火急|highest|blocker/i))) priority = 'highest';
  else if ((pm = text.match(/緊急|很急|急件|高優先|優先處理|重要|asap|high/i))) priority = 'high';
  else if ((pm = text.match(/最低優先|lowest/i))) priority = 'lowest';
  else if ((pm = text.match(/不急|低優先|有空再|low/i))) priority = 'low';
  if (pm) strip(pm[0]);

  let assignee_id = null;
  const pmatch = matchPerson(text, ctx);
  if (pmatch && pmatch.person) {
    assignee_id = pmatch.person.id;
    rest = rest.replace(new RegExp(`(請|讓|叫|派給|指派給|交給|給|@)?\\s*${pmatch.match.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(來|去|負責|處理|幫忙)?`, 'i'), ' ');
  } else if (pmatch && pmatch.ambiguous) {
    notes.push(`「${pmatch.match}」對應到多位成員（${pmatch.ambiguous.map((p) => p.display_name).join('、')}），請手動選擇負責人`);
  }

  let parent_key = null;
  const em = matchEpic(text, ctx);
  if (em && type !== 'epic') {
    parent_key = em.epic.key;
    strip(em.match);
  }
  if (type === 'subtask') {
    const k = text.match(/IINI-\d+/i);
    if (k) { parent_key = k[0].toUpperCase(); strip(k[0]); } else { type = 'task'; notes.push('Sub-task 需要父單號，已改為 Task'); }
  }

  let sprint_id = null;
  const active = ctx.sprints.find((s) => s.state === 'active');
  const future = ctx.sprints.filter((s) => s.state === 'future');
  let sm;
  if ((sm = text.match(/(排進|放進|加入|放到)?\s*((這|本)(個|期|次)?\s*(sprint|衝刺)|這期|本期)/i)) && active) sprint_id = active.id;
  else if ((sm = text.match(/(排進|放進|加入|放到)?\s*(下(個|一|期)?\s*(sprint|衝刺)|下一期|下期)/i)) && future[0]) sprint_id = future[0].id;
  if (sm) strip(sm[0]);
  if (!SPRINTABLE.includes(type)) sprint_id = null;

  const due = parseDueDate(text);
  if (due) strip(due.match);

  let story_points = null;
  const sp = text.match(/(\d+(?:\.\d)?)\s*(?:點|pts?|points?|sp)(?![a-z])/i);
  if (sp && type !== 'epic') { story_points = Number(sp[1]); strip(sp[0]); }

  const labels = [...text.matchAll(/#([^\s#，,。]+)/g)].map((m) => m[1]);
  rest = rest.replace(/#[^\s#，,。]+/g, ' ');

  let summary = rest
    .replace(/(幫我|請|麻煩)?\s*(開|建立|新增|建|立|發)\s*(一|1|個)?\s*(張|個)?\s*(單|任務|工單|ticket|issue|bug單|story)\s*[:：,，]?/gi, ' ')
    .replace(/^(幫我|請|麻煩|要|需要)\s*/g, '')
    .replace(/(優先度|優先級|截止|期限|到期)\s*[:：]?/g, ' ')
    .replace(/([,，、。]\s*){2,}/g, '，')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,，、。:：]+|[\s,，、。:：]+$/g, '')
    .trim();
  if (!summary) summary = text.trim().slice(0, 80);

  return {
    op: 'create',
    fields: {
      type, summary: summary.slice(0, 120), description: `## 需求\n- ${text.trim()}`,
      priority, assignee_id, parent_key, sprint_id, due_date: due ? due.date : null,
      story_points, labels,
    },
    notes,
  };
}

function ruleUpdate(text, ctx) {
  const key = text.match(/IINI-\d+/i);
  if (!key) return null;
  const fields = {};
  if (/完成|做完|結案|done/i.test(text)) fields.status = 'done';
  else if (/驗收|review|審核/i.test(text)) fields.status = 'in_review';
  else if (/進行中|開始做|開工|in.?progress/i.test(text)) fields.status = 'in_progress';
  else if (/待辦|重開|todo/i.test(text)) fields.status = 'todo';
  if (/(最高優先|非常緊急|超急)/.test(text)) fields.priority = 'highest';
  else if (/(緊急|高優先|調高)/.test(text)) fields.priority = 'high';
  else if (/(不急|低優先|調低)/.test(text)) fields.priority = 'low';
  const pmatch = matchPerson(text.replace(key[0], ''), ctx);
  if (pmatch && pmatch.person && /指派|交給|給|換|改由/.test(text)) fields.assignee_id = pmatch.person.id;
  const active = ctx.sprints.find((s) => s.state === 'active');
  if (/(排進|放進|移到)(這|本)?(個)?(sprint|衝刺)/i.test(text) && active) fields.sprint_id = active.id;
  if (/backlog|移出/i.test(text)) fields.sprint_id = null;
  const comment = text.match(/(?:留言|備註|comment)\s*[:：]\s*(.+)$/i);
  const actions = [];
  if (Object.keys(fields).length) actions.push({ op: 'update', key: key[0].toUpperCase(), fields });
  if (comment) actions.push({ op: 'comment', key: key[0].toUpperCase(), body: comment[1].trim() });
  return actions.length ? actions : null;
}

export function ruleParse(text, ctx) {
  const lines = text.split(/\r?\n|；|;/).map((s) => s.replace(/^\s*(\d+[.)、]|[-*•])\s*/, '').trim()).filter(Boolean);
  const actions = [];
  const notes = [];
  for (const line of lines.length ? lines : [text]) {
    const isUpdate = /IINI-\d+/i.test(line) && /(改|設|標|移|指派|完成|驗收|進行中|留言|備註|排進|調)/.test(line) && !/(開|建立|新增)\s*(一|個)?\s*(張|個)?\s*(sub-?task|子任務)/i.test(line);
    const upd = isUpdate ? ruleUpdate(line, ctx) : null;
    if (upd) { actions.push(...upd); continue; }
    const c = ruleCreate(line, ctx);
    notes.push(...c.notes);
    actions.push({ op: c.op, fields: c.fields });
  }
  return {
    actions,
    reply: `解析出 ${actions.length} 個動作，確認後就能張貼到 IINI！`,
    notes: [...notes, '目前使用「規則解析」（未設定 LLM），結果請務必確認後再送出'],
  };
}

// ---------------------------------------------------------------- normalize

function normalizeFields(f, ctx, isCreate, notes) {
  const out = {};
  const assignable = new Set(ctx.people.filter((p) => p.assignable).map((p) => p.id));
  const epicKeys = new Set(ctx.epics.map((e) => e.key));
  const sprintIds = new Set(ctx.sprints.map((s) => s.id));

  if (f.type !== undefined || isCreate) out.type = ENUMS.type.includes(f.type) ? f.type : 'task';
  if (f.summary !== undefined || isCreate) out.summary = String(f.summary || '').trim().slice(0, 200);
  if (f.description !== undefined) out.description = String(f.description || '');
  if (f.status !== undefined && ENUMS.status.includes(f.status)) out.status = f.status;
  if (f.priority !== undefined || isCreate) out.priority = ENUMS.priority.includes(f.priority) ? f.priority : 'medium';

  if (f.assignee_id !== undefined) {
    const id = f.assignee_id === null ? null : Number(f.assignee_id);
    if (id === null || assignable.has(id)) out.assignee_id = id;
    else notes.push(`負責人 id ${f.assignee_id} 不可指派，已清空`);
  }
  const type = out.type;
  if (f.parent_key !== undefined) {
    const key = f.parent_key ? String(f.parent_key).toUpperCase() : null;
    if (type === 'epic') { if (key) notes.push('Epic 不能有父層，已移除'); }
    else if (key === null || type === 'subtask' || epicKeys.has(key)) out.parent_key = key;
    else notes.push(`${key} 不是 Epic，已移除父層`);
  }
  if (type === 'subtask' && isCreate && !out.parent_key) {
    out.type = 'task';
    notes.push('Sub-task 必須有父單，已改為 Task');
  }
  if (f.sprint_id !== undefined) {
    const id = f.sprint_id === null ? null : Number(f.sprint_id);
    if (id !== null && type && !SPRINTABLE.includes(type)) notes.push(`${type} 不能排進 Sprint`);
    else if (id === null || sprintIds.has(id)) out.sprint_id = id;
  }
  if (f.due_date !== undefined) {
    out.due_date = f.due_date && /^\d{4}-\d{2}-\d{2}$/.test(f.due_date) ? f.due_date : null;
  }
  if (f.story_points !== undefined) {
    const n = f.story_points === null || f.story_points === '' ? null : Math.round(Number(f.story_points) * 10) / 10;
    out.story_points = n !== null && Number.isFinite(n) && n >= 0 && n <= 999 && type !== 'epic' ? n : null;
  }
  if (f.labels !== undefined) {
    out.labels = (Array.isArray(f.labels) ? f.labels : []).map((l) => String(l).trim()).filter((l) => l && l.length <= 50);
  }
  if (isCreate) {
    for (const k of ['description', 'assignee_id', 'parent_key', 'sprint_id', 'due_date', 'story_points']) {
      if (out[k] === undefined) out[k] = k === 'description' ? '' : null;
    }
    if (!out.labels) out.labels = [];
  }
  return out;
}

export function normalizeActions(result, ctx) {
  // LLM 回的內容不可信（S130）：不是陣列、不是物件、不是字串的都略過
  const notes = (Array.isArray(result.notes) ? result.notes : []).map(String);
  const actions = [];
  for (const a of Array.isArray(result.actions) ? result.actions : []) {
    if (!a || typeof a !== 'object') continue;
    if (a.fields !== undefined && (typeof a.fields !== 'object' || a.fields === null)) continue;
    if (a.op === 'create') {
      const fields = normalizeFields(a.fields || {}, ctx, true, notes);
      if (fields.summary) actions.push({ op: 'create', fields });
    } else if (a.op === 'update' && /^IINI-\d+$/i.test(String(a.key || ''))) {
      const fields = normalizeFields(a.fields || {}, ctx, false, notes);
      if (Object.keys(fields).length) actions.push({ op: 'update', key: String(a.key).toUpperCase(), fields });
    } else if (a.op === 'comment' && /^IINI-\d+$/i.test(String(a.key || '')) && a.body) {
      actions.push({ op: 'comment', key: String(a.key).toUpperCase(), body: String(a.body) });
    }
  }
  return { actions, reply: typeof result.reply === 'string' ? result.reply : '', notes };
}


// ---------------------------------------------------------------- context

/** 規則解析與 LLM 用的資料（同原型 getContext）：目前登入者看得到的成員、Epic、未結束的 Sprint、進行中 Sprint 的工單。 */
export function contextOf(state) {
  return {
    me: state.me,
    people: state.people.filter((p) => p.active && !p.removed),
    epics: state.epics.filter((e) => !e.deleted_at),
    sprints: state.sprints.filter((s) => s.state !== 'closed'),
    activeIssues: state.issues,
  };
}

/** 給 LLM 的資料段落（同原型 buildPrompt 的中段；前後的規則與輸出格式在後端 internal/guild）。 */
export function promptContext(ctx) {
  const people = ctx.people.filter((p) => p.assignable).map((p) => `${p.id}: ${p.display_name} (${p.username})`).join('\n');
  const epics = ctx.epics.map((e) => `${e.key}: ${e.summary} [${e.status}]`).join('\n');
  const sprints = ctx.sprints.map((s) => `${s.id}: ${s.name} [${s.state}] ${s.start_date || ''}~${s.end_date || ''}`).join('\n');
  const issues = ctx.activeIssues.slice(0, 80).map((i) => `${i.key} [${i.type}/${i.status}] ${i.summary} (assignee ${i.assignee_id ?? 'none'})`).join('\n');
  return `## 可指派成員（id: 名稱）\n${people}\n\n## Epic（專案）\n${epics}\n\n## Sprint\n${sprints}\n\n## 進行中 Sprint 的工單（改單時用來找單號）\n${issues}`;
}

/** 擬稿：回 { source: 'llm' | 'rules', llm, model, actions, reply, notes }。 */
export async function draftActions(text, state) {
  const ctx = contextOf(state);
  let result = null;
  let llm = false;
  let model = null;
  let failure = '';
  try {
    const res = await api('POST', '/city/guild/draft', { text, context: promptContext(ctx) });
    llm = res.llm;
    model = res.model ?? null;
    if (res.llm) result = { actions: res.actions || [], reply: res.reply || '', notes: res.notes || [] };
  } catch (e) {
    llm = true; // 有設定 LLM 但這次失敗（或太頻繁）
    failure = e.message;
  }
  const source = result ? 'llm' : 'rules';
  if (!result) {
    result = ruleParse(text, ctx);
    if (failure) result.notes.unshift(`AI 擬稿失敗，改用規則解析：${failure}`);
  }
  return { source, llm, model, ...normalizeActions(result, ctx) };
}
