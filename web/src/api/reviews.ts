import { api } from './client';

// 對應後端 internal/review（S148 績效自評）。只能網頁登入用，檢視者與 API token 都 403。
export type ReviewStatus = 'draft' | 'submitted' | 'reviewing' | 'done';
export type OemiGrade = '' | 'O' | 'E' | 'M' | 'I';
export interface Rating { grade: OemiGrade; evidence: string }
/** 固定的評分項：核心職能三項＋整體評分（S150）。 */
export type RatingKey = 'skill' | 'teamwork' | 'initiative' | 'overall';
/** items 只有主管評分用，跟成員的工作績效項目照順序一一對應；evidence 在主管那邊是「主管意見」。 */
export type Ratings = Record<RatingKey, Rating> & { items?: Rating[] };
/** 成員列的一項工作績效：考核內容寫做了什麼、成果或數據，後面自評。 */
export interface WorkItem { content: string; grade: OemiGrade }
/** 成員自評（S150 起條列）：工作績效每項自評、核心職能與整體自評在 ratings，其餘四項是不評分的條列。 */
export interface ReviewSelf {
  title: string; period: string; items: WorkItem[];
  difficulties: string[]; did_well: string[]; could_improve: string[]; direction: string[]; ratings: Ratings;
}
// S149 主管填的部分（欄位對應後端 admin.go）
export interface Feedback { kind: 'good' | 'improve'; example: string; impact: string }
export interface Prep { feedback: Feedback[]; overall: string; core_message: string; opening: string }
export interface Interview {
  date: string; opening: string; self_review: string; feedback: string; gaps: string; next_steps: string; closing: string; questions: string;
}
export interface Goal { goal: string; measure: string; due: string; support: string }
export interface Goals { items: Goal[]; follow_up: string }
export interface Confirm { sent: boolean; replied: boolean; calendar: boolean }

/** 成員看到的自己那份；rating 之後的欄位只在面談完成（done）後才有。主管準備、面談紀錄永遠不給成員。 */
export interface MyReview {
  year: number; status: ReviewStatus; self: ReviewSelf; submitted_at: string | null; updated_at: string;
  rating?: Partial<Ratings>; goals?: Partial<Goals>; confirm?: Partial<Confirm>;
  completed_at?: string; member_confirmed_at?: string; reviewer_name?: string;
}

export const listMyReviews = () => api<MyReview[]>('GET', '/reviews/me');
export const getMyReview = (year: number) => api<MyReview>('GET', `/reviews/me/${year}`);
export const saveMyReview = (year: number, self: ReviewSelf) => api<MyReview>('PUT', `/reviews/me/${year}`, { self });
export const submitMyReview = (year: number) => api<MyReview>('POST', `/reviews/me/${year}/submit`);
export const confirmMyReview = (year: number) => api<MyReview>('POST', `/reviews/me/${year}/confirm`);

// S149 管理員評核（只有網頁登入的管理員，不能評自己）
export interface AdminListItem {
  user_id: number; name: string; role: string; active: boolean; status: ReviewStatus | null;
  self_overall: OemiGrade; manager_overall: OemiGrade; reviewer_name: string | null;
  submitted_at: string | null; completed_at: string | null; member_confirmed_at: string | null;
}
export interface AdminReview {
  user_id: number; name: string; year: number; status: ReviewStatus; self: Partial<ReviewSelf>;
  prep: Partial<Prep>; rating: Partial<Ratings>; interview: Partial<Interview>; goals: Partial<Goals>; confirm: Partial<Confirm>;
  reviewer_id: number | null; reviewer_name: string | null; submitted_at: string | null; review_started_at: string | null;
  completed_at: string | null; member_confirmed_at: string | null; updated_at: string;
}
export interface ManagerInput { prep: Prep; rating: Ratings; interview: Interview; goals: Goals; confirm: Confirm }
export type ReviewAction = 'start' | 'return' | 'complete' | 'reopen';

export const listAdminReviews = (year: number) => api<{ year: number; items: AdminListItem[] }>('GET', `/reviews/admin?year=${year}`);
export const getAdminReview = (userId: number, year: number) => api<AdminReview>('GET', `/reviews/admin/${userId}/${year}`);
export const saveManager = (userId: number, year: number, body: ManagerInput) => api<AdminReview>('PUT', `/reviews/admin/${userId}/${year}/manager`, body);
export const reviewAction = (userId: number, year: number, action: ReviewAction) => api<AdminReview>('POST', `/reviews/admin/${userId}/${year}/${action}`);
