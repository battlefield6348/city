# web/src/guild/

市政大樓的冒險者公會（S130）：8-bit 公會大廳，蓋在 3D 城市上。原型是 `forInterview/iini-pixel-office`（vanilla JS），使用者 2026-11-13 要求整套改寫進這個 repo、之後只維護這裡（不另跑 Node、不用共用 `IINI_TOKEN`、不用 iframe）。

## 關鍵檔案

- `main.ts`：進出點。`open({ exit })`（CityView 從市政大樓選單打開；第一次才 `boot`：載資料、預載素材、`game.start()`，失敗顯示原因、下次再試）、`close()`（藏起來、停迴圈與背景音樂、取消即時同步）；公會開著時才收按鍵（1～7 站點、E／空白鍵調查、? 說明），**沒有視窗或對話框時 Esc＝`exit`**（CityView 收起公會、回市政大樓選單）；右上角🚪也是。資料更新：`onDataChange(['issues','sprints'])` 加 30 秒保底 `refresh`，`diffNotify` 跳提示。原型的標題畫面（按任意鍵進入）拿掉
- `dom.ts`：原型 `index.html` 的畫面，第一次 import 時建好掛在 `body` 底下、之後一直留著，開關只切 `display`（`game.ts`、`ui.ts` 在模組載入時就照 id 抓元素，所以 **`./dom` 一定要是它們的第一個 import**；CityView 卸載再進城也還是同一份）。根元素 `#guild-root`（`position: fixed`、`z-index: 1500`，蓋住頁首），`#guild-loading` 是載入中與錯誤
- `guild.css`：原型 `style.css`，**選擇器全部加上 `#guild-root` 前綴**、`@keyframes` 加 `g-` 前綴（原型有 `*`、`body`、`.panel`、`.tag`、`.hidden` 這種全域名稱，直接載會改到整個網站）；改樣式時新規則也要加前綴
- `store.ts`：資料層。`api.get/post/patch` 走網站的 `@/api/client`（目前登入者的 token 與 `X-Client-Id`，權限照後端，改了單別人的看板、Backlog 靠既有即時同步刷新）；`api.draft` 走 `draft.ts`；`state.config.llm` 第一次擬稿後才知道（null／true／false）
- `draft.ts`（`draft.test.ts`）：布告欄擬稿。`draftActions(text, state)`：先打後端 `POST /city/guild/draft`（`api/internal/guild`，帶 `promptContext` 組好的成員、Epic、Sprint、進行中工單），回 `llm: false`（沒設定）或失敗（含 429 太頻繁）就用 `ruleParse`（原型 `server.js` 的規則解析：日期、指派、類型、優先度、點數、標籤、Sprint、Epic），兩種結果都過 `normalizeActions`（**LLM 回的內容不可信**：負責人要可指派、Epic、Sprint 要在清單裡、欄位值要合法，不是物件的動作略過）。只產生草稿，布告欄確認張貼才用工單 API 建立
- `game.ts`：地圖、角色、鏡頭、輸入、繪製（原型照搬）。S130 改：`pause()`／`resume()`（收起來時停 `requestAnimationFrame`）、`spriteOf(user)`（城市角色 `avatarOf` 的 12 種對到 12 個像素角色 `AVATAR_SPRITE`，沒選過照帳號 id 輪流，同一人每次一樣）；`syncNpcs` 不再把全部可指派成員塞進座位當 NPC（原型做法，使用者要求拿掉），只建自己與兩隻寵物、「我的座位」固定 `SEATS[8]`；`ambientChatter`（NPC 隨機講手上的單）拿掉——場上的人都是真人
- `world.ts`（地圖、家具、碰撞、尋路、站點 `INTERACTABLES`、`SEATS`）、`ui.ts`（各站點視窗、布告欄、檔案室看板與詳情、會議桌、酒館〔既有八卦 API〕、對話框）、`art.ts`（素材 `/guild/assets`）、`sfx.ts`（Web Audio 合成音效與背景音樂，開關存 `iini.guild.sfx`／`iini.guild.bgm`、`silence()`）：原型照搬，改了素材路徑、說明文字、Markdown 連結只認 http(s)（站內 `/api/` 附件要帶 token，只顯示文字）

## 慣例與約束

- shortcut：原型搬過來的檔案開頭都是 `// @ts-nocheck`，還沒補型別；大改哪個檔時再補（新寫的 `main.ts` 也還是 nocheck，因為它呼叫的都是沒型別的模組）
- 素材在 `web/public/guild/`：`assets/`（Ninja Adventure Asset Pack，CC0，`License.txt`）、`fonts/Cubic_11.woff2`（俐方體 11 號，OFL，授權檔同層）
- 公會開著時 CityView `setPaused(true)` 加 `setCovered(true)`（城市照常模擬、不畫，不然慢的電腦公會只剩幾格；swiftshader 量到走一段路從一分鐘變幾秒）；人物、鏡頭停在原地，關掉後接著玩
- 不能改看板、Backlog、工單頁等產品頁面與 `api/internal/issue` 等既有後端行為（需求文件明訂）；公會只是另一個呼叫既有 API 的畫面
- playwright：公會的按鍵掛在 window，走去站點要時間（`game.touch` 先走過去才開視窗），等 `#panel-layer` 沒有 `.hidden` 再操作；沒開視窗時按 Esc 會離開公會

## 與上層的關係

由 `views/CityView.vue` 在市政大樓選單（`city/CityCivic.vue`）選了「冒險者公會」時動態 import（第一次打開才載）；後端擬稿端點見 `api/internal/guild/`。
