// 實驗室學習紀錄（S239）：看到第幾步、看完、練習答對，存在帳號上（原本只存這台電腦的 localStorage）。
// 網站 /lab 與城市實驗室共用 LabCourse／LabPractice，兩邊都經過這裡記。後端只會往前（步數取大、答對取聯集），所以送失敗或重送都不會壞資料。
import { ref } from 'vue';
import { getMyLabProgress, putLabProgress, type LabLessonRecord, type LabReport } from '@/api/lab';
import { readStore, writeStore } from '@/issues/safeStorage';
import { useAuthStore } from '@/stores/auth';
import type { Lesson } from './lessons';

const OLD_DONE = 'iini.lab.done'; // S193 舊的本機紀錄：看完的課 id
const OLD_PRACTICE = 'iini.lab.practice'; // S193 舊的本機紀錄：`課:q0`、`課:c1:2`
const importedKey = (uid: number) => `iini.lab.imported.${uid}`;
const LESSON_RE = /^[a-z0-9-]{1,40}$/;
const SOLVED_RE = /^(q\d{1,3}|c\d{1,3}:\d{1,3})$/; // 跟後端 labprogress 一致

/** 這門課在我帳號上的紀錄（還沒看過不在裡面）。 */
export const mine = ref(new Map<string, LabLessonRecord>());
let loadedFor: number | null = null;

const blank = (lesson: string): LabLessonRecord => {
  const now = new Date().toISOString();
  return { lesson, max_step: 0, done_at: null, solved: [], first_seen_at: now, last_seen_at: now };
};

// 先改畫面、再送後端（送失敗只是這次沒存到，下次看到同一步會再送）
function report(lesson: string, change: (r: LabLessonRecord) => boolean, body: LabReport) {
  const cur = mine.value.get(lesson);
  const next: LabLessonRecord = cur ? { ...cur, solved: [...cur.solved] } : blank(lesson);
  if (!change(next) && cur) return;
  mine.value = new Map(mine.value).set(lesson, next);
  putLabProgress(lesson, body).catch(() => { /* 沒存到也不擋上課 */ });
}

export const reportStep = (lesson: string, step: number) =>
  report(lesson, (r) => step > r.max_step && ((r.max_step = step), true), { step });
export const reportDone = (lesson: string, step: number) =>
  report(lesson, (r) => !r.done_at && ((r.done_at = new Date().toISOString()), (r.max_step = Math.max(r.max_step, step)), true), { step, done: true });
/** id 是課內題號（q0、c1:2）。 */
export const reportSolved = (lesson: string, id: string) =>
  report(lesson, (r) => !r.solved.includes(id) && (r.solved.push(id), true), { solved: [id] });

/** 讀自己的紀錄；這個帳號第一次用時，把這台電腦舊的本機紀錄併進帳號（使用者 2026-12-08 選）。 */
export async function loadMine() {
  const uid = useAuthStore().user?.id;
  if (uid == null || loadedFor === uid) return;
  loadedFor = uid;
  try {
    if (!readStore(importedKey(uid))) {
      await importLocal();
      writeStore(importedKey(uid), '1');
    }
    mine.value = new Map((await getMyLabProgress()).map((r) => [r.lesson, r]));
  } catch {
    loadedFor = null; // 下次打開再試
  }
}

async function importLocal() {
  const parse = (k: string) => { try { return JSON.parse(readStore(k) ?? '[]') as unknown[]; } catch { return []; } };
  const byLesson = new Map<string, LabReport>();
  const at = (l: string) => byLesson.get(l) ?? byLesson.set(l, { solved: [] }).get(l)!;
  for (const id of parse(OLD_DONE)) if (typeof id === 'string' && LESSON_RE.test(id)) at(id).done = true;
  for (const full of parse(OLD_PRACTICE)) {
    if (typeof full !== 'string') continue;
    const i = full.indexOf(':');
    const [l, q] = [full.slice(0, i), full.slice(i + 1)];
    if (LESSON_RE.test(l) && SOLVED_RE.test(q)) at(l).solved!.push(q);
  }
  // shortcut: 舊紀錄沒有看完時間與步數，看完時間記成匯入當下、步數 0；要更準得改成記最後一步，現在沒有資料可用
  await Promise.all([...byLesson].map(([l, body]) => putLabProgress(l, body)));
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
