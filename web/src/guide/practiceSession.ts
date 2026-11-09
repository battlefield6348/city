import type { IssueType } from '@/api/issues';

// Only simulated values live here; never store API issue IDs or send requests.
export interface PracticeSession {
  type: IssueType;
  summary: string;
  parent: string | null;
  status: string;
  assignee: string;
  comment: string;
  environments: number[];
}
export function newPracticeSession(): PracticeSession {
  return { type: 'story', summary: '', parent: null, status: 'todo', assignee: 'me', comment: '', environments: [] };
}

/** 0 is the exercise's “not required” choice, mutually exclusive with environments. */
export function practiceEnvironments(previous: number[], next: number[]): number[] {
  return next.includes(0) && !previous.includes(0) ? [0] : next.filter(id => id !== 0);
}
