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
const code = (id: string, x: number, y: number, label: string, name: string, tone: Block['tone'] = 'plain') => blk(id, x, y, { small: true, label, name, tone });

const http: Lesson = {
  id: 'http',
  no: 1,
  side: '後端+前端',
  title: '網域與存取：從網址一路追到後台 API',
  summary: 'HTTP／HTTPS、網域與 DNS、SSL/TLS 憑證，帶一次請求從瀏覽器走到後台 API（範例用測試站 htsprout-ehsm.efaipd-test.com，院內實際網址上課時補）',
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
      text: ['在瀏覽器打一個網址，到看見畫面，中間會經過好幾站：先問 **DNS** 這個網域在哪，再連到 **反向代理**，最後才轉到真正跑程式的 **VM**。我們的後台就是這樣：醫院的反向代理收進來，再轉給智管家的 VM。', '連不上、憑證錯誤時，先想清楚是卡在哪一站，就知道該從哪裡查起。'],
      scene: { zones: [HOSPITAL], blocks: path4(), links: [lnk('pc', 'dns', { dashed: true }), lnk('pc', 'proxy', { dashed: true }), lnk('proxy', 'vm', { dashed: true })] },
      stats: [['經過幾站', 3], ['我們的後台', '只在內部網路']],
    },
    {
      title: '網址拆開來看',
      kind: 'concept',
      text: ['一個網址由幾塊組成：**協定** `https`、**網域** `htsprout-ehsm.efaipd-test.com`、**埠號**（https 沒寫就是 443、http 是 80）、**路徑** `/` 後面那段。', '網域是寫給人看的名字，電腦真正要連的是 IP，所以第一步要把名字換成 IP。'],
      scene: { blocks: [blk('u1', 0, 0, { label: 'https', name: '協定', tone: 'plain' }), blk('u2', 1.6, 0, { label: '網域', name: 'htsprout-ehsm.efaipd-test.com' }), blk('u3', 3.2, 0, { label: '443', name: '埠號（沒寫＝預設）', tone: 'plain' }), blk('u4', 4.8, 0, { label: '/…', name: '路徑', tone: 'plain' })], links: chain(['u1', 'u2', 'u3', 'u4']) },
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
      text: ['TLS 握手時，伺服器先拿出 **憑證**。瀏覽器檢查三件事：還沒過期、上面寫的網域涵蓋你連的網域、一路往上簽得到系統內建信任的 **根憑證**。', '看 curl 的輸出：憑證的 `subject` 寫 `efaipd-test.com`，但 `subjectAltName` 那行說它是 **萬用字元憑證** `*.efaipd-test.com`，涵蓋所有一層子網域，所以連 `htsprout-ehsm.efaipd-test.com` 也算數。這一串叫 **憑證鏈**：網站憑證由中繼 CA（這裡是 Amazon）簽、中繼 CA 由根 CA 簽；伺服器要把網站憑證加中繼憑證一起送出來。'],
      scene: { blocks: [blk('c1', 0, 0, { label: '網站', name: '網站憑證', tone: 'hatch' }), blk('c2', 2, 0, { label: '中繼', name: '中繼 CA', tone: 'plain' }), blk('c3', 4, 0, { label: '根', name: '根 CA（內建在系統）', tone: 'dark' })], links: [lnk('c2', 'c1'), lnk('c3', 'c2')], tags: [tag('c1', '*.efaipd-test.com 涵蓋它'), tag('c3', '瀏覽器信任它', { tone: 'plain' })] },
      hl: [10, 11, 12, 13, 14, 15],
      stats: [['檢查', '日期・網域・簽章鏈'], ['這張是誰簽的', 'Amazon']],
    },
    {
      title: '憑證出錯會看到什麼',
      kind: 'tip',
      text: ['**過期**：Chrome 顯示 `NET::ERR_CERT_DATE_INVALID`，curl 顯示 `certificate has expired`。**網域不符**（憑證的名字與萬用字元都涵蓋不到）：`ERR_CERT_COMMON_NAME_INVALID`。**少了中繼憑證**：curl 顯示 `unable to get local issuer certificate`（有些瀏覽器自己補得回來，所以「瀏覽器可以、curl 不行」常是這個）。', '這些都是 **TLS 那一段** 的問題，跟後端程式無關，要找管憑證的人（在我們的架構是反向代理那邊）。'],
      scene: { blocks: [blk('c1', 0, 0, { label: '網站', name: '過期 → ERR_CERT_DATE_INVALID', tone: 'accent' }), blk('c2', 2, 0, { label: '中繼', name: '沒送 → unable to get local issuer', tone: 'ghost' }), blk('c3', 4, 0, { label: '根', name: '根 CA（內建在系統）', tone: 'dark' })], links: [lnk('c2', 'c1', { dashed: true }), lnk('c3', 'c2', { dashed: true })], tags: [tag('c1', '看到期日：expire date')] },
      hl: [12, 13, 15],
      stats: [['過期', 'DATE_INVALID'], ['網域不符', 'COMMON_NAME_INVALID']],
    },
    {
      title: '憑證卸載：443 在代理就結束',
      kind: 'concept',
      text: ['在院內架構裡，**醫院的反向代理** 在 443 接 HTTPS、用它的憑證解密，再用 **HTTP 轉到 VM 的 80**。這叫 **憑證卸載**（TLS termination）：加解密的工作和憑證都放在代理，VM 不用管憑證。', '所以憑證過期要換的是 **代理上的憑證**；VM 收到的是 http，要知道使用者原本用的是 https，通常看代理加的標頭（例如 `X-Forwarded-Proto`）。'],
      scene: { zones: [HOSPITAL], blocks: [pc(), dns(), proxy({ tone: 'accent' }), vm(), pkt(2, 0, 'TLS'), blk('pkt2', 6, 0, { small: true, tone: 'plain', z: 1.2, label: 'HTTP' })], links: [lnk('pc', 'proxy', { flow: true }), lnk('proxy', 'vm', { flow: true }), lnk('pc', 'dns', { dashed: true })], tags: [tag('proxy', '憑證在這、在這解密', { up: 1.6 }), tag('pkt2', '內部走 80', { tone: 'plain' })] },
      hl: [7, 8],
      stats: [['外面', 'HTTPS :443'], ['裡面', 'HTTP :80']],
    },
    {
      title: '狀態碼看出卡在哪一段',
      kind: 'concept',
      text: ['回應第一行的數字就是狀態碼。**200** 成功；**301** 叫你改去另一個網址（常見是 http 轉 https）；**401** 沒登入或 token 失效；**404** 路徑錯、或後端沒有這個路由。', '**502** 代理連不上後端、或後端回應壞掉；**504** 代理等後端等到逾時。看到 502、504，問題在 **代理到 VM 這段或 VM 本身**，不是你的電腦。'],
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
      scene: { blocks: [blk('o1', 0, 0, { label: 'origin', name: 'VITE_API_BASE_URL' }), blk('o2', 1.8, 0, { label: '前綴', name: '/api-admin', tone: 'plain' }), blk('o3', 3.6, 0, { label: '/…', name: '各支 API 的路徑', tone: 'plain' })], links: chain(['o1', 'o2', 'o3']), tags: [tag('o1', 'build 時決定')] },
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
