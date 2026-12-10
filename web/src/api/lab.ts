import { api } from './client';

// 對應後端 internal/labprogress（S239 實驗室學習紀錄）
export interface LabLessonRecord {
  lesson: string;
  max_step: number; // 看到最遠第幾步（從 0 算）
  done_at: string | null;
  solved: string[]; // 練習答對的課內題號：q0、c1:2
  first_seen_at: string;
  last_seen_at: string;
}
export interface LabMemberRecord { id: number; name: string; role: string; lessons: LabLessonRecord[] }
export interface LabReport { step?: number; done?: boolean; solved?: string[] }

export const getMyLabProgress = () => api<LabLessonRecord[]>('GET', '/lab/progress');
export const getAllLabProgress = () => api<LabMemberRecord[]>('GET', '/lab/progress/all');
export const putLabProgress = (lesson: string, body: LabReport) => api<void>('PUT', `/lab/progress/${lesson}`, body);

// 新人村（S246～S247）：自己的職類必修與進度；新人全部完成時後端順便結業（角色改回 member）
export interface TrainingLesson { lesson: string; done: boolean; solved: number; need: number; complete: boolean }
export interface Training { track: string | null; newcomer: boolean; graduated: boolean; lessons: TrainingLesson[] }
export const getMyTraining = () => api<Training>('GET', '/me/training');
