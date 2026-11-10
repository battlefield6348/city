import { TYPE_LABELS, parentTypesFor, type IssueType } from '@/api/issues';
export interface TypeHelp { meaning: string; questions: string[]; example: string; template: string }
export const ISSUE_HELP: Record<IssueType, TypeHelp> = {
  epic: { meaning: '團隊用 Epic 區分專案，把這個專案的工作放在一起追蹤。', questions: ['這是哪個專案？', '專案要解決什麼問題？', '包含哪些工作和交付成果？'], example: '會員服務專案', template: '## 專案目的\n\n## 包含的工作\n\n## 交付成果\n' },
  story: { meaning: '一件要做的工作。團隊最常用這個類型，跟 Task 沒有硬性區分，不確定時選 Story。', questions: ['為什麼要做？誰遇到什麼問題？', '要交付什麼？', '怎樣確認做好了？'], example: '讓忘記密碼的會員可以用電子郵件重新設定密碼', template: '## 背景\n\n## 要交付什麼\n\n## 驗收條件\n- [ ] \n' },
  task: { meaning: '一件要做的工作，用法跟 Story 一樣；團隊目前沒有硬性區分兩者。', questions: ['要完成什麼？', '會交付什麼成果？', '怎樣確認已完成？'], example: '整理使用者訪談結果，列出最常遇到的三個問題', template: '## 要做的事\n\n## 交付成果\n\n## 驗收條件\n- [ ] \n' },
  bug: { meaning: '原本應該正常運作的功能，出現和預期不一樣的結果。', questions: ['原本應該怎樣？', '實際發生什麼？', '怎麼重現？哪些人受到影響？'], example: '手機版按下送出後沒有回應，表單無法完成', template: '## 預期結果\n\n## 實際結果\n\n## 重現步驟\n1. \n\n## 環境和影響範圍\n' },
  feature: { meaning: '收一整批相關需求（例如一次需求會議的結論），再拆成多張 Story，用 relates to 連回這張。', questions: ['這批需求從哪裡來？', '包含哪些需求？', '拆出了哪些 Story，哪些還待確認？'], example: '[後端+前端] 健檢名單及員工基本管理：院方 1028 需求', template: '## 需求來源\n\n## 包含的需求\n\n## 拆出的 Story 和待確認事項\n' },
  subtask: { meaning: '從一張工單拆出的一小部分，方便分工及分別追蹤。', questions: ['屬於哪張父工單？', '這一部分要交付什麼？', '怎樣算完成？'], example: '在「會員重新設定密碼」底下，新增「完成重設信件的文字和版面」', template: '## 父工單\n\n## 這一部分要做的事\n\n## 交付成果和驗收條件\n- [ ] \n' }
};
export const ISSUE_TYPE_ORDER = Object.keys(TYPE_LABELS) as IssueType[];
export function parentHelp(type: IssueType): string {
  if (type === 'epic') return '系統規則：Epic 不能再指定父層。';
  const labels = parentTypesFor(type).map(t => TYPE_LABELS[t]).join('、');
  return type === 'subtask' ? `系統規則：必須選擇一張 ${labels} 作為父工單。` : `系統規則：可以獨立建立；要歸到專案時，父層請選該專案的 ${labels}。`;
}
export const FEATURE_NOTE = 'Feature 用來收一整批需求，再拆成 Story；只是一件要做的工作，開 Story 就好。';
