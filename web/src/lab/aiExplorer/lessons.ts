// 實驗室第六章（S238，使用者 2026-12-08）：把原教材的「單元 → 課 → 步」對到實驗室的「章 → 課 → 步」。
// 全部放在同一章「AI技術」，原教材的單元是章底下可收合的主題、一課＝一課、一步＝一步；課名、副標、標籤、每一步的標題與說明都直接用原教材的字（source.ts），這裡不寫任何內容。
import type { Chapter, Lesson } from '../lessons';
import { L, U } from './source';

export const AI_UNITS = ['u0', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'];
/** 原教材第 i 課在實驗室的課程 id（網址用；原教材的 #課-步 連結也照這個換）。 */
export const aiLessonId = (i: number) => `ai-${i}`;
/** 主題名稱：照原教材的單元名，只有「00 開場」改叫「00 介紹」（使用者 2026-12-08 指定）。 */
export const aiGroupTitle = (u: { id: string; name: string }) => (u.id === 'u0' ? '00 介紹' : u.name);

const toLesson = (i: number): Lesson => {
  const l = L[i]!;
  return {
    id: aiLessonId(i),
    no: 15, // 整章是同一場分享
    side: '全員',
    tag: l.tag,
    tagTeam: !!l.team,
    title: l.title,
    summary: l.sub,
    codeTitle: '',
    code: [],
    statsTitle: '',
    steps: l.steps.map(([title, text], k) => ({ title, text: [text], scene: { kind: 'ai', lesson: i, step: k } })),
  };
};

/** 一章「AI技術」（不加章編號、不打勾），底下每個單元是一個可收合的主題（使用者 2026-12-08）。 */
const groups = U.filter((u) => AI_UNITS.includes(u.id)).map((u) => ({
  id: u.id,
  title: aiGroupTitle(u),
  lessons: L.flatMap((l, i) => (l.u === u.id ? [toLesson(i)] : [])),
}));
export const AI_CHAPTERS: Chapter[] = [{ id: 'ai', title: 'AI技術', plain: true, groups, lessons: groups.flatMap((g) => g.lessons) }];
