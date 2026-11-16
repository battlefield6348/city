// 績效（S148）的共用規則與 OEMI 定義：成員頁、管理員頁（S149）都從這裡拿，不各自寫一份。
import type { OemiGrade, Ratings, RatingKey, ReviewSelf, ReviewStatus } from '@/api/reviews';

/** OEMI 四個等級（使用者 2026-11-16 給的定義）；M 是正面評價。 */
export const OEMI_META: Record<Exclude<OemiGrade, ''>, { label: string; definition: string; example: string; tag: 'success' | 'info' | 'default' | 'warning' }> = {
  O: { label: '傑出', definition: '明顯超越職責範圍，成果對團隊或公司有重大影響，可作為他人標竿', example: '主導關鍵專案如期完成，並建立團隊沿用的新流程', tag: 'success' },
  E: { label: '超出期望', definition: '穩定完成本職，並在部分項目有超出要求的表現或主動貢獻', example: '除了自己的任務，主動解決跨團隊問題，且有可衡量的成果', tag: 'info' },
  M: { label: '符合期望', definition: '做好自己的工作，品質與時程穩定可靠，沒有特別突出的表現', example: '負責的任務都能如期、如質完成', tag: 'default' },
  I: { label: '需改進', definition: '部分工作未達要求，需要明確的改善計畫與支援', example: '多次延誤或品質問題，影響他人進度', tag: 'warning' }
};
export const OEMI_GRADES = ['O', 'E', 'M', 'I'] as const;

/** 五個評分項目，照模板順序；整體評分放最後。 */
export const RATING_ITEMS: { key: RatingKey; label: string }[] = [
  { key: 'results', label: '工作成果與目標達成' },
  { key: 'skill', label: '專業能力' },
  { key: 'teamwork', label: '溝通與團隊合作' },
  { key: 'initiative', label: '主動性與問題解決' },
  { key: 'overall', label: '整體評分' }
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

function emptyRatings(): Ratings {
  const r = {} as Ratings;
  for (const item of RATING_ITEMS) r[item.key] = { grade: '', evidence: '' };
  return r;
}

export function emptySelf(year: number): ReviewSelf {
  return { title: '', period: `${year}/01/01–${year}/12/31`, achievements: '', difficulties: '', did_well: '', could_improve: '', direction: '', ratings: emptyRatings() };
}

/** 後端回來的自評補齊缺的欄位（舊資料或部分欄位為空時），表單才不會讀到 undefined。 */
export function normalizeSelf(self: Partial<ReviewSelf> | null | undefined, year: number): ReviewSelf {
  const base = emptySelf(year);
  const merged = { ...base, ...(self ?? {}) } as ReviewSelf;
  merged.ratings = { ...base.ratings, ...(self?.ratings ?? {}) };
  // 評核期間空著時給預設的該年度，免得畫面上一片空白
  if (!merged.period) merged.period = base.period;
  return merged;
}
