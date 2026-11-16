import { api } from './client';

// 對應後端 internal/review（S148 績效自評）。只能網頁登入用，檢視者與 API token 都 403。
export type ReviewStatus = 'draft' | 'submitted' | 'reviewing' | 'done';
export type OemiGrade = '' | 'O' | 'E' | 'M' | 'I';
export interface Rating { grade: OemiGrade; evidence: string }
export type RatingKey = 'results' | 'skill' | 'teamwork' | 'initiative' | 'overall';
export type Ratings = Record<RatingKey, Rating>;
export interface ReviewSelf {
  title: string; period: string; achievements: string; difficulties: string;
  did_well: string; could_improve: string; direction: string; ratings: Ratings;
}
export interface MyReview { year: number; status: ReviewStatus; self: ReviewSelf; submitted_at: string | null; updated_at: string }

export const listMyReviews = () => api<MyReview[]>('GET', '/reviews/me');
export const getMyReview = (year: number) => api<MyReview>('GET', `/reviews/me/${year}`);
export const saveMyReview = (year: number, self: ReviewSelf) => api<MyReview>('PUT', `/reviews/me/${year}`, { self });
export const submitMyReview = (year: number) => api<MyReview>('POST', `/reviews/me/${year}/submit`);
