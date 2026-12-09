import { DEMO_ENVIRONMENTS } from './demoTracking';
export type OperationDemoID = 'sprint-progress' | 'deployment-tags' | 'board' | 'pickup' | 'create' | 'description' | 'progress' | 'subtasks' | 'finding' | 'sprint' | 'deployment' | 'environment-management' | 'deployment-batch' | 'drag-order' | 'drag-sprint' | 'attachments';
export interface DemoStep {
  caption: string;
  screen: 'list' | 'form' | 'detail' | 'editor' | 'children' | 'board';
  target: string;
  dragging?: boolean;
  reordered?: boolean;
  filled?: boolean;
  saved?: boolean;
  status?: string;
  assignee?: string;
  comment?: string;
  query?: string;
  includeDone?: boolean;
  sprint?: string;
  environment?: string;
  menu?: { anchor: string; options: string[]; choice: string; parent?: string };
  /** This step types into the field character by character. */
  typing?: 'title' | 'content' | 'comment' | 'query' | 'env-name' | 'env-url';
  envPanel?: 'list' | 'create' | 'edit' | 'confirm';
  envName?: string;
  envUrl?: string;
  envSaved?: boolean;
  selectedRows?: number;
  batchResult?: string;
  /** Form dropdowns already chosen in this step (before that they show the dialog's default). （類型固定 Story，只需記父層）*/
  picked?: 'parent'[];
  /** Only looking at the result: the pointer moves there without a click. */
  look?: boolean;
  /** 游標停在標籤後顯示時間提示，不模擬點擊。 */
  hover?: boolean;
  /** The pointer carries a file from the computer (drag upload). */
  fileDrag?: boolean;
  /** Files already in the 附件 section. */
  attachments?: string[];
  /** 部署追蹤切到環境對照表（點了才換，跟包含已完成一樣）；`project` 是對照表已選好專案。 */
  view?: 'matrix';
  project?: boolean;
  /** A pasted screenshot in the description: still uploading, or replaced by its image line. */
  paste?: 'uploading' | 'done';
}
export const DRAFT_FILE = '會員操作說明草稿.pdf';
export const PASTED_IMAGE = 'image.png';
// 貼上的截圖傳完後，附件區就有草稿與截圖兩筆
const WITH_PASTED = [DRAFT_FILE, PASTED_IMAGE];
const TYPE_MENU = { anchor: 'type', options: ['Epic', 'Story', 'Task', 'Bug', 'Feature', 'Sub-task'], choice: 'Story' };
const PARENT_MENU = { anchor: 'parent', options: ['範例-100 會員服務專案', '範例-200 官網改版'], choice: '範例-100 會員服務專案' };
const STATUS_MENU = { anchor: 'status', options: ['To Do', 'Idea', 'In Progress', 'In Review', 'Done'], choice: 'In Progress' };
const SPRINT_MENU = { anchor: 'sprint', options: ['Backlog', '本週工作（範例 Sprint）'], choice: '本週工作（範例 Sprint）' };
const ASSIGNEE_MENU = { anchor: 'row-assignee', options: ['指派給我', '未指派', '合作夥伴（範例）'], choice: '指派給我' };
const PROJECT_MENU = { anchor: 'project', options: ['會員服務專案', '官網改版'], choice: '會員服務專案' };
const MANY_ENVIRONMENTS_MENU = { anchor: 'environment', options: DEMO_ENVIRONMENTS, choice: '整合站' };
const ENVIRONMENT_MENU = { anchor: 'environment', options: ['不需部署', '測試站', '正式站'], choice: '測試站' };
export interface OperationDemo { title: string; steps: DemoStep[] }
export const operationDemos: Record<OperationDemoID, OperationDemo> = {
  'sprint-progress': { title: '示範：看懂 Sprint 完成進度', steps: [
    { screen: 'list', target: 'sprint-progress', look: true, caption: '這輪有 3 點和 2 點兩張工單，已完成 2 點，所以進度是 2 ÷ 5＝40%，不是一半的張數。' },
    { screen: 'list', target: 'status', menu: { anchor: 'status', options: ['To Do', 'In Progress', 'In Review', 'Done'], choice: 'Done' }, caption: '另一張工作也已通過 Review 會議確認，由負責人點開狀態。' },
    { screen: 'list', target: 'menu-choice', menu: { anchor: 'status', options: ['To Do', 'In Progress', 'In Review', 'Done'], choice: 'Done' }, caption: '選 Done。這裡只演示已確認完成的結果；不要只為了讓進度條變滿而改狀態。' },
    { screen: 'list', target: 'sprint-progress', status: 'Done', saved: true, look: true, caption: '兩張都完成，已完成 5 點／總共 5 點，進度變成 100%。沒有總點數時不顯示進度條；完成也不等於已部署。' }
  ] },
  'deployment-tags': { title: '示範：看完整環境和加入時間', steps: [
    { screen: 'list', target: 'environment', look: true, caption: '這張範例工單已有 7 個環境紀錄。可編輯的選單先顯示 5 個，其餘收成 +2；檢視者的唯讀畫面會列出全部。' },
    { screen: 'list', target: 'environment-time', hover: true, caption: '把游標停在「測試站」標籤，查看加上時間。這是補紀錄的時間，不是部署系統回報的真正上線時間。' },
    { screen: 'list', target: 'environment-overflow', look: true, caption: '+2 代表還有兩個已選環境，不是紀錄消失。' },
    { screen: 'list', target: 'environment', menu: MANY_ENVIRONMENTS_MENU, caption: '點開部署環境選單。' },
    { screen: 'list', target: 'environment-options', menu: MANY_ENVIRONMENTS_MENU, look: true, caption: '選單列出全部 7 個環境，勾號表示已選。若再點一次已選環境，才會取消它。' },
    { screen: 'list', target: 'environment', look: true, caption: '關閉選單，紀錄保留。加選其他環境不會刷新原本的時間；取消後重新加上才會留下新時間。' }
  ] },
  board: { title: '示範：在看板拖卡片改狀態', steps: [
    { screen: 'board', target: 'board-card', look: true, caption: '看板依狀態分欄，顯示進行中 Sprint 的工作。先找到自己的卡片。' },
    { screen: 'board', target: 'board-card', dragging: true, caption: '要開始做了：按住卡片，抓起來。' },
    { screen: 'board', target: 'col-in_progress', dragging: true, look: true, caption: '拖到 In Progress 那一欄再放開。' },
    { screen: 'board', target: 'board-card', status: 'In Progress', look: true, caption: '卡片移到 In Progress，狀態就改好了，大家都看得到。' },
    { screen: 'board', target: 'board-card', status: 'In Progress', dragging: true, caption: '做好了，再把卡片抓起來。' },
    { screen: 'board', target: 'col-in_review', status: 'In Progress', dragging: true, look: true, caption: '做好了拖到 In Review，等團隊的 Review 會議一起確認。' },
    { screen: 'board', target: 'board-card', status: 'In Review', look: true, caption: 'Review 會議確認沒問題後，由負責人拖到 Done。還有 Sub-task 沒完成時，系統會先跳提醒。' }
  ] },
  pickup: { title: '示範：到 Backlog 接單', steps: [
    { screen: 'list', target: 'drag-source', look: true, caption: '到 Backlog 頁。最下面的「Backlog」區塊是還沒排進 Sprint 的工作，找一張還沒有負責人的工單。' },
    { screen: 'list', target: 'row-assignee', menu: ASSIGNEE_MENU, caption: '點開這張工單的負責人。' },
    { screen: 'list', target: 'menu-choice', menu: ASSIGNEE_MENU, caption: '選第一項「指派給我」，這張工單就是你的了。' },
    { screen: 'list', target: 'drag-source', assignee: '我（範例）', dragging: true, caption: '別忘了排進 Sprint：按住整列，把工單從 Backlog 抓起來。' },
    { screen: 'list', target: 'sprint-destination', assignee: '我（範例）', dragging: true, look: true, caption: '拖到上面進行中的 Sprint（本週工作），確認 Sprint 名稱再放開。' },
    { screen: 'list', target: 'sprint', sprint: '本週工作', assignee: '我（範例）', look: true, caption: '工單移進 Sprint，看板上就看得到了。接下來在看板把卡片拖到 In Progress 開始做。' }
  ] },
  create: { title: '示範：開一張工單', steps: [
    { screen: 'list', target: 'create', caption: '在工單頁按「新增工單」。' },
    { screen: 'form', target: 'type', menu: TYPE_MENU, caption: '點開「類型」下拉，預設是 Story。' },
    { screen: 'form', target: 'menu-choice', menu: TYPE_MENU, caption: '一般工作選 Story 就好；原本正常的功能壞了才選 Bug。' },
    { screen: 'form', target: 'title', filled: true, typing: 'title', caption: '在「標題」寫清楚要交付什麼。' },
    { screen: 'form', target: 'parent', filled: true, menu: PARENT_MENU, caption: '點開「父層」，找這份工作所屬專案的 Epic。' },
    { screen: 'form', target: 'menu-choice', filled: true, menu: PARENT_MENU, caption: '選「會員服務專案」，工單就歸在這個專案底下。' },
    { screen: 'form', target: 'submit', picked: ['parent'], filled: true, caption: '確認內容後，按「建立」。' },
    { screen: 'list', target: 'result', saved: true, look: true, caption: '建立完成，列表上就看得到「整理會員操作說明」。接著點開它補上描述和驗收條件。' }
  ] },
  description: { title: '示範：補上描述和驗收條件', steps: [
    { screen: 'list', target: 'result', saved: true, caption: '在工單列表找到要補說明的工單，點一下打開。' },
    { screen: 'detail', target: 'edit', caption: '在「描述」按「編輯」。' },
    { screen: 'editor', target: 'content', filled: true, typing: 'content', caption: '寫下背景、依據和可以逐項勾選的驗收條件；和相關的人確認過的事項也記在「已確認」。' },
    { screen: 'editor', target: 'save', filled: true, caption: '寫完按「儲存」，或直接點到別處也會自動儲存；按 Esc 是取消。' },
    { screen: 'detail', target: 'description', saved: true, filled: true, look: true, caption: '確認描述已出現在工單內；其他基本資訊則是選值後自動儲存。' }
  ] },
  progress: { title: '示範：更新進度和留言', steps: [
    { screen: 'detail', target: 'status', status: 'To Do', menu: STATUS_MENU, caption: '開始處理這張工單時，點開狀態。' },
    { screen: 'detail', target: 'menu-choice', status: 'To Do', menu: STATUS_MENU, caption: '選「In Progress」（處理中），讓合作的人知道已開始處理。' },
    { screen: 'detail', target: 'assignee', status: 'In Progress', assignee: '合作夥伴（範例）', look: true, caption: '確認目前負責人；交接時也要補上進度和待處理問題。' },
    { screen: 'detail', target: 'comment', status: 'In Progress', assignee: '合作夥伴（範例）', comment: '初稿已完成，請協助確認操作步驟是否清楚。', typing: 'comment', caption: '留言寫下進度或需要的協助。' },
    { screen: 'detail', target: 'send-comment', status: 'In Progress', assignee: '合作夥伴（範例）', comment: '初稿已完成，請協助確認操作步驟是否清楚。', caption: '按「送出留言」並確認留言出現，才算完成回報。' },
    { screen: 'detail', target: 'comment', status: 'In Progress', assignee: '合作夥伴（範例）', saved: true, comment: '初稿已完成，請協助確認操作步驟是否清楚。', look: true, caption: '留言已出現在討論中，合作的人可以回來查閱。' },
    { screen: 'list', target: 'result', status: 'In Progress', assignee: '合作夥伴（範例）', saved: true, look: true, caption: '回到列表，確認狀態和負責人已更新；留言則保留在工單詳情中。' }
  ] },
  subtasks: { title: '示範：拆出 Sub-task', steps: [
    { screen: 'children', target: 'add-child', caption: '需要分工或分別追蹤時，在父工單的「Sub-task」按「＋ 新增 Sub-task」。' },
    { screen: 'form', target: 'title', filled: true, typing: 'title', caption: '從父工單新增時，類型和父層已自動帶入；輸入這一部分要交付的內容。' },
    { screen: 'form', target: 'submit', filled: true, caption: '確認父層是要拆分的那張工單，再按「建立」。' },
    { screen: 'children', target: 'child-row', saved: true, look: true, caption: '回到父工單的 Sub-task 清單，可看到新建的 Sub-task 和狀態；不是每張工單都必須拆。' }
  ] },
  finding: { title: '示範：找回已完成的工單', steps: [
    { screen: 'list', target: 'clear', caption: '找不到工單時，先清除不需要的篩選條件。' },
    { screen: 'list', target: 'include-done', includeDone: true, caption: '已完成工單預設隱藏；開啟「包含已完成」就能一起查看。' },
    { screen: 'list', target: 'search', query: '範例-001', includeDone: true, typing: 'query', caption: '也可以直接輸入單號或標題找工單。' },
    { screen: 'list', target: 'result', query: '範例-001', includeDone: true, saved: true, caption: '找到工單後點開看內容。仍找不到時，再確認專案、頁碼及 Sprint。' }
  ] },
  sprint: { title: '示範：把工單排進 Sprint', steps: [
    { screen: 'list', target: 'sprint', menu: SPRINT_MENU, caption: '在 Backlog 找到工作，點開這張工單的 Sprint 欄位。' },
    { screen: 'list', target: 'menu-choice', menu: SPRINT_MENU, caption: '選進行中的 Sprint。自己接的工單直接選；替別人排或排到之後的 Sprint，先和團隊領導者確認。' },
    { screen: 'list', target: 'sprint', sprint: '本週工作', look: true, caption: '工單從 Backlog 移到「本週工作」區塊，其他人也看得到。' },
    { screen: 'list', target: 'sprint', sprint: '本週工作', saved: true, look: true, caption: '工單已排進 Sprint，看板上就看得到了。' }
  ] },
  'drag-order': { title: '示範：拖曳調整自己看到的順序', steps: [
    { screen: 'list', target: 'drag-source', look: true, caption: '在同一個區塊內，找到想往前移的工單。' },
    { screen: 'list', target: 'drag-source', dragging: true, caption: '按住「確認操作步驟」這一整列，開始拖曳，不用找額外的拖曳符號。' },
    { screen: 'list', target: 'drag-destination', dragging: true, look: true, caption: '保持按住，拖到「整理會員操作說明」前方；指示線標示放開後的位置。' },
    { screen: 'list', target: 'drag-source', reordered: true, look: true, caption: '放開後，工單順序改變。這只儲存在你的瀏覽器，不影響其他人，也不改 Sprint。' }
  ] },
  'drag-sprint': { title: '示範：把工單拖到另一個 Sprint', steps: [
    { screen: 'list', target: 'drag-source', look: true, caption: '在 Backlog 找到要排進 Sprint 的工單。' },
    { screen: 'list', target: 'drag-source', dragging: true, caption: '按住整列，把工單從 Backlog 抓起來。' },
    { screen: 'list', target: 'sprint-destination', dragging: true, look: true, caption: '拖到「本週工作」的 Sprint 區塊，先確認目標正確。' },
    { screen: 'list', target: 'sprint', sprint: '本週工作', look: true, caption: '放開後，工單從 Backlog 移到這個 Sprint，其他人也看得到。' }
  ] },
  attachments: { title: '示範：上傳檔案、貼上截圖', steps: [
    { screen: 'detail', target: 'attachments', fileDrag: true, caption: '從電腦把檔案拖到「附件」區，出現虛線框和「放開即可上傳」時放開。' },
    { screen: 'detail', target: 'attachment-file', attachments: [DRAFT_FILE], look: true, caption: '檔案上傳成這張工單的附件。也可以按「＋ 上傳」挑選檔案，每個檔案最大 20MB。' },
    { screen: 'detail', target: 'edit', attachments: [DRAFT_FILE], caption: '想讓截圖直接出現在說明裡：先複製截圖，再按描述的「編輯」。' },
    { screen: 'editor', target: 'content', filled: true, paste: 'uploading', attachments: [DRAFT_FILE], caption: '點一下要放圖的位置（這裡是描述最後面），按 Ctrl+V（Mac 是 ⌘+V）貼上。先出現「上傳中」，傳完之前不能儲存。' },
    { screen: 'editor', target: 'content', filled: true, paste: 'done', attachments: WITH_PASTED, look: true, caption: '傳完後換成一行圖片標記，這張圖也同時列進附件區。這行代表圖片，不用改它，也不要刪掉。' },
    { screen: 'editor', target: 'save', filled: true, paste: 'done', attachments: WITH_PASTED, caption: '按「儲存」。' },
    { screen: 'detail', target: 'pasted-image', filled: true, paste: 'done', attachments: WITH_PASTED, look: true, caption: '儲存後，描述裡直接顯示截圖。' },
    { screen: 'detail', target: 'comment', filled: true, paste: 'done', attachments: WITH_PASTED, look: true, caption: '留言也一樣：在留言框貼上或拖進圖片、檔案，送出後就會顯示。' }
  ] },
  'environment-management': { title: '示範：新增、編輯和刪除部署環境', steps: [
    { screen: 'list', target: 'manage-environments', look: true, caption: '右上角一直有「管理部署環境」。還沒選專案時不能按，提示你先選專案。' },
    { screen: 'list', target: 'project', menu: PROJECT_MENU, caption: '先點開專案選單。' },
    { screen: 'list', target: 'menu-choice', menu: PROJECT_MENU, caption: '選擇要設定的專案。每個專案有自己的環境。' },
    { screen: 'list', target: 'manage-environments', project: true, envPanel: 'list', caption: '選好專案後，按綠色的「管理部署環境」，打開右側面板。' },
    { screen: 'list', target: 'env-create', project: true, envPanel: 'create', caption: '按「新增環境」。' },
    { screen: 'list', target: 'env-name', project: true, envPanel: 'create', envName: '測試站', typing: 'env-name', caption: '填環境名稱，例如「測試站」。同一專案內名稱不能重複。' },
    { screen: 'list', target: 'env-url', project: true, envPanel: 'create', envName: '測試站', envUrl: 'https://test.example.com', typing: 'env-url', caption: '網址可以不填；有填時請使用完整的 http 或 https 網址。' },
    { screen: 'list', target: 'env-save', project: true, envPanel: 'list', envName: '測試站', envUrl: 'https://test.example.com', envSaved: true, caption: '按「新增」，環境就存進這個專案。其他有編輯權限的人也能使用。' },
    { screen: 'list', target: 'env-edit', project: true, envPanel: 'edit', envName: '測試站', envUrl: 'https://test.example.com', envSaved: true, caption: '需要改名稱或網址時，按該列的「編輯」。' },
    { screen: 'list', target: 'env-url', project: true, envPanel: 'edit', envName: '測試站', envUrl: 'https://staging.example.com', envSaved: true, typing: 'env-url', caption: '這裡示範修改網址。' },
    { screen: 'list', target: 'env-save', project: true, envPanel: 'list', envName: '測試站', envUrl: 'https://staging.example.com', envSaved: true, caption: '按「儲存」完成修改。' },
    { screen: 'list', target: 'env-delete', project: true, envPanel: 'confirm', envName: '測試站', envUrl: 'https://staging.example.com', envSaved: true, caption: '不用的環境可按「刪除」，系統會先請你確認。已有部署紀錄的環境不能刪除，可改名稱或網址。' },
    { screen: 'list', target: 'env-confirm', project: true, envPanel: 'list', envSaved: false, caption: '確認後才刪除。本例尚無部署紀錄，所以可以刪除；只是示範，不會修改真實資料。' },
    { screen: 'list', target: 'env-close', project: true, caption: '環境清單已更新，按右上角 × 關閉面板，回到工單總覽。' },
    { screen: 'list', target: 'result', project: true, look: true, caption: '回到工單總覽後，就能為完成的工單記錄部署環境。管理員和一般成員可以管理環境，檢視者只能查看；Epic 詳情也有相同的管理區。' }
  ] },
  'deployment-batch': { title: '示範：批次修改部署環境', steps: [
    { screen: 'list', target: 'pick-first', project: true, selectedRows: 1, caption: '在「工單總覽」勾選第一張工單。' },
    { screen: 'list', target: 'pick-second', project: true, selectedRows: 2, caption: '再勾同一專案的另一張工單。表頭核取方塊可以一次勾選這一頁。' },
    { screen: 'list', target: 'batch-action', project: true, selectedRows: 2, menu: { anchor: 'batch-action', options: ['加上環境 ›', '移除環境 ›', '設為不需部署', '取消不需部署'], choice: '加上環境 ›' }, caption: '按「批次改環境」。一次最多 200 張，只處理這個專案、目前篩選看得到的勾選。' },
    { screen: 'list', target: 'menu-choice', project: true, selectedRows: 2, menu: { anchor: 'batch-action', options: ['加上環境 ›', '移除環境 ›', '設為不需部署', '取消不需部署'], choice: '加上環境 ›' }, caption: '選「加上環境」，展開環境清單。' },
    { screen: 'list', target: 'menu-choice', project: true, selectedRows: 2, menu: { anchor: 'batch-action', options: ['測試站', '正式站'], choice: '測試站', parent: '加上環境' }, caption: '選「測試站」，兩張工單都會加上測試站，原本其他環境會保留。若原本是不需部署，會取消該標記。' },
    { screen: 'list', target: 'batch-result', project: true, selectedRows: 0, batchResult: '測試站、正式站', look: true, caption: '兩張工單已記錄測試站，原有的正式站保留；成功後清除這次的勾選。' },
    { screen: 'list', target: 'pick-all', project: true, selectedRows: 2, batchResult: '測試站、正式站', caption: '再用表頭勾選這一頁，示範移除環境。' },
    { screen: 'list', target: 'batch-action', project: true, selectedRows: 2, batchResult: '測試站、正式站', menu: { anchor: 'batch-action', options: ['加上環境 ›', '移除環境 ›', '設為不需部署', '取消不需部署'], choice: '移除環境 ›' }, caption: '點「批次改環境」。' },
    { screen: 'list', target: 'menu-choice', project: true, selectedRows: 2, batchResult: '測試站、正式站', menu: { anchor: 'batch-action', options: ['加上環境 ›', '移除環境 ›', '設為不需部署', '取消不需部署'], choice: '移除環境 ›' }, caption: '選「移除環境」。' },
    { screen: 'list', target: 'menu-choice', project: true, selectedRows: 2, batchResult: '測試站、正式站', menu: { anchor: 'batch-action', options: ['測試站', '正式站'], choice: '測試站', parent: '移除環境' }, caption: '選要移除的「測試站」，其他環境不受影響。' },
    { screen: 'list', target: 'batch-result', project: true, batchResult: '正式站', look: true, caption: '兩張工單只保留正式站；移除環境不會自動改成不需部署。' },
    { screen: 'list', target: 'pick-all', project: true, selectedRows: 2, batchResult: '正式站', caption: '如果確認整批工作都不用部署，重新勾選。' },
    { screen: 'list', target: 'batch-action', project: true, selectedRows: 2, batchResult: '正式站', menu: { anchor: 'batch-action', options: ['加上環境 ›', '移除環境 ›', '設為不需部署', '取消不需部署'], choice: '設為不需部署' }, caption: '點「批次改環境」。' },
    { screen: 'list', target: 'menu-choice', project: true, selectedRows: 2, batchResult: '正式站', menu: { anchor: 'batch-action', options: ['加上環境 ›', '移除環境 ›', '設為不需部署', '取消不需部署'], choice: '設為不需部署' }, caption: '選「設為不需部署」，會清掉所勾工單的所有環境紀錄。' },
    { screen: 'list', target: 'batch-result', project: true, batchResult: '不需部署', look: true, caption: '兩張工單都顯示「不需部署」。' },
    { screen: 'list', target: 'pick-all', project: true, selectedRows: 2, batchResult: '不需部署', caption: '若之後又需要部署，可重新勾選這些工單。' },
    { screen: 'list', target: 'batch-action', project: true, selectedRows: 2, batchResult: '不需部署', menu: { anchor: 'batch-action', options: ['加上環境 ›', '移除環境 ›', '設為不需部署', '取消不需部署'], choice: '取消不需部署' }, caption: '點「批次改環境」。' },
    { screen: 'list', target: 'menu-choice', project: true, selectedRows: 2, batchResult: '不需部署', menu: { anchor: 'batch-action', options: ['加上環境 ›', '移除環境 ›', '設為不需部署', '取消不需部署'], choice: '取消不需部署' }, caption: '選「取消不需部署」。' },
    { screen: 'list', target: 'batch-result', project: true, batchResult: '尚未選擇', look: true, caption: '回到「尚未選擇」，不會復原先前清掉的環境；實際部署後再加上正確環境。這些操作都只是記錄，不會執行部署。' }
  ] },
  deployment: { title: '示範：記錄部署環境、看環境對照表', steps: [
    { screen: 'list', target: 'environment', look: true, caption: '先找到一張已完成的工單。' },
    { screen: 'list', target: 'environment', menu: ENVIRONMENT_MENU, caption: '點開工單的部署環境選單。' },
    { screen: 'list', target: 'menu-choice', menu: ENVIRONMENT_MENU, caption: '選擇「測試站」。' },
    { screen: 'list', target: 'environment', environment: '測試站', saved: true, look: true, caption: '工單顯示「測試站」，代表已記錄這個環境。' },
    { screen: 'list', target: 'view-matrix', environment: '測試站', view: 'matrix', caption: '想一次看整個專案的部署情況，按右邊的「環境對照表」。' },
    { screen: 'list', target: 'project', environment: '測試站', view: 'matrix', menu: PROJECT_MENU, caption: '對照表一次只看一個專案，要先選專案：點開「專案（Epic）」。' },
    { screen: 'list', target: 'menu-choice', environment: '測試站', view: 'matrix', menu: PROJECT_MENU, caption: '選「會員服務專案」。' },
    { screen: 'list', target: 'matrix-time', environment: '測試站', view: 'matrix', project: true, look: true, caption: '每列是工單、每欄是環境。日期和時間表示這個環境加到工單的時間；不是實際上線時間。' },
    { screen: 'list', target: 'matrix-legacy', environment: '測試站', view: 'matrix', project: true, look: true, caption: '舊紀錄沒保存加入時間，才會顯示勾號。它一樣表示已有紀錄。' },
    { screen: 'list', target: 'matrix-not-required', environment: '測試站', view: 'matrix', project: true, look: true, caption: '設計稿或文件若已標示不用部署，格子會直接寫「不需部署」。' },
    { screen: 'list', target: 'matrix-empty', environment: '測試站', view: 'matrix', project: true, look: true, caption: '「—」代表還沒有紀錄，不一定是沒部署，也可能只是還沒補。對照表只能看；要記錄請回「工單總覽」選。' }
  ] }
};
// 一篇文章可以放多支示範，依序顯示（S118：回報進度先看看板拖卡片，再看詳情改狀態與留言）
export const articleDemo: Partial<Record<string, OperationDemoID[]>> = {
  planning: ['sprint-progress'],
  journey: ['create'],
  pickup: ['pickup'],
  writing: ['description'],
  workflow: ['board', 'progress'],
  splitting: ['subtasks'],
  troubleshooting: ['finding'],
  'sprint-assignment': ['sprint'],
  'personal-order': ['drag-order'],
  'sprint-move': ['drag-sprint'],
  deployment: ['environment-management', 'deployment', 'deployment-tags', 'deployment-batch'],
  attachments: ['attachments']
};

