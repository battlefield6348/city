// 績效（S148）的共用規則與 OEMI 定義：成員頁、管理員頁（S149）都從這裡拿，不各自寫一份。
import type { AdminReview, Confirm, Goals, Interview, ManagerInput, OemiGrade, Prep, ReviewAction, Ratings, RatingKey, ReviewSelf, ReviewStatus, WorkItem } from '@/api/reviews';

/** OEMI 四個等級（使用者 2026-11-16 給的定義）；M 是正面評價。 */
export const OEMI_META: Record<Exclude<OemiGrade, ''>, { label: string; definition: string; example: string; tag: 'success' | 'info' | 'default' | 'warning' }> = {
  O: { label: '傑出', definition: '明顯超越職責範圍，成果對團隊或公司有重大影響，可作為他人標竿', example: '主導關鍵專案如期完成，並建立團隊沿用的新流程', tag: 'success' },
  E: { label: '超出期望', definition: '穩定完成本職，並在部分項目有超出要求的表現或主動貢獻', example: '除了自己的任務，主動解決跨團隊問題，且有可衡量的成果', tag: 'info' },
  M: { label: '符合期望', definition: '做好自己的工作，品質與時程穩定可靠，沒有特別突出的表現', example: '負責的任務都能如期、如質完成', tag: 'default' },
  I: { label: '需改進', definition: '部分工作未達要求，需要明確的改善計畫與支援', example: '多次延誤或品質問題，影響他人進度', tag: 'warning' }
};
export const OEMI_GRADES = ['O', 'E', 'M', 'I'] as const;

/** 核心職能（固定三項，不能增刪；S150）。工作績效由成員自己列，整體評分另外一列。 */
export const CORE_ITEMS: { key: Exclude<RatingKey, 'overall'>; label: string }[] = [
  { key: 'skill', label: '專業能力' },
  { key: 'teamwork', label: '溝通與團隊合作' },
  { key: 'initiative', label: '主動性與問題解決' }
];

/** 不評分的條列（S150：每點一行、按 ＋ 加一點），key 對應 ReviewSelf 的欄位。 */
export const NOTE_LISTS: { key: 'difficulties' | 'did_well' | 'could_improve' | 'direction'; label: string }[] = [
  { key: 'difficulties', label: '遇到的困難或卡關的地方，需要什麼支援' },
  { key: 'did_well', label: '做得好的地方' },
  { key: 'could_improve', label: '可以更好的地方' },
  { key: 'direction', label: '接下來想發展的方向（技能、任務、職涯想法）' }
];

export const REVIEW_STATUS_META: Record<ReviewStatus, { label: string; tag: 'default' | 'info' | 'warning' | 'success' }> = {
  draft: { label: '草稿', tag: 'default' },
  submitted: { label: '已送出', tag: 'info' },
  reviewing: { label: '主管評核中', tag: 'warning' },
  done: { label: '面談完成', tag: 'success' }
};

/** 台灣時間的今年（跟後端 CurrentYear 一致）。 */
export function currentYear(now = new Date()): number {
  return Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Taipei', year: 'numeric' }).format(now));
}

/** 能新增的年度：今年、明年（使用者 2026-11-16 決定，不能往前寫）。 */
export function creatableYears(cur: number): number[] {
  return [cur, cur + 1];
}

/** 年度選單：已有的年度加上能新增的，新到舊、不重複。 */
export function yearOptions(existing: number[], cur: number): number[] {
  return [...new Set([...existing, ...creatableYears(cur)])].sort((a, b) => b - a);
}

/**
 * 這一年的自評現在能不能改：已存在的看狀態（主管開始評核前都能改，不管哪一年）；
 * 還沒寫過的只有今年、明年能新增。
 */
export function canEditSelf(status: ReviewStatus | null, year: number, cur: number): boolean {
  if (status === null) return creatableYears(cur).includes(year);
  return status === 'draft' || status === 'submitted';
}

const blankRating = () => ({ grade: '' as OemiGrade, evidence: '' });

/** 評分補齊：固定四項一定有；itemCount 給了就把逐項主管評分補到跟工作績效一樣多列。 */
export function normalizeRatings(r: Partial<Ratings> | null | undefined, itemCount?: number): Ratings {
  const out: Ratings = { skill: blankRating(), teamwork: blankRating(), initiative: blankRating(), overall: blankRating() };
  for (const k of ['skill', 'teamwork', 'initiative', 'overall'] as const) if (r?.[k]) out[k] = { ...blankRating(), ...r[k] };
  if (itemCount !== undefined) out.items = Array.from({ length: itemCount }, (_, i) => ({ ...blankRating(), ...(r?.items?.[i] ?? {}) }));
  return out;
}

export function emptySelf(year: number): ReviewSelf {
  return {
    title: '', period: `${year}/01/01–${year}/12/31`, items: [{ content: '', grade: '' }],
    difficulties: [''], did_well: [''], could_improve: [''], direction: [''], ratings: normalizeRatings(null)
  };
}

// S148 存的是一大格文字：舊資料照換行拆成條列，不讓已寫的內容消失
function toList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v === 'string' && v.trim()) return v.split('\n').map(x => x.trim()).filter(Boolean);
  return [];
}

/**
 * 後端回來的自評補齊成表單用的樣子：條列至少一行空白可以填；評核期間空著時給預設的該年度。
 * 相容 S148 的舊格式（achievements 等是字串、OEMI 有 results 一項）。
 */
export function normalizeSelf(self: Record<string, unknown> | Partial<ReviewSelf> | null | undefined, year: number): ReviewSelf {
  const raw = (self ?? {}) as Record<string, unknown>;
  const base = emptySelf(year);
  let items = Array.isArray(raw.items) ? (raw.items as Partial<WorkItem>[]).map(it => {
    const images = Array.isArray(it.images) ? it.images.map(Number).filter(n => Number.isInteger(n) && n > 0) : [];
    return images.length ? { content: it.content ?? '', grade: it.grade ?? '', images } : { content: it.content ?? '', grade: it.grade ?? '' };
  }) : [];
  if (!items.length) items = toList(raw.achievements).map(content => ({ content, grade: '' as OemiGrade }));
  const lists = Object.fromEntries(NOTE_LISTS.map(n => {
    const l = toList(raw[n.key]);
    return [n.key, l.length ? l : ['']];
  })) as Pick<ReviewSelf, 'difficulties' | 'did_well' | 'could_improve' | 'direction'>;
  return {
    title: typeof raw.title === 'string' ? raw.title : '',
    period: typeof raw.period === 'string' && raw.period ? raw.period : base.period,
    items: items.length ? items : base.items,
    ...lists,
    ratings: normalizeRatings(raw.ratings as Partial<Ratings> | undefined)
  };
}

/** 有寫內容或選了等級的工作績效（唯讀顯示、主管評核用，不留表單那列空白）。 */
export function filledItems(items: WorkItem[]): WorkItem[] {
  return items.filter(it => it.content.trim() || it.grade || (it.images?.length ?? 0) > 0);
}

/** 存檔前拿掉空白的工作績效（內容與等級都空）與空白條列，資料庫裡不留空列。 */
export function withoutBlankSelf(s: ReviewSelf): ReviewSelf {
  const out = { ...s, items: filledItems(s.items) };
  for (const n of NOTE_LISTS) out[n.key] = s[n.key].filter(x => x.trim());
  return out;
}

/** 面談紀錄的六個階段（模板第 3 部分），key 對應 Interview 的欄位。 */
export const INTERVIEW_STAGES: { key: Exclude<keyof Interview, 'date' | 'questions'>; label: string; time: string; hint: string }[] = [
  { key: 'opening', label: '開場', time: '3 分鐘', hint: '說明今天的目的是回顧和規劃' },
  { key: 'self_review', label: '成員自評', time: '10 分鐘', hint: '「為什麼這件事最有成就感？」「後來怎麼處理的？」' },
  { key: 'feedback', label: '主管回饋', time: '10～15 分鐘', hint: '先講做得好的，再講需要改進的，都要有事例' },
  { key: 'gaps', label: '對齊落差', time: '視需要', hint: '自評和主管看法哪裡不同？為什麼？' },
  { key: 'next_steps', label: '下一步', time: '5～10 分鐘', hint: '一起訂目標（見第 4 部分）' },
  { key: 'closing', label: '收尾', time: '2 分鐘', hint: '一句話總結，約下次追蹤時間' }
];

/** 面談後確認的三個勾選項（模板第 5 部分）。 */
export const CONFIRM_ITEMS: { key: keyof Confirm; label: string }[] = [
  { key: 'sent', label: '24 小時內把重點和目標用訊息或 email 發給成員' },
  { key: 'replied', label: '成員回覆確認內容無誤' },
  { key: 'calendar', label: '追蹤時間已放進行事曆' }
];

const EMPTY_GOAL = { goal: '', measure: '', due: '', support: '' };

export function normalizeGoals(g: Partial<Goals> | null | undefined): Goals {
  return { items: (g?.items ?? []).map(x => ({ ...EMPTY_GOAL, ...x })), follow_up: g?.follow_up ?? '' };
}

export function normalizeConfirm(c: Partial<Confirm> | null | undefined): Confirm {
  return { sent: !!c?.sent, replied: !!c?.replied, calendar: !!c?.calendar };
}

/** 管理員表單：後端回來的主管欄位補齊；目標預設三列、回饋預設「做得好」兩列＋「需要改進」一列（照模板）。 */
export function managerForm(r: AdminReview): ManagerInput {
  const prep: Prep = { feedback: [], overall: '', core_message: '', opening: '', ...r.prep };
  prep.feedback = (r.prep.feedback ?? []).map(f => ({ ...f }));
  if (!prep.feedback.length) prep.feedback = [{ kind: 'good', example: '', impact: '' }, { kind: 'good', example: '', impact: '' }, { kind: 'improve', example: '', impact: '' }];
  const interview: Interview = { date: '', opening: '', self_review: '', feedback: '', gaps: '', next_steps: '', closing: '', questions: '', ...r.interview };
  const goals = normalizeGoals(r.goals);
  if (!goals.items.length) goals.items = [0, 1, 2].map(() => ({ ...EMPTY_GOAL }));
  // 逐項主管評分補到跟成員的工作績效一樣多列（成員評核中不能改，順序不會變）
  const itemCount = filledItems(normalizeSelf(r.self, r.year).items).length;
  return { prep, rating: normalizeRatings(r.rating, itemCount), interview, goals, confirm: normalizeConfirm(r.confirm) };
}

/** 存檔前拿掉整列空白的回饋與目標（表單預設的空列不存進資料庫，成員才不會看到一排「—」）。 */
export function withoutBlankRows(m: ManagerInput): ManagerInput {
  return {
    ...m,
    prep: { ...m.prep, feedback: m.prep.feedback.filter(f => f.example.trim() || f.impact.trim()) },
    goals: { ...m.goals, items: m.goals.items.filter(g => Object.values(g).some(v => v.trim())) }
  };
}

/** 管理員在各狀態能按的狀態轉換（跟後端 RegisterAdmin 的 transition 一致）。 */
export function adminActions(status: ReviewStatus | null): { action: ReviewAction; label: string }[] {
  switch (status) {
    case 'submitted': return [{ action: 'start', label: '開始評核' }];
    case 'reviewing': return [{ action: 'return', label: '退回讓成員修改' }, { action: 'complete', label: '完成面談' }];
    case 'done': return [{ action: 'reopen', label: '重開' }];
    default: return [];
  }
}
