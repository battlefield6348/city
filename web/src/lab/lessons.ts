// 實驗室課程內容（S193）：團隊工作技能，一課一個主題、一步只講一件事。
// 每一步一個完整場景（IsoScene 照 id 對應做過場），說明用短句，**粗體** 標重點；code 是這課右邊那段程式碼，hl 是這一步要反白的行（從 1 算）。
import type { Block, Link, Scene, Tag, Zone } from './iso';

export type StepKind = 'concept' | 'step' | 'tip';
export const STEP_KIND_LABEL: Record<StepKind, string> = { concept: '觀念', step: '步驟', tip: '注意' };

export interface Step {
  title: string;
  kind: StepKind;
  text: string[];
  scene: Scene;
  hl?: number[];
  stats?: [string, string | number][];
}
export type Side = '後端' | '前端' | '後端+前端';
export interface Lesson {
  id: string;
  no: number; // 分享編號（使用者 2026-11-26 給的 01～11 順序）
  side: Side;
  title: string;
  summary: string;
  codeTitle: string;
  code: string[];
  statsTitle: string;
  steps: Step[]; // 空的＝準備中
}
export interface Chapter { id: string; title: string; lessons: Lesson[] }

const blk = (id: string, x: number, y: number, more: Partial<Block> = {}): Block => ({ id, x, y, ...more });
const lnk = (from: string, to: string, more: Partial<Link> = {}): Link => ({ id: `${from}-${to}`, from, to, ...more });
const tag = (at: string, text: string, more: Partial<Tag> = {}): Tag => ({ id: `tag-${at}-${more.id ?? text}`, at, text, ...more });
const chain = (ids: string[], more: Partial<Link> = {}) => ids.slice(1).map((id, i) => lnk(ids[i]!, id, more));

// ---------------------------------------------------------------- Git 分支與 rebase

const MAIN: Zone = { id: 'lane-main', x: -0.6, y: -0.6, w: 8.2, d: 1.2, label: 'main' };
const FEAT: Zone = { id: 'lane-feat', x: -0.6, y: 1.4, w: 8.2, d: 1.2, label: 'feature/login（你的分支）' };
const base = () => [blk('A', 0, 0, { label: 'A', tone: 'plain' }), blk('B', 1, 0, { label: 'B', tone: 'plain' }), blk('C', 2, 0, { label: 'C', tone: 'plain' })];
const mine = (x: number, y: number, prime = false, tone: Block['tone'] = 'hatch') => [blk('D', x, y, { label: prime ? 'D′' : 'D', tone }), blk('E', x + 1, y, { label: prime ? 'E′' : 'E', tone })];
const theirs = () => [blk('F', 3, 0, { label: 'F', tone: 'plain' }), blk('G', 4, 0, { label: 'G', tone: 'plain' })];

const git: Lesson = {
  id: 'git-rebase',
  no: 7,
  side: '後端+前端',
  title: 'Git 與版本控制：基本操作、分支策略與 Code Review 流程',
  summary: '先從自己的分支怎麼跟上 main 開始（分支策略、Code Review 準備中）',
  codeTitle: '終端機',
  code: [
    'git switch -c feature/login     # 開自己的分支',
    'git commit -m "加登入頁"          # 存一個檔',
    'git fetch                        # 看遠端 main 多了什麼',
    'git rebase origin/main           # 把我的接到最新的 main 後面',
    '# 有衝突：打開檔案改好之後',
    'git add <檔案> && git rebase --continue',
    'git push --force-with-lease      # rebase 過的分支這樣推',
  ],
  statsTitle: '現在的狀態',
  steps: [
    {
      title: 'commit 是一格一格的存檔',
      kind: 'concept',
      text: ['每次 **commit**，Git 就記下「這時候所有檔案長什麼樣」，像遊戲的存檔點。', '存檔點一個接一個排成一條線，最新的在最右邊。團隊共用的那條線叫 **main**。'],
      scene: { zones: [MAIN], blocks: base(), links: chain(['A', 'B', 'C']), tags: [tag('C', '最新', { tone: 'plain' })] },
      stats: [['main 上的 commit', 3], ['你的 commit', 0]],
    },
    {
      title: '開一條自己的分支',
      kind: 'step',
      text: ['要做新功能時，不直接改 main，而是從最新的 C **長出一條分支**。', '分支只是一張貼在 commit 上的標籤，開分支幾乎不花時間。'],
      scene: { zones: [MAIN, FEAT], blocks: base(), links: chain(['A', 'B', 'C']), tags: [tag('C', 'feature/login')] },
      hl: [1],
      stats: [['main 上的 commit', 3], ['你的 commit', 0]],
    },
    {
      title: '在分支上存檔',
      kind: 'step',
      text: ['你在分支上 commit 了兩次：D、E。', '它們接在 C 後面，但**只在你的分支上**，main 完全沒變，同事看不到也不受影響。'],
      scene: { zones: [MAIN, FEAT], blocks: [...base(), ...mine(3, 2)], links: [...chain(['A', 'B', 'C']), lnk('C', 'D'), lnk('D', 'E')], tags: [tag('E', 'feature/login')] },
      hl: [2],
      stats: [['main 上的 commit', 3], ['你的 commit', 2]],
    },
    {
      title: '同事也在往前走',
      kind: 'concept',
      text: ['你在做的時候，同事把 F、G 合進了 main。', '你的分支還是從**舊的 C** 長出來的。這時直接合回去，容易蓋掉別人的改動或出現一堆衝突。先 `git fetch` 把遠端的新東西抓下來看看。'],
      scene: { zones: [MAIN, FEAT], blocks: [...base(), ...theirs(), ...mine(3, 2)], links: [...chain(['A', 'B', 'C', 'F', 'G']), lnk('C', 'D'), lnk('D', 'E')], tags: [tag('G', 'origin/main', { tone: 'plain' }), tag('E', 'feature/login')] },
      hl: [3],
      stats: [['main 上的 commit', 5], ['你落後 main', '2 個']],
    },
    {
      title: 'rebase：把我的接到最後面',
      kind: 'step',
      text: ['`git rebase origin/main` 會把 D、E **一個一個重做**在 G 後面。', '內容一樣，但它們是新的 commit（編號會變，所以叫 D′、E′）。看起來就像你是等同事做完才開始做的，歷史變成一條直線。'],
      scene: { zones: [MAIN, FEAT], blocks: [...base(), ...theirs(), ...mine(5, 2, true)], links: [...chain(['A', 'B', 'C', 'F', 'G']), lnk('G', 'D'), lnk('D', 'E')], tags: [tag('E', 'feature/login')] },
      hl: [4],
      stats: [['main 上的 commit', 5], ['你落後 main', '0 個']],
    },
    {
      title: '撞到衝突怎麼辦',
      kind: 'tip',
      text: ['如果同事跟你**改了同一行**，Git 不敢替你決定，會停在那個 commit。', '打開檔案，留下對的版本、刪掉 `<<<<<<<` 那些記號，`git add` 再 `git rebase --continue`。想放棄就 `git rebase --abort`，回到開始前的樣子。'],
      scene: { zones: [MAIN, FEAT], blocks: [...base(), ...theirs(), blk('D', 5, 2, { label: 'D′', tone: 'accent' }), blk('E', 6, 2, { label: 'E', tone: 'ghost' })], links: [...chain(['A', 'B', 'C', 'F', 'G']), lnk('G', 'D'), lnk('D', 'E', { dashed: true })], tags: [tag('D', '衝突：等你決定')] },
      hl: [5, 6],
      stats: [['main 上的 commit', 5], ['卡在', 'D′']],
    },
    {
      title: '推上去',
      kind: 'step',
      text: ['rebase 改了 commit 編號，一般的 `git push` 會被遠端拒絕。', '用 `--force-with-lease`：**只在遠端沒被別人動過時才覆蓋**，比 `--force` 安全。之後開合併請求，main 就能乾淨地接上 D′、E′。'],
      scene: { zones: [MAIN, FEAT], blocks: [...base(), ...theirs(), ...mine(5, 2, true)], links: [...chain(['A', 'B', 'C', 'F', 'G']), lnk('G', 'D'), lnk('D', 'E', { flow: true })], tags: [tag('E', 'origin/feature/login'), tag('G', 'origin/main', { tone: 'plain' })] },
      hl: [7],
      stats: [['main 上的 commit', 5], ['等待合併', '2 個']],
    },
  ],
};

// ---------------------------------------------------------------- HTTP 請求與回應

const WEB: Zone = { id: 'z-web', x: -0.9, y: -0.9, w: 1.8, d: 1.8, label: '瀏覽器' };
const API: Zone = { id: 'z-api', x: 3.1, y: -0.9, w: 1.8, d: 1.8, label: 'API 伺服器' };
const DB: Zone = { id: 'z-db', x: 7.1, y: -0.9, w: 1.8, d: 1.8, label: '資料庫' };
const ends = () => [blk('web', 0, 0, { label: '網頁', tone: 'plain' }), blk('api', 4, 0, { label: 'Go', tone: 'hatch' }), blk('db', 8, 0, { label: 'DB', tone: 'dark' })];
const pkt = (x: number, more: Partial<Block> = {}) => blk('pkt', x, 0, { small: true, tone: 'accent', z: 1.2, ...more });

const http: Lesson = {
  id: 'http',
  no: 1,
  side: '後端+前端',
  title: '網域與存取：從 emp-health.cmuh.org.tw 追到後台 API',
  summary: '先看一次請求怎麼從瀏覽器走到 API 和資料庫（網域、DNS 那段準備中）',
  codeTitle: '請求與回應的原文',
  code: [
    'GET /api/issues/IINI-42 HTTP/1.1',
    'Authorization: Bearer <你的 token>',
    'Accept: application/json',
    '',
    'HTTP/1.1 200 OK',
    'Content-Type: application/json',
    '{"key":"IINI-42","title":"登入頁","status":"In Progress"}',
  ],
  statsTitle: '這一趟',
  steps: [
    {
      title: '點一下，背後發生什麼',
      kind: 'concept',
      text: ['在網頁上打開一張工單，畫面上只是一瞬間。', '背後其實是三個角色在傳話：**瀏覽器**負責畫畫面，**API 伺服器**負責判斷能不能給、要給什麼，**資料庫**負責保存。'],
      scene: { zones: [WEB, API, DB], blocks: ends(), links: [lnk('web', 'api', { dashed: true }), lnk('api', 'db', { dashed: true })] },
      stats: [['送出的請求', 0], ['花的時間', '—']],
    },
    {
      title: '瀏覽器送出請求',
      kind: 'step',
      text: ['瀏覽器寫一張「請求」寄給 API。第一行說**要做什麼**、**對誰做**。', '`GET` 讀取、`POST` 新增、`PATCH` 修改、`DELETE` 刪除；後面的 `/api/issues/IINI-42` 是要找的東西。'],
      scene: { zones: [WEB, API, DB], blocks: [...ends(), pkt(2, { label: 'GET' })], links: [lnk('web', 'api', { flow: true }), lnk('api', 'db', { dashed: true })], tags: [tag('pkt', 'GET /api/issues/IINI-42')] },
      hl: [1],
      stats: [['送出的請求', 1], ['花的時間', '約 5 毫秒']],
    },
    {
      title: '帶上身分證明',
      kind: 'step',
      text: ['請求裡夾著一張通行證：`Authorization: Bearer <token>`。登入後網頁會自動帶，用 API Token 時要自己放。', 'API 先看這張證：**沒帶或過期回 401**，帶了但權限不夠（例如檢視者要改單）回 **403**。'],
      scene: { zones: [WEB, API, DB], blocks: [...ends(), pkt(4, { label: '證' })], links: [lnk('web', 'api'), lnk('api', 'db', { dashed: true })], tags: [tag('pkt', '驗證 token：是誰？能不能看？')] },
      hl: [2],
      stats: [['送出的請求', 1], ['身分', '已確認']],
    },
    {
      title: 'API 去資料庫拿',
      kind: 'step',
      text: ['通過檢查後，API 把請求翻成資料庫看得懂的 **SQL** 去查。', '瀏覽器從頭到尾**碰不到資料庫**，所有存取都要經過 API。這樣規則（誰能看、誰能改）只要寫在一個地方。'],
      scene: { zones: [WEB, API, DB], blocks: [...ends(), pkt(6, { label: 'SQL' })], links: [lnk('web', 'api'), lnk('api', 'db', { flow: true })], tags: [tag('pkt', 'SELECT … WHERE key = \'IINI-42\'')] },
      stats: [['送出的請求', 1], ['資料庫查詢', 1]],
    },
    {
      title: '回應：狀態碼加內容',
      kind: 'step',
      text: ['API 把查到的資料包成「回應」寄回來。第一行是**狀態碼**，`200 OK` 代表成功。', '內容通常是 **JSON**：一堆「欄位：值」。瀏覽器拿到後照著畫出工單頁。'],
      scene: { zones: [WEB, API, DB], blocks: [...ends(), pkt(1.5, { label: '200', tone: 'hatch' })], links: [lnk('api', 'web', { flow: true }), lnk('api', 'db')], tags: [tag('pkt', '200 OK + JSON')] },
      hl: [5, 6, 7],
      stats: [['來回一趟', '約 40 毫秒'], ['狀態碼', 200]],
    },
    {
      title: '狀態碼看第一個數字',
      kind: 'tip',
      text: ['出問題時先看狀態碼的**第一個數字**，就知道該找誰：', '**2xx** 成功；**3xx** 轉到別處；**4xx** 請求這邊有問題（401 沒登入、403 沒權限、404 找不到）；**5xx** 伺服器壞了，回報給開發者。'],
      scene: { blocks: [blk('s2', 0, 0, { label: '2xx', tone: 'plain', name: '成功' }), blk('s3', 1.6, 0, { label: '3xx', tone: 'plain', name: '轉址' }), blk('s4', 3.2, 0, { label: '4xx', tone: 'hatch', name: '請求的問題' }), blk('s5', 4.8, 0, { label: '5xx', tone: 'dark', name: '伺服器的問題' })], tags: [tag('s4', '401 403 404'), tag('s5', '500', { tone: 'plain' })] },
      stats: [['你這邊能修', '4xx'], ['要回報', '5xx']],
    },
    {
      title: '自己打一次看看',
      kind: 'tip',
      text: ['到「API Token」頁產生一組 token，就能在終端機用 `curl` 送出跟網頁一模一樣的請求：', '`curl -H "Authorization: Bearer <token>" http://<網址>/api/issues/IINI-42`。可以用的端點都寫在「API 說明」頁。'],
      scene: { zones: [WEB, API, DB], blocks: [blk('web', 0, 0, { label: 'curl', tone: 'dark' }), blk('api', 4, 0, { label: 'Go', tone: 'hatch' }), blk('db', 8, 0, { label: 'DB', tone: 'dark' }), pkt(2, { label: 'GET' })], links: [lnk('web', 'api', { flow: true }), lnk('api', 'db', { dashed: true })], tags: [tag('web', '終端機也是一種用戶端', { tone: 'plain' })] },
      hl: [1, 2],
      stats: [['需要', 'API Token'], ['端點說明', 'API 說明頁']],
    },
  ],
};

// ---------------------------------------------------------------- SQL 查詢

interface Row { id: string; key: string; pts: number; done: boolean }
const ROWS: Row[] = [
  { id: 'r1', key: 'IINI-11', pts: 3, done: false },
  { id: 'r2', key: 'IINI-12', pts: 8, done: true },
  { id: 'r3', key: 'IINI-13', pts: 5, done: false },
  { id: 'r4', key: 'IINI-14', pts: 1, done: false },
  { id: 'r5', key: 'IINI-15', pts: 2, done: true },
  { id: 'r6', key: 'IINI-16', pts: 8, done: false },
];
const TABLE: Zone = { id: 'z-table', x: -0.7, y: -0.7, w: 6.4, d: 1.4, label: 'issues 資料表' };
const OUT: Zone = { id: 'z-out', x: -0.7, y: 2.3, w: 6.4, d: 1.4, label: '查詢結果' };
/** 每一列一顆方塊，左側面寫點數；open 的是 In Progress。 */
const rowBlock = (r: Row, x: number, y: number, tone: Block['tone'], name = r.key) => blk(r.id, x, y, { label: String(r.pts), tone, name });
const open = ROWS.filter((r) => !r.done);
const sorted = [...open].sort((a, b) => b.pts - a.pts);

const sql: Lesson = {
  id: 'sql',
  no: 5,
  side: '後端',
  title: 'DB 與 Redis：PostgreSQL 基礎、Redis 快取應用與連線維運',
  summary: '先從一句 SELECT 怎麼把資料篩出來開始（Redis、連線維運準備中）',
  codeTitle: 'SQL',
  code: [
    'SELECT key, title, points',
    'FROM issues',
    "WHERE status = 'In Progress'",
    'ORDER BY points DESC',
    'LIMIT 3;',
  ],
  statsTitle: '目前手上有幾列',
  steps: [
    {
      title: '資料表就是一張大表格',
      kind: 'concept',
      text: ['資料庫把資料存成一張張**表**。`issues` 表裡，每一**列**是一張工單，每一**欄**是一種資料：單號、標題、點數、狀態……', '這裡每顆方塊是一列，上面的數字是點數；有斜線的是 In Progress，白的是 Done。'],
      scene: { zones: [TABLE], blocks: ROWS.map((r, i) => rowBlock(r, i, 0, r.done ? 'plain' : 'hatch')) },
      stats: [['列數', 6], ['欄位', 'key, title, points, status…']],
    },
    {
      title: 'FROM：先決定查哪張表',
      kind: 'step',
      text: ['雖然 `SELECT` 寫在最前面，資料庫其實**先看 FROM**：要從哪張表拿。', '這一句是 `FROM issues`，所以整張工單表都先拿進來。'],
      scene: { zones: [TABLE], blocks: ROWS.map((r, i) => rowBlock(r, i, 0, r.done ? 'plain' : 'hatch')), tags: [tag('r3', 'FROM issues', { tone: 'plain' })] },
      hl: [2],
      stats: [['列數', 6]],
    },
    {
      title: 'WHERE：只留符合條件的',
      kind: 'step',
      text: ["`WHERE status = 'In Progress'` 一列一列檢查，**不符合的直接丟掉**。", 'Done 的兩張被濾掉了，剩四列繼續往下走。'],
      scene: { zones: [TABLE, OUT], blocks: ROWS.map((r, i) => (r.done ? rowBlock(r, i, 0, 'ghost') : rowBlock(r, open.indexOf(r) + 1, 3, 'hatch'))) },
      hl: [3],
      stats: [['列數', 4], ['濾掉', 2]],
    },
    {
      title: 'SELECT：只要這幾欄',
      kind: 'step',
      text: ['接著才輪到 `SELECT`：每一列只留 `key`、`title`、`points` 三欄，其他欄位不帶出來。', '要的欄位寫清楚，比 `SELECT *` 全部拿回來快，也不會把不該給的欄位送出去。'],
      scene: { zones: [OUT], blocks: open.map((r) => rowBlock(r, open.indexOf(r) + 1, 3, 'hatch', `${r.key}・${r.pts} 點`)), tags: [tag(open[1]!.id, '只留 key、title、points')] },
      hl: [1],
      stats: [['列數', 4], ['欄位', 3]],
    },
    {
      title: 'ORDER BY：排順序',
      kind: 'step',
      text: ['`ORDER BY points DESC`：照點數**由大到小**排（`DESC` 是大到小，`ASC` 或不寫是小到大）。', '同樣的四列，換了位置。'],
      scene: { zones: [OUT], blocks: sorted.map((r, i) => rowBlock(r, i + 1, 3, 'hatch', `${r.key}・${r.pts} 點`)), tags: [tag(sorted[0]!.id, '最大的在最前面', { tone: 'plain' })] },
      hl: [4],
      stats: [['列數', 4], ['排序', '點數大到小']],
    },
    {
      title: 'LIMIT：只拿前幾筆',
      kind: 'step',
      text: ['`LIMIT 3` 只留排好之後的**前三列**，第四列不要了。', '「點數最大的三張進行中工單」就這樣查出來了。'],
      scene: { zones: [OUT], blocks: sorted.map((r, i) => rowBlock(r, i + 1, 3, i < 3 ? 'accent' : 'ghost', `${r.key}・${r.pts} 點`)), tags: [tag(sorted[1]!.id, '結果：3 列')] },
      hl: [5],
      stats: [['列數', 3]],
    },
    {
      title: '寫的順序不等於做的順序',
      kind: 'tip',
      text: ['寫的時候是 SELECT → FROM → WHERE → ORDER BY → LIMIT，資料庫做的時候是 **FROM → WHERE → SELECT → ORDER BY → LIMIT**。', '記住這個順序，就知道為什麼 `WHERE` 裡用不到 `SELECT` 取的別名，卻可以在 `ORDER BY` 裡用。'],
      scene: { blocks: [blk('o1', 0, 0, { label: '1', tone: 'plain', name: 'FROM' }), blk('o2', 1.5, 0, { label: '2', tone: 'plain', name: 'WHERE' }), blk('o3', 3, 0, { label: '3', tone: 'hatch', name: 'SELECT' }), blk('o4', 4.5, 0, { label: '4', tone: 'plain', name: 'ORDER BY' }), blk('o5', 6, 0, { label: '5', tone: 'plain', name: 'LIMIT' })], links: chain(['o1', 'o2', 'o3', 'o4', 'o5'], { flow: true }) },
      hl: [1, 2, 3, 4, 5],
      stats: [['寫的第 1 個', 'SELECT'], ['做的第 1 個', 'FROM']],
    },
  ],
};

/** 準備中的課：只有標題，沒有步驟。 */
const soon = (id: string, no: number, side: Side, title: string): Lesson => ({ id, no, side, title, summary: '準備中', codeTitle: '', code: [], statsTitle: '', steps: [] });

// 照分享 01～11 的順序排（使用者 2026-11-26 給的工單清單），相似的連續幾個分成一章（分類是 AI 先分的），按「下一課」照編號往下
export const COURSE: Chapter[] = [
  { id: 'entry', title: '網路與入口', lessons: [
    http,
    soon('load-balance', 2, '後端', '負載平衡：概念、常見部署情境與搭配 Nginx'),
    soon('nginx', 3, '前端', 'Nginx：反向代理、路由轉發、HTTPS 設定與 Load Balance 整合'),
  ] },
  { id: 'runtime', title: '容器與資料', lessons: [
    soon('docker', 4, '後端+前端', '應用程式容器：Docker 基礎、建置 image 與容器部署'),
    sql,
  ] },
  { id: 'delivery', title: '開發與交付流程', lessons: [
    soon('cicd', 6, '後端+前端', 'CI/CD：GitLab CI 設定、build/test 流程與自動部署'),
    git,
    soon('env', 8, '後端+前端', '環境設定與管理：設定檔結構、多環境切換與部署整合'),
  ] },
  { id: 'ops', title: '維運與安全', lessons: [
    soon('logs', 9, '後端+前端', '日誌與排查：從 502 一路查到後端錯誤'),
    soon('registry', 10, '後端+前端', '映像檔倉庫與部署流程：image 版本、ECR 與退版'),
    soon('auth', 11, '後端+前端', '認證與 API 安全：JWT 登入、API key 與常見坑'),
  ] },
];

export const LESSONS: Lesson[] = COURSE.flatMap((c) => c.lessons);
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id) ?? null;
export const isReady = (l: Lesson) => l.steps.length > 0;
/** 這一課之後第一個有內容的課（跳過準備中）。 */
export const nextReady = (l: Lesson) => LESSONS.slice(LESSONS.indexOf(l) + 1).find(isReady) ?? null;
export const chapterOf = (id: string) => COURSE.find((c) => c.lessons.some((l) => l.id === id)) ?? null;
