import { api } from './client';
import type { IssueStatus, IssueType } from './issues';
import type { SprintState } from './sprints';

// 對應後端 internal/stats（S120，只有管理員能讀）
export interface StatsSprintRef { id: number; name: string; state: SprintState; start_date: string | null; end_date: string | null }
export interface StatsEpic { key: string; summary: string; status: IssueStatus; total: number; done: number; points: number; done_points: number; }
export interface StatsMember {
  id: number; name: string; role: string; active: boolean;
  sprints: number; done_count: number; done_points: number; done_unestimated: number;
  open_count: number; open_points: number; reported: number;
}
export interface StatsSummary { sprint_options: StatsSprintRef[]; epics: StatsEpic[]; members: StatsMember[] }
export interface StatsMemberItem { key: string; parent_key: string | null; summary: string; type: IssueType; status: IssueStatus; story_points: number | null; sprint_name: string | null }

const query = (sprints: number[]) => (sprints.length ? `?sprints=${sprints.join(',')}` : '');
export const getStats = (sprints: number[]) => api<StatsSummary>('GET', `/stats${query(sprints)}`);
export const getMemberItems = (id: number, sprints: number[]) =>
  api<{ done: StatsMemberItem[]; open: StatsMemberItem[] }>('GET', `/stats/members/${id}${query(sprints)}`);
