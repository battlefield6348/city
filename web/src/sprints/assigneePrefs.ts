// 負責人篩選的個人偏好（S78，Backlog 與看板共用，依帳號記在 localStorage，用 `useFilterPrefs('assignee', …)`）：
// includeSubtasks＝篩選時要不要把子任務的負責人也算進去（Story 不是你、底下有你的子任務時，這張 Story 也會出現）。
// 這是「負責人篩選怎麼運作」的習慣，不是篩選條件，所以「清除篩選」不會重設它。預設開，只有明確存了 false 才關。
export interface AssigneePrefs {
  includeSubtasks: boolean;
}

export const parseAssigneePrefs = (raw: unknown): AssigneePrefs => ({
  includeSubtasks: !(raw && typeof raw === 'object' && (raw as Record<string, unknown>).includeSubtasks === false)
});
