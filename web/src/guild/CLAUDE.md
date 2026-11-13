# web/src/guild/

市政大樓的冒險者公會（S130）：8-bit 公會大廳，蓋在 3D 城市上。原型是 `forInterview/iini-pixel-office`（vanilla JS），使用者 2026-11-13 要求整套改寫進這個 repo、之後只維護這裡（不另跑 Node、不用共用 `IINI_TOKEN`、不用 iframe）。

## 關鍵檔案

- `main.ts`：進出點（S130 審查後：`open` 開著時不重入、`generation` 讓 await 回來時已被關掉的不接著掛訂閱與計時器、`close` 沒開著不做事、HUD 只綁一次、同一分頁換帳號時 `reload` 換掉自己；在線的人的角色先照成員名單的 `avatar`）。`open({ exit })`（CityView 從市政大樓選單打開；第一次才 `boot`：載資料、預載素材、`game.start()`，失敗顯示原因、下次再試）、`close()`（藏起來、停迴圈與背景音樂、取消即時同步）；公會開著時才收按鍵（1～7 站點、E／空白鍵調查、? 說明），**沒有視窗或對話框時 Esc＝`exit`**（CityView 收起公會、回市政大樓選單）；右上角🚪、沿門外小徑走到地圖底（`game.ts` 迴圈裡人走到倒數第 2 列就站回大門內側再呼叫 `hooks.leave`，下次進來不會又被送出去；小徑底端有「↓ 回市政大樓」木牌）也是。資料更新：`onDataChange(['issues','sprints'])` 加 30 秒保底 `refresh`，`diffNotify` 跳提示。原型的標題畫面（按任意鍵進入）拿掉
- `dom.ts`：原型 `index.html` 的畫面，第一次 import 時建好掛在 `body` 底下、之後一直留著，開關只切 `display`（`game.ts`、`ui.ts` 在模組載入時就照 id 抓元素，所以 **`./dom` 一定要是它們的第一個 import**；CityView 卸載再進城也還是同一份）。根元素 `#guild-root`（`position: fixed`、`z-index: 1500`，蓋住頁首），`#guild-loading` 是載入中與錯誤
- `guild.css`：原型 `style.css`，**選擇器全部加上 `#guild-root` 前綴**、`@keyframes` 加 `g-` 前綴（原型有 `*`、`body`、`.panel`、`.tag`、`.hidden` 這種全域名稱，直接載會改到整個網站）；改樣式時新規則也要加前綴
- `store.ts`：資料層。`api.get/post/patch` 走網站的 `@/api/client`（目前登入者的 token 與 `X-Client-Id`，權限照後端，改了單別人的看板、Backlog 靠既有即時同步刷新）；`api.draft` 走 `draft.ts`；`state.config.llm` 第一次擬稿後才知道（null／true／false）
- `draft.ts`（`draft.test.ts`）：布告欄擬稿。`draftActions(text, state)`：先打後端 `POST /city/guild/draft`（`api/internal/guild`，帶 `promptContext` 組好的成員、Epic、Sprint、進行中工單），回 `llm: false`（沒設定）或失敗（含 429 太頻繁）就用 `ruleParse`（原型 `server.js` 的規則解析：日期、指派、類型、優先度、點數、標籤、Sprint、Epic），兩種結果都過 `normalizeActions`（**LLM 回的內容不可信**：負責人要可指派、Epic、Sprint 要在清單裡、欄位值要合法，不是物件的動作略過）。只產生草稿，布告欄確認張貼才用工單 API 建立
- `game.ts`：地圖、角色、鏡頭、輸入、繪製（原型照搬）。S130 改：`pause()`／`resume()`（收起來時停 `requestAnimationFrame`）、`spriteOf(user)`（城市角色 `avatarOf` 的 12 種對到 12 個像素角色 `AVATAR_SPRITE`，沒選過照帳號 id 輪流，同一人每次一樣）；`syncSelf`（原型叫 `syncNpcs`）只建自己與兩隻寵物、設「我的座位」`SEATS[8]`。**公會裡只有自己與此刻也開著公會的人**：原型把全部可指派成員塞進座位當 NPC（需求文件要拿掉）；S130 中途試過「沒在線的人是會自己坐、閒晃、講手上單號的 NPC，真人進來才交接」，使用者看過後要求拿掉（2026-11-13），相關程式（`updateNpc`、`ambientChatter`、`WANDER_SPOTS`、讓座）都刪了，不要再加回來；`resetSelf` 換帳號時拿掉自己與寵物
- `presence.ts`（`presence.test.ts`）：在線的人（S130-4）。走城市既有 WebSocket 的另外一則 `{guild: {x, y, d, s, a, n?}}`（公會地圖像素座標、面向、坐第幾張椅子〔-1 站著〕、城市角色、要請誰走去布告欄的帳號），同聊天 `{chat}`，不併進 3D 行走狀態、後端只轉送不解讀；**CityView 的 `onCity` 看到 `guild` 就跳過**。`startPresence` 每 150 毫秒有變才送、沒變每秒一次心跳，`stopPresence` 送 `{guild: null}`（遊玩模式關閉時再補 `leaveCity`：城市頁不會送，伺服器會一直轉城市訊息過來）；收：`parseGuild` 驗（不可信：座標要在地圖裡、面向／椅子／角色不認得用預設、`n` 只留整數），`null`、`left`、`reset`、`STALE_AFTER` 5 秒沒消息就移掉；名字照伺服器補的帳號 id 查成員名單（不信對方送的）、角色照對方送的 `a`。`initPresence` 只註冊一次，公會收起來時也照樣更新別人；順便記誰此刻在城市裡（`cityUserIds`，勇者之牆用）。**進公會的人不在城市裡**：CityView 在公會開著時送一次 `{m: 'off'}`、之後不送城市狀態（別人的城市、在線名單看不到他），關掉公會才照常送
- `chat.ts`：聊天（S130，使用者要求公會裡也能聊）。跟城市聊天同一個頻道：城市 WebSocket 的 `{chat: 文字}`（`city/peers.ts` 的 `parseChat`、`CHAT_MAX`），公會裡講的城市裡的人看得到（CityView 照常收、3D 頭上冒泡泡）、城市裡講的公會也收得到；遊玩模式關閉時城市頁沒有聊天，公會照樣能聊。`initChat` 只註冊一次（收起來時也記，最多 50 則），左下角每則顯示 10 秒、打字時全顯示；**Enter 開輸入框**（公會裡 Enter 原本是調查，改成只剩 E／空白鍵），輸入框自己 `stopPropagation`（Esc 只取消、不會順便離開公會；數字、WASD 不會走路開站點），注音選字中的 Enter 不算；泡泡 `game.chatBubble`：只有在公會裡的人（城市裡說話的人只進聊天紀錄）。文字一律 `textContent`。shortcut：在公會裡講的話不會進城市聊天紀錄裡自己那一行（城市的 `addChat` 只記城市輸入框送的）
- `game.ts` 的在線與坐下（S130-4）：別人是 `isPeer` 的 Actor（`upsertPeer`／`removePeer`，以連線編號為 key，同一人兩個分頁是兩個），`updatePeer` 每格往收到的位置靠、差超過 `PEER_SNAP` 直接跳、坐著就放到那張椅子。S（`trySit`）：坐著就起立；站在空椅子（`SEATS`，別人坐的不算）`SIT_REACH` 內就走過去坐下；都不是照舊往下走；坐著按方向鍵、點地板、去站點都會先站起來（`leaveSeat`）；同時坐同一張時連線編號小的留著。布告欄張貼後 `notifyAssignee`：對方在公會裡就冒驚嘆號並把帳號放進下一則的 `n`，對方自己的畫面 `answerNotice` 讓他的角色走去布告欄看（大家都看得到）；不在公會裡回 false、只留一般成功提示
- 勇者雕像園（S130，使用者要求；取代先前酒館旁的「名人堂／勇者之牆」畫像牆）：建築北邊的花園，從大廳北牆的後門（`world.ts` 的 `BACK_DOOR`，兩格寬同正門；`drawBackDoor` 畫門柱、橫樑、門檻、門墊，門上掛「↑ 勇者雕像園」木牌——第一版一格寬直接挖穿，使用者說像硬鑿出來的）出去。**座標**：建築座標不動，花園在負的列 `-GY`～`-1`（加上 0～2 的小廣場）；`GY` 照人數算（`layoutStatues`：每排 `STATUE_COLS` 12 座、排距 3，最北兩列樹籬），`solid` 多 `GY` 列（`block`／`walkable`／`findPath` 的鍵都加 `GY`），底圖高 `H + GY*T`、畫在 `top()`（負的像素），`game.ts` 的鏡頭夾在 `top()`～`H`、小地圖與 presence 的 `minY` 也照它。**雕像**：`buildStatic(people)` 第一次打開時照 `state.peopleById` 全部的人（含停用、已移除）各蓋一座，在職的排前面（靠後門）、再停用、已移除，各自照名字排；`statueCanvas` 把那個人角色的第一格（`spriteOf`）照亮度換成石頭色、下面一座台座，停用或已移除的暗色、照帳號 id 固定長藤蔓與青苔；雕像是 `PROPS` 裡帶 `canvas` 的道具（跟角色一起照 y 排序，`drawProp` 認 `canvas`），台座那格擋路。**互動**：站在雕像前（`nearbyStatue`）按 E、或點雕像（`statueAt`，走到前面）→ `hooks.statue` → `main.ts` 的 `lookStatue` 對話框（`ui.fameStatus`：在公會裡／在城市中／在職／停用／已離開；在職的可以看任務、開委託）；名牌只在附近 4 格內或滑鼠指著才畫。入口的石碑是站點 `fame`（`drawStele`），按 8、底部列「🗿 雕像園」、E 打開 `BUILDERS.fame` 完整名冊（照「在公會裡（`game.onlineUserIds`）→ 在城市中（`presence.ts` 的 `cityUserIds`）→ 在職 → 已停用 → 已離開」排）。shortcut：雕像與花園大小在第一次打開公會時決定，之後新增的人要重新整理才有雕像；花叢可能種在雕像前那格
- `world.ts`（地圖、家具、碰撞、尋路、站點 `INTERACTABLES`、`SEATS`）、`ui.ts`（各站點視窗、布告欄、檔案室看板與詳情、會議桌、酒館〔既有八卦 API〕、對話框）、`art.ts`（素材 `/guild/assets`）、`sfx.ts`（Web Audio 合成音效與背景音樂，開關存 `iini.guild.sfx`／`iini.guild.bgm`、`silence()`）：原型照搬，改了素材路徑、說明文字、Markdown 連結只認 http(s)（站內 `/api/` 附件要帶 token，只顯示文字）

## 慣例與約束

- `@ts-nocheck` 連重複宣告都不報（S130-4 加的 `standUp` 跟原型同名，`vue-tsc` 過了、Vite 轉檔失敗、公會整個打不開）：改這些檔之後要 `npm run build` 或 `npx esbuild src/guild/<檔>.ts --log-level=error` 確認
- shortcut：原型搬過來的檔案開頭都是 `// @ts-nocheck`，還沒補型別；大改哪個檔時再補（新寫的 `main.ts` 也還是 nocheck，因為它呼叫的都是沒型別的模組）
- 素材在 `web/public/guild/`：`assets/`（Ninja Adventure Asset Pack，CC0，`License.txt`）、`fonts/Cubic_11.woff2`（俐方體 11 號，OFL，授權檔同層）
- 公會開著時 CityView `setPaused(true)` 加 `setCovered(true)`（城市照常模擬、不畫，不然慢的電腦公會只剩幾格；swiftshader 量到走一段路從一分鐘變幾秒）；人物、鏡頭停在原地，關掉後接著玩
- 不能改看板、Backlog、工單頁等產品頁面與 `api/internal/issue` 等既有後端行為（需求文件明訂）；公會只是另一個呼叫既有 API 的畫面
- playwright：開發時 `window.__guild`（`{ game, state }`，`main.ts` 設）讀公會狀態（`page.evaluate` 裡 `import('/src/guild/game.ts')` 拿到的可能是另一份模組：HMR 後網址帶 `?t=`）；`SEATS_DEBUG` 是椅子；兩個人要各開一個 `browser.newContext()`。公會的按鍵掛在 window，走去站點要時間（`game.touch` 先走過去才開視窗），等 `#panel-layer` 沒有 `.hidden` 再操作；沒開視窗時按 Esc 會離開公會

## 與上層的關係

由 `views/CityView.vue` 在市政大樓選單（`city/CityCivic.vue`）選了「冒險者公會」時動態 import（第一次打開才載）；後端擬稿端點見 `api/internal/guild/`。
