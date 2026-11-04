// 工單「狀態」與「優先度」的單一事實來源（S66）：顯示名稱、標籤色票都只在這裡定義。
// 選單、篩選、看板、標籤元件（StatusTag／PriorityTag）全部讀這份，新增或改狀態、優先度只改這裡。
// 注意：只能 import type，不然會跟 api/issues.ts（它 re-export 這裡的值）形成執行期循環。
import type { IssuePriority, IssueStatus } from '@/api/issues';

/** naive-ui 標籤的語意色（NTag 的 type）；這裡只用得到這幾種。 */
export type TagTone = 'default' | 'info' | 'warning' | 'success' | 'error';

export interface Meta {
  label: string;
  tone: TagTone;
}

// key 的順序就是選單、篩選選項的順序（toOptions 照 key 順序），不要隨便調
export const STATUS_META: Record<IssueStatus, Meta> = {
  todo: { label: 'To Do', tone: 'default' },
  idea: { label: 'IDEA', tone: 'default' },
  in_progress: { label: 'In Progress', tone: 'info' },
  in_review: { label: 'IN REVIEW', tone: 'warning' },
  done: { label: 'Done', tone: 'success' }
};

// key 的順序是「高到低」，Backlog 排序（PRIORITY_ORDER）與選單都靠它
export const PRIORITY_META: Record<IssuePriority, Meta> = {
  highest: { label: 'Highest', tone: 'error' },
  high: { label: 'High', tone: 'warning' },
  medium: { label: 'Medium', tone: 'info' },
  low: { label: 'Low', tone: 'default' },
  lowest: { label: 'Lowest', tone: 'default' }
};

/** 查不到的值（後端新增狀態、舊資料、空字串）退回預設樣式、名稱顯示原值：寧可顯示得陽春，也不能讓整個選單或頁面渲染失敗。 */
export const statusMeta = (status: string): Meta => (STATUS_META as Record<string, Meta>)[status] ?? { label: status, tone: 'default' };
export const priorityMeta = (priority: string): Meta => (PRIORITY_META as Record<string, Meta>)[priority] ?? { label: priority, tone: 'default' };

const labelsOf = <K extends string>(meta: Record<K, Meta>) =>
  Object.fromEntries((Object.keys(meta) as K[]).map((k) => [k, meta[k].label])) as Record<K, string>;

/** 只有名稱的對照表，給 `toOptions()`、純文字顯示用；要畫標籤請用 StatusTag／PriorityTag。 */
export const STATUS_LABELS = labelsOf(STATUS_META);
export const PRIORITY_LABELS = labelsOf(PRIORITY_META);
