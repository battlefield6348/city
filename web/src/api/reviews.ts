import { api, apiUpload } from './client';

// 對應後端 internal/review（S148 績效自評）。只能網頁登入用，檢視者與 API token 都 403。
export type ReviewStatus = 'draft' | 'submitted' | 'reviewing' | 'done';
export type OemiGrade = '' | 'O' | 'E' | 'M' | 'I';
export interface Rating { grade: OemiGrade; evidence: string }
/** 固定的評分項：核心職能三項＋整體評分（S150）。 */
export type RatingKey = 'skill' | 'teamwork' | 'initiative' | 'overall';
/** items 只有主管評分用，跟成員的工作績效項目照順序一一對應；evidence 在主管那邊是「主管意見」。 */
export type Ratings = Record<RatingKey, Rating> & { items?: Rating[] };
/** 成員列的一項工作績效：考核內容寫做了什麼、成果或數據，後面自評。 */
export interface WorkItem { content: string; grade: OemiGrade; images?: number[] }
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

/**
 * 成員看到的自己那份；rating 之後的欄位只在面談完成（done）後才有。主管準備、面談紀錄不給成員，
 * 只有其中的整體評價（overall_comment = prep.overall）與成員提出的問題或意見（member_questions = interview.questions）
 * 在完成後給（S160；空字串時不帶）。
 */
export interface MyReview {
  year: number; status: ReviewStatus; self: ReviewSelf; submitted_at: string | null; updated_at: string;
  rating?: Partial<Ratings>; goals?: Partial<Goals>; confirm?: Partial<Confirm>;
  completed_at?: string; member_confirmed_at?: string; reviewer_name?: string;
  overall_comment?: string; member_questions?: string;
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

// S151 績效附件：「一、工作績效」（work）與「三、困難、自評與發展方向」（notes）各一區。
// 成員在 draft／submitted 時能上傳、刪除；管理員只能看（草稿看不到）。下載要帶 token，走 apiBlob。
export type AttachmentSection = 'work' | 'notes' | 'item';
export interface ReviewAttachment {
  id: number; section: AttachmentSection; filename: string; content_type: string; size: number; created_at: string;
  /** png、jpeg、gif、webp：下載路徑加 ?inline=1 可在頁面上顯示 */
  previewable: boolean;
}
/** 附件 API 的前綴（不帶 /api）：自己的是 /reviews/me/:year，管理員看別人的是 /reviews/admin/:userId/:year */
export const myReviewBase = (year: number) => `/reviews/me/${year}`;
export const adminReviewBase = (userId: number, year: number) => `/reviews/admin/${userId}/${year}`;
export const listReviewAttachments = (base: string) => api<ReviewAttachment[]>('GET', `${base}/attachments`);
export const reviewAttachmentPath = (base: string, id: number) => `${base}/attachments/${id}`;
export function uploadReviewAttachment(base: string, section: AttachmentSection, file: File) {
  return apiUpload<ReviewAttachment>(`${base}/attachments`, file, { section });
}
export const deleteReviewAttachment = (base: string, id: number) => api('DELETE', reviewAttachmentPath(base, id));
