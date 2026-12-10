import type { Role } from '@/api/types';
import { guideRole } from './access';
export interface TourStep { id?: string; target: string; title: string; text: string; route?: string; practice?: 'types' | 'create' | 'update' | 'deployment'; roles?: Role[] }
export const introductionSteps: TourStep[] = [
  { id: 'areas', route: '/guide', target: '[data-tour="main-nav"]', title: '先認識這幾個地方', text: '「工單」找工作，「看板」看進度，「Backlog」安排工作。忘記怎麼操作時，隨時回到工作指南。' },
  { id: 'board', route: '/board', target: '[data-tour="board"]', title: '看板：工作做到哪裡了？', text: '看板把工作依狀態放在不同欄，讓你知道哪些還沒開始、哪些正在做、哪些等確認。沒有工單時也沒關係，可以先認識這個頁面。' },
  { id: 'backlog', route: '/backlog', target: '[data-tour="backlog"]', title: 'Backlog：接下來要做什麼？', text: '在這裡整理工作、安排 Sprint，也就是團隊一起工作的某段期間。Sprint 標題旁的進度條依已完成點數／總點數計算，不是工單張數。團隊用 Epic 區分專案；「專案」篩選就是依這個分類找工作。跨 Sprint 拖曳會影響團隊排程；同區塊內拖曳只改自己的排列。' },
  { id: 'types', route: '/guide/types', target: '[data-tour="guide-article"]', title: '先看目的，再選工單類型', text: '不用按職務選類型。點選下方類型，看看哪種比較符合你要做的事。', practice: 'types' },
  { id: 'create', route: '/issues', target: '[data-tour="create-issue"]', title: '試著寫一張工單', text: '正式建立時從「新增工單」開始。現在先在下面練習：選類型、填標題，再按練習建立。這裡不會新增真正的工單。', practice: 'create', roles: ['admin', 'member'] },
  { id: 'update', route: '/issues', target: '[data-tour="issues"]', title: '讓合作的人知道進度', text: '正式操作時，點開一張工單可改狀態與負責人、補描述及留言。現在先在下面試一次，不會改到真正的工作。', practice: 'update', roles: ['admin', 'member'] },
  { id: 'read-only', route: '/issues', target: '[data-tour="issues"]', title: '你可以看進度與討論', text: '你目前是檢視者，可以點開工單看描述、負責人、進度與留言。建立、修改及留言需要編輯權限，請找管理員協助。', roles: ['viewer'] },
  { id: 'deployment', route: '/deployments?view=list', target: '[data-tour="deployments"]', title: '完成後，再看部署紀錄', text: '工單總覽依專案整理各工單，還沒記錄部署的排前面。功能更新到測試站或正式站後，可記錄環境；設計稿或文件不需部署時，可以標示「不需部署」。完整操作可回工作指南，選「部署追蹤教學」。' },
  { id: 'reviews-self', route: '/guide/reviews-self', target: '[data-tour="guide-article"]', title: '年度自評從我的績效開始', text: '先選年度，一項一列寫成果和自評，儲存草稿或送出；評核開始後會鎖住，面談完成再確認結果。', roles: ['admin', 'member'] },
  { id: 'reviews-admin', route: '/guide/reviews-admin', target: '[data-tour="guide-article"]', title: '管理員的績效評核', text: '已送出的自評才會出現在評核清單；開始評核後由同一位評核者處理，完成面談後成員才會看到結果。這篇教學只有管理員看得到。', roles: ['admin'] },
  { id: 'return', route: '/guide', target: '[data-tour="guide-entry"]', title: '不必一次記住所有操作', text: '以後點右上角的書本圖示，就能回來查工作指南。你也可以按「開始新手導覽」再看一次。' }
];
export const stepsForRole = (role: Role) => introductionSteps.filter(s => !s.roles || s.roles.includes(guideRole(role)));

export const issueSortingSteps: TourStep[] = [
  { route: '/issues', target: '.table-head', title: '點欄位，換個排序', text: '點欄位名稱切換升冪、降冪；再點一次就回到你的排列。' },
  { route: '/issues', target: '.row[data-key]', title: '排成你習慣的順序', text: '按住工單整列，拖到另一張工單前面。Sub-task 會跟著父工單，排列只記在你的這個瀏覽器。' },
  { route: '/issues', target: '[data-tour="issues"]', title: '想重來，隨時都可以', text: '改過排序後，表格右上角會出現「恢復預設排序」。如果保留了自訂排列，也可以回到上次自訂排序。重看教學請到右上角書本圖示的「新手教學」。' }
];
export const backlogSortingSteps: TourStep[] = [
  { route: '/backlog', target: '.backlog-table-head', title: '點欄位，換個排序', text: '點欄位名稱切換升冪、降冪。排序只套用在你的畫面。' },
  { route: '/backlog', target: '.section .row[data-key]', title: '同一區塊內，自由排列', text: '按住整列拖到同一區塊的另一張工單前面，就能儲存你的自訂順序。Sub-task 跟著父工單。', roles: ['admin', 'member'] },
  { route: '/backlog', target: '.section-head', title: '跨 Sprint 是調整團隊排程', text: '有編輯權限的人把工單拖到另一個 Sprint 或 Backlog，會修改工單的 Sprint，其他人也會看到。' },
  { route: '/backlog', target: '[data-tour="backlog"]', title: '隨時恢復原本順序', text: '改過排序後，表格右上角會出現「恢復預設排序」。如果保留了自訂排列，也可以回到上次自訂排序。重看教學請到右上角書本圖示的「新手教學」。' }
];

export const deploymentSteps: TourStep[] = [
  { id: 'deployment-overview', route: '/deployments?view=list', target: '[data-tour="deployments"]', title: '先看哪些工作還沒記錄', text: '「工單總覽」整理各專案 In Review、Done 的工單；還差越多環境沒記錄的排越前面。Sub-task 不另外記錄部署，To Do、In Progress、Idea 或沒有歸到專案的工單不會出現在這裡。' },
  { id: 'deployment-project', route: '/deployments?view=list', target: '.deployment-project', title: '依專案與條件找工作', text: '未選專案時，總覽依專案分區。選定專案後可看環境對照表；每個專案的環境各自設定。也能用類型、負責人或「尚未選擇」「不需部署」縮小範圍。' },
  { id: 'deployment-environments', route: '/deployments?view=list', target: '[data-tour="deployments"]', title: '先選專案，再管理部署環境', text: '右上角綠色「管理部署環境」一直顯示；未選專案時停用，滑過會提示先選專案。選好後可在右側面板新增環境，或編輯名稱和網址；已有部署紀錄的環境不能刪除。', roles: ['admin', 'member'] },
  { id: 'deployment-batch', route: '/deployments?view=list', target: '[data-tour="deployments"]', title: '多張工單一起改環境', text: '在工單總覽勾選同一專案的工單，再按「批次改環境」。可加上／移除環境、設為／取消不需部署，一次最多 200 張。表頭只勾選這一頁，篩選看不到的勾選不會送出；成功後清除這次勾選。', roles: ['admin', 'member'] },
  { id: 'deployment-tags', route: '/deployments?view=list', target: '[data-tour="deployments"]', title: '環境多了，也沒有不見', text: '可編輯的環境選單先顯示 5 個標籤，剩下收成 +N；點開可看全部，勾號表示已選。滑過標籤可看加入時間。檢視者的唯讀畫面會列出全部標籤。' },
  { id: 'deployment-practice', route: '/deployments?view=list', target: '[data-tour="deployments"]', title: '試著記錄完成後的結果', text: '正式操作時，在工單總覽或工單詳情選部署環境。現在先練習選測試站，再改選不需部署，看看兩者的差別；這不會修改真實工單。', practice: 'deployment', roles: ['admin', 'member'] },
  { id: 'deployment-read-only', route: '/deployments?view=list', target: '[data-tour="deployments"]', title: '檢視部署紀錄', text: '你目前是檢視者，可以查看環境、加入時間及不需部署紀錄；沒有保存時間的舊紀錄會顯示勾號。新增環境及更新紀錄需要編輯權限。', roles: ['viewer'] },
  { id: 'deployment-matrix', route: '/deployments?view=list', target: '[aria-label="部署追蹤檢視方式"]', title: '對照表用來查，不會執行部署', text: '先選專案，再切換環境對照表。每列是工單、每欄是環境。日期和時間表示環境加入紀錄的時間，舊紀錄沒有時間才顯示勾號；「—」是尚未記錄。「加入時間」不等於真正上線時間，對照表只能查看，不會執行部署。' },
  { id: 'deployment-guide', route: '/guide/deployment', target: '[data-tour="guide-article"]', title: '忘記時回來查這裡', text: '這篇指南說明環境設定、不需部署及篩選方式。想從開單一路看到交付，可看「自己開單，從頭做到完」；找不到工單時可看「找不到工單、改錯了、按不下去？」。' }
];
