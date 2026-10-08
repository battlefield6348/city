export type IssueType = 'epic' | 'story' | 'task' | 'bug' | 'feature' | 'subtask';
export type IssueStatus = 'todo' | 'idea' | 'in_progress' | 'in_review' | 'done';
export type IssuePriority = 'highest' | 'high' | 'medium' | 'low' | 'lowest';
export type LinkType = 'blocks' | 'clones' | 'duplicates' | 'relates';

// 對應後端 summaryJSON
export interface IssueSummary {
  key: string;
  type: IssueType;
  status: IssueStatus;
  priority: IssuePriority;
  summary: string;
  parent_key: string | null;
  assignee_id: number | null;
  reporter_id: number | null;
  labels: string[];
  due_date: string | null;
  sprint_id: number | null;
  // 點數；null 是還沒估，只有 Story / Task / Bug / Feature 會有
  story_points: number | null;
  // 只有清單回應有：未刪除的子項目數與 Done 數
  children_total?: number;
  children_done?: number;
  // 只有清單回應有：所屬大型工作（Story 層級是父層、子任務是祖父層；大型工作與沒有父層的沒有）
  epic_key?: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface IssueLink {
  id: number;
  type: LinkType;
  direction: 'outward' | 'inward';
  issue: IssueSummary;
}

// 對應後端 detailJSON
export interface IssueDetail extends IssueSummary {
  description: string;
  children: IssueSummary[];
  links: IssueLink[];
}

// 顯示名稱沿用 Jira IINI 專案的叫法
export const TYPE_LABELS: Record<IssueType, string> = {
  epic: '大型工作',
  story: 'Story',
  task: 'Task',
  bug: 'Bug',
  feature: 'Feature',
  subtask: '子任務'
};

export const STATUS_LABELS: Record<IssueStatus, string> = {
  todo: 'To Do',
  idea: 'IDEA',
  in_progress: 'In Progress',
  in_review: 'IN REVIEW',
  done: 'Done'
};

export const STATUS_TAG: Record<IssueStatus, 'default' | 'info' | 'warning' | 'success'> = {
  todo: 'default',
  idea: 'default',
  in_progress: 'info',
  in_review: 'warning',
  done: 'success'
};

export const PRIORITY_LABELS: Record<IssuePriority, string> = {
  highest: 'Highest',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  lowest: 'Lowest'
};

// [outward, inward] 兩個方向的說法，跟 Jira 一致
export const LINK_LABELS: Record<LinkType, [string, string]> = {
  blocks: ['blocks', 'is blocked by'],
  clones: ['clones', 'is cloned by'],
  duplicates: ['duplicates', 'is duplicated by'],
  relates: ['relates to', 'relates to']
};

export const toOptions = <K extends string>(labels: Record<K, string>) =>
  (Object.keys(labels) as K[]).map((value) => ({ label: labels[value], value }));

// 能填點數的類型（跟後端 checkStoryPoints 一致）
export const hasStoryPoints = (type: IssueType) => type === 'story' || type === 'task' || type === 'bug' || type === 'feature';

// 父層可以是哪些類型（跟後端 issue.CheckParent 一致）
export function parentTypesFor(type: IssueType): IssueType[] {
  if (type === 'epic') return [];
  if (type === 'subtask') return ['story', 'task', 'bug', 'feature'];
  return ['epic'];
}
