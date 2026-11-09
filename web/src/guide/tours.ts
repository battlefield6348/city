import type { Role } from '@/api/types';
export interface TourStep { id?: string; target: string; title: string; text: string; route?: string; practice?: 'types' | 'create' | 'update'; roles?: Role[] }
export const introductionSteps: TourStep[] = [
  { id: 'areas', route: '/guide', target: '[data-tour="main-nav"]', title: '先認識這幾個地方', text: '「單」找工作，「看板」看進度，「Backlog」安排工作。忘記怎麼操作時，隨時回到工作指南。' },
  { id: 'board', route: '/board', target: '[data-tour="board"]', title: '看板：工作做到哪裡了？', text: '看板把工作依狀態放在不同欄，讓你知道哪些還沒開始、哪些正在做、哪些等確認。沒有單時也沒關係，可以先認識這個頁面。' },
  { id: 'backlog', route: '/backlog', target: '[data-tour="backlog"]', title: 'Backlog：接下來要做什麼？', text: '在這裡整理工作、安排 Sprint，也就是團隊一起工作的某段期間。團隊用大型工作（Epic）區分專案；「專案」篩選就是依這個分類找工作。跨 Sprint 拖曳會影響團隊排程；同區塊內拖曳只改自己的排列。' },
  { id: 'types', route: '/guide/types', target: '[data-tour="guide-article"]', title: '先看目的，再選工單類型', text: '不用按職務選類型。點選下方類型，看看哪種比較符合你要做的事。', practice: 'types' },
  { id: 'create', route: '/issues', target: '[data-tour="create-issue"]', title: '試著寫一張單', text: '正式建立時從「新增單」開始。現在先在下面練習：選類型、填標題，再按練習建立。這裡不會新增真正的工單。', practice: 'create', roles: ['admin', 'member'] },
  { id: 'update', route: '/issues', target: '[data-tour="issues"]', title: '讓合作的人知道進度', text: '正式操作時，點開一張單可改狀態與負責人、補描述及留言。現在先在下面試一次，不會改到真正的工作。', practice: 'update', roles: ['admin', 'member'] },
  { id: 'read-only', route: '/issues', target: '[data-tour="issues"]', title: '你可以看進度與討論', text: '你目前是檢視者，可以點開工單看描述、負責人、進度與留言。建立、修改及留言需要編輯權限，請找管理員協助。', roles: ['viewer'] },
  { id: 'return', route: '/guide', target: '[data-tour="guide-entry"]', title: '不必一次記住所有操作', text: '以後點右上角的書本圖示，就能回來查工作指南。你也可以按「開始新手導覽」再看一次。' }
];
export const stepsForRole = (role: Role) => introductionSteps.filter(s => !s.roles || s.roles.includes(role));

export const issueSortingSteps: TourStep[] = [
  { route: '/issues', target: '.table-head', title: '點欄位，換個排序', text: '點欄位名稱切換升冪、降冪；再點一次就回到你的排列。' },
  { route: '/issues', target: '.row[data-key]', title: '排成你習慣的順序', text: '按住工單整列，拖到另一張單前面。子任務會跟著父工單，排列只記在你的這個瀏覽器。' },
  { route: '/issues', target: '[data-tour="issues"]', title: '想重來，隨時都可以', text: '改過排序後，表格右上角會出現「恢復預設排序」。如果保留了自訂排列，也可以回到上次自訂排序。重看教學請到右上角書本圖示的「新手教學」。' }
];
export const backlogSortingSteps: TourStep[] = [
  { route: '/backlog', target: '.backlog-table-head', title: '點欄位，換個排序', text: '點欄位名稱切換升冪、降冪。排序只套用在你的畫面。' },
  { route: '/backlog', target: '.section .row[data-key]', title: '同一區塊內，自由排列', text: '按住整列拖到同一區塊的另一張單前面，就能儲存你的自訂順序。子任務跟著父工單。', roles: ['admin', 'member'] },
  { route: '/backlog', target: '.section-head', title: '跨 Sprint 是調整團隊排程', text: '有編輯權限的人把工單拖到另一個 Sprint 或 Backlog，會修改工單的 Sprint，其他人也會看到。' },
  { route: '/backlog', target: '[data-tour="backlog"]', title: '隨時恢復原本順序', text: '改過排序後，表格右上角會出現「恢復預設排序」。如果保留了自訂排列，也可以回到上次自訂排序。重看教學請到右上角書本圖示的「新手教學」。' }
];
