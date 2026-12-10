// 實驗室課程內容（S193）：團隊工作技能，一課一個主題、一步只講一件事。
// 每一步一個完整場景（IsoScene 照 id 對應做過場），說明用短句，**粗體** 標重點；code 是這課右邊那段程式碼，hl 是這一步要反白的行（從 1 算）。
import { HTTP_PRACTICE, LB_PRACTICE, type Practice } from './practice';
import { DOCKER_PRACTICE } from './practiceDocker';
import { CI_PRACTICE, LINT_FAIL, PG_WAIT, TEST_FAIL } from './practiceCi';
import { AI_CHAPTERS } from './aiExplorer/lessons';
import type { AnyScene, Block, Link, PipeJob, PipeScene, TableRow, TableScene, Tag, TermScene, UrlScene, Zone } from './iso';

export type StepKind = 'concept' | 'step' | 'tip';
export const STEP_KIND_LABEL: Record<StepKind, string> = { concept: '觀念', step: '步驟', tip: '注意' };

export interface Step {
  title: string;
  kind?: StepKind; // 第六章照原教材，沒有觀念／步驟／注意的分類
  text: string[];
  scene: AnyScene;
  hl?: number[];
  stats?: [string, string | number][];
}
export type Side = '後端' | '前端' | '後端+前端' | '全員';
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
  practice?: Practice; // 看完課的練習（問答＋模擬終端機，使用者 2026-12-01）
  tag?: string; // 第六章：原教材課名旁的標籤（公開研究、團隊專案、示範情境）
  tagTeam?: boolean; // 標籤是團隊專案（原教材用另一個顏色）
}
export interface LessonGroup { id: string; title: string; lessons: Lesson[] }
/** groups：章底下再分可收合的主題（第六章 AI技術，使用者 2026-12-08），lessons 仍是整章照順序的全部課；plain：章名不加編號、課不顯示分享編號、不打看完的勾（使用者 2026-12-08）。 */
export interface Chapter { id: string; title: string; lessons: Lesson[]; groups?: LessonGroup[]; plain?: boolean }

const blk = (id: string, x: number, y: number, more: Partial<Block> = {}): Block => ({ id, x, y, ...more });
const lnk = (from: string, to: string, more: Partial<Link> = {}): Link => ({ id: `${from}-${to}`, from, to, ...more });
const tag = (at: string, text: string, more: Partial<Tag> = {}): Tag => ({ id: `tag-${at}-${more.id ?? text}`, at, text, ...more });
const chain = (ids: string[], more: Partial<Link> = {}) => ids.slice(1).map((id, i) => lnk(ids[i]!, id, more));

// ---------------------------------------------------------------- Git 分支與 rebase

const MAIN: Zone = { id: 'lane-main', x: -0.6, y: -0.6, w: 8.2, d: 1.2, label: 'main' };
const FEAT: Zone = { id: 'lane-feat', x: -0.6, y: 1.4, w: 8.2, d: 1.2, label: 'feature/login（你的分支）' };
const base = () => [blk('A', 0, 0, { label: 'A', tone: 'plain' }), blk('B', 1, 0, { label: 'B', tone: 'plain' }), blk('C', 2, 0, { label: 'C', tone: 'plain' })];
const mine = (x: number, y: number, prime = false, tone: Block['tone'] = 'hatch') => [blk('D', x, y, { label: prime ? 'D′' : 'D', tone, from: 'C' }), blk('E', x + 1, y, { label: prime ? 'E′' : 'E', tone, from: 'D' })]; // from：第一次出現時從前一個 commit 長出來
const theirs = () => [blk('F', 3, 0, { label: 'F', tone: 'plain', from: 'C' }), blk('G', 4, 0, { label: 'G', tone: 'plain', from: 'F' })];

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

// ---------------------------------------------------------------- 分享 01 網域與存取
// 內容照工單 IINI-1184（使用者 2026-11-26 貼的 Summary／Description／驗收條件）：院內架構——醫院反向代理在 443 做憑證卸載再轉到 VM 的 80；
// 前端呼叫 API 的 origin 是 VITE_API_BASE_URL、自動加 /api-admin。
// 使用者要求：教學一律用公開可用的網址——範例網址是使用者指定的測試站 https://htsprout-ehsm.efaipd-test.com/，院內真實網址上課實際操作時自己補，不寫進教材；
// 終端機輸出照 2026-11-26 實際對測試站跑的結果（萬用字元憑證 *.efaipd-test.com、Amazon 簽的、HTTP/2），會變的（IP、到期日）用 <…>／… 佔位；
// VITE_API_BASE_URL 的實際值不知道，寫 <API 的網址>

const HOSPITAL: Zone = { id: 'z-hospital', x: 2.9, y: -0.9, w: 6.2, d: 1.8, label: '醫院（內部網路）' };
const pc = (more: Partial<Block> = {}) => blk('pc', 0, 0, { label: 'PC', tone: 'plain', name: '你的電腦', ...more });
const dns = (more: Partial<Block> = {}) => blk('dns', 0, -3, { label: 'DNS', tone: 'dark', name: 'DNS 伺服器', ...more });
const proxy = (more: Partial<Block> = {}) => blk('proxy', 4, 0, { label: 'RP', tone: 'hatch', name: '反向代理 :443', ...more });
const vm = (more: Partial<Block> = {}) => blk('vm', 8, 0, { label: 'VM', tone: 'plain', name: '智管家 VM :80', ...more });
const path4 = () => [pc(), dns(), proxy(), vm()];
const pkt = (x: number, y: number, label: string, more: Partial<Block> = {}) => blk('pkt', x, y, { small: true, tone: 'accent', z: 1.2, label, from: 'pc', ...more }); // 第一次出現從你的電腦飛出去
/** 網址列場景。 */
const url = (parts: UrlScene['parts'], mode: UrlScene['mode'], caption?: string): UrlScene => ({ kind: 'url', parts, mode, caption });
const code = (id: string, x: number, y: number, label: string, name: string, tone: Block['tone'] = 'plain') => blk(id, x, y, { small: true, label, name, tone });

const http: Lesson = {
  id: 'http',
  no: 1,
  side: '後端+前端',
  title: '網域與存取：從網址一路追到後台 API',
  summary: 'HTTP／HTTPS、網域與 DNS、SSL/TLS 憑證，帶一次請求從瀏覽器走到後台 API（範例用測試站 htsprout-ehsm.efaipd-test.com，院內實際網址上課時補）',
  practice: HTTP_PRACTICE,
  codeTitle: '終端機與設定',
  code: [
    '$ nslookup htsprout-ehsm.efaipd-test.com',
    'Name:    htsprout-ehsm.efaipd-test.com',
    'Address: <IP>',
    '',
    '$ curl -v https://htsprout-ehsm.efaipd-test.com/',
    '* Host htsprout-ehsm.efaipd-test.com:443 was resolved.',
    '*   Trying <IP>:443...',
    '* Connected to htsprout-ehsm.efaipd-test.com (<IP>) port 443',
    '* SSL connection using TLSv1.3 / …',
    '* Server certificate:',
    '*  subject: CN=efaipd-test.com',
    '*  expire date: …（到期日）',
    '*  subjectAltName: host "htsprout-ehsm.efaipd-test.com" matched cert\'s "*.efaipd-test.com"',
    '*  issuer: C=US; O=Amazon; CN=Amazon RSA 2048 M01',
    '*  SSL certificate verify ok.',
    '> GET / HTTP/2',
    '> Host: htsprout-ehsm.efaipd-test.com',
    '< HTTP/2 200',
    '',
    '# web-admin 的 .env（build 時寫進前端）',
    'VITE_API_BASE_URL=<API 的網址>',
    '# 前端呼叫 API 時自動加上 /api-admin：',
    '# <API 的網址>/api-admin/<路徑>',
  ],
  statsTitle: '這一段',
  steps: [
    {
      title: '輸入網址之後',
      kind: 'concept',
      text: ['在瀏覽器打一個網址，到看見畫面，中間會經過好幾站：先問 **DNS** 這個網域在哪，再連到 **反向代理**（像大樓櫃台，先收下訪客、再轉給後面的辦公室），最後才轉到真正跑程式的 **VM**（一台租來的伺服器）。我們的後台就是這樣：醫院的反向代理收進來，再轉給智管家的 VM。', '連不上、憑證錯誤時，先想清楚是卡在哪一站，就知道該從哪裡查起。'],
      scene: { zones: [HOSPITAL], blocks: path4(), links: [lnk('pc', 'dns', { dashed: true }), lnk('pc', 'proxy', { dashed: true }), lnk('proxy', 'vm', { dashed: true })] },
      stats: [['經過幾站', 3], ['我們的後台', '只在內部網路']],
    },
    {
      title: '網址拆開來看',
      kind: 'concept',
      text: ['一個網址由幾塊組成：**協定** `https`、**網域** `htsprout-ehsm.efaipd-test.com`、**埠號**（https 沒寫就是 443、http 是 80）、**路徑** `/` 後面那段。', '網域是寫給人看的名字，電腦真正要連的是 IP，所以第一步要把名字換成 IP。畫面下方可以自己換協定、網域／IP、埠號試試看。'],
      scene: { ...url([{ text: 'https', label: '協定', note: '加密連線（http 是明文）', role: 'proto' }, { text: '://' }, { text: 'htsprout-ehsm.efaipd-test.com', label: '網域', note: 'DNS 會把它換成 IP', focus: true, role: 'host' }, { text: ':443', label: '埠號', note: 'https 沒寫就是 443', ghost: true, role: 'port' }, { text: '/', label: '路徑', note: '伺服器上的哪一頁' }], 'split', '網址列上看不到 :443，但連線時一定有'), play: true },
      hl: [5, 17],
      stats: [['https 預設埠', 443], ['http 預設埠', 80]],
    },
    {
      title: 'DNS：把網域換成 IP',
      kind: 'concept',
      text: ['電腦先看自己記不記得（瀏覽器與系統的快取、`hosts` 檔），沒有才去問設定好的 **DNS 伺服器**；它不知道就再往上問，最後由管這個網域的伺服器回答 IP。', '只開在內部網路的網站（例如我們的後台），在院外通常查不到、或查到也連不進去。'],
      scene: { zones: [HOSPITAL], blocks: [...path4(), pkt(0, -1.5, '?')], links: [lnk('pc', 'dns', { flow: true }), lnk('pc', 'proxy', { dashed: true }), lnk('proxy', 'vm', { dashed: true })], tags: [tag('dns', '網域 → IP')] },
      hl: [1],
      stats: [['問 DNS', '取得 IP'], ['查不到', 'DNS 這段的問題']],
    },
    {
      title: '自己查：nslookup／dig',
      kind: 'step',
      text: ['在終端機打 `nslookup htsprout-ehsm.efaipd-test.com`（Windows、Mac、Linux 都有），或 `dig +short htsprout-ehsm.efaipd-test.com`（Mac、Linux）。上課時換成我們自己的網域再查一次。', '有 `Address` 就是查到了（大網站常回好幾個 IP）；出現 `NXDOMAIN`、`can\'t find` 代表 **DNS 查不到**，先確認網域有沒有打錯、查內部網站時電腦是不是在院內網路。'],
      scene: { zones: [HOSPITAL], blocks: [...path4(), pkt(0, -1.5, 'IP', { tone: 'hatch' })], links: [lnk('dns', 'pc', { flow: true }), lnk('pc', 'proxy', { dashed: true }), lnk('proxy', 'vm', { dashed: true })], tags: [tag('pc', 'nslookup / dig', { tone: 'plain' })] },
      hl: [1, 2, 3],
      stats: [['查到', 'Address: <IP>'], ['查不到', 'NXDOMAIN']],
    },
    {
      title: 'HTTP 與 HTTPS 差在哪',
      kind: 'concept',
      text: ['**HTTP** 是明文：路上任何一站都看得到、改得到內容。**HTTPS** 是把 HTTP 包在 **TLS** 裡傳：內容加密，而且會先驗證對方真的是這個網域。', 'HTTP 預設走 80、HTTPS 走 443。網址列有鎖頭就是 HTTPS。'],
      scene: { zones: [HOSPITAL], blocks: [...path4(), pkt(2, 0, 'TLS')], links: [lnk('pc', 'proxy', { flow: true }), lnk('proxy', 'vm', { dashed: true }), lnk('pc', 'dns', { dashed: true })], tags: [tag('pkt', 'HTTPS ＝ HTTP 包在 TLS 裡')] },
      hl: [9],
      stats: [['HTTP', '明文 · 80'], ['HTTPS', '加密＋驗身分 · 443']],
    },
    {
      title: '憑證：證明「我就是這個網域」',
      kind: 'concept',
      text: ['憑證像網站的 **身分證**。連線時伺服器先拿出來，瀏覽器檢查三件事：**還沒過期**、**上面的網域跟你連的對得上**、**是可信的單位發的**。', '三件都過，網址列才會出現鎖頭。進階：測試站的憑證寫 `*.efaipd-test.com`，`*` 代表所有子網域都算；發證單位再往上由電腦內建的根憑證擔保，這一串叫憑證鏈，先知道有這個名詞就好。'],
      scene: { blocks: [blk('c1', 0, 0, { label: '網站', name: '網站憑證', tone: 'hatch' }), blk('c2', 2, 0, { label: '中繼', name: '中繼 CA', tone: 'plain' }), blk('c3', 4, 0, { label: '根', name: '根 CA（內建在系統）', tone: 'dark' })], links: [lnk('c2', 'c1'), lnk('c3', 'c2')], tags: [tag('c1', '*.efaipd-test.com 涵蓋它'), tag('c3', '瀏覽器信任它', { tone: 'plain' })] },
      hl: [10, 11, 12, 13, 14, 15],
      stats: [['檢查', '日期・網域・簽章鏈'], ['這張是誰簽的', 'Amazon']],
    },
    {
      title: '憑證出錯會看到什麼',
      kind: 'tip',
      text: ['**過期**：Chrome 顯示 `NET::ERR_CERT_DATE_INVALID`，curl 顯示 `certificate has expired`。**網域對不上**：`ERR_CERT_COMMON_NAME_INVALID`。**憑證鏈不完整**：curl 顯示 `unable to get local issuer certificate`。', '不用背錯誤碼，記得一件事：看到 `CERT`、`certificate` 字樣，就是 **憑證** 的問題，跟後端程式無關，要找管憑證的人（在我們的架構是反向代理那邊）。'],
      scene: { blocks: [blk('c1', 0, 0, { label: '網站', name: '過期 → ERR_CERT_DATE_INVALID', tone: 'accent' }), blk('c2', 2, 0, { label: '中繼', name: '沒送 → unable to get local issuer', tone: 'ghost' }), blk('c3', 4, 0, { label: '根', name: '根 CA（內建在系統）', tone: 'dark' })], links: [lnk('c2', 'c1', { dashed: true }), lnk('c3', 'c2', { dashed: true })], tags: [tag('c1', '看到期日：expire date')] },
      hl: [12, 13, 15],
      stats: [['過期', 'DATE_INVALID'], ['網域不符', 'COMMON_NAME_INVALID']],
    },
    {
      title: '憑證放在櫃台：443 在代理就結束',
      kind: 'concept',
      text: ['在院內架構裡，**醫院的反向代理**（櫃台）在 443 接 HTTPS、用它的憑證解密，再用 **HTTP 轉到 VM 的 80**。憑證只放在櫃台，VM 不用管憑證（這做法叫憑證卸載，TLS termination）。', '所以憑證過期要換的是 **代理上的憑證**，不是 VM。'],
      scene: { zones: [HOSPITAL], blocks: [pc(), dns(), proxy({ tone: 'accent' }), vm(), pkt(2, 0, 'TLS'), blk('pkt2', 6, 0, { small: true, tone: 'plain', z: 1.2, label: 'HTTP' })], links: [lnk('pc', 'proxy', { flow: true }), lnk('proxy', 'vm', { flow: true }), lnk('pc', 'dns', { dashed: true })], tags: [tag('proxy', '憑證在這、在這解密', { up: 1.6 }), tag('pkt2', '內部走 80', { tone: 'plain' })] },
      hl: [7, 8],
      stats: [['外面', 'HTTPS :443'], ['裡面', 'HTTP :80']],
    },
    {
      title: '狀態碼看出卡在哪一段',
      kind: 'concept',
      text: ['回應第一行的數字就是狀態碼。**200** 成功（偶爾看到 301，是叫你改去另一個網址，例如 http 轉 https）；**401** 沒登入或 token 失效；**404** 路徑錯、或後端沒有這個路由。', '**502** 代理連不上後端、或後端回應壞掉；**504** 代理等後端等到逾時。看到 502、504，問題在 **代理到 VM 這段或 VM 本身**，不是你的電腦。'],
      scene: { zones: [HOSPITAL], blocks: [...path4(), code('s200', 0, 1.6, '200', '成功'), code('s301', 4, 1.6, '301', '轉址'), code('s502', 6, 1.6, '502', '代理連不上後端', 'accent'), code('s504', 6, -1.6, '504', '等後端逾時', 'accent'), code('s401', 8, 1.6, '401', '沒登入'), code('s404', 9.6, 1.6, '404', '路徑錯')], links: [lnk('pc', 'proxy'), lnk('proxy', 'vm', { dashed: true }), lnk('pc', 'dns', { dashed: true })] },
      hl: [18],
      stats: [['你這邊', '401・404'], ['代理到後端', '502・504']],
    },
    {
      title: '實作：curl -v 分三段看',
      kind: 'step',
      text: ['打 `curl -v https://htsprout-ehsm.efaipd-test.com/`（上課時換成我們的網址再打一次）。`*` 開頭是 curl 自己的過程、`>` 是送出去的、`<` 是收回來的。', '找出三段：① **DNS 解析**（`was resolved`、`Trying <IP>`）② **TLS 握手**（`SSL connection`、`Server certificate`、`verify ok`）③ **HTTP 回應**（`> GET` 之後的 `< HTTP/2 200`；有的網站是 `HTTP/1.1`）。卡在哪一段，錯誤就會停在那裡。'],
      scene: { zones: [HOSPITAL], blocks: [pc({ label: 'curl', tone: 'dark' }), dns(), proxy(), vm()], links: [lnk('pc', 'dns', { flow: true }), lnk('pc', 'proxy', { flow: true }), lnk('proxy', 'vm', { flow: true })], tags: [tag('dns', '① DNS 解析'), tag('proxy', '② TLS 握手'), tag('vm', '③ HTTP 回應')] },
      hl: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
      stats: [['① DNS', '第 6～8 行'], ['② TLS', '第 9～15 行'], ['③ HTTP', '第 16～18 行']],
    },
    {
      title: '前端怎麼組出 API 網址',
      kind: 'concept',
      text: ['web-admin 呼叫 API 時，網址的前半段（**origin**＝協定＋網域＋埠）來自 `VITE_API_BASE_URL`，前端會自動接上 `/api-admin`，後面才是各支 API 的路徑。', '實際值看 web-admin 的 `.env`，或在 DevTools 裡直接看請求打到哪。`VITE_` 開頭的設定在 **build 時** 就寫死進前端，改了要重新 build、重新部署才會生效。'],
      scene: url([{ text: '<API 的網址>', label: 'origin', note: 'VITE_API_BASE_URL（build 時決定）', focus: true }, { text: '/api-admin', label: '前綴', note: '前端自動加上' }, { text: '/<路徑>', label: '路徑', note: '各支 API 自己的' }], 'join', '三塊接起來，就是 DevTools 裡看到的 Request URL'),
      hl: [20, 21, 22, 23],
      stats: [['origin', '協定＋網域＋埠'], ['改了要', '重新 build']],
    },
    {
      title: '實作：DevTools 看 /api-admin',
      kind: 'step',
      text: ['打開測試站 `https://htsprout-ehsm.efaipd-test.com/`（上課時換成院內網址再做一次），登入後按 `F12` → **Network** 分頁，篩選欄打 `api-admin`，點一個請求看 **Headers**：`Request URL` 是完整網址（看 origin 跟路徑怎麼接起來）、`Status Code` 是狀態碼、`Remote Address` 是實際連到的 IP 和埠。', '狀態碼紅色時，對照上一頁的表，就知道是哪一段的問題。'],
      scene: { zones: [HOSPITAL], blocks: [pc({ label: 'F12', tone: 'dark', name: 'DevTools Network' }), dns(), proxy(), vm(), pkt(6, 0, 'api')], links: [lnk('pc', 'proxy', { flow: true }), lnk('proxy', 'vm', { flow: true }), lnk('pc', 'dns', { dashed: true })], tags: [tag('pc', '篩選 api-admin', { tone: 'plain' }), tag('pkt', '<origin>/api-admin/…')] },
      hl: [23],
      stats: [['看', 'Request URL'], ['再看', 'Status Code・Remote Address']],
    },
  ],
};

// ---------------------------------------------------------------- 分享 02 負載平衡
// 內容照使用者 2026-11-26 貼的分享 02 工單（Summary／Description／驗收條件，「完成一場分享」是實體活動不做）；對象是初級工程師（使用者同日要求），進階名詞只點到。
// 智管家的事實取自 employee-health-smart-manager：admin-api 公開路由 /v1/ping、JWT 用 config 的 jwt.secret_key（HMAC）簽、Redis 放 API key 等共用資料、
// 正式環境容器埠 62003、匯入檔掛在本機 health-imports／employee-imports、排程是另一個 scheduler 容器。
// 實作的 lb.conf 與日誌照 2026-11-26 在本機用 docker compose 實跑的結果（兩台後端用 nginx 假扮回 /v1/ping）：沒有 zone 時每個 worker 各自從第一台輪，短測會全打到同一台；
// 停掉一台時，第一個打到它的請求等 proxy_connect_timeout 後自動改送另一台（日誌一行出現兩個位址）

const lbPc = (more: Partial<Block> = {}) => blk('pc', 0, 0, { label: 'PC', tone: 'plain', name: '使用者', ...more });
const lbNg = (more: Partial<Block> = {}) => blk('lb', 3, 0, { label: 'LB', tone: 'hatch', name: 'Nginx（負載平衡）', ...more });
const api1 = (more: Partial<Block> = {}) => blk('a1', 6, -1.5, { label: 'API', tone: 'plain', name: 'admin-api ①', ...more });
const api2 = (more: Partial<Block> = {}) => blk('a2', 6, 1.5, { label: 'API', tone: 'plain', name: 'admin-api ②', ...more });
const redis = (more: Partial<Block> = {}) => blk('rd', 9, 0, { label: 'Redis', tone: 'dark', name: 'Redis＋DB（共用）', ...more });
const lbAll = () => [lbPc(), lbNg(), api1(), api2()];
const lbLinks = (more: Partial<Link> = {}) => [lnk('pc', 'lb', more), lnk('lb', 'a1', more), lnk('lb', 'a2', more)];
/** 請求小方塊：疊在某台 API 上方，n 是第幾個（往上疊）。 */
const reqAt = (id: string, at: 'a1' | 'a2', n: number, label: string) => blk(id, 6, at === 'a1' ? -1.5 : 1.5, { small: true, tone: 'accent', z: 1.2 + n * 0.5, label, from: 'lb' });
const COMPOSE: Zone = { id: 'z-compose', x: 2.3, y: -2.3, w: 7.4, d: 4.6, label: 'docker compose（你的電腦）' };

const loadBalance: Lesson = {
  id: 'load-balance',
  no: 2,
  side: '後端',
  title: '負載平衡：概念、常見部署情境與搭配 Nginx',
  summary: '請求怎麼分給好幾台、壞一台怎麼辦，用智管家 admin-api 示範「如果要加機器」會怎麼做，最後在自己電腦用 Nginx 跑一次',
  practice: LB_PRACTICE,
  codeTitle: 'docker-compose.yml、lb.conf 與終端機',
  code: [
    '# docker-compose.yml（實作用，再加上 repo 原本的 postgres、redis）',
    'services:',
    '  api1:',
    '    image: <admin-api 的 image>',
    '    volumes: ["./config.toml:/app/manifest/config/config.toml"]',
    '  api2:',
    '    image: <admin-api 的 image>',
    '    volumes: ["./config.toml:/app/manifest/config/config.toml"]',
    '  lb:',
    '    image: nginx:stable-alpine',
    '    ports: ["8080:80"]',
    '    volumes: ["./lb.conf:/etc/nginx/conf.d/default.conf"]',
    '',
    '# lb.conf',
    'log_format lb \'"$request" -> $upstream_addr $status\';',
    'upstream admin_api {',
    '    zone admin_api 64k;   # 讓 Nginx 的每個 worker 共用輪流順序',
    '    server api1:62003;',
    '    server api2:62003;',
    '}',
    'server {',
    '    listen 80;',
    '    access_log /var/log/nginx/access.log lb;',
    '    location / {',
    '        proxy_pass http://admin_api;',
    '        proxy_connect_timeout 2s;   # 連不上 2 秒就換一台（預設 60 秒）',
    '    }',
    '}',
    '',
    '$ for i in 1 2 3 4; do curl -s localhost:8080/v1/ping; done',
    '$ docker compose logs lb',
    '"GET /v1/ping HTTP/1.1" -> 172.19.0.2:62003 200',
    '"GET /v1/ping HTTP/1.1" -> 172.19.0.3:62003 200',
    '"GET /v1/ping HTTP/1.1" -> 172.19.0.2:62003 200',
    '"GET /v1/ping HTTP/1.1" -> 172.19.0.3:62003 200',
    '$ docker compose stop api2',
    '"GET /v1/ping HTTP/1.1" -> 172.19.0.3:62003, 172.19.0.2:62003 200',
    '"GET /v1/ping HTTP/1.1" -> 172.19.0.2:62003 200',
  ],
  statsTitle: '這一段',
  steps: [
    {
      title: '智管家現在長這樣',
      kind: 'concept',
      text: ['現在 **管理網站** 和 **行動後端** 各只有一台 VM，前面是醫院的反向代理。每一種服務都只有一台，**沒有負載平衡**。', '這一課用智管家當例子：「如果有一天一台不夠用，要怎麼加機器」。'],
      scene: { zones: [{ id: 'z-hospital', x: 2.3, y: -2.3, w: 4.6, d: 4.6, label: '醫院（內部網路）' }], blocks: [lbPc({ name: '你的電腦' }), proxy({ x: 3 }), blk('web', 6, -1.5, { label: 'VM', tone: 'plain', name: '管理網站（一台）' }), blk('app', 6, 1.5, { label: 'VM', tone: 'plain', name: '行動後端（一台）' })], links: [lnk('pc', 'proxy'), lnk('proxy', 'web'), lnk('proxy', 'app')] },
      stats: [['管理網站', '1 台'], ['行動後端', '1 台']],
    },
    {
      title: '負載平衡在做什麼',
      kind: 'concept',
      text: ['想像銀行只開一個櫃台，人多就大排長龍、櫃台員請假就整間停擺。多開一個櫃台，再請一位 **叫號員** 把客人分過去，就是 **負載平衡**（Load Balancer，簡稱 LB）。', '兩個好處：**人多時分攤**、**一台壞了另一台頂上**。「加機器」這種擴充方式叫 **水平擴充**。'],
      scene: { blocks: lbAll(), links: lbLinks({ flow: true }), tags: [tag('lb', '叫號員：決定給哪一台')] },
      stats: [['好處 1', '分攤流量'], ['好處 2', '壞一台還能用']],
    },
    {
      title: 'L4 和 L7：看多少再分',
      kind: 'concept',
      text: ['**L4** 只看「從哪個 IP 來、要去哪個埠」就分出去，不拆開內容，所以很快，但沒辦法照網址分。', '**L7** 會看懂 HTTP：網址路徑、標頭、Cookie 都看得到，可以做到「`/api-admin` 給後端、其他給前端」。我們等一下用的 Nginx `proxy_pass` 就是 L7。'],
      scene: { blocks: [...lbAll(), blk('l4', 3, -1.8, { small: true, tone: 'plain', z: 0.6, label: 'L4', name: '只看 IP＋埠' }), blk('l7', 3, 1.8, { small: true, tone: 'accent', z: 0.6, label: 'L7', name: '看得懂網址、標頭' })], links: lbLinks() },
      stats: [['L4', '快、不看內容'], ['L7', '能照網址分']],
    },
    {
      title: '健康檢查：壞掉的先別派',
      kind: 'concept',
      text: ['LB 要知道哪台壞了，才不會把客人分給請假的櫃台。這叫 **健康檢查**。', '兩種做法：**主動**——定時去打一個網址（例如 admin-api 的 `/v1/ping`，回 `pong` 就是活著）；**被動**——真的分過去發現連不上，就先暫停派給它。免費版 Nginx 是被動的；雲端 LB、K8s 都有主動的。'],
      scene: { blocks: [lbPc(), lbNg(), api1(), api2({ tone: 'ghost', name: 'admin-api ②（沒回應）' })], links: [lnk('pc', 'lb', { flow: true }), lnk('lb', 'a1', { flow: true }), lnk('lb', 'a2', { dashed: true })], tags: [tag('a1', '/v1/ping → pong', { tone: 'plain' }), tag('a2', '先不派給它')] },
      stats: [['主動', '定時打 /v1/ping'], ['被動', '連不上就暫停']],
    },
    {
      title: '為什麼 admin-api 可以直接加一台',
      kind: 'concept',
      text: ['如果伺服器把「誰登入了」記在 **自己的記憶體**，請求換到另一台就變成沒登入，只好用 **sticky**（黏著：同一個人固定給同一台）。', 'admin-api 不是這樣：登入後發一張 **JWT**，之後每個請求自己帶著它，**哪一台都驗得了**；其他要共用的資料放在 **Redis 和資料庫**，兩台連同一組。這種不記在自己身上的服務叫 **無狀態**，加機器只要多開一台就好。'],
      scene: { blocks: [...lbAll(), redis(), blk('jwt', 1.5, 0, { small: true, tone: 'accent', z: 0.8, label: 'JWT', from: 'pc' })], links: [...lbLinks({ flow: true }), lnk('a1', 'rd'), lnk('a2', 'rd')], tags: [tag('jwt', '每個請求都帶著'), tag('rd', '兩台共用', { tone: 'plain' })] },
      stats: [['登入狀態', '在 JWT 裡'], ['共用資料', 'Redis・DB']],
    },
    {
      title: '加機器前要先確認的事',
      kind: 'tip',
      text: ['① 兩台的 `jwt.secret_key` **必須一樣**，不然 ① 發的 JWT，② 驗不過。② 匯入的檔案存在 **各自的** `health-imports`、`employee-imports` 資料夾，另一台看不到，要確認不會被別台讀到，或改放共用的地方。', '③ 排程是另一個 `scheduler` 容器，**不要跟著開兩份**，不然同一件事會做兩次。'],
      scene: { blocks: [...lbAll(), blk('f1', 7.4, -1.5, { small: true, tone: 'plain', label: '檔', name: '自己的匯入資料夾' }), blk('f2', 7.4, 1.5, { small: true, tone: 'plain', label: '檔', name: '自己的匯入資料夾' }), blk('sch', 9, 0, { label: '排程', tone: 'dark', name: 'scheduler 只開一個' })], links: lbLinks(), tags: [tag('a1', 'secret_key 一樣'), tag('a2', 'secret_key 一樣')] },
      stats: [['secret_key', '兩台相同'], ['scheduler', '只開一個']],
    },
    {
      title: '常見的三種 LB',
      kind: 'concept',
      text: ['**雲端 LB**（例如 AWS ALB）：雲端幫你管、會自己做健康檢查，按幾下就能加機器。**Nginx 當 LB**：自己的機器就能做，設定一個 `upstream` 就好，等一下的實作就是這種。', '**K8s Service**：程式跑在 Kubernetes 裡時，Service 會自動把請求分給同一種的所有容器，壞掉的自動拿掉。'],
      scene: { blocks: [blk('alb', 0, 0, { label: 'ALB', tone: 'plain', name: '雲端 LB' }), blk('ngx', 3, 0, { label: 'NG', tone: 'hatch', name: 'Nginx upstream' }), blk('k8s', 6, 0, { label: 'K8s', tone: 'dark', name: 'K8s Service' })], tags: [tag('alb', '雲端代管'), tag('ngx', '自己架、今天的實作'), tag('k8s', '容器平台內建', { tone: 'plain' })] },
      hl: [16, 17, 18, 19, 20],
      stats: [['雲端', 'AWS ALB'], ['自己架', 'Nginx'], ['容器平台', 'K8s Service']],
    },
    {
      title: '實作：兩台 admin-api＋一台 Nginx',
      kind: 'step',
      text: ['用左邊的 `docker-compose.yml` 起兩個 admin-api（`api1`、`api2`）和一個 Nginx；`upstream admin_api` 列出兩台，`proxy_pass` 指向它。`config.toml` 的 `[server] address` 改成 `:62003`，DB、Redis 位址寫 compose 的服務名稱（容器裡寫 `127.0.0.1` 連不到）。', '記得加 `zone` 那行：Nginx 有好幾個 worker，每個各自輪流的話，連打幾下可能全進同一台（我們實測就是這樣）。'],
      scene: { zones: [COMPOSE], blocks: [lbPc({ label: 'curl', tone: 'dark', name: '你的終端機' }), lbNg({ name: 'lb :8080' }), api1({ name: 'api1 :62003' }), api2({ name: 'api2 :62003' }), redis()], links: [...lbLinks(), lnk('a1', 'rd'), lnk('a2', 'rd')] },
      hl: [2, 3, 6, 9, 11, 16, 17, 18, 19, 25],
      stats: [['admin-api', '2 台'], ['入口', 'localhost:8080']],
    },
    {
      title: '實作：連打幾次，看日誌輪流',
      kind: 'step',
      text: ['`for i in 1 2 3 4; do curl -s localhost:8080/v1/ping; done` 連打四次，再 `docker compose logs lb` 看 Nginx 的日誌。', '`->` 後面是 **這個請求被分到哪一台**：`.2` 和 `.3` 交替出現，就是兩台輪流在接。'],
      scene: { zones: [COMPOSE], blocks: [lbPc({ label: 'curl', tone: 'dark', name: '你的終端機' }), lbNg({ name: 'lb :8080' }), api1({ name: 'api1 :62003' }), api2({ name: 'api2 :62003' }), redis(), reqAt('q1', 'a1', 0, '1'), reqAt('q2', 'a2', 0, '2'), reqAt('q3', 'a1', 1, '3'), reqAt('q4', 'a2', 1, '4')], links: [...lbLinks({ flow: true }), lnk('a1', 'rd'), lnk('a2', 'rd')], tags: [tag('lb', '-> .2 / .3 交替', { up: 1.4 })] },
      hl: [15, 30, 31, 32, 33, 34, 35],
      stats: [['① 172.19.0.2', '2 次'], ['② 172.19.0.3', '2 次']],
    },
    {
      title: '實作：停掉一台還能用',
      kind: 'step',
      text: ['`docker compose stop api2` 停掉一台，再連打。第一個分到 ② 的請求連不上，Nginx 等 `proxy_connect_timeout`（2 秒）後 **自動改送 ①**，所以使用者還是拿到 200；日誌那行會出現兩個位址。', '之後一段時間（預設 10 秒）Nginx 都不派給 ②，全給 ①。沒設 timeout 的話，第一個請求會卡 60 秒，所以這行要記得加。'],
      scene: { zones: [COMPOSE], blocks: [lbPc({ label: 'curl', tone: 'dark', name: '你的終端機' }), lbNg({ name: 'lb :8080' }), api1({ name: 'api1 :62003' }), api2({ name: 'api2（停了）', tone: 'ghost' }), redis(), reqAt('q1', 'a1', 0, '1'), reqAt('q3', 'a1', 1, '2'), reqAt('q5', 'a1', 2, '3')], links: [lnk('pc', 'lb', { flow: true }), lnk('lb', 'a1', { flow: true }), lnk('lb', 'a2', { dashed: true }), lnk('a1', 'rd')], tags: [tag('a2', '連不上 → 改送 ①')] },
      hl: [26, 36, 37, 38],
      stats: [['存活', '1 台'], ['使用者看到', '200']],
    },
  ],
};

// ---------------------------------------------------------------- 分享 03 Nginx
// 內容照使用者 2026-11-26 貼的分享 03 工單；nginx.conf 照抄 web-admin repo 的 nginx.conf（Dockerfile 把它放到 /etc/nginx/conf.d/default.conf、dist 放到 /usr/share/nginx/html）。
// 對象是初級工程師。前端路由用 web-admin 真的有的 /employee；admin-api 本機埠看 config.toml（範例檔 :8888、正式容器 62003），所以實作寫 <admin-api 的位址>。
// 404／413／502、nginx -t、自簽憑證 curl 的輸出照 2026-11-26 在本機 nginx:stable-alpine 實跑的結果。
// 實測：502 是「主機在、埠沒人聽」（connection refused）；整個容器停掉會等 60 秒逾時變 504，所以教材用「admin-api 沒開」示範 502

const browser = (more: Partial<Block> = {}) => blk('br', 0, 0, { label: '瀏覽器', tone: 'plain', name: '你的瀏覽器', ...more });
const ngx = (more: Partial<Block> = {}) => blk('ng', 3, 0, { label: 'NG', tone: 'hatch', name: 'Nginx :80', ...more });
const fIndex = (more: Partial<Block> = {}) => blk('idx', 6, -2.2, { small: true, label: 'html', tone: 'plain', name: 'index.html', ...more });
const fAssets = (more: Partial<Block> = {}) => blk('ast', 6, 0, { small: true, label: 'js', tone: 'plain', name: 'assets/', ...more });
const f50x = (more: Partial<Block> = {}) => blk('e50', 6, 2.2, { small: true, label: '50x', tone: 'plain', name: '50x.html', ...more });
const adminApi = (more: Partial<Block> = {}) => blk('api', 9, 2.6, { label: 'API', tone: 'dark', name: 'admin-api', ...more });
const WEB: Zone = { id: 'z-web', x: 2.3, y: -2.9, w: 4.5, d: 5.8, label: 'web-admin 容器' };
const ngBase = () => [browser(), ngx(), fIndex(), fAssets(), f50x()];
const req = (x: number, y: number, label: string, more: Partial<Block> = {}) => blk('req', x, y, { small: true, tone: 'accent', z: 1.2, label, from: 'br', ...more });

const nginx: Lesson = {
  id: 'nginx',
  no: 3,
  side: '前端',
  title: 'Nginx：反向代理、路由轉發、HTTPS 設定與 Load Balance 整合',
  summary: '逐行看懂 web-admin 的 nginx.conf（重新整理 404、上傳 413、502 怎麼來的），再自己加上 /api-admin 轉發和 HTTPS',
  codeTitle: 'web-admin/nginx.conf 與終端機',
  code: [
    '# web-admin/nginx.conf（放進容器的 /etc/nginx/conf.d/default.conf）',
    'server {',
    '    listen       80;',
    '    listen  [::]:80;',
    '',
    '    client_max_body_size 1g;',
    '    location / {',
    '        root /usr/share/nginx/html;',
    '        index index.html;',
    '        try_files $uri $uri/ /index.html;',
    '    }',
    '',
    '    error_page   500 502 503 504  /50x.html;',
    '    location = /50x.html {',
    '        root   /usr/share/nginx/html;',
    '    }',
    '',
    '    location /assets/ {',
    '        alias /usr/share/nginx/html/assets/;',
    '    }',
    '',
    '    # ---- 以下是實作自己加的 ----',
    '    location /api-admin/ {',
    '        proxy_set_header Host $host;',
    '        proxy_set_header X-Real-IP $remote_addr;',
    '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
    '        proxy_pass http://<admin-api 的位址>/;',
    '    }',
    '',
    '    listen 443 ssl;',
    '    ssl_certificate     /etc/nginx/certs/lab.crt;',
    '    ssl_certificate_key /etc/nginx/certs/lab.key;',
    '}',
    '',
    '$ openssl req -x509 -nodes -newkey rsa:2048 -days 30 \\',
    '    -keyout lab.key -out lab.crt -subj "/CN=localhost"',
    '$ curl -k https://localhost/api-admin/v1/ping',
    '',
    '$ docker compose exec web nginx -t',
    'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok',
    'nginx: configuration file /etc/nginx/nginx.conf test is successful',
    '',
    '$ docker compose logs web     # error log 也在這裡',
    'open() "/usr/share/nginx/html/employee" failed (2: No such file or directory)',
    'client intended to send too large body: 2000000 bytes',
    'connect() failed (111: Connection refused) while connecting to upstream',
  ],
  statsTitle: '這一段',
  steps: [
    {
      title: 'web-admin 裡的 Nginx 在做什麼',
      kind: 'concept',
      text: ['web-admin 是 Vue 寫的，`npm run build` 之後只剩一包 **靜態檔**（`index.html`、`assets/` 裡的 js、css）。Dockerfile 把這包放進 Nginx 容器，Nginx 的工作就是 **把檔案送給瀏覽器**。', '它怎麼送，全寫在 `nginx.conf` 裡。接下來一行一行看。'],
      scene: { zones: [WEB], blocks: ngBase(), links: [lnk('br', 'ng'), lnk('ng', 'idx'), lnk('ng', 'ast'), lnk('ng', 'e50', { dashed: true })] },
      hl: [1],
      stats: [['Nginx 送的', '靜態檔'], ['設定檔', 'nginx.conf']],
    },
    {
      title: 'server 和 listen：開哪個門',
      kind: 'step',
      text: ['`server { … }` 是一個網站的設定。`listen 80` 是 **在 80 埠等人來**（http 的預設埠）。', '`listen [::]:80` 是同一件事，給 IPv6 用。兩行一起寫，IPv4、IPv6 進來都接得到。'],
      scene: { zones: [WEB], blocks: [...ngBase(), req(1.5, 0, ':80')], links: [lnk('br', 'ng', { flow: true }), lnk('ng', 'idx'), lnk('ng', 'ast'), lnk('ng', 'e50', { dashed: true })], tags: [tag('ng', '在 80 埠等')] },
      hl: [2, 3, 4],
      stats: [['IPv4', 'listen 80'], ['IPv6', 'listen [::]:80']],
    },
    {
      title: 'location / 、root、index：去哪找檔案',
      kind: 'step',
      text: ['`location /` 是「網址以 `/` 開頭的都照這裡處理」，等於所有請求。`root` 說 **檔案放在哪個資料夾**：要 `/logo.png` 就去拿 `/usr/share/nginx/html/logo.png`。', '`index index.html`：網址只到資料夾（例如 `/`）時，給那個資料夾的 `index.html`。'],
      scene: { zones: [WEB], blocks: [...ngBase(), req(6, -2.2, '/', { z: 0.9 })], links: [lnk('br', 'ng'), lnk('ng', 'idx', { flow: true }), lnk('ng', 'ast'), lnk('ng', 'e50', { dashed: true })], tags: [tag('idx', '/ → index.html')] },
      hl: [7, 8, 9],
      stats: [['root', '/usr/share/nginx/html'], ['index', 'index.html']],
    },
    {
      title: 'try_files：前端路由不會 404',
      kind: 'concept',
      text: ['Vue 的頁面（例如 `/employee`）是 **前端自己切換的**，伺服器上根本沒有 `employee` 這個檔案。在網站裡點來點去沒事，但在 `/employee` 按 **重新整理**，瀏覽器就會真的去跟 Nginx 要這個檔。', '`try_files $uri $uri/ /index.html`：先找同名的檔案、再找同名資料夾，**都沒有就給 index.html**。Vue 載入後看網址是 `/employee`，自己把員工頁畫出來。'],
      scene: { zones: [WEB], blocks: [...ngBase(), req(6, -2.2, '/emp', { z: 0.9 })], links: [lnk('br', 'ng', { flow: true }), lnk('ng', 'idx', { flow: true }), lnk('ng', 'ast'), lnk('ng', 'e50', { dashed: true })], tags: [tag('ng', '沒這個檔 → 給 index.html', { up: 1.4 })] },
      hl: [10],
      stats: [['/employee', '不是真的檔案'], ['try_files', '給 index.html']],
    },
    {
      title: '拿掉 try_files 會怎樣',
      kind: 'tip',
      text: ['把那行刪掉，首頁還是正常，但在 `/employee` 按重新整理會看到 **404 Not Found**。Nginx 的 error log 寫得很清楚：找不到 `/usr/share/nginx/html/employee` 這個檔。', '所以「**點進去好好的、一重新整理就 404**」，第一個先懷疑 `try_files`。'],
      scene: { zones: [WEB], blocks: [...ngBase(), req(3, 0, '404', { z: 1.2 })], links: [lnk('br', 'ng', { flow: true }), lnk('ng', 'idx', { dashed: true }), lnk('ng', 'ast'), lnk('ng', 'e50', { dashed: true })], tags: [tag('ng', '找不到 employee 這個檔', { up: 1.6 })] },
      hl: [10, 44],
      stats: [['首頁 /', 200], ['重新整理 /employee', 404]],
    },
    {
      title: 'client_max_body_size：上傳多大',
      kind: 'concept',
      text: ['Nginx **預設只收 1MB** 的請求內容。健檢、員工 Excel 匯入的檔案常常更大，超過就直接回 **413 Request Entity Too Large**，請求根本沒到後端，所以後端的 log 什麼都沒有。', '`client_max_body_size 1g` 把上限放寬到 1GB。注意：一路上 **每一層 Nginx／代理都有自己的上限**，最小的那層說了算；遇到 413，每一層都要檢查。'],
      scene: { zones: [WEB], blocks: [...ngBase(), adminApi(), req(3, 0, 'xlsx', { z: 1.2 })], links: [lnk('br', 'ng', { flow: true }), lnk('ng', 'api', { dashed: true })], tags: [tag('ng', '超過上限 → 413', { up: 1.6 }), tag('api', '沒收到', { tone: 'plain' })] },
      hl: [6, 45],
      stats: [['預設上限', '1MB'], ['web-admin', '1g']],
    },
    {
      title: 'error_page：出錯時給好看的頁',
      kind: 'step',
      text: ['`error_page 500 502 503 504 /50x.html`：遇到這幾種 **伺服器端錯誤**，不給 Nginx 預設的醜頁面，改給 `/50x.html`。', '下面的 `location = /50x.html` 說這個檔在哪。`=` 是 **完全等於** 才算，只比對這一個網址。'],
      scene: { zones: [WEB], blocks: [...ngBase(), req(6, 2.2, '502', { z: 0.9 })], links: [lnk('br', 'ng'), lnk('ng', 'idx'), lnk('ng', 'ast'), lnk('ng', 'e50', { flow: true })], tags: [tag('e50', '5xx 都給這頁')] },
      hl: [13, 14, 15, 16],
      stats: [['處理', '500・502・503・504'], ['給', '50x.html']],
    },
    {
      title: 'location /assets/ 與 alias',
      kind: 'step',
      text: ['`/assets/` 開頭的請求（js、css、圖片）走這段。`alias` 是 **把網址的 `/assets/` 換成這個資料夾**。', '它跟 `root` 很像：`root` 是把整個網址 **接在後面**，`alias` 是把 location 那段 **換掉**。這裡兩種寫法結果一樣，看到了知道意思就好。'],
      scene: { zones: [WEB], blocks: [...ngBase(), req(6, 0, 'js', { z: 0.9 })], links: [lnk('br', 'ng'), lnk('ng', 'idx'), lnk('ng', 'ast', { flow: true }), lnk('ng', 'e50', { dashed: true })], tags: [tag('ast', '/assets/ → 這個資料夾')] },
      hl: [18, 19, 20],
      stats: [['root', '網址接在後面'], ['alias', '換掉 location 那段']],
    },
    {
      title: '實作：轉發 /api-admin 到後端',
      kind: 'step',
      text: ['加一段 `location /api-admin/`，用 `proxy_pass` 把請求 **轉給 admin-api**，這就是 **反向代理**：瀏覽器只認識 Nginx，Nginx 再幫它去問後端。', '位址怎麼寫：admin-api 也在同一個 docker compose 裡就寫服務名稱（例如 `api:62003`）；直接在電腦上 `go run` 的話，埠號看 `config.toml` 的 `address`（範例檔是 `:8888`）。'],
      scene: { zones: [WEB], blocks: [...ngBase(), adminApi(), req(6, 1.3, 'api', { z: 1.2 })], links: [lnk('br', 'ng', { flow: true }), lnk('ng', 'api', { flow: true }), lnk('ng', 'idx'), lnk('ng', 'ast')], tags: [tag('api', '/api-admin/ 轉來這', { tone: 'plain' })] },
      hl: [23, 27, 28],
      stats: [['/api-admin/…', '給 admin-api'], ['其他', '給靜態檔']],
    },
    {
      title: 'proxy_pass 結尾的斜線',
      kind: 'tip',
      text: ['`proxy_pass http://…/` **結尾有 `/`**，Nginx 會把網址前面的 `/api-admin/` **換成 `/`** 再送過去。所以瀏覽器打 `/api-admin/v1/ping`，admin-api 收到的是 `/v1/ping`，剛好對上它的路由。', '結尾少了那個 `/`，後端會收到完整的 `/api-admin/v1/ping`，找不到路由回 404。正式環境的設定也是這樣寫。'],
      scene: url([{ text: 'http://localhost' }, { text: '/api-admin', label: '被拿掉', note: 'proxy_pass 結尾有 /', ghost: true }, { text: '/v1/ping', label: 'admin-api 收到', note: '對上後端路由', focus: true }], 'split', '瀏覽器打的網址 → 後端收到的只有後半段'),
      hl: [27],
      stats: [['瀏覽器打', '/api-admin/v1/ping'], ['後端收到', '/v1/ping']],
    },
    {
      title: '實作：proxy_set_header 帶上原本的資訊',
      kind: 'step',
      text: ['經過 Nginx 轉手後，在後端眼裡 **連進來的是 Nginx**，不是使用者。這三行把原本的資訊寫在標頭裡交給後端：', '`Host` 使用者打的網域；`X-Real-IP` 使用者真正的 IP；`X-Forwarded-For` 一路經過的 IP 清單。沒設的話，後端的稽核紀錄、限流看到的 IP 全都是 Nginx。'],
      scene: { zones: [WEB], blocks: [...ngBase(), adminApi(), req(6, 1.3, 'IP', { z: 1.2 })], links: [lnk('br', 'ng', { flow: true }), lnk('ng', 'api', { flow: true }), lnk('ng', 'idx'), lnk('ng', 'ast')], tags: [tag('req', '附上真正的 IP'), tag('api', '知道是誰打來的', { tone: 'plain' })] },
      hl: [24, 25, 26],
      stats: [['Host', '使用者打的網域'], ['X-Real-IP', '使用者的 IP']],
    },
    {
      title: '實作：自簽憑證開 HTTPS',
      kind: 'step',
      text: ['用 `openssl` 做一張 **自簽憑證**（自己簽給自己，練習用），加上 `listen 443 ssl` 和兩行憑證路徑，Nginx 就能接 HTTPS。因為不是正式 CA 簽的，curl 要加 `-k` 才肯連（不加會看到 `self-signed certificate`）。', '正式環境 **不在這裡做**：醫院的反向代理在 443 接 HTTPS、拿掉加密，再用 http 轉進來（第 01 課的 **憑證卸載**），所以 web-admin 的設定只有 80。'],
      scene: { zones: [WEB], blocks: [browser({ label: 'curl', tone: 'dark', name: 'curl -k' }), ngx({ name: 'Nginx :443', tone: 'accent' }), fIndex(), fAssets(), f50x(), req(1.5, 0, 'TLS')], links: [lnk('br', 'ng', { flow: true }), lnk('ng', 'idx'), lnk('ng', 'ast')], tags: [tag('ng', '自簽憑證（練習用）', { up: 1.6 })] },
      hl: [30, 31, 32, 35, 36, 37],
      stats: [['本機練習', '自簽＋curl -k'], ['正式環境', '醫院代理做']],
    },
    {
      title: '實作：改完先 nginx -t',
      kind: 'step',
      text: ['改完設定 **先跑 `nginx -t`**：只檢查、不套用。看到 `syntax is ok`、`test is successful` 才重啟（`docker compose restart web`）。', '寫錯（例如少了分號）它會告訴你 **哪個檔第幾行**，例如 `unexpected "}" in …default.conf:1`。不檢查就重啟，Nginx 起不來，整個網站都掛掉。'],
      scene: { zones: [WEB], blocks: [browser({ label: '終端', tone: 'dark', name: '你的終端機' }), ngx(), fIndex(), fAssets(), f50x()], links: [lnk('br', 'ng', { dashed: true })], tags: [tag('ng', 'syntax is ok ✓', { tone: 'plain' })] },
      hl: [39, 40, 41],
      stats: [['nginx -t', '只檢查'], ['過了', '才重啟']],
    },
    {
      title: '實作：看 log 找出 502',
      kind: 'tip',
      text: ['把 admin-api 關掉再打 `/api-admin/v1/ping`，會拿到 **502**（`error_page` 讓你看到的是 50x.html）。`docker compose logs web` 看 error log：`connect() failed (111: Connection refused) while connecting to upstream`，意思是 **Nginx 連後端被拒絕**——後端沒開、或埠號寫錯。', '如果是後端整台沒回應、等太久，則會是 **504**（`upstream timed out`）。總之看到 `upstream` 就是 **Nginx 到後端那段** 的問題，去查後端，不是改前端。'],
      scene: { zones: [WEB], blocks: [...ngBase(), adminApi({ tone: 'ghost', name: 'admin-api（沒開）' }), req(6, 2.2, '502', { z: 0.9 })], links: [lnk('br', 'ng', { flow: true }), lnk('ng', 'api', { dashed: true }), lnk('ng', 'e50', { flow: true })], tags: [tag('api', 'Connection refused')] },
      hl: [43, 46],
      stats: [['502', '後端拒絕連線'], ['504', '等後端逾時']],
    },
  ],
};

// ---------------------------------------------------------------- SQL 查詢

interface Row { id: string; key: string; title: string; pts: number; done: boolean }
const ROWS: Row[] = [
  { id: 'r1', key: 'IINI-11', title: '登入頁', pts: 3, done: false },
  { id: 'r2', key: 'IINI-12', title: '匯出報表', pts: 8, done: true },
  { id: 'r3', key: 'IINI-13', title: '權限設定', pts: 5, done: false },
  { id: 'r4', key: 'IINI-14', title: '修正錯字', pts: 1, done: false },
  { id: 'r5', key: 'IINI-15', title: '首頁改版', pts: 2, done: true },
  { id: 'r6', key: 'IINI-16', title: '串接金流', pts: 8, done: false },
];
const open = ROWS.filter((r) => !r.done);
const sorted = [...open].sort((a, b) => b.pts - a.pts);
const COLS = [{ key: 'key', label: 'key' }, { key: 'title', label: 'title' }, { key: 'points', label: 'points' }, { key: 'status', label: 'status' }];
/** 資料表場景（SQL 一步一步篩資料：使用者 2026-11-26 要照情境換呈現方式，表格比方塊直覺）。 */
const table = (rows: Row[], more: Partial<TableScene> = {}, state: (r: Row, i: number) => TableRow['state'] = () => undefined): TableScene => ({
  kind: 'table', name: 'issues', columns: COLS,
  rows: rows.map((r, i) => ({ id: r.id, cells: { key: r.key, title: r.title, points: r.pts, status: r.done ? 'Done' : 'In Progress' }, state: state(r, i) })),
  ...more,
});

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
      text: ['資料庫把資料存成一張張**表**。`issues` 表裡，每一**列**是一張工單，每一**欄**是一種資料：單號、標題、點數、狀態……', '下面就是這張表的樣子：六張工單、四個欄位。'],
      scene: table(ROWS),
      stats: [['列數', 6], ['欄位', 'key, title, points, status…']],
    },
    {
      title: 'FROM：先決定查哪張表',
      kind: 'step',
      text: ['雖然 `SELECT` 寫在最前面，資料庫其實**先看 FROM**：要從哪張表拿。', '這一句是 `FROM issues`，所以整張工單表都先拿進來。'],
      scene: table(ROWS, { badge: 'FROM issues' }),
      hl: [2],
      stats: [['列數', 6]],
    },
    {
      title: 'WHERE：只留符合條件的',
      kind: 'step',
      text: ["`WHERE status = 'In Progress'` 一列一列檢查，**不符合的直接丟掉**。", 'Done 的兩張被濾掉了，剩四列繼續往下走。'],
      scene: table(ROWS, { badge: "WHERE status = 'In Progress'", hlCol: 'status' }, (r) => (r.done ? 'out' : undefined)),
      hl: [3],
      stats: [['列數', 4], ['濾掉', 2]],
    },
    {
      title: 'SELECT：只要這幾欄',
      kind: 'step',
      text: ['接著才輪到 `SELECT`：每一列只留 `key`、`title`、`points` 三欄，其他欄位不帶出來。', '要的欄位寫清楚，比 `SELECT *` 全部拿回來快，也不會把不該給的欄位送出去。'],
      scene: table(open, { badge: 'SELECT key, title, points', hideCols: ['status'] }),
      hl: [1],
      stats: [['列數', 4], ['欄位', 3]],
    },
    {
      title: 'ORDER BY：排順序',
      kind: 'step',
      text: ['`ORDER BY points DESC`：照點數**由大到小**排（`DESC` 是大到小，`ASC` 或不寫是小到大）。', '同樣的四列，換了位置。'],
      scene: table(sorted, { badge: 'ORDER BY points DESC', hideCols: ['status'], hlCol: 'points' }),
      hl: [4],
      stats: [['列數', 4], ['排序', '點數大到小']],
    },
    {
      title: 'LIMIT：只拿前幾筆',
      kind: 'step',
      text: ['`LIMIT 3` 只留排好之後的**前三列**，第四列不要了。', '「點數最大的三張進行中工單」就這樣查出來了。'],
      scene: table(sorted, { badge: 'LIMIT 3', hideCols: ['status'] }, (_, i) => (i < 3 ? 'focus' : 'cut')),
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

// ---------------------------------------------------------------- 分享 12 Scrum（使用者 2026-12-01 要求，不在原本 01～11 的工單清單裡）
// 團隊實際流程（使用者提供）：一個 Sprint 兩週，開案 → 每天早上站會 5–10 分鐘 → Review 會議 → 回顧會議（Retro）→ 再開案。
// 點數規則「1 點約 1 小時、1 天約 6 點」照團隊開單 skill（iini-story）；IINI City 上的對應畫面照 sprints/、views/ 現有功能（開始／結束 Sprint 限管理員，結束時沒做完的移回 Backlog 或下一個 Sprint）。

// 一圈四個會議用循環圖（第 1、11、12 步，CycleScene）；回顧會議的三格（第 10 步）用斜角方塊
const meet = (id: string, x: number, y: number, label: string, name: string, tone: Block['tone'] = 'plain') => blk(id, x, y, { label, name, tone });

// 看板：一張單固定一欄（x），狀態換一列（y），換狀態就是往下一列走
type Lane = 'bl' | 'todo' | 'doing' | 'rev' | 'done';
const LANE_Y: Record<Lane, number> = { bl: 0, todo: 1.6, doing: 3.2, rev: 4.8, done: 6.4 };
const lane = (id: Lane, label: string): Zone => ({ id: `lane-${id}`, x: -0.6, y: LANE_Y[id] - 0.6, w: 6.2, d: 1.2, label });
const BOARD = [lane('bl', 'Backlog（還沒排進 Sprint）'), lane('todo', 'To Do'), lane('doing', 'In Progress'), lane('rev', 'In Review'), lane('done', 'Done')];
const TICKETS = [['t1', 'IINI-21', 3], ['t2', 'IINI-22', 5], ['t3', 'IINI-23', 2], ['t4', 'IINI-24', 8], ['t5', 'IINI-25', 3], ['t6', 'IINI-26', 5]] as const;
type TicketId = (typeof TICKETS)[number][0];
// 單的預設 tone：Backlog 素色、Sprint 裡的亮色、Done 斜線
const LANE_TONE: Record<Lane, Block['tone']> = { bl: 'plain', todo: 'accent', doing: 'accent', rev: 'accent', done: 'hatch' };
/** 每張單在哪一列（沒給的留在 Backlog），tone 另外指定。 */
const board = (at: Partial<Record<TicketId, Lane>>, tones: Partial<Record<TicketId, Block['tone']>> = {}) =>
  TICKETS.map(([id, key, pts], i) => {
    const l = at[id] ?? 'bl';
    return blk(id, i, LANE_Y[l], { small: true, label: String(pts), name: key, tone: tones[id] ?? LANE_TONE[l] });
  });
const PICKED = { t1: 'todo', t2: 'todo', t3: 'todo', t4: 'todo' } as const;

// 多團隊（使用者 2026-12-02）：維運、AI 兩隊共用同一個 Sprint，站會／Review／Retro 各隊自己開，偶爾聯合回顧。
// 一隊一列，左邊一顆「同一個 Sprint」虛線連到兩列
const TEAMS: Zone[] = [
  { id: 'team-ops', x: -0.6, y: -0.6, w: 4.2, d: 1.2, label: '維運團隊' },
  { id: 'team-ai', x: -0.6, y: 1.8, w: 4.2, d: 1.2, label: 'AI 團隊' },
];
/** 兩隊共用的場景；more 是額外加上的單（例如插單）。 */
const teamScene = (tags: Tag[], more: Block[] = []) => ({
  zones: TEAMS,
  blocks: [
    meet('sprint', -2.2, 1.2, '兩週', '同一個 Sprint', 'accent'),
    blk('o1', 0, 0, { small: true, label: '3', name: 'IINI-31', tone: 'accent' }),
    blk('o2', 1, 0, { small: true, label: '5', name: 'IINI-32', tone: 'accent' }),
    blk('a1', 0, 2.4, { small: true, label: '5', name: 'IINI-41', tone: 'accent' }),
    blk('a2', 1, 2.4, { small: true, label: '8', name: 'IINI-42', tone: 'accent' }),
    blk('a3', 2, 2.4, { small: true, label: '3', name: 'IINI-43', tone: 'accent' }),
    ...more,
  ],
  links: [lnk('sprint', 'o1', { dashed: true }), lnk('sprint', 'a1', { dashed: true })],
  tags,
});

const scrum: Lesson = {
  id: 'scrum',
  no: 12,
  side: '全員',
  title: 'Scrum：兩週一個 Sprint，開案、站會、Review 與回顧',
  summary: '團隊現在怎麼跑 Sprint：每個會議在做什麼、要準備什麼',
  codeTitle: '一個 Sprint（兩週）',
  code: [
    '# 一個 Sprint = 兩週',
    '開案    挑單、估點、訂目標',
    '站會    每天早上 5–10 分鐘',
    'Review  展示做完的成果',
    'Retro   檢討做法、訂改進',
    '→ 下一個 Sprint 再開案',
  ],
  statsTitle: '這個 Sprint',
  steps: [
    {
      title: '一個 Sprint：兩週跑一圈',
      kind: 'concept',
      text: ['Scrum 把工作切成一段一段，每段叫一個 **Sprint**，我們一個 Sprint 是**兩週**。', '每個 Sprint 都跑同樣的一圈：**開案 → 每天站會 → Review → 回顧**，然後下一個 Sprint 再開案。'],
      scene: { kind: 'cycle', hot: 'plan', tags: { plan: '從這裡開始' } },
      hl: [1, 6],
      stats: [['一個 Sprint', '兩週'], ['固定的會', '4 種']],
    },
    {
      title: 'Backlog：還沒排的單都在這',
      kind: 'concept',
      text: ['所有想做、還沒排進 Sprint 的工單都放在 **Backlog**，像一張待辦清單。', '方塊上的數字是**點數**：我們的單 1 點約 1 小時、1 天約 6 點，估的是要花多少力氣。'],
      scene: { zones: BOARD, blocks: board({}), tags: [tag('t4', '8 點＝大約一天多')] },
      stats: [['Backlog', '6 張'], ['Sprint 裡', '0 張']],
    },
    {
      title: '開案：挑這兩週要做的單',
      kind: 'step',
      text: ['開案時大家一起從 Backlog **由上往下挑**，排進這個 Sprint 的 To Do。', '挑到大家兩週做得完就停，**不是越多越好**：塞太滿做不完，Review 時就只剩一堆半成品。'],
      scene: { zones: BOARD, blocks: board(PICKED), tags: [tag('t5', '這次先不排', { tone: 'plain' })] },
      hl: [2],
      stats: [['排進來', '4 張'], ['點數', 18]],
    },
    {
      title: '開案：估點、訂一個目標',
      kind: 'step',
      text: ['每張單**估好點數**，太大的（例如一張超過一天）先拆小，比較好追進度。', '最後用一句話講這兩週要達成什麼，例如「登入流程能在測試站走完」，就是 **Sprint 目標**。中途要取捨時照它決定。'],
      scene: { zones: BOARD, blocks: board(PICKED), tags: [tag('t4', '8 點：拆得更小嗎？')] },
      hl: [2],
      stats: [['排進來', '4 張'], ['點數', 18]],
    },
    {
      title: '站會：每天早上 5–10 分鐘',
      kind: 'step',
      text: ['每天早上大家站著快速對一次，常見做法是每人講三件事：**昨天做了什麼、今天要做什麼、有沒有卡住**，一人一兩句就好。', '開始做的單順手拖到 In Progress，大家看同一張看板就知道進度。'],
      scene: { zones: BOARD, blocks: board({ ...PICKED, t1: 'doing', t2: 'doing' }), tags: [tag('t1', '昨天開始做', { tone: 'plain' })] },
      hl: [3],
      stats: [['第幾天', '第 2 天'], ['做完', '0 點']],
    },
    {
      title: '卡住就在站會講出來',
      kind: 'tip',
      text: ['站會最重要的是**講卡點**：等別人的 API、需求不清楚、環境壞了……早講早有人幫。', '站會不是逐一報告會，細節**會後找相關的人另外談**，才能守住 10 分鐘。'],
      scene: { zones: BOARD, blocks: board({ ...PICKED, t1: 'rev', t2: 'doing', t3: 'doing' }, { t3: 'dark' }), tags: [tag('t3', '卡住：等 API')] },
      hl: [3],
      stats: [['第幾天', '第 4 天'], ['卡住', '1 張']],
    },
    {
      title: '每天看板往下一格走',
      kind: 'concept',
      text: ['單一路從 To Do → In Progress → **In Review**（做好了，等 Review 會議確認）→ Done。', '站會時看一眼：哪張停在同一格好幾天，就是要幫忙的地方。'],
      scene: { zones: BOARD, blocks: board({ ...PICKED, t1: 'rev', t2: 'rev', t3: 'doing' }), tags: [tag('t2', '做好了，等確認', { tone: 'plain' })] },
      hl: [3],
      stats: [['第幾天', '第 8 天'], ['等確認', '2 張']],
    },
    {
      title: 'Review 會議：展示做完的',
      kind: 'step',
      text: ['Sprint 尾聲開 **Review**：In Review 的單**實際開給大家看**，不是只念工單標題；確認沒問題，負責人再拖到 **Done**。', '大家看完的意見（要改的、新想到的）開成新單放進 Backlog，下次開案再挑。'],
      scene: { zones: BOARD, blocks: board({ ...PICKED, t1: 'done', t2: 'done', t3: 'done', t4: 'doing' }, { t4: 'ghost' }), tags: [tag('t2', '確認後拖到 Done'), tag('t4', '沒做完', { tone: 'plain' })] },
      hl: [4],
      stats: [['做完', '3 張・10 點'], ['沒做完', '1 張']],
    },
    {
      title: '沒做完的單怎麼辦',
      kind: 'tip',
      text: ['**不延長 Sprint 硬做完**。沒做完的移回 Backlog 或下一個 Sprint，下次開案重新排。', '「做一半」不算 Done，點數也不算進這次。常常做不完，就是開案排太滿，回顧時拿出來談。'],
      scene: { zones: BOARD, blocks: board({ ...PICKED, t1: 'done', t2: 'done', t3: 'done', t4: 'bl' }, { t4: 'accent' }), tags: [tag('t4', '回 Backlog，下次再排')] },
      hl: [4],
      stats: [['做完', '10 點'], ['排了', '18 點']],
    },
    {
      title: '回顧會議：檢討做法，不檢討人',
      kind: 'step',
      text: ['**Retro** 回頭看這兩週「怎麼做事」：哪些**做得好**要保留、哪些**卡住**、下次**想試什麼**。', '重點是改流程不是追究誰，每次挑一兩件真的會去做的改進就好。'],
      scene: {
        blocks: [meet('retro', 0, 4, '回顧', 'Retrospective', 'accent'), blk('keep', 2, 2, { small: true, label: '好', name: '做得好的', tone: 'plain', from: 'retro' }), blk('prob', 3.5, 0.5, { small: true, label: '卡', name: '卡住的', tone: 'dark', from: 'retro' }), blk('try', 5, -1, { small: true, label: '試', name: '下次試試', tone: 'accent', from: 'retro' })],
        links: chain(['retro', 'keep', 'prob', 'try']), // 同一排往右：先講好的、再講卡住的、最後訂要試的
        tags: [tag('prob', '開案排太滿', { tone: 'plain' }), tag('try', '只排 80% 的量')],
      },
      hl: [5],
      stats: [['要改的事', '1 件'], ['負責追的人', '要講好']],
    },
    {
      title: '改進帶進下一次開案',
      kind: 'step',
      text: ['Retro 定下的改進，**下一次開案就照著做**，例如這次只排八成的量。', '一圈接一圈，每兩週修正一點，團隊就越跑越順。這就是 Scrum 想要的：**短週期、看結果、持續調整**。'],
      scene: { kind: 'cycle', hot: 'plan', tags: { retro: '只排 80% 的量' }, carry: '試' },
      hl: [5, 6],
      stats: [['下一個 Sprint', '再開案'], ['帶進來的改進', '1 件']],
    },
    {
      title: '在 IINI City 上對應哪裡',
      kind: 'tip',
      text: ['開案在 **Backlog** 頁把單拖進 Sprint、估點，管理員按「開始 Sprint」選兩週期間；站會看 **看板**拖卡片。', 'Sprint 結束時管理員按「結束 Sprint」，沒做完的選擇移回 Backlog 或下一個 Sprint；導覽列的 **Sprint 紀錄**可以回頭查每個月做了哪些單。'],
      scene: { kind: 'cycle', tags: { plan: 'Backlog 頁', daily: '看板', review: 'Sprint 紀錄' } },
      hl: [2, 3, 4],
      stats: [['開始／結束 Sprint', '管理員'], ['拖卡片、估點', '成員（檢視者唯讀）']],
    },
  ],
};

// 分享 13 多團隊 Scrum（使用者 2026-12-02：從 12 拆出來，怕一課太多團隊吸收不了）
const scrumTeams: Lesson = {
  id: 'scrum-teams',
  no: 13,
  side: '全員',
  title: '多團隊 Scrum：共用 Sprint、會議各自開、偶爾聯合回顧',
  summary: '團隊不只一個時怎麼一起跑 Sprint（先看完 12 Scrum）',
  codeTitle: '多個團隊（例如維運、AI）',
  code: [
    '同一個 Sprint  一起開始、一起結束',
    '各隊自己開    站會、Review、Retro',
    '維運          少排一點，留給插單',
    '聯合回顧      偶爾開，只談跨隊的事',
    '對照 LeSS     不是 LeSS，見第 14 課',
  ],
  statsTitle: '這個 Sprint',
  steps: [
    {
      title: '多個團隊：共用同一個 Sprint',
      kind: 'concept',
      text: ['團隊變多（例如**維運**一隊、**AI** 一隊）時，不用各開一個 Sprint：大家放在**同一個 Sprint**，同一天開始、同一天結束。', '節奏一樣，跨隊要對時間、要一起回顧都好排；各隊的單在看板上還是分得開。'],
      scene: teamScene([tag('sprint', '同一天開始、結束')]),
      hl: [1],
      stats: [['Sprint', '1 個'], ['團隊', '2 隊']],
    },
    {
      title: '站會、Review、回顧：各隊自己開',
      kind: 'step',
      text: ['Sprint 共用，**會議各隊自己開**：站會、Review、Retro 只講自己隊的單，人少、10 分鐘守得住。', '看板用「**負責人**」篩選勾自己隊的人，就只看到自家的單；Backlog 還能用**標籤**（例如 `維運`、`AI`）篩。'],
      scene: teamScene([tag('o2', '維運自己的站會'), tag('a3', 'AI 自己的站會')]),
      hl: [2],
      stats: [['站會', '各隊各一場'], ['看板篩選', '負責人']],
    },
    {
      title: '維運：留一點空間給插單',
      kind: 'tip',
      text: ['維運常有**臨時事件**（主機掛了、緊急上線），開案時先**少排一些**（例如只排八成），留空間給插單。', '插單一樣**開單、排進這個 Sprint**，Retro 時才看得出插單吃掉多少時間。'],
      scene: teamScene([tag('o3', '臨時插單')], [blk('o3', 2, 0, { small: true, label: '2', name: 'IINI-33', tone: 'dark' })]),
      hl: [3],
      stats: [['維運開案只排', '約 80%'], ['插單', '1 張']],
    },
    {
      title: '聯合回顧：偶爾一起開',
      kind: 'step',
      text: ['各隊先開自己的 Retro；**偶爾**（例如每 2–3 個 Sprint，或出了跨隊的事故）再開一場**聯合回顧**，只談兩隊之間的事：交接、互相等待、環境與部署。', '結論寫成「**誰、做什麼、哪個 Sprint 前完成**」，下一次開案照著排。'],
      scene: {
        blocks: [
          meet('retro-ops', 0, 0, '回顧', '維運 Retro'),
          meet('retro-ai', 0, 2.4, '回顧', 'AI Retro'),
          meet('joint', 2.8, 1.2, '聯合', '聯合回顧', 'accent'),
          blk('act', 4.8, 1.2, { small: true, label: '誰', name: '誰、做什麼、何時', tone: 'plain', from: 'joint' }),
        ],
        links: [lnk('retro-ops', 'joint', { flow: true }), lnk('retro-ai', 'joint', { flow: true }), lnk('joint', 'act')],
        tags: [tag('joint', '只談跨隊的事'), tag('act', '下次開案照排', { tone: 'plain' })],
      },
      hl: [4],
      stats: [['聯合回顧', '每 2–3 個 Sprint'], ['談什麼', '跨隊的事']],
    },
    {
      title: '跟 LeSS 差在哪',
      kind: 'tip',
      text: ['下一課的 **LeSS**（大規模 Scrum）也是多隊**共用一個 Sprint**、站會各隊自己開；但它的前提是**一個產品、一位 PO、一份 Backlog**，每隊都能把功能從頭做到尾。', '所以 LeSS 的 **Review 全產品只開一場**，各隊回顧完還有一場**整體回顧**。我們兩隊做的是不同的事，嚴格說**不算 LeSS**；哪天變成一起做同一個產品，再往 LeSS 靠。'],
      scene: teamScene([tag('sprint', '這點跟 LeSS 一樣')]),
      hl: [5],
      stats: [['一樣', '共用 Sprint、站會'], ['不一樣', 'PO、Backlog、Review、回顧']],
    },
  ],
};

// 分享 14 LeSS（使用者 2026-12-02 要）：內容照 less.works 官方 LeSS Rules（2024-11 版）與 framework 總覽頁，
// 官方沒寫的（例如整體回顧是不是每次都開）不寫。場景：PO → 一份 Backlog → A／B／C 三隊 → 一個整合好的產品
const LESS_TEAMS = ['ta', 'tb', 'tc'] as const;
const lessTeams = () => LESS_TEAMS.map((id, i) => blk(id, 2.6, -0.2 + i * 1.4, { label: 'ABC'[i], name: `${'ABC'[i]} 隊`, tone: 'accent' }));
const LESS_PO = meet('po', -2, 1.2, 'PO', '一位 PO', 'dark');
const LESS_PB = meet('pb', 0, 1.2, '單', '一份 Backlog');
const LESS_PROD = meet('prod', 5.2, 1.2, '產品', '整合好的產品', 'hatch');
const fan = (from: string, more: Partial<Link> = {}) => LESS_TEAMS.map((t) => lnk(from, t, more));
const intoProduct = () => LESS_TEAMS.map((t) => lnk(t, 'prod', { flow: true }));

const largeScale: Lesson = {
  id: 'less',
  no: 14,
  side: '全員',
  title: 'LeSS：大規模 Scrum，多隊一起做同一個產品',
  summary: '2–8 隊共用一位 PO、一份 Backlog、一個 Sprint 怎麼跑（先看完 12、13）',
  codeTitle: 'LeSS（照 less.works 官方規則）',
  code: [
    '# LeSS = 2–8 隊做同一個產品',
    '1 位 PO、1 份 Backlog、1 個完成定義',
    '1 個 Sprint → 1 個整合好的產品',
    'Planning 一  全部團隊一起挑單',
    'Planning 二  各隊自己拆怎麼做',
    '站會        各隊自己開，跨隊直接談',
    'Refinement  最好多隊一起',
    'Review      全產品一場',
    'Retro       各隊 ＋ 整體回顧',
    '團隊        功能團隊；SM 1 位帶 1–3 隊',
  ],
  statsTitle: '這個產品',
  steps: [
    {
      title: 'LeSS：多隊做同一個產品',
      kind: 'concept',
      text: ['**LeSS**（Large-Scale Scrum，大規模 Scrum）是讓 **2–8 隊**一起做**同一個產品**的 Scrum；超過 8 隊另有 LeSS Huge。', '它是把**一隊的 Scrum 放大到多隊**，大部分做法照舊，多隊要對齊的地方另外講清楚。'],
      scene: { blocks: [...lessTeams(), LESS_PROD], links: intoProduct(), tags: [tag('prod', '同一個產品')] },
      hl: [1],
      stats: [['LeSS', '2–8 隊'], ['8 隊以上', 'LeSS Huge']],
    },
    {
      title: '一位 PO、一份 Backlog',
      kind: 'concept',
      text: ['整個產品只有**一位 Product Owner**（PO，決定先做什麼的人）和**一份 Product Backlog**，不是每隊各有一份。', '「做到怎樣才算完成」（Definition of Done）也是**全產品共用一份**，各隊可以自己再加嚴。'],
      scene: { blocks: [LESS_PO, LESS_PB, ...lessTeams()], links: [lnk('po', 'pb'), ...fan('pb')], tags: [tag('po', '只有一位'), tag('pb', '只有一份', { tone: 'plain' })] },
      hl: [2],
      stats: [['PO', '1 位'], ['Backlog', '1 份'], ['完成的定義', '全產品共用']],
    },
    {
      title: '一個 Sprint，整合成一個產品',
      kind: 'concept',
      text: ['所有團隊在**同一個 Sprint** 裡，同一天開始、同一天結束，不是每隊各跑各的。', '每個 Sprint 結束都要產出**一個整合好的完整產品**，不是三隊各交一塊、之後再拼。'],
      scene: { blocks: [LESS_PO, LESS_PB, ...lessTeams(), LESS_PROD], links: [lnk('po', 'pb'), ...fan('pb'), ...intoProduct()], tags: [tag('prod', '每個 Sprint 整合一次')] },
      hl: [3],
      stats: [['Sprint', '1 個'], ['產出', '1 個完整產品']],
    },
    {
      title: 'Sprint Planning 一：大家一起挑單',
      kind: 'step',
      text: ['開案的第一段**所有團隊和 PO 一起開**：暫定每隊要做哪幾張單，順便找出可以合作的地方、把最後的問題問清楚。', '哪隊拿哪張，由團隊自己協調決定。'],
      scene: { blocks: [LESS_PO, LESS_PB, ...lessTeams()], links: [lnk('po', 'pb'), ...fan('pb', { flow: true })], tags: [tag('pb', '暫定哪隊做哪張')] },
      hl: [4],
      stats: [['參加', 'PO＋各隊'], ['決定', '哪隊做哪張']],
    },
    {
      title: 'Sprint Planning 二：各隊自己拆',
      kind: 'step',
      text: ['第二段**通常各隊分開開**：討論選到的單要**怎麼做**、怎麼設計，排出自己的 Sprint 待辦。', '兩隊的單關係很近時，可以在同一個空間一起開第二段。'],
      scene: { blocks: lessTeams(), links: [lnk('ta', 'tb', { dashed: true })], tags: [tag('tc', '自己決定怎麼做'), tag('ta', '關係近的可一起', { tone: 'plain' })] },
      hl: [5],
      stats: [['參加', '各隊自己'], ['決定', '怎麼做']],
    },
    {
      title: '站會各隊開，跨隊直接談',
      kind: 'step',
      text: ['**每隊有自己的站會**；別隊的人可以來旁聽，資訊比較流通。', '跨隊怎麼協調**由團隊自己決定**，優先用非正式的方法：**直接找人談**、在程式碼裡溝通、需要時開跨隊會議或派人到別隊待一陣子。'],
      scene: { blocks: lessTeams(), links: [lnk('ta', 'tb', { flow: true }), lnk('tb', 'tc', { flow: true })], tags: [tag('tb', '有問題直接找人談')] },
      hl: [6],
      stats: [['站會', '每隊一場'], ['跨隊協調', '團隊自己決定']],
    },
    {
      title: 'Refinement：最好多隊一起',
      kind: 'step',
      text: ['**Backlog Refinement** 是在開案前把單講清楚、拆小、估點。', 'LeSS 建議**多隊一起做**，大家對同一張單有一樣的理解，開案時才好決定哪隊接；也可以加開一場簡短的全產品 Refinement，先看哪些單可能由哪隊做。'],
      scene: { blocks: [LESS_PB, ...lessTeams()], links: LESS_TEAMS.map((t) => lnk(t, 'pb', { flow: true })), tags: [tag('pb', '一起把單講清楚')] },
      hl: [7],
      stats: [['做什麼', '講清楚、拆小、估點'], ['建議', '多隊一起']],
    },
    {
      title: 'Sprint Review：全產品一場',
      kind: 'step',
      text: ['**整個產品只開一場 Review**，PO、各隊與相關的使用者、利害關係人都來。', '官方建議用「**市集**」的方式：大房間分幾區，各隊顧一區展示，大家走來走去看、直接給意見。'],
      scene: { blocks: [...lessTeams(), LESS_PROD, meet('users', 7.4, 1.2, '人', '使用者與利害關係人', 'plain')], links: [...intoProduct(), lnk('users', 'prod', { dashed: true })], tags: [tag('prod', '一場，全產品'), tag('users', '來看、給意見', { tone: 'plain' })] },
      hl: [8],
      stats: [['Review', '全產品 1 場'], ['形式', '像市集']],
    },
    {
      title: '回顧：各隊回顧＋整體回顧',
      kind: 'step',
      text: ['**每隊先開自己的回顧**；之後再開一場**整體回顧**（Overall Retrospective），談跨隊與整個開發系統的問題，訂出要試的改進。', '參加的是 PO、Scrum Master、各隊輪流派的代表，有主管的話主管也來；時間上限是 Sprint 每一週 45 分鐘（兩週的 Sprint 最多 90 分鐘）。'],
      scene: {
        blocks: [...LESS_TEAMS.map((t, i) => meet(`r${t}`, 0, -0.2 + i * 1.4, '回顧', `${'ABC'[i]} 隊回顧`)), meet('overall', 2.8, 1.2, '整體', '整體回顧', 'accent')],
        links: LESS_TEAMS.map((t) => lnk(`r${t}`, 'overall', { flow: true })),
        tags: [tag('overall', 'PO、SM、各隊代表')],
      },
      hl: [9],
      stats: [['各隊回顧', '每隊 1 場'], ['整體回顧上限', '每週 45 分']],
    },
    {
      title: '團隊與角色',
      kind: 'tip',
      text: ['LeSS 的每一隊都是**面向客戶的功能團隊**：自己管理、跨職能、坐在一起、長期不拆，**不設只有單一專長的團隊**（例如只做 DB 的隊）。', '**Scrum Master 是全職角色**，一位帶 1–3 隊，關注的是整個組織怎麼運作；主管不是必要的，有的話重心會改成改善**整個產品開發系統**。'],
      scene: { blocks: [...lessTeams(), LESS_PROD], links: intoProduct(), tags: [tag('ta', '功能團隊：從頭做到尾')] },
      hl: [10],
      stats: [['Scrum Master', '1 位帶 1–3 隊'], ['團隊', '跨職能、長期']],
    },
  ],
};

// ---------------------------------------------------------------- 分享 04 Docker
// 內容照工單 IINI-1187，另加使用者 2026-12-10 要的「部署後查 log、進 container」。
// 使用者 2026-12-10：對象有工程師也有非工程師，先淺顯易懂、照第一課降難度、白話直接講（否決過整課套廚房比喻），動畫照需要換（ps／logs／exec 用終端機畫面）；
// 看懂 Dockerfile 算進階，這課不講——工單裡講 Dockerfile 的驗收條件（兩段式建置、ARG 傳 token 與 secret、註解 8888 對 62003、compose depends_on）
// 使用者選「進階先不做」，記在設計文件 S246。
// 範例取自 employee-health-smart-manager 的 web-admin；終端機輸出都是 2026-12-10 本機 docker 28.4 實跑（ps 欄位節錄），主機路徑、ECR 位址不寫。

const image = (more: Partial<Block> = {}) => blk('img', 3, 0, { label: 'IMG', tone: 'hatch', name: 'image', ...more });
const box = (id: string, x: number, y: number, more: Partial<Block> = {}) => blk(id, x, y, { label: '容器', tone: 'accent', name: 'container', ...more });
const host = () => browser({ x: 9, name: 'localhost:8080' });
const vol = () => blk('vol', 6, 3, { label: 'VOL', tone: 'plain', name: '設定檔、log（在主機上）' });
/** 終端機場景：`$ ` 開頭的是指令、`/ # ` 開頭的是 container 裡的指令，其他是輸出；hl 第幾行（從 0 算）要看。 */
const term = (title: string, lines: string[], hl: number[] = []): TermScene => ({
  kind: 'term', title,
  lines: lines.map((t, i) => (t.startsWith('$ ') ? { t: t.slice(2), cmd: true } : t.startsWith('/ # ') ? { t: t.slice(4), cmd: true, prompt: '/ #' } : { t, hl: hl.includes(i) })),
});

const docker: Lesson = {
  id: 'docker',
  no: 4,
  side: '後端+前端',
  title: '應用程式容器：Docker 基礎、建置 image 與容器部署',
  summary: '容器是什麼、怎麼把服務跑起來，部署後會看狀態、查 log、進容器裡看',
  codeTitle: '常用指令',
  practice: DOCKER_PRACTICE,
  code: [
    '# 在 web-admin 資料夾裡',
    '$ docker build -t web-admin:lab .',
    '$ docker run -d --name web -p 8080:80 web-admin:lab',
    '',
    '# 主機部署：從倉庫拿做好的 image',
    '$ docker pull <倉庫位址>/web-admin:dev',
    '',
    '# 看狀態',
    '$ docker ps',
    '$ docker ps -a',
    '',
    '# 停掉、刪掉',
    '$ docker stop web',
    '$ docker rm web',
    '',
    '# 查 log',
    '$ docker logs web',
    '$ docker logs --tail 50 web',
    '$ docker logs -f web',
    '$ docker compose logs api        # 用 docker compose 開的',
    '',
    '# 進 container 裡看',
    '$ docker exec -it web sh',
    '/ # ls /usr/share/nginx/html',
    '/ # exit',
  ],
  statsTitle: '這一段',
  steps: [
    {
      title: '為什麼要用容器',
      kind: 'concept',
      text: ['常聽到「**我電腦可以跑，主機上就不行**」：兩台電腦裝的軟體、版本、時區不一樣。', '**容器**（container）把程式和它需要的環境 **包在一起**，搬到哪台主機，打開都是同一個樣子。'],
      scene: { blocks: [box('c1', 0, 0, { name: '在你的電腦' }), box('c2', 5, 0, { name: '在主機上', from: 'c1' })], links: [lnk('c1', 'c2', { flow: true })], tags: [tag('c1', '程式＋環境包在一起'), tag('c2', '一模一樣', { tone: 'plain' })] },
      stats: [['包在一起', '程式＋環境'], ['好處', '到哪都一樣']],
    },
    {
      title: 'image 和 container',
      kind: 'concept',
      text: ['**image** 是打包好的檔案：程式加上它需要的一切，做好就不會再變。', '**container** 是用 image **跑起來的程式**。同一個 image 可以同時跑好幾個 container，彼此互不影響；container 刪掉了，image 還在。'],
      scene: { blocks: [image(), box('c1', 6, -1.3, { from: 'img' }), box('c2', 6, 1.3, { name: '同一個 image 再跑一個', from: 'img' })], links: [lnk('img', 'c1', { flow: true }), lnk('img', 'c2', { flow: true })], tags: [tag('img', '做好就不變')] },
      stats: [['image', '打包好的檔案'], ['container', '跑起來的程式']],
    },
    {
      title: 'docker build 和 docker run',
      kind: 'step',
      text: ['`docker build` 把專案 **做成 image**。怎麼做寫在專案裡的 `Dockerfile`，這一課先不用看懂。`-t web-admin:lab` 是幫 image 取名字，冒號後面是版本。', '`docker run` 用 image **跑起一個 container**。'],
      scene: { blocks: [blk('prj', 0, 0, { label: '專案', tone: 'plain', name: 'web-admin 資料夾' }), image({ from: 'prj' }), box('c1', 6, 0, { from: 'img' })], links: chain(['prj', 'img', 'c1'], { flow: true }), tags: [tag('prj', 'docker build'), tag('c1', 'docker run')] },
      hl: [2, 3],
      stats: [['docker build', '專案 → image'], ['docker run', 'image → container']],
    },
    {
      title: '映像檔倉庫：registry',
      kind: 'concept',
      text: ['image 做好放在 **映像檔倉庫**（registry，我們用 AWS 的 ECR）：做的人 `docker push` 放上去，主機 `docker pull` 拿下來跑。', '所以部署時，**主機不自己做 image**，只拿倉庫裡做好的版本來跑。'],
      scene: { blocks: [image({ name: 'image（做好的）' }), blk('reg', 3, -3, { label: 'ECR', tone: 'dark', name: '映像檔倉庫', from: 'img' }), box('c1', 6, 0, { name: '主機上的 container', from: 'reg' })], links: [lnk('img', 'reg', { flow: true }), lnk('reg', 'c1', { flow: true })], tags: [tag('img', 'docker push', { up: 1.4 }), tag('c1', 'docker pull')] },
      hl: [5, 6],
      stats: [['放上去', 'docker push'], ['拿下來', 'docker pull']],
    },
    {
      title: '連進 container：-p 8080:80',
      kind: 'concept',
      text: ['container 有自己的網路，外面直接連不進去。`-p 8080:80` 是 **把主機的 8080 接到 container 的 80**：左邊是主機、右邊是 container。', '所以瀏覽器打 `localhost:8080`。8080 被別的程式佔了，就換左邊的數字。'],
      scene: { blocks: [image(), box('c1', 6, 0, { name: 'container :80' }), host()], links: [lnk('img', 'c1'), lnk('br', 'c1', { flow: true })], tags: [tag('br', '主機 :8080'), tag('c1', '→ container :80')] },
      hl: [3],
      stats: [['左邊', '主機'], ['右邊', 'container']],
    },
    {
      title: '要留下來的放 volume',
      kind: 'concept',
      text: ['container 裡寫的檔案，**container 刪掉就跟著不見**。要留下來的（設定檔、log、資料庫的資料）放在主機上，再用 **volume** 接進 container。', '主機上的 admin-api 就是把設定檔和 log 資料夾接進去，換新版本也不會丟。'],
      scene: { blocks: [image(), box('c1', 6, 0), vol()], links: [lnk('img', 'c1'), lnk('vol', 'c1', { dashed: true })], tags: [tag('vol', '接進 container')] },
      stats: [['container 裡寫的', '刪掉就沒了'], ['volume', '留在主機']],
    },
    {
      title: '實作：把 web-admin 跑起來',
      kind: 'step',
      text: ['在 web-admin 資料夾打 `docker build -t web-admin:lab .`（第一次要下載套件，會等比較久），再打 `docker run -d --name web -p 8080:80 web-admin:lab`。`-d` 是在背景跑、`--name` 取個好記的名字。', '瀏覽器開 `http://localhost:8080` 會看到 **會員登入** 頁。底下寫「無法載入醫院列表」是正常的：只開了網頁，後端沒開。'],
      scene: { blocks: [blk('prj', 0, 0, { label: '專案', tone: 'plain', name: 'web-admin 資料夾' }), image({ from: 'prj', name: 'web-admin:lab' }), box('c1', 6, 0, { name: 'web', from: 'img' }), host()], links: [lnk('prj', 'img'), lnk('img', 'c1'), lnk('br', 'c1', { flow: true })], tags: [tag('br', '會員登入頁')] },
      hl: [1, 2, 3],
      stats: [['網址', 'localhost:8080'], ['看到', '會員登入']],
    },
    {
      title: '看有哪些 container 在跑',
      kind: 'step',
      text: ['`docker ps` 列出 **正在跑** 的 container。STATUS 寫 `Up` 是在跑；PORTS 是怎麼接的（`8080->80`：主機 8080 接到 container 的 80）；NAMES 是名字。', '加 `-a` 連 **停掉的** 也列出來：STATUS 會寫 `Exited`。網頁打不開時，先看它是不是停了。'],
      scene: term('docker ps（欄位節錄）', [
        '$ docker ps',
        'CONTAINER ID   IMAGE           STATUS         PORTS                  NAMES',
        '5d2a1118ceaf   web-admin:lab   Up 5 minutes   0.0.0.0:8080->80/tcp   web',
      ], [2]),
      hl: [9, 10],
      stats: [['docker ps', '在跑的'], ['docker ps -a', '連停掉的']],
    },
    {
      title: '停掉、刪掉',
      kind: 'step',
      text: ['`docker stop web` 把 container 停下來，`docker rm web` 把它刪掉，兩個都會印出名字表示成功。', '刪掉的是 container，**image 還在**，隨時可以再 `docker run` 一個。名字被佔用（`Conflict. The container name "/web" is already in use`）時，就是同名的還沒刪。'],
      scene: term('停掉、刪掉（實測）', [
        '$ docker stop web',
        'web',
        '$ docker rm web',
        'web',
        '$ docker ps -a',
        'CONTAINER ID   IMAGE   STATUS   PORTS   NAMES',
      ]),
      hl: [13, 14],
      stats: [['stop', '停下來'], ['rm', '刪掉（image 還在）']],
    },
    {
      title: '部署後：查 log',
      kind: 'step',
      text: ['程式印出來的訊息都收在 container 的 **log** 裡，出問題先看這裡。`docker logs web` 全部印出來；`--tail 50` 只看最後 50 行；`-f` 一直跟著看新的，按 Ctrl+C 離開。', '主機上用 docker compose 開的服務，改打 `docker compose logs api`（`api` 是服務的名字）。'],
      scene: term('docker logs（實測）', [
        '$ docker logs --tail 2 web',
        '172.17.0.1 - - [10/Dec/2026:07:04:06 +0000] "GET / HTTP/1.1" 200 447 "-" "curl/8.5.0" "-"',
        '172.17.0.1 - - [10/Dec/2026:07:04:06 +0000] "GET /login HTTP/1.1" 200 447 "-" "curl/8.5.0" "-"',
      ], [1, 2]),
      hl: [17, 18, 19, 20],
      stats: [['--tail 50', '只看最後 50 行'], ['-f', '一直跟著看']],
    },
    {
      title: '從 log 找原因',
      kind: 'tip',
      text: ['錯誤訊息常常很長，先看 **最後一句原因**。例如 admin-api 登入失敗時，log 最後寫 `connection refused`（連不上），後面的 `:5432` 是資料庫的埠：意思就是 **API 連不上資料庫**。', '用 `grep` 只挑出有某個字的行，長 log 也找得到。'],
      scene: term('從 log 找原因（實測）', [
        '$ docker logs api | grep refused',
        '3. dial tcp 172.23.0.3:5432: connect: connection refused',
      ], [1]),
      stats: [['connection refused', '連不上'], [':5432', '資料庫']],
    },
    {
      title: '部署後：進 container 裡看',
      kind: 'step',
      text: ['`docker exec -it web sh` 在跑著的 container 裡 **開一個指令視窗**，可以看檔案放對了沒、設定對不對。這些 container 裡沒有 `bash`，打了會說找不到，用 `sh`。', '看完打 `exit` 離開，container 照樣在跑。'],
      scene: term('docker exec（實測）', [
        '$ docker exec -it web bash',
        'OCI runtime exec failed: exec failed: unable to start container process: exec: "bash": executable file not found in $PATH: unknown',
        '$ docker exec -it web sh',
        '/ # ls /usr/share/nginx/html',
        '50x.html     assets       favicon.ico  index.html',
        '/ # exit',
      ], [1]),
      hl: [23, 24, 25],
      stats: [['進去', 'exec -it … sh'], ['離開', 'exit（不會停）']],
    },
    {
      title: '在裡面改的，重建就不見',
      kind: 'tip',
      text: ['進 container 改設定檔，當下有用，但 **container 一重建就變回原樣**：新版本部署、重開都會重建。', '要改設定，請改 **主機上用 volume 接進去的那份**；要改程式，就重新做 image、重新部署。'],
      scene: { blocks: [image(), box('c1', 6, 0, { name: '重建後的 container' }), vol()], links: [lnk('img', 'c1', { flow: true }), lnk('vol', 'c1', { dashed: true })], tags: [tag('c1', '裡面改的不見了'), tag('vol', '改這裡才會留下', { tone: 'plain' })] },
      stats: [['container 裡改', '重建就沒了'], ['主機上的設定', '會留下']],
    },
  ],
};

// ---------------------------------------------------------------- 分享 06 CI/CD
// 內容照工單 IINI-1189 的基礎部分。使用者 2026-12-10 選「基礎：看懂 pipeline 畫面」：對象有非工程師，白話講 push 後發生什麼、
// pipeline／階段／job 在畫面上長怎樣、紅了點進去看 log、哪個分支跑什麼、金鑰不寫進程式碼；不逐行讀 .gitlab-ci.yml（YAML 寫法留給進階）。
// pipeline 照 employee-health-smart-manager 兩份 .gitlab-ci.yml（admin-api c22067cc、web-admin 4b81aa9）；log 實跑過程見 practiceCi.ts。

const ciTerm = (title: string, lines: string[], hl: number[] = []): TermScene => ({
  kind: 'term', title,
  lines: lines.map((t, i) => (t.startsWith('$ ') ? { t: t.slice(2), cmd: true } : { t, hl: hl.includes(i) })),
});
type St = PipeJob['state'];
/** admin-api 的 pipeline；develop＝多 build、deploy 兩欄。 */
const apiPipe = (ref: string, lint: St, test: St, more: { develop?: boolean; hl?: string; note?: string } = {}): PipeScene => {
  const j = (id: string, state: St): PipeJob => ({ id, name: id, state, hl: more.hl === id });
  return {
    kind: 'pipe', ref, note: more.note,
    stages: [
      { name: 'lint', jobs: [j('lint', lint)] },
      { name: 'test', jobs: [j('test', test)] },
      ...(more.develop ? [{ name: 'build', jobs: [j('build-job', 'passed')] }, { name: 'deploy', jobs: [j('trigger_deploy', 'manual')] }] : []),
    ],
  };
};
const MY = 'feature/IINI-1234-login';
const cmp = (rows: [string, string, string][], hlCol?: string): TableScene => ({
  kind: 'table', name: '兩份 pipeline 對照', plain: true, hlCol,
  columns: [{ key: 'k', label: '' }, { key: 'api', label: 'admin-api（後端）' }, { key: 'web', label: 'web-admin（前端）' }],
  rows: rows.map(([k, api, web]) => ({ id: k, cells: { k, api, web } })),
});

const cicd: Lesson = {
  id: 'cicd',
  no: 6,
  side: '後端+前端',
  title: 'CI/CD：GitLab CI 設定、build/test 流程與自動部署',
  summary: 'push 之後 GitLab 自動做了什麼；看懂 pipeline 畫面，紅了會自己點進去看 log 找原因',
  codeTitle: '',
  code: [],
  statsTitle: '這一段',
  practice: CI_PRACTICE,
  steps: [
    {
      title: 'CI/CD 是什麼',
      kind: 'concept',
      text: ['**CI**（持續整合）：每次把程式碼 push 到 GitLab，就 **自動** 檢查寫法、跑測試，有問題馬上知道，不用等到上線才發現。', '**CD**（持續部署）：檢查通過後，自動做成 image、放到倉庫，再部署到主機。這一整串自動做的事叫 **pipeline**。'],
      scene: {
        blocks: [
          blk('me', 0, 0, { label: '你', tone: 'plain', name: 'git push' }),
          blk('gl', 3, 0, { label: 'GL', tone: 'dark', name: 'GitLab', from: 'me' }),
          blk('chk', 6, -1.3, { label: '檢查', tone: 'hatch', name: 'lint、test', from: 'gl' }),
          blk('img', 6, 1.3, { label: 'IMG', tone: 'hatch', name: '做 image 放倉庫', from: 'gl' }),
          blk('srv', 9, 1.3, { label: '主機', tone: 'accent', name: '部署', from: 'img' }),
        ],
        links: [lnk('me', 'gl', { flow: true }), lnk('gl', 'chk', { flow: true }), lnk('gl', 'img', { flow: true }), lnk('img', 'srv', { flow: true })],
        tags: [tag('chk', 'CI'), tag('srv', 'CD')],
      },
      stats: [['CI', '自動檢查、測試'], ['CD', '自動做 image、部署']],
    },
    {
      title: '一次 push，一條 pipeline',
      kind: 'concept',
      text: ['push 之後，GitLab 專案左邊選單的 **Pipelines** 會多一條。一條 pipeline 分好幾個 **階段**（stage，畫面上的一欄），每一欄有一個或幾個 **工作**（job，一格）。', '綠色打勾是通過。後端在自己的分支 push，只跑 **lint** 和 **test** 兩格。'],
      scene: apiPipe(MY, 'passed', 'passed', { note: '自己的分支' }),
      stats: [['一欄', '階段 stage'], ['一格', '工作 job']],
    },
    {
      title: '一欄跑完才換下一欄',
      kind: 'concept',
      text: ['前一欄 **全部通過**，下一欄才開始。圖上 lint 已經過了，test 正在跑（藍色轉圈）。', '只要有一格 **紅了**，後面的欄就不跑（顯示略過），整條 pipeline 算失敗。'],
      scene: apiPipe(MY, 'passed', 'running', { hl: 'test' }),
      stats: [['藍色轉圈', '執行中'], ['紅叉', '失敗，後面不跑']],
    },
    {
      title: 'lint：檢查寫法',
      kind: 'concept',
      text: ['**lint** 用工具（後端是 golangci-lint）掃過程式碼，抓 **寫法上的問題**：例如拿到錯誤卻沒檢查、宣告了卻沒用到。', '它不執行程式，只看程式碼，所以跑得快，放在第一欄。'],
      scene: apiPipe(MY, 'passed', 'passed', { hl: 'lint' }),
      stats: [['看什麼', '程式碼寫法'], ['執行程式', '不用']],
    },
    {
      title: 'test：跑自動測試',
      kind: 'concept',
      text: ['**test** 跑專案裡寫好的自動測試，確認功能照預期動作，有任何一個測試沒過，這一格就紅。', '它也會算 **覆蓋率**（測試跑到多少比例的程式碼），GitLab 會把這個百分比顯示在 job 上。'],
      scene: apiPipe(MY, 'passed', 'passed', { hl: 'test' }),
      stats: [['看什麼', '功能對不對'], ['覆蓋率', '測試跑到多少程式碼']],
    },
    {
      title: 'test 要先有資料庫',
      kind: 'step',
      text: ['後端的測試要連資料庫，所以跑 test 時 CI 會 **臨時開一個 PostgreSQL**，跑完就丟，跟正式資料無關。', '資料庫開起來要幾秒，所以先用 `pg_isready` **一直問「好了沒」**，回 `accepting connections` 才開始；接著建好程式用的 `main` schema（放資料表的地方），測試才找得到表。'],
      scene: ciTerm('test 的 log 開頭（實測）', PG_WAIT, [5]),
      stats: [['資料庫', '臨時開、跑完丟'], ['等到', 'accepting connections']],
    },
    {
      title: 'develop 多兩欄：build、deploy',
      kind: 'concept',
      text: ['程式合併進 **develop** 之後，pipeline 會多 **build** 和 **deploy** 兩欄。', '**build-job** 把程式做成 image（上一課的 `docker build`），推到倉庫 ECR，版本叫 `dev`。'],
      scene: apiPipe('develop', 'passed', 'passed', { develop: true, hl: 'build-job' }),
      stats: [['build-job', '做 image、推倉庫'], ['版本', 'dev']],
    },
    {
      title: '部署要手動按 ▶',
      kind: 'concept',
      text: ['**trigger_deploy** 是灰色的 ▶：不會自己跑，要有人 **按下去才部署**，避免一合併就直接換掉主機上的版本。', '按下去之後，它會去啟動另一個專案 **pd-config** 的 pipeline，由那邊把新的 image 部署到主機。'],
      scene: apiPipe('develop', 'passed', 'passed', { develop: true, hl: 'trigger_deploy' }),
      stats: [['灰色 ▶', '等人按'], ['接手部署', 'pd-config']],
    },
    {
      title: '哪個分支跑什麼',
      kind: 'concept',
      text: ['後端照 **push 到哪裡** 決定跑什麼。打 **tag**（例如 `v1.2.0`）是正式版：image 版本就用 tag 的名字，部署到 production。', '開 **merge request** 不會再多跑一條：分支 push 時已經跑過，同一份程式碼不用跑兩次。'],
      scene: {
        kind: 'table', name: 'admin-api：push 到哪裡、跑什麼', plain: true, hlCol: 'run',
        columns: [{ key: 'ref', label: 'push 到' }, { key: 'run', label: '會跑' }, { key: 'tag', label: 'image 版本' }, { key: 'to', label: '部署到（手動）' }],
        rows: [
          { id: 'mine', cells: { ref: '自己的分支', run: 'lint、test', tag: '—', to: '—' } },
          { id: 'dev', cells: { ref: 'develop', run: 'lint、test、build、deploy', tag: 'dev', to: 'develop 環境' } },
          { id: 'tag', cells: { ref: '打 tag v1.2.0', run: 'lint、test、build、deploy', tag: 'v1.2.0', to: 'production' }, state: 'focus' },
          { id: 'mr', cells: { ref: '開 merge request', run: '不另外跑', tag: '—', to: '—' }, state: 'out' },
        ],
      },
      stats: [['自己的分支', '只檢查'], ['打 tag', '正式版']],
    },
    {
      title: '紅了：點進去看 log',
      kind: 'step',
      text: ['pipeline 紅了，點 **紅色那一格**，會打開那個 job 的 log：它在 CI 主機上跑了哪些指令、印出什麼。', '先看 **最後面**：最下面一行是 `ERROR: Job failed: exit code 1`，往上幾行就是原因。後面的 test 顯示略過，因為前面沒過。'],
      scene: apiPipe(MY, 'failed', 'skipped', { hl: 'lint', note: '點紅色那格' }),
      stats: [['先看', 'log 的最後幾行'], ['後面的欄', '略過']],
    },
    {
      title: '讀 lint 的 log',
      kind: 'step',
      text: ['`login.go:41:9` 是 **哪個檔案、第幾行、第幾個字**；後面是原因：`err` 拿到了卻沒用到（這裡是忘了檢查錯誤），括號裡是抓到它的檢查項目。', '在自己電腦改好再 push，GitLab 會跑一條新的 pipeline。'],
      scene: ciTerm('lint 的 log（實測）', LINT_FAIL, [1]),
      stats: [['login.go:41:9', '檔案：行：字'], ['改好', '再 push 一次']],
    },
    {
      title: '讀 test 的 log',
      kind: 'step',
      text: ['test 紅了：找 `--- FAIL`，後面是 **哪個測試沒過**；`Error:` 那行說 **實際拿到什麼、預期什麼**。', '這個例子是有人把錯誤訊息改成「請選擇院區」，測試還在等原本的字。改回來，或確認新的字才對、一起改測試。'],
      scene: ciTerm('test 的 log（實測）', TEST_FAIL, [2, 4]),
      stats: [['--- FAIL', '哪個測試'], ['Error:', '實際 vs 預期']],
    },
    {
      title: '修好，pipeline 轉綠',
      kind: 'tip',
      text: ['改好 push，GitLab 跑一條新的 pipeline，全部打勾就完成。不要按重試（Retry）來「碰運氣」：程式碼沒變，結果也不會變。', '想自己體驗：在 **自己的分支** 故意留一個 lint 錯誤 push，看它紅、修好再看它綠。會佔用 CI 主機，先問主管能不能在正式專案練習，不行就用練習專案。'],
      scene: apiPipe(MY, 'passed', 'passed', { note: '修好後的新 pipeline' }),
      stats: [['新的 push', '新的 pipeline'], ['重試', '同一份程式碼']],
    },
    {
      title: '金鑰不寫在程式碼裡',
      kind: 'tip',
      text: ['CI 要用的帳號、金鑰（例如 AWS 帳號 `AWS_ACCOUNT_ID`）存在 GitLab 專案的 **Settings → CI/CD → Variables**，job 執行時才拿到。**不要寫死在程式碼裡**：寫進 repo，看得到程式碼的人都拿得到，換金鑰還要改程式。', '`CI_JOB_TOKEN` 不用設：GitLab 每個 job 自動給一把，job 結束就失效。'],
      scene: {
        blocks: [
          blk('var', 0, 0, { label: '設定', tone: 'dark', name: 'CI/CD Variables' }),
          blk('job', 4, 0, { label: 'job', tone: 'accent', name: '執行時才拿到', from: 'var' }),
          blk('repo', 8, 0, { label: 'repo', tone: 'plain', name: '程式碼裡沒有金鑰' }),
        ],
        links: [lnk('var', 'job', { flow: true }), lnk('repo', 'job')],
        tags: [tag('var', '金鑰存這裡'), tag('job', 'CI_JOB_TOKEN 自動給', { tone: 'plain' })],
      },
      stats: [['金鑰', 'GitLab 設定'], ['CI_JOB_TOKEN', 'job 結束就失效']],
    },
    {
      title: '前端、後端的 pipeline 不一樣',
      kind: 'concept',
      text: ['每個專案跑什麼，寫在自己的 `.gitlab-ci.yml`。前端 web-admin 沒有 lint、test，**每個分支 push 都會做 image**；後端只有 develop 和 tag 才做。', '兩邊部署都要手動按 ▶；前端的 **main** 會部署到 production，後端要 **打 tag**。'],
      scene: cmp([
        ['階段', 'lint → test → build → deploy', 'push → deploy'],
        ['檢查、測試', '有', '沒有'],
        ['做 image', 'develop、tag', '每個分支'],
        ['部署按鈕', 'develop、tag', 'develop、main'],
        ['main 分支', '只跑 lint、test', '部署到 production'],
      ]),
      stats: [['後端', '先檢查才做 image'], ['前端', '每次都做 image']],
    },
  ],
};

/** 準備中的課：只有標題，沒有步驟。 */
const soon = (id: string, no: number, side: Side, title: string): Lesson => ({ id, no, side, title, summary: '準備中', codeTitle: '', code: [], statsTitle: '', steps: [] });

// 照分享 01～11 的順序排（使用者 2026-11-26 給的工單清單），相似的連續幾個分成一章（分類是 AI 先分的），按「下一課」照編號往下
export const COURSE: Chapter[] = [
  { id: 'entry', title: '網路與入口', lessons: [
    http,
    loadBalance,
    nginx,
  ] },
  { id: 'runtime', title: '容器與資料', lessons: [
    docker,
    sql,
  ] },
  { id: 'delivery', title: '開發與交付流程', lessons: [
    cicd,
    git,
    soon('env', 8, '後端+前端', '環境設定與管理：設定檔結構、多環境切換與部署整合'),
  ] },
  { id: 'ops', title: '維運與安全', lessons: [
    soon('logs', 9, '後端+前端', '日誌與排查：從 502 一路查到後端錯誤'),
    soon('registry', 10, '後端+前端', '映像檔倉庫與部署流程：image 版本、ECR 與退版'),
    soon('auth', 11, '後端+前端', '認證與 API 安全：JWT 登入、API key 與常見坑'),
  ] },
  { id: 'team', title: '團隊協作', lessons: [scrum, scrumTeams, largeScale] },
  // 第六章起（使用者 2026-12-08）：AI Team 分享「以醫療案例認識 AI 技術」一個單元一章，內容照原教材（aiExplorer/）
  ...AI_CHAPTERS,
];

export const LESSONS: Lesson[] = COURSE.flatMap((c) => c.lessons);
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id) ?? null;
export const isReady = (l: Lesson) => l.steps.length > 0;
/** 這一課之後第一個有內容的課（跳過準備中）。 */
export const nextReady = (l: Lesson) => LESSONS.slice(LESSONS.indexOf(l) + 1).find(isReady) ?? null;
export const chapterOf = (id: string) => COURSE.find((c) => c.lessons.some((l) => l.id === id)) ?? null;
