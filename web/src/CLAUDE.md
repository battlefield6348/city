# web/src/

- S251 外部展示版（`STATIC`）：`App.vue` 不畫頁首、`guide-tour-host`、`guide-announcement`，並把 `--iini-header-h` 設成 0px。
- S251：`App.vue` 600px 以下的頁首導覽改一排橫向捲動（不換行），手機直向時頁首不再吃掉半個畫面。

- S242：城市地形與碰撞查詢入口是 `city/world/cityWorld.ts`。

- CityScene A1 的主題設定、HUD 型別與模型材質入口見 `city/CLAUDE.md`。

- S204：`city/arcade/` 是住家遊戲室兩台本機街機；`views/CityView.vue` 只保存目前 `ArcadeSession`，並以 `CityArcade.vue` 顯示操作列或紙條。街機按鍵在 capture 階段攔住，不可漏到 CityView 的聊天及城市快捷鍵。

- S191：PeachOS 新增 Hop，`CityView` 獨立 Hop 封包沿用既有 WebSocket／車流主機，手機不控制模擬；其餘登入與共用導覽不變。

前端原始碼根目錄。

## 關鍵檔案

- `play.ts`：`RETRO`（S213，遊玩模式開著、而且 `VITE_RETRO=on` 才有 Retro 2.5D 畫面模式（2026-12-01 起開發環境也不預設開）；見 `city/retro/CLAUDE.md`）；`PLAY`（S52 遊玩模式開關，build 時 `VITE_PLAY_MODE=on` 才是 true；型別在 `web/env.d.ts`）。城市的玩法（走進城市、載具、武器、多人、郊區聖地…）都要照它判斷，新玩法也一樣；正式環境在 `deploy/.env` 設、開發在 `web/.env.local`
- `main.ts`：建立 Vue app，掛 pinia 與 router，mount 到 `#app`
- `realtime.ts`：即時同步。`start(token)` / `stop()`（`App.vue` 跟著登入狀態呼叫）；`onChange(handler)`（原始通知）、`onDataChange(reload, resources?)`（頁面用，300ms 內合併成一次重抓）；`notifyLocalChange(resource)`（S60，自己做了會動到很多張單的操作如標籤改名時，通知同一分頁的頁面重抓——自己造成的伺服器通知會被 origin 擋掉；不帶單號，詳情面板不跳提示）；`clientId`（每個分頁一個，api client 放進 `X-Client-Id`，自己造成的通知會被忽略）。連上後第一則訊息送 token；斷線依 1→15 秒退避重連，只有 4401（token 失效）不重連（4408 逾時、1011 伺服器出錯都會重連）；重連成功發 `{type:'resync'}` 讓頁面補抓斷線期間的變更；城市多人在線（S32）：`sendCity(data)`（還沒收到 `ready` 就丟掉、回 false）、`leaveCity()`（離開城市頁，伺服器不再轉城市狀態過來）、`connectionId()`（自己的連線編號，`ready` 給的；沒連上是 null，選車流主機用）、`onSummon(handler)`（S136，伺服器的 `summon` 事件：管理員在冒險者公會召回所有人，參數是誰召回的帳號 id）、`setBrawlRoom(room)`／`sendBrawl(data)`／`onBrawl(handler)`（S190 公會地下城：進房〔0 離開，重連後自動補送〕、只送給同房的人、收同房的人送的；斷線照樣走 `onCity` 的 `left`）、`setCityRoom(room)`（S225 團隊城市：之後每則城市訊息帶 `room`，伺服器只轉給同城的人；0 是預設城市；`sendCity(data, room)` 可指定房間，冒險者公會一律用 `GUILD_ROOM` −1，全公司共用一間）、`onCity(handler)` 收 `CityEvent`（`city`：`from` 連線編號、`user` 伺服器補的帳號 id、`data` 不可信；`left`：某條連線斷了）
- `fileDropGuard.ts`（S87）：`installFileDropGuard()`（`main.ts` 呼叫）——從電腦拖檔案、放在不收檔案的地方時，瀏覽器預設會在目前分頁打開檔案、整個網站被換掉、沒存的內容消失；掛在 window 的冒泡階段，事件已被收檔案的地方 `preventDefault` 過就不管，沒人收的才擋下並 `dropEffect = 'none'`（游標顯示禁止）。只認 `dataTransfer` 有 `Files` 的拖曳，看板、Backlog 的拖曳不受影響。**新增收檔案的地方時，自己的 dragover 要 `preventDefault`**，不然會被當成沒人收、游標顯示禁止
- `clipboard.ts`：`copyText(text): Promise<boolean>`——複製到剪貼簿，詳情的複製連結、API token、API 說明的「複製全文」共用。優先用 Clipboard API；內網 HTTP（非 localhost／https）沒有它，退回舊式複製：暫存文字框**要先 `focus()` 才選得到文字**，而且**要放在原本焦點元素的旁邊、不放 `body`**（naive-ui 的彈窗、抽屜把焦點限制在裡面，放到外面的文字框 focus 不到），而且另外聽 `copy` 事件直接把文字塞給事件、確認事件真的發生才回 true（只看 `execCommand` 的回傳值會誤判：實測它回 true、貼上卻是空的，畫面還跳「已複製」）；結束時焦點還給原本的按鈕（`preventScroll`，長頁面不跳走）。`architecture.test.ts` 有規則擋 `navigator.clipboard`／`execCommand('copy')` 出現在 `clipboard.ts` 以外。回 false 時呼叫端各自提示（詳情用 `window.prompt` 讓使用者自己複製，其他兩處提示手動複製或改用下載）。不要在別處再手寫 `navigator.clipboard`。測試環境沒有 DOM，所以沒有單元測試，改動要在非安全環境（用 `vite --host 0.0.0.0 --port 5199` 開，從區網 IP 連）實測抽屜（詳情）、彈窗（token）、一般頁（API 說明）三種：提示成功之後貼到**同一個彈窗或抽屜裡**的輸入框確認內容（貼到外面的輸入框會被焦點限制擋掉，是測試的假象）
- `App.vue`：頁首 `position: sticky` 黏在視窗頂端（長工單捲到底也能直接換頁）；naive-ui `n-layout` 外框與它的捲動容器預設 `overflow: hidden` 會讓 sticky 失效，`App.vue` 改成 `overflow: clip`，不要拿掉。`n-config-provider`（`themeOverrides` 把全站 `n-tag` 圓角設成 5px——狀態、優先度、Sprint 狀態、標籤都用它，預設 3px 偏方，參考 Notion；不要在個別頁面再各自覆寫；繁中語系 `zhTW` / `dateZhTW`；`theme.isDark` 時換 `darkTheme`）+ `n-global-style`（body 底色跟著主題）+ `n-message-provider` + `n-layout`；`<html data-theme>` 跟著 `theme.isDark` 設成 `light` / `dark`，全域樣式在 `:root` 與 `:root[data-theme='dark']` 定義顏色變數；頁首右邊是外觀切換按鈕（`data-testid="theme-toggle"`，◐ 跟隨系統／☀ 淺色／☾ 深色，`:focus-visible` 有外框）與 `UserMenu`；`data-theme` 在 JS 載入前已由 `web/index.html` 的 inline script 先設一次，這裡的 watch 接手之後的切換；頁首左邊是回首頁的「IINI City」與登入後才顯示的導覽（城市、看板、Backlog、Sprint 紀錄〔S220，所有登入的人〕、工單、部署追蹤、實驗室〔S193，所有登入的人，`lab/`〕、統計〔S120，只有管理員〕、我的績效〔S148，檢視者沒有〕、績效評核〔S149，只有管理員〕；S115 起「單」改叫「工單」；「城市」不給檢視者看，2026-11-04 使用者決定，路由也擋）；watch `auth.token`（immediate）：有 token 就 `realtime.start`、沒有就 `realtime.stop`；被清掉時若在需登入頁面就導回登入頁
- `architecture.test.ts`：架構測試（S66，vitest 讀原始碼文字，不跑畫面）：檢查共用元件有沒有被繞過——狀態與優先度的標籤只能走 `StatusTag`／`PriorityTag`（不准直接用 `STATUS_META`／`PRIORITY_META`／`STATUS_TAG`）、點數不准在模板裡直接印 `story_points`（走 `PointsBadge`）、列的欄寬（`.status`／`.points`／`.child-status`／`.priority-editor`／`.assignee`，寫死 px 的 `width`、`flex-basis`、`flex` 簡寫；`min-width`／`max-width` 不算）不准寫死 px（S72，要用 `var(--iini-col-*)`）、標籤顏色邏輯只能在 `IssueLabelTag` 等指定檔案、篩選列的版面 class 只能定義在 `FilterBar.vue`（S70）、頁面標題 `<h2>` 只能在 `components/PageHeading.vue`（S86，成員管理、API Token 頁在 baseline）、篩選條件存 localStorage 只能走 `useFilterPrefs`（S70）、子任務的一列只能用 `issues/SubtaskRow.vue`（S100，擋 `↳` 出現在別處）、模板裡用到的每個 `<n-xxx>` 都要有對應的 `NXxx` import（S79：沒有全域註冊，忘了 import Vue 只會當成不認得的 HTML 標籤，畫面上什麼都沒有而且建置不報錯）。每條規則有 `allowedIn`（本來就該用的檔案與刻意的例外，寫明原因，例如城市 3D 懸停提示框）和 `baseline`（已知還沒整理的違規，只能縮短不能變長，整理好沒移除也會失敗；目前只有頁面標題規則有：成員管理、API Token 兩頁）。另有一條依賴方向的守護：`issues/issueMeta.ts` 只能 `import type` api/issues（`api/issues.ts` 會 re-export 它，一般 import 會形成執行期循環）。這是文字比對的防呆，不是保證——點數印在跨行的 `{{ }}` 或 render function 裡、字串裡含 `//` 的行後半，都抓不到；發現漏網的寫法就補規則。新增共用元件時要記得加一條規則，不然護欄會停在這幾條。違規訊息會告訴你該改用哪個元件，元件目錄在 `issues/CLAUDE.md` 最前面
- `reviews/`：績效（S148、S149）共用的 OEMI 定義、年度與能不能編輯的規則、`OemiTag`／`OemiGuide`／`ScoreSheet`／`OverallScore`（S161 整體評分獨立一區）／`BulletList`／`SelfBasics`／`SelfNotes`／`GoalsTable`／`ConfirmChecks`（S150 考核表），見該目錄 CLAUDE.md；`architecture.test.ts` 有一條規則擋 `OEMI_META`／`OEMI_GRADES` 出現在 `reviews/` 以外（`reviews/` 裡也只放行 `review.ts`、`OemiTag`、`OemiGuide`、`ScoreSheet`、`OverallScore`）
- `api/`：呼叫後端；`stores/`：pinia；`router/`：路由與守衛；`views/`：頁面；`components/`：跨功能共用元件；`issues/`：單功能專用元件；`sprints/`：Sprint 功能專用元件；`city/`：3D 城市；`lab/`：實驗室步驟式教學課程（S193）
- S147 船砲：軍艦砲塔才有一發彈藥限制；郵輪、快艇只受共用 3 秒冷卻影響，不讀寫軍艦彈藥
- S160 住家第一批驗收：先完成授權豪宅外殼與車庫模型、獨立遊戲室（曲面螢幕／主機／賽車模擬器／動態 RGB）；其餘二樓房間以「裝潢中」封板暫時關閉，細節見 `city/CLAUDE.md`

- S89：`App.vue` 在主題與訊息 provider 內掛載共用 `CompletionPrompt`，詳情、列表、Backlog、看板改 Done 前可共用同一套確認視窗。`EditablePoints`／`EditableStatus`、個人工作量規則及頁面入口分別見 `issues/CLAUDE.md`、`sprints/CLAUDE.md`、`views/CLAUDE.md`；詳情主點數元件維持原本 ＋／－。

- S89 後續調整：Backlog 人員分組預設關閉，Done 子任務的共用展開列沿用父列的淡化效果；S90 城市夜間補光與右上工具列按鈕自帶主題底色，細節見 `city/CLAUDE.md`、`views/CLAUDE.md`。

## 慣例與約束

- naive-ui 元件逐一 import（例如 `import { NTag } from 'naive-ui'`），沒有全域註冊
- `@/` 指向本目錄
- 深色模式：自己寫的樣式不寫死顏色，一律用 `App.vue` 定義的變數——`--iini-page`（頁面底）、`--iini-card`（卡片、列、浮動提示）、`--iini-sunken`（看板欄、Backlog 區塊、程式碼區塊）、`--iini-border`、`--iini-text-muted`、`--iini-text-key`（單號）、`--iini-text-strong`、`--iini-accent`（同 naive-ui primary）、`--iini-type-*`（六種工單類型標籤，淺深色各一組）、`--iini-shadow`、`--iini-overlay`（疊在城市上的圖例）、`--iini-header-h`（S75，頁首最小高度，城市頁照它填滿下面的視窗）、`--iini-col-status`／`--iini-col-priority`／`--iini-col-points`／`--iini-col-assignee`（S72，列表類畫面的固定欄寬，不分深淺色；改狀態或優先度的名稱要回來看這幾個數字）；naive-ui 元件不用處理，`darkTheme` 會換。例外：3D 城市的街區招牌在兩種模式都是同一個綠底白字
- `crypto.randomUUID` 只有 https 或 localhost 才有；內網用 http 部署時不能直接用（`realtime.ts` 有退回亂數的寫法）
- naive-ui 的 `n-form-item` 標籤沒有用 `<label for>` 綁輸入框，playwright 的 `getByLabel` 找不到；要用 `.n-form-item` 搭配 `.n-form-item-label` 文字定位
- naive-ui 繁中語系的 `n-popconfirm` 按鈕文字是「確定 / 取消」；選下拉選項要完全比對（「High」會先對到「Highest」）；`innerText` 讀不到 input 的值（日期、標題），要用 `inputValue()`；頁面上有多個下拉時，選項要用 `.n-base-select-option:visible` 找，收起來的選單裡也有同名選項
- `n-input-number`：設了 `min` / `max` 時，blur 會把超出範圍的值悄悄夾到邊界再送出；受控的 `:value` 在存檔失敗、重新載入後如果值沒變，輸入框會停在打錯的值，要換 `key` 重新掛載；回應回來前，失焦和卸載都會再觸發一次 `update:value`（實作見 `issues/IssueDetail.vue` 的 `saveStoryPoints`）
- Vue template 裡的箭頭函式型別標註不能用 `typeof X`（會被當成 JS 的 typeof），要寫字面型別，例如 `(v: number | 'backlog') => ...`

- 工單操作 S51：`views/IssueListView.vue` 負責快速修改及篩選偏好；`issues/IssueAssigneeSelect.vue` 共用負責人選擇與指派給我，Backlog、單清單與詳情可從下拉第一項「指派給我」一鍵指派自己；`issues/IssueCreateModal.vue` 支援選填與連續建立，`created` 事件第二參數為是否繼續新增。
- 工單詳情 S57：四個頁面共用 `issues/IssueDetail.vue` 側邊面板及 `IssueDrawerHeader.vue` 全頁面圖示；單號複製 `/issues/:key/full` 連結，全頁面由 `views/IssueFullView.vue` 顯示，路由在 `router/index.ts`。

## 與上層的關係

由 `web/index.html` 載入 `main.ts`；建置與 proxy 設定見 `web/vite.config.ts`。

- S91：realtime 關閉／stop 發 CityEvent reset，已替換 socket 的 onmessage 忽略。

- S101：單清單使用 `IssueListRows`／共用 `SubtaskRow`，表頭、上方分頁、預設展開與子負責人篩選；已完成不淡化。`App.vue` 新增 `--iini-col-assignee-editor` 給父子列對齊；到期日使用 `DueDateLabel`。細節見 issues／views 的 CLAUDE.md。

- S122 本輪調整：傳聞板紙條面板、手機首頁與唯讀八卦板／未讀紅點；場景牌子與互動、山區落點、纜車支柱避路更新，細節見 city／views 的 CLAUDE.md。

- S122 後續已完成：修正傳聞板深淺模式、補底部說明排版；牌上暖燈與近距離增亮；人口每則一人／每三則一鬼、各十；八卦山／纜車開放攻擊、群眾受擊後重生與狀態同步。623 項前端測試及建置通過，實際戰鬥、雙人同步與燈光待遊玩驗收。

- S127：城市中間插一塊市政廣場（`city/layout.ts` 的 `District.civic`），上面是施工圍籬圍起來的市政大樓；`views/CityView.vue` 的街區數不算它。細節見 `city/CLAUDE.md`。

- S130：`guild/` 市政大樓冒險者公會（8-bit 公會大廳，原型 forInterview 改寫進來），由 `views/CityView.vue` 動態載入，見 `guild/CLAUDE.md`。

- 海邊延伸 S138～S140：城市同時呈現 3D／2D 海岸、碼頭與船、軍港與停泊戰艦；本輪修正像素海岸遮擋、船撞軍艦與倒船同步（細節見 city/CLAUDE.md）。

- S142 城市海戰：後甲板艦砲與船上 Z/X 舷砲，海上攻擊與城市通緝共用星數；船隻泊位獨立同步。詳見 city/CLAUDE.md。

- S172 住家二樓與自動車庫門已實作、待遊玩驗收：書房、主臥、更衣室與主浴開放，車庫門靠近升起、離開延時關閉並防夾；規格與驗證見主設計文件 S172、`web/src/city/CLAUDE.md`。

- S173 客廳影片按觀看位置載入：屋外只同步狀態、進屋建立 YouTube、離開或切 2D 卸載，回屋對齊共用進度；兩分頁生命週期驗證通過，真實串流與雙人遊玩待驗收。

- S174 快逃電腦已實作：經典 Windows 重複視窗效果，最多 36 窗，E／Esc 離開；瀏覽器九項操作驗證與建置通過，待使用者遊玩確認。見主設計文件 S174 與城市交接文件。

- S183 手機社群整合：Messages／Match／Moment 使用 `city/peach/` 的帳號本機狀態與城市遊戲時鐘；CityView 傳 gameDay／minute，沒有新增共用導覽或帳號權限。資料欄位及發布限制見該目錄 CLAUDE.md。

- S212：`assetRegistry.test.ts` 檢查全城素材清冊（`docs/city-asset-registry.json`／`.md`）跟 `web/public` 一致：每個素材目錄都有登記、路徑與授權檔存在、md 總表列到每一項、狀態只用約定的幾種。加素材到 `web/public` 時同一個 commit 更新清冊。

- S231 巨人城：團隊主題多 `titan`，城牆、城門、驛馬車站與牆外巨木森林在 `city/`（`titanWall.ts`、`giantForest.ts`），細節見 `city/CLAUDE.md`。
- S234 巨人攻城：車流主機算 `city/titanRaid.ts`、跟車流一起送 `rd`，`city/cityRoomSync.ts` 的 `applyHostWorld` 交給場景 `applyRaid`；`views/CityView.vue` 收攻城巨人的打擊、顯示敲鐘提示，細節見 `city/CLAUDE.md`。
- S235 攻城巨人攻擊玩家：`city/titanRaid.ts` 決定蓄力與出手（`rd` 多 `w`、`a`），每個人照自己的位置扣血，踩踏各自算；細節見 `city/CLAUDE.md`。
- S236 城門平常關著、森林小巨人：`city/titanRaid.ts` 多小巨人與城門開關（`rd` 的 `o`），門口按 E 開門走車流事件 `gate`，細節見 `city/CLAUDE.md`。
- S233 巨人城只留鉤索、刀、馬：沒有車流、警察、軍隊、通緝，`views/CityView.vue` 的武器盤與叫車輪盤照主題只剩立體機動裝置與馬，細節見 `city/CLAUDE.md`。
- S232 巨人城中世紀建築：工單房子、石塔、市政廳、油燈路燈用 Kenney Fantasy Town Kit 零件拼（`city/medievalCity.ts`），細節見 `city/CLAUDE.md`。

- S240：`realtime.ts` 加 `onMention(handler)`（伺服器的 `mention` 事件只送給本人；重連成功也呼叫一次補抓）；`App.vue` 頁首右邊在工作指南前面掛 `MentionBell`（`:key` 跟帳號換）。

- S250 城市施法成功時由 CityView 透過 auth 儲存解鎖，AvatarModal 控制穿戴。

- S250 realtime.ts 的 sendElement 和 onElement 走獨立的 WebSocket 事件，普通 city 訊息不解析為對波比分。

- S251 魔法城掃帚模型在 city/magicModel.ts，粒子批次在 city/spellView.ts，共用於玩家與 NPC。

- S251 魔法城的遠端骨架降頻在 CityScene 內處理，連線更新與動畫取樣分開。

- S251 城市建築倒塌和斬擊共用 CityScene 的建築零件索引。

- S251 魔法城暫時降低畫布解析度由 CityScene.watchSlow 控制，沿用手動畫質優先規則。

- S251 3D 魔法城由 CityScene 按 castle 主題啟用學院天空，其他主題沿用原日月。

- S251 城市星光轟炸由 CityScene 逐發判定撞點與爆炸傷害，SpellFx 共用幾何，旁觀者只繪圖。

- S251 CityView 透過 starColor 提供施放當下的個人色，其他城市使用者設定不變。

- S251 星光轟炸以 bp 同步蓄力比例，供旁觀者繪製。
