export type OperationDemoID = 'create' | 'description' | 'progress' | 'subtasks' | 'finding' | 'sprint' | 'deployment' | 'drag-order' | 'drag-sprint';
export interface DemoStep {
  caption: string;
  screen: 'list' | 'form' | 'detail' | 'editor' | 'children';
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
  menu?: { anchor: string; options: string[]; choice: string };
}
export interface OperationDemo { title: string; steps: DemoStep[] }
export const operationDemos: Record<OperationDemoID, OperationDemo> = {
  create: { title: '看一次：建立一張工作單', steps: [
    { screen: 'list', target: 'create', caption: '在工單頁按「新增單」。' },
    { screen: 'form', target: 'type', caption: '依工作目的選票種。這次要交付操作說明，所以選 Task。' },
    { screen: 'form', target: 'parent', filled: true, caption: '填清楚標題，父層選所屬專案的大型工作。' },
    { screen: 'form', target: 'submit', filled: true, caption: '確認內容後，按「建立」。' },
    { screen: 'detail', target: 'description', saved: true, caption: '新工單的詳情已開啟，可以在這裡補上描述與完成條件。' },
    { screen: 'list', target: 'result', saved: true, caption: '關閉詳情回到列表，就能看到剛建立的「整理會員操作說明」。工單已建立成功。' }
  ] },
  description: { title: '看一次：補上描述與完成條件', steps: [
    { screen: 'detail', target: 'edit', caption: '打開工單，在「描述」按「編輯」。' },
    { screen: 'editor', target: 'content', filled: true, caption: '寫清楚要交付什麼、成果放哪裡，以及怎樣確認完成。' },
    { screen: 'editor', target: 'save', filled: true, caption: '描述不會自動儲存，寫完要按「儲存」。' },
    { screen: 'detail', target: 'description', saved: true, filled: true, caption: '確認描述已出現在工單內；其他基本資訊則是選值後自動儲存。' }
  ] },
  progress: { title: '看一次：更新進度與留言', steps: [
    { screen: 'detail', target: 'status', status: 'To Do', caption: '開始處理這張單時，點開狀態。' },
    { screen: 'detail', target: 'menu-choice', status: 'To Do', menu: { anchor: 'status', options: ['To Do', 'IDEA', 'In Progress', 'IN REVIEW', 'Done'], choice: 'In Progress' }, caption: '選「In Progress」，讓合作的人知道已開始處理。' },
    { screen: 'detail', target: 'assignee', status: 'In Progress', assignee: '合作夥伴（範例）', caption: '確認目前負責人；交接時也要補上進度與待處理問題。' },
    { screen: 'detail', target: 'comment', status: 'In Progress', assignee: '合作夥伴（範例）', comment: '初稿已完成，請協助確認操作步驟是否清楚。', caption: '留言寫下進度或需要的協助。' },
    { screen: 'detail', target: 'send-comment', status: 'In Progress', assignee: '合作夥伴（範例）', comment: '初稿已完成，請協助確認操作步驟是否清楚。', caption: '按「送出留言」並確認留言出現，才算完成回報。' },
    { screen: 'detail', target: 'comment', status: 'In Progress', assignee: '合作夥伴（範例）', saved: true, comment: '初稿已完成，請協助確認操作步驟是否清楚。', caption: '留言已出現在討論中，合作的人可以回來查閱。' },
    { screen: 'list', target: 'result', status: 'In Progress', assignee: '合作夥伴（範例）', saved: true, caption: '回到列表，確認狀態與負責人已更新；留言則保留在工單詳情中。' }
  ] },
  subtasks: { title: '看一次：把工作拆成子任務', steps: [
    { screen: 'children', target: 'add-child', caption: '需要分工或分別追蹤時，在父工單的「子任務」按「＋ 新增子任務」。' },
    { screen: 'form', target: 'parent', filled: true, caption: '類型選子任務，確認父層是要拆分的那張工作單。' },
    { screen: 'form', target: 'submit', filled: true, caption: '填入這一部分的具體交付內容，再按「建立」。' },
    { screen: 'children', target: 'child-row', saved: true, caption: '回到父工單的子任務清單，可看到新建的子任務與狀態；不是每張工單都必須拆。' }
  ] },
  finding: { title: '看一次：找回已完成的工單', steps: [
    { screen: 'list', target: 'clear', caption: '找不到工單時，先清除不需要的篩選條件。' },
    { screen: 'list', target: 'include-done', includeDone: true, caption: '已完成工單預設隱藏；開啟「包含已完成」就能一起查看。' },
    { screen: 'list', target: 'search', query: '範例-001', includeDone: true, caption: '也可以直接輸入單號或標題找工單。' },
    { screen: 'list', target: 'result', query: '範例-001', includeDone: true, saved: true, caption: '找到工單後點開看內容。仍找不到時，再確認專案、頁碼及 Sprint。' }
  ] },
  sprint: { title: '看一次：把工作排入 Sprint', steps: [
    { screen: 'list', target: 'sprint', caption: '在 Backlog 找到工作，點開這張單的 Sprint 欄位。' },
    { screen: 'list', target: 'menu-choice', menu: { anchor: 'sprint', options: ['Backlog', '本週工作（範例 Sprint）'], choice: '本週工作（範例 Sprint）' }, caption: '和團隊確認安排後，選擇對應的 Sprint。' },
    { screen: 'list', target: 'sprint', sprint: '本週工作', caption: '工單從 Backlog 移到「本週工作」區塊。這會修改團隊排程，其他人也會看到。' },
    { screen: 'list', target: 'sprint', sprint: '本週工作', saved: true, caption: '工單已排入 Sprint，不代表已開始處理；只有進行中 Sprint 的工作會出現在目前看板。' }
  ] },
  'drag-order': { title: '看一次：拖曳調整自己的排列', steps: [
    { screen: 'list', target: 'drag-source', caption: '在同一個區塊內，找到想往前移的工單。' },
    { screen: 'list', target: 'drag-source', dragging: true, caption: '按住「確認操作步驟」這一整列，開始拖曳，不用找額外的拖曳符號。' },
    { screen: 'list', target: 'drag-destination', dragging: true, caption: '保持按住，拖到「整理會員操作說明」前方；指示線標示放開後的位置。' },
    { screen: 'list', target: 'drag-source', reordered: true, caption: '放開後，工單順序改變。這只儲存在你的瀏覽器，不影響其他人，也不改 Sprint。' }
  ] },
  'drag-sprint': { title: '看一次：把工單拖到另一個 Sprint', steps: [
    { screen: 'list', target: 'drag-source', caption: '在 Backlog 找到準備排入 Sprint 的工單。' },
    { screen: 'list', target: 'drag-source', dragging: true, caption: '按住整列，把工單從 Backlog 抓起來。' },
    { screen: 'list', target: 'sprint-destination', dragging: true, caption: '拖到「本週工作」的 Sprint 區塊，先確認目標正確。' },
    { screen: 'list', target: 'sprint', sprint: '本週工作', caption: '放開後，工單從 Backlog 移到這個 Sprint。這會修改團隊排程，其他人也會看到。' }
  ] },
  deployment: { title: '看一次：怎麼記錄部署環境', steps: [
    { screen: 'list', target: 'environment', caption: '先找到一張已完成的工單。' },
    { screen: 'list', target: 'environment', menu: { anchor: 'environment', options: ['不需部署', '測試站', '正式站'], choice: '測試站' }, caption: '點開工單的部署環境選單。' },
    { screen: 'list', target: 'menu-choice', menu: { anchor: 'environment', options: ['不需部署', '測試站', '正式站'], choice: '測試站' }, caption: '選擇「測試站」。' },
    { screen: 'list', target: 'environment', environment: '測試站', saved: true, caption: '工單顯示「測試站」，代表已記錄這個環境。' }
  ] }
};
export const articleDemo: Partial<Record<string, OperationDemoID>> = {
  journey: 'create', writing: 'description', workflow: 'progress', splitting: 'subtasks',
  troubleshooting: 'finding', 'sprint-assignment': 'sprint', 'personal-order': 'drag-order', 'sprint-move': 'drag-sprint', deployment: 'deployment'
};

