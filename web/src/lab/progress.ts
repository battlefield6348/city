// 實驗室學習紀錄（S239）：看到第幾步、看完、練習答對，存在帳號上（原本只存這台電腦的 localStorage）。
// 網站 /lab 與城市實驗室共用 LabCourse／LabPractice，兩邊都經過這裡記。後端只會往前（步數取大、答對取聯集），所以送失敗或重送都不會壞資料。
import { ref } from 'vue';
import { ApiError } from '@/api/client';
import { getMyLabProgress, putLabProgress, type LabLessonRecord, type LabReport } from '@/api/lab';
import { readStore, removeStore, writeStore } from '@/issues/safeStorage';
import { useAuthStore } from '@/stores/auth';
import type { Lesson } from './lessons';

const OLD_DONE = 'iini.lab.done'; // S193 舊的本機紀錄：看完的課 id
const OLD_PRACTICE = 'iini.lab.practice'; // S193 舊的本機紀錄：`課:q0`、`課:c1:2`
const importedKey = (uid: number) => `iini.lab.imported.${uid}`;

/** 這門課在我帳號上的紀錄（還沒看過不在裡面）。 */
export const mine = ref(new Map<string, LabLessonRecord>());
let loadedFor: number | null = null;

const blank = (lesson: string): LabLessonRecord => {
  const now = new Date().toISOString();
  return { lesson, max_step: 0, done_at: null, solved: [], first_seen_at: now, last_seen_at: now };
};

// 先改畫面、再送後端（送失敗只是這次沒存到，下次看到同一步會再送）；change 回 false＝沒有新進度、不送
function report(lesson: string, change: (r: LabLessonRecord) => boolean, body: LabReport) {
  const cur = mine.value.get(lesson);
  const next: LabLessonRecord = cur ? { ...cur, solved: [...cur.solved] } : blank(lesson);
  if (!change(next) && cur) return;
  mine.value = new Map(mine.value).set(lesson, next);
  putLabProgress(lesson, body).catch(() => { /* 沒存到也不擋上課 */ });
}

export function reportStep(lesson: string, step: number) {
  report(lesson, (r) => {
    if (step <= r.max_step) return false;
    r.max_step = step;
    return true;
  }, { step });
}
export function reportDone(lesson: string, step: number) {
  report(lesson, (r) => {
    if (r.done_at) return false;
    r.done_at = new Date().toISOString();
    r.max_step = Math.max(r.max_step, step);
    return true;
  }, { step, done: true });
}
/** id 是課內題號（q0、c1:2）。 */
export function reportSolved(lesson: string, id: string) {
  report(lesson, (r) => {
    if (r.solved.includes(id)) return false;
    r.solved.push(id);
    return true;
  }, { solved: [id] });
}

// 伺服器的紀錄跟載入途中畫面先記的合併（同後端只往前的規則），不然載入中看到的那一步會被蓋掉
function merge(a: LabLessonRecord, b: LabLessonRecord | undefined): LabLessonRecord {
  if (!b) return a;
  return { ...a, max_step: Math.max(a.max_step, b.max_step), done_at: a.done_at ?? b.done_at, solved: [...new Set([...a.solved, ...b.solved])] };
}

/** 讀自己的紀錄；這個帳號第一次用時，把這台電腦舊的本機紀錄併進帳號（使用者 2026-12-08 選）。 */
export async function loadMine() {
  const uid = useAuthStore().user?.id;
  if (uid == null || loadedFor === uid) return;
  loadedFor = uid;
  mine.value = new Map(); // 換帳號（登出再登入不會重新整理頁面）先清掉上一個人的
  try {
    if (!readStore(importedKey(uid))) {
      await importLocal();
      writeStore(importedKey(uid), '1');
      // 第一個帳號拿走就刪掉，同一台電腦之後登入的人不會再收到（使用者 2026-12-08 選）
      removeStore(OLD_DONE);
      removeStore(OLD_PRACTICE);
    }
    const server = await getMyLabProgress();
    if (loadedFor !== uid) return; // 載入途中又換了帳號
    const local = mine.value;
    mine.value = new Map(server.map((r) => [r.lesson, merge(r, local.get(r.lesson))]));
    for (const [l, r] of local) if (!mine.value.has(l)) mine.value.set(l, r);
  } catch {
    loadedFor = null; // 下次打開再試
  }
}

async function importLocal() {
  const parse = (k: string) => { try { return JSON.parse(readStore(k) ?? '[]') as unknown[]; } catch { return []; } };
  const byLesson = new Map<string, LabReport>();
  const at = (l: string) => byLesson.get(l) ?? byLesson.set(l, { solved: [] }).get(l)!;
  for (const id of parse(OLD_DONE)) if (typeof id === 'string') at(id).done = true;
  for (const full of parse(OLD_PRACTICE)) {
    const i = typeof full === 'string' ? full.indexOf(':') : -1;
    if (i > 0) at((full as string).slice(0, i)).solved!.push((full as string).slice(i + 1));
  }
  // shortcut: 舊紀錄沒有看完時間與步數，看完時間記成匯入當下、步數 0；要更準得改成記最後一步，現在沒有資料可用
  // 格式由後端驗，壞掉的那課回 400 就略過（舊紀錄是自己程式寫的，正常不會壞）
  await Promise.all([...byLesson].map(([l, body]) => putLabProgress(l, body).catch((e) => { if (!(e instanceof ApiError && e.status === 400)) throw e; })));
}

/** 練習總題數：問答每題一題、終端機每個任務的每一題各算一題。 */
export const practiceTotal = (l: Lesson) => (l.practice ? l.practice.quiz.length + l.practice.cases.reduce((n, c) => n + c.asks.length, 0) : 0);

/** 學習紀錄頁用：有內容的課才算（準備中的不算），回傳每課的進度與總計。 */
export function summarize(records: LabLessonRecord[], lessons: Lesson[]) {
  const byId = new Map(records.map((r) => [r.lesson, r]));
  const rows = lessons.filter((l) => l.steps.length > 0).map((l) => {
    const r = byId.get(l.id) ?? null;
    const total = practiceTotal(l);
    return {
      lesson: l,
      record: r,
      seen: r ? Math.min(r.max_step + 1, l.steps.length) : 0, // 看過幾步
      steps: l.steps.length,
      solved: r ? Math.min(r.solved.length, total) : 0,
      practice: total,
    };
  });
  const last = records.reduce<string | null>((m, r) => (m && m > r.last_seen_at ? m : r.last_seen_at), null);
  return {
    rows,
    done: rows.filter((x) => x.record?.done_at).length,
    lessons: rows.length,
    solved: rows.reduce((n, x) => n + x.solved, 0),
    practice: rows.reduce((n, x) => n + x.practice, 0),
    last,
  };
}
