# IINI City — 3D 城市風專案管理工具

把 Jira 專案 IINI（深耕計畫）搬進自建工具，用簡單幾何方塊風的 3D 城市呈現進度，部署在公司內部主機給團隊共用，最終取代 Jira。

## 來源

使用者口頭需求（2026-10-06 對話）：

- 只做 IINI 深耕計畫；部署給團隊一起用；之後不用 Jira，直接用這個做專案管理；畫風為簡單幾何方塊
- 登入：自建帳密
- 搬遷：可重跑匯入；過渡期重匯時以 Jira 為準（覆寫新工具內的修改）
- 第一版功能：城市畫面、單的新增修改、狀態、負責人（必做），加上 Sprint、2D 看板、即時同步、留言與附件
- 刪除權限：只有 admin，軟刪除
- 部署：公司內部 Linux 主機，docker compose

2026-10-06 實查 Jira（Cloud，REST API v3 + Agile 1.0，設定在 `~/.config/jira.env`：`JIRA_URL`、`JIRA_USERNAME`、`JIRA_API_TOKEN`）：

- IINI 為 team-managed（next-gen）專案，看板 id 34
- 單數：共 840（大型工作 14、Story 305、Feature 45、Task 49、Bug 3、子任務 424）
- 狀態：To Do（new）、IDEA / In Progress / IN REVIEW（indeterminate）、Done（done）
- Sprint：15 個，「IINI 衝刺 15」進行中
- 欄位使用率（最新 100 張）：parent 99%、description 67%、assignee 56%、sprint（customfield_10020）37%、issuelinks 29%、duedate 25%、labels 22%、attachment 7%，留言近乎沒有
- 查單數用 `POST /rest/api/3/search/approximate-count`、列單用 `POST /rest/api/3/search/jql`

技術棧沿用團隊既有專案（讀自 `/home/jason/project/*` 的 go.mod、package.json、docker-compose.yml）：Go + gin + gorm / pgx、PostgreSQL 18、Vue 3 + Vite + TypeScript + naive-ui + pinia。

## 假設

- 專案目錄 `/home/jason/project/iini-city`，後端 `api/`、前端 `web/`、正式環境設定 `deploy/`
- 只做 IINI 一個專案；單號沿用 Jira（`IINI-123`），新單從最大號往下接
- 角色只有 admin、member；member 可新增、修改所有單；刪除只有 admin，一律軟刪除
- 停用帳號會讓該帳號所有登入立刻失效，重新啟用後要重新登入（2026-10-06 使用者決定）
- 系統至少保留一位啟用中的 admin
- 刪除還有子項目（未刪除）的單會被擋下，要先移走或刪掉子項目（2026-10-06 使用者決定）；admin 可救回已刪除的單
- 改類型只檢查未刪除的子項目，救回時再檢查層級（2026-10-06 使用者決定）；所有成員都能刪關聯（2026-10-06 使用者決定）
- Sprint：建立、開始、結束、改日期只有管理員能做（2026-10-29 使用者決定：成員常誤按；原本所有成員都能）；開始時跳對話框選日期區間（預設今天＋原計畫長度），開始後在 Backlog 區塊標題改日期（2026-10-29 使用者決定），名稱、目標與把單排進 Sprint 成員照樣可以；同時只能有一個進行中；只有 Story / Task / Bug / Feature 能排進 Sprint（子任務跟著父層，大型工作不排，照 IINI 衝刺 15 的實際內容）；結束時未 Done 的單由操作者選擇移到 Backlog 或某個未開始的 Sprint（2026-10-06 使用者決定）
- 已結束 Sprint 裡沒 Done 的單算 Backlog；開始 Sprint 一律從今天開始，結束日＝今天＋原計畫長度（沒有就 14 天）——2026-10-29 改成這只是對話框的預設值、API 沒給日期時的預設，可以自己選；已結束 Sprint 裡的單可以改類型，改時移出舊 Sprint（2026-10-06 使用者決定）
- 看板欄位順序照 Jira 看板 34：IDEA → To Do → In Progress → IN REVIEW → Done；卡片顯示子任務完成數
- 優先度沿用 Jira 5 級（Highest～Lowest），預設 Medium；關聯類型沿用 Jira 4 種（Blocks、Cloners、Duplicate、Relates）
- Backlog 依優先度高到低、同優先度依單號舊到新排，每列可直接改優先度；匯入的單全是 Medium，要靠團隊在 Backlog 標出先後（2026-10-30 使用者決定；手動拖拉排序暫不做）
- 檢視者可以看 3D 城市（俯瞰），但不能走進城市；使用者選單也不給檢視者「選擇角色」（角色只在行走時看得到）。只擋前端入口，行走不寫資料；後端 `PUT /me/avatar` 仍允許檢視者（2026-10-30 使用者決定）
- **2026-11-04 使用者改決定：檢視者看不到城市**（上一條的「可以俯瞰」作廢）。頁首「城市」導覽對檢視者隱藏；路由 `/city`、`/city/:key` 加 `meta.writer`，檢視者進 `/city` 導回首頁、進 `/city/:key` 改開那張單的詳情（`/issues/:key`）。只擋前端：城市用的單資料檢視者在清單、看板本來就看得到，後端不另外擋
- 父子層級照 IINI 實際資料：大型工作不能有父層；Story / Task / Feature / Bug 的父層只能是大型工作（可不填）；子任務的父層必填，只能是 Story / Task / Feature / Bug
- 狀態固定為 IINI 現有 5 個，不開放自訂
- 描述存 Markdown；匯入時從 Jira ADF 轉換
- 匯入以 Jira 單號比對、可重複執行；重匯以 Jira 為準，覆寫本地修改
- Jira 使用者匯入成停用帳號，由 admin 啟用並發密碼
- 城市對應：大型工作 = 街區；Story / Task / Feature / Bug = 建築；子任務 = 樓層（已完成樓層數代表進度）；狀態決定外觀（To Do 空地、IDEA 鷹架、In Progress 施工中、IN REVIEW 驗收中、Done 完工）
- 3D 城市只支援桌機，手機用 2D 看板
- 看板與單清單依「所屬大型工作」分區塊（看板是泳道），可切換、預設分區塊、區塊可收合，選擇記在各人瀏覽器；單清單的子任務跟著父層所屬的大型工作；沒有大型工作的放「未分類」排最後；區塊依單數由多到少（跟城市街區一致）（2026-10-07 使用者決定，S8 後追加為 S8.5）
- 即時同步：伺服器只廣播「哪種資料、哪張單變了」，前端自己重新抓；詳細面板開著時別人改了同一張單，只顯示「有人更新了」提示與重新載入按鈕，不自動覆蓋（2026-10-07 使用者決定）
- 沒有子任務、To Do 的建築只畫地基（不畫藍圖樓層）；城市、看板、單清單的負責人篩選列出停用但有單的帳號（2026-10-07 使用者決定，S7 code review 後）
- 實際資料（2026-10-07）建築是 402 棟（Story / Task / Bug / Feature），子任務 425 個是樓層；驗收「840 棟」改以全部真實資料（402 棟、14 個街區＋未分類）量測
- 附件存 docker volume，單檔上限 20MB
- 留言只有作者能改；留言與附件由本人或 admin 刪除，刪了就真的刪掉、不能救回（附件檔案一併移除）（2026-10-06 使用者決定）
- 留言用 Markdown（跟描述同一套渲染）；附件下載一律 `Content-Disposition: attachment` + `nosniff`，只有 png / jpeg / gif / webp 能在頁面上預覽（svg 可夾帶腳本，不預覽）
- Go 測試連 docker 起的測試資料庫；前端測試用 vitest

## 進度表

| ID | 段落 | 狀態 | 依賴 | 驗收（步驟 5 要看到什麼） | commits |
|---|---|---|---|---|---|
| S1 | 專案骨架 | DONE | — | `docker compose up` 後 `curl /healthz` 回 200 且 DB 連線正常；前端頁殼打得開 | 4b825dc642cb6eb9a060e54bf8d69288fbee4904..37bcfae |
| S2 | 帳號與權限 | DONE | S1 | curl 登入拿到 token；密碼錯回 401；member 建帳號回 403；登入頁可登入登出 | 5fe77a7..c76d0f9 |
| S3 | 單的管理 | DONE | S2 | curl 新增、修改、查詢單正確；清單頁可篩選，詳細面板改完能存 | 30fdac0..34ed1c0 |
| S4 | Sprint 與 2D 看板 | DONE | S3 | 建 Sprint、排單、開始 Sprint；看板拖卡片後狀態跟著改 | cc580df..b64bd60 |
| S5 | 留言與附件 | DONE | S3 | 留言、上傳下載附件可用；未登入下載回 401 | 89da71d..a56424b |
| S6 | Jira 匯入 | DONE | S4, S5 | 匯入後 840 單、14 大型工作、15 Sprint 對得上；再跑一次數量不變；Jira 改一張後重跑會更新 | 0cfd106..bef40f7 |
| S7 | 3D 城市 | DONE | S6 | 看到 14 個街區；點建築開詳細面板，改狀態後外觀跟著變；840 棟時實測 FPS 可操作 | c22fce3..252f45c |
| S8 | 即時同步 | DONE | S7 | 兩個瀏覽器，一邊改狀態，另一邊看板與城市 2 秒內更新 | 0fc57bf..68724ee |
| S8.5 | 依大型工作分區塊 | DONE | S8 | 看板分成每個大型工作一條泳道、單清單分成每個大型工作一個區塊（子任務跟著父層），都能切換與收合；拖卡片只改狀態 | a0942c0..5aabad9 |
| S9 | 部署 | DONE | S8.5 | 公司內部主機啟動後，成員從自己電腦登入得了；每日備份檔有產生 | b32c461..1c45108 |
| S10 | 深色模式 | DONE | S9 | 頁首按鈕在跟隨系統／淺色／深色間切換、重新整理後記得；5 個頁面與詳細面板在深色下沒有刺眼的白底或看不見的字；深色時城市變成夜晚、藍圖樓層發亮 | 1cc3185..d38835a |
| S11 | 點數 | DONE | S10 | curl 設定、清空點數正確，大型工作與子任務填點數回 400、改成這兩種類型時點數清空；詳細面板可編輯點數；單清單有點數欄；Backlog 每個 Sprint 與看板標題顯示總點數／已完成點數 | 5b73940..3aaaba6 |
| S12 | 城市反映點數 | DONE | S11 | 點數不同的建築占地看得出大小差別；沒填點數的用預設大小；點數再大也不超出格子 | 646f8b8..27c516f |
| S13 | 城市道路與街道家具 | DONE | S12 | 街區之間與外圍有路，路上有中心虛線與斑馬線，街區外圈有人行道；丁字與十字路口有會換燈的紅綠燈、不站在路中間；路燈夜晚會亮 | 089e693..a0397a3 |
| S14 | 城市第一人稱漫遊 | DONE | S13 | 按「走進城市」再點地面，鏡頭降到人眼高度；鎖定游標用滑鼠轉頭、WASD 走、Shift 跑；建築擋得住、可沿牆滑、空地走得過去、出不了城；準心對準建築有浮框、點了開詳細面板；Q 或按鈕回到俯瞰，鏡頭回到進入前的位置 | 12d0785..a45981a |
| S14.5 | Jira 匯入帶入點數 | DONE | S6, S11 | Jira 有填點數的單匯入後點數一致；Jira 沒填的保留本地填的；大型工作與子任務不帶點數；超出 0～999 的不寫入並列在警告 | 9452349..a462e0c |
| S19 | 城市房子外觀 | DONE | S14 | 建築是 Kenney 零件拼的房子（有窗、一樓有門、蓋完有屋頂），外牆是類型色、未完成樓層仍是藍圖，空地／鷹架／起重機／旗子照舊；點擊開面板、篩選變淡、行走碰撞照常；白天夜晚截圖；FPS 記錄並跟改前約 18（swiftshader）比較 | 9fcbd37..4c72841 |
| S20 | 城市街景裝飾 | DONE | S19 | 街區空地有樹與花台，不壓建築、不在路上、不跟路燈紅綠燈重疊；點不到、篩選不變淡；白天夜晚截圖 | ac0e828..de37d97 |
| S21 | 城市房子改用整棟模型 | DONE | S20 | 蓋好的建築是 Suburban 住宅／Commercial 大樓／摩天樓（依蓋好層數挑），高度等於蓋好層數 × 層高、上面接藍圖樓層；牆是素材原色、點綴色換成類型色；點擊、篩選、碰撞照常；白天夜晚截圖；FPS 記錄 | 4d8e6d5..a456493 |
| S22 | 城市角色與第三人稱視角 | DONE | S21 | 走進城市後按 `V` 切第一／第三人稱；第三人稱看得到自己的角色，站、走、跑動作不同；鏡頭被建築擋住時拉近、不鑽進牆；碰撞、準心點建築開面板、`Q` 回俯瞰照常；白天夜晚截圖 | 0ebd44b..e365bad |
| S23 | 城市路上跑車 | DONE | S22 | 俯瞰與行走都看得到車靠右沿路開、在路口轉彎、紅燈停綠燈走；車不出路面、點不到、篩選不變淡；FPS 跟 S21 比 | 9da2524..2b73d47 |
| S24 | 選角色存在帳號上 | DONE | S22 | 使用者選單「選擇角色」從 12 個角色挑一個，存在帳號上（換電腦也記得）；沒選過的依帳號 id 輪流；城市行走第三人稱看到的是自己選的角色；`PUT /api/me/avatar` 不在清單的名稱回 400、送 null 清回預設、API token 回 403、檢視者可選 | e5c5d56..e37b78b |
| S25 | 城市開車與搶車 | DONE | S23 | 行走中走到車旁按 `F` 上車（路上開著、紅燈停著的都搶得到），那台車離開車流、由 WASD 開（W 油門、S 煞車／倒車、A／D 轉向），鏡頭在車後跟著車頭轉；建築擋得住、可沿牆滑；撞到路上的車會停，車流的車碰到你的車會停下等；再按 `F` 下車，車停在原地，人走不過去（車流穿過停著的車；S27 改成擋車流）；搶走車流的車會補一台，路上車數不變；走路時人走不進車流的車、人站進車道車會停；`Q` 會先下車再回俯瞰 | 8475145..d36bf12 |
| S26 | Backlog 篩選 | DONE | S4 | Backlog 上方可篩類型（多選）、狀態（多選）、負責人（我的／未指派／某人）；每個區塊只顯示符合的單，標題的張數與點數維持整個區塊的（跟看板一樣），篩選中多顯示「符合 n 張」；篩完沒單的區塊顯示「沒有符合的單」；移到別的 Sprint、開始／結束 Sprint 照常 | c9a1251..0dc735c |
| S27 | 城市車跟車都會擋 | DONE | S25 | 路口裡交叉的車不再互相穿過（20 座城市模擬疊車 0）；停著的車擋車流，後面的車排隊等到車被開走；人、你開的車照舊互相擋；車流不會整個卡死（模擬裡每台車都還在動，除了停著的車後面那一串） | 1c4b641..d59a3ed |
| S28 | 城市靠近車的上車提示 | DONE | S25 | 行走時離車 `ENTER_RANGE` 內，準心下方顯示「按 F 上車」；開車中顯示 W／S／A／D／F 的按鍵；走遠、回俯瞰、詳細面板開著時消失 | c117970..7bcc269 |
| S29 | 城市開車撞開別的車 | DONE | S27 | 開車撞到停著的車或車流的車，被撞的車依你的車速彈出去、滑一段慢慢停（可能轉一點角度），你的車減速；車流的車被撞到就離開車流變成停著的車、車流補一台；滑行中撞到建築、別的車、人就停；撞不動（頂到牆）時你也推不動 | 6ac5033..52e4d81 |
| S30 | 城市甩尾與跳躍 | DONE | S29 | 開車按住空白鍵拉手煞車：轉彎時車身打橫側滑、轉得比平常快、車速下降，放開後慢慢拉正；沒按時開起來跟原本一樣；側滑中撞牆、撞車照樣擋住；側滑時路面留下輪胎痕，約 10 秒淡掉；追車鏡頭看得到車身打橫；走路時按空白鍵跳（有跳躍動畫），跳不上建築；開車提示多「空白鍵 手煞車」 | 89ccac3..39ac53c |
| S31 | 城市按 T 開手機 | DONE | S30 | 走路或開車時按 `T` 打開手機、再按一次關掉（俯瞰不能開）；「任務」分頁列出指派給我、還沒 Done 的單（依狀態：進行中 → 驗收中 → 待辦 → IDEA，同狀態由近到遠），每張有單號、標題、狀態、點數、街區、距離（公尺）與「開單」「前往」；「前往」移到那棟門口，開車中先下車；「Sprint」分頁有名稱、剩幾天、我的點數／已完成；手機開著時人不動、游標放開；檢視者看到說明 | 351ed50..2e995c1 |
| S32 | 城市多人在線 | DONE | S8, S29 | 兩個帳號的瀏覽器：一邊走路、開車，另一邊看得到角色、名牌、車並被擋住，左上角在線名單有俯瞰／走路／開車；兩邊同一台車流的車位置一樣，一邊搶車、撞車、下車停車另一邊看得到；主機切背景或關掉後另一邊接手車流照跑；看板頁收不到城市訊息 | d3ccc93..944f4bc |
| S33 | 城市碰撞、真實車速與被撞死 | DONE | S29, S32 | 走路、開車撞到路燈桿、紅綠燈桿、樹幹、花台會停；開車按住油門 1 秒還不到最高速一半；車流綠燈慢慢起步、紅燈前慢慢煞停；站在車道上車流先在人前面煞停、讓約 2 秒後起步把人推到旁邊；站到快車前被撞死，畫面轉灰浮出大字、鏡頭繞著屍體，約 4 秒後在人行道復活；另一個瀏覽器看到倒地；看詳細面板時車一直等不會被撞 | c2999df..aa2bb42 |
| S34 | 城市小地圖 | DONE | S31, S32, S33 | 走路、開車時左下角有圓形小地圖（俯瞰沒有，圖例改成只在俯瞰顯示）：上方是我面對的方向、轉身地圖跟著轉；只看附近，開車時看得更遠；街區、建築依狀態上色，自己在中間（開車換成車的圖示），在線的人是小點；指派給我、還沒 Done 的單有黃框，超出範圍的在邊緣有指向它的箭頭；在手機點任務卡選它，小地圖上那棟（或邊緣的箭頭）閃爍，再點一次取消；手機多一個「圖例」分頁，內容跟俯瞰左下角的圖例一樣；走路、開車時按 `M` 打開全螢幕地圖（再按 M 或 Esc 關），整座城市塞滿畫面、上方固定朝 −z，看得到自己（箭頭指出面對的方向）、在線的人、我的任務黃框、標記的那張閃爍，旁邊有圖例；點建築跳出小卡（單號、標題、狀態）有「開單」「前往」，我的任務多一個「標記」 | cd586a3..d6fdf62 |
| S36 | 頂樓跳傘 | DONE | S32, S33, S34 | 走路時站在蓋好 10 層以上的建築門口，提示「按 R 搭電梯上頂樓」；按 R 畫面變暗、樓層數字往上跳（約 1.6 秒），到了站在頂樓邊緣；空白鍵跳下、R 搭電梯下樓；跳下去先自由落體（比真實慢一點，約 2 秒可反應），空白鍵開傘，開傘後慢慢降落、W／S 加速減速、滑鼠和 A／D 轉向；沒開傘或開太晚、落地太快就死（死亡畫面跟被撞死一樣，在旁邊的人行道復活）；開傘落地就站著繼續走；在線的人看得到你在空中、開傘時頭上有傘；落進樹叢彈出補血零食，大家都能撿 | 97c3bfc..466494a（中間夾著 S35 的 faaacfe 等 10 個） |
| S37 | 補血零食改用 Food Kit 模型、販賣機 | DONE | S36 | 落進樹叢彈出的補血零食改用 Kenney Food Kit 的模型：汽水（+20）、珍珠奶茶（+35）、泡麵（+50），取代程式裡用基本幾何拼的；模型載入前或載入失敗照舊用幾何拼的 | b0739cd..4140060（中間夾著 S35 的 4fbffc4 等 13 個） |
| S38 | 郊區五座聖地 | DONE | S37 | 城外東西南北各一條郊區公路通到一個郊區（只能開車去，到了可以下車走），北邊那條到底分叉，共五座：媽祖廟、山寺、教堂、神社、金字塔；郊區是安全區（不能打、不會受傷），可以照 sansatemple.com、inpeace.online 那樣安靜地做儀式，別人看得到；參拜完補滿血 | | 9ae4e2a..（計畫）、1101787..（實作，2026-11-02 壓成段落 commit 後 rebase） |
| S39 | 高速公路改版：菱形交流道、中央分隔、橫貫城市的高架 | DONE | S35 | 匝道接上高架沒有落差；高架中間有分隔島，兩個方向各走一邊；交流道是菱形：一條地面道路從城市穿過高架下方到外側，高架內外各一上一下兩條匝道，都是同方向分流匯流；另有一條橫貫城市的高架（沿城市較長那邊、在中間那條路正上方），兩端用系統交流道接環線，城裡不設出入口 | bf2f4a1.. |
| S40 | 郊區機場、境外飛機、可以開的飛機 | DONE | S39 | 城市較長那邊的高架外面有一座機場（跑道、滑行道、停機坪、航廈、塔台），環線的交流道道路延伸成聯絡道可以開車過去；境外客機照時間表降落、滑行、停靠、起飛，大家看到一樣；停機坪停一台可以開的小飛機，W／S 油門、A／D 轉彎、空白鍵爬升、Shift 下降，落地太快會墜機，別人看得到；機場位置跟著城市大小往外移 | 3d23748.. |
| S41 | 直升機、客機、小飛機換成現成模型 | DONE | S40 | 直升機、境外客機、可以開的小飛機改用使用者挑的 Poly Pizza 模型（CC-BY 3.0，標示作者）：直升機的旋翼會轉，客機尾翼照航空公司換色；小飛機有起落架、起飛自動收輪；模型還沒載好或載入失敗照舊用基本幾何拼的 | be1f042.. |
| S42 | Backlog 顯示標籤、待確認醒目、標籤篩選 | DONE | S26 | Backlog 每列標題後面顯示標籤；有「待確認」的列標籤是橘色、整列左邊一條橘色邊線；篩選多一個標籤多選，選「待確認」只剩那些單、清掉恢復 | f490f54..51c9702 |
| S43 | 摩托車 | DONE | S41 | 城裡幾個固定地點（路燈旁的人行道）停著摩托車，按 F 騎走；比汽車窄、起步快、轉彎急，轉彎時人車一起往內傾；看得到騎士，可以載一個後座；被撞、燒黑、同步都跟汽車一樣，停車點空了一陣子會補一台 | f490f54.. |
| S44 | 道路換成 Kenney City Kit Roads 的樣式 | DONE | S43 | 城裡的直路、路口、斑馬線用 Kenney 的方格零件拼；環城高架、匝道、橫貫線、地下道、聯絡道保留形狀與開車手感，換成 Kenney 的配色、車道線、淡紫護欄與橋墩；路燈、紅綠燈換成 Kenney 的模型；交流道前加綠色指示牌、施工中的建築旁擺路障 | dd230a7.. |
| S45 | 新車款跑車、換警車模型 | DONE | S43 | 車流裡多了一款黃色跑車，警車換成黑白塗裝、車頂有警示燈的新模型 | 8871d3d.. |
| S46 | 汽車全部換成 Poly Pizza 的模型 | DONE | S45 | 路上的轎車、計程車、休旅車、皮卡、跑車、貨車換成同一位作者（Quaternius）風格一致的模型 | c7cf3e3.. |
| S47 | 車變矮後調開車視角 | DONE | S46 | 開車、騎車時追車鏡頭近一點、往下看一點，整台車在畫面中間偏下、不被操作提示擋住；別人開車時頭上的名牌貼近車頂 | d0c2025.. |
| S48 | 每款車都看得到 | DONE | S45 | 路上每一款車的數量差不多（30 台、8 款就是每款 3～4 台），跑車不會只有一台、被撞爛就整座城找不到 | ce88595.. |
| S49 | 跟隨別人的視角 | DONE | S32 | 俯瞰時，左上在線名單裡在城裡的人旁邊有「跟隨」，按了鏡頭跟在他身後；再按一次、按 Esc、他離開或回俯瞰、自己走進城市就停止，鏡頭回到原本的俯瞰位置 | 050be7d.. |
| S50 | 前往聖地的路各有變化、每座聖地一位 NPC | DONE | S38 | 五座聖地從外環進去的路各不相同：山寺髮夾彎（既有）、媽祖廟穿過牌樓與燈籠走拱橋過水池、教堂林蔭 S 彎接噴水池圓環、神社窄路穿過千本鳥居、金字塔沙丘起伏可以飛起來且有陷沙減速；每座聖地站一位穿著符合風格的 NPC（廟公、僧人、神父、巫女、祭司），走近會面向你打招呼，做儀式時會回應 | 880a680.. |
| S51 | 工單操作優化：快速修改、新增、篩選 | DONE | S3, S4, S8 | 單清單直接改狀態／優先度／負責人，Backlog 直接改負責人與指派給我；新增可填負責人／優先度／Sprint 並連續建單；快捷篩選、清除與保留條件；負責人可複選含未指派，權限與即時同步照常 | 4d3aebe..b35db0c |
| S52 | 遊玩模式開關 | DONE | S38 | build 時沒設 `VITE_PLAY_MODE`（或不是 `on`）：城市只能俯瞰，房子、城裡道路、樹、路燈照常，點房子開單、篩選、圖例可用；路上沒有車、飛機、直升機、販賣機、零食、武器店，高架、機場、郊區外環與聖地不出現，沒有走進城市、在線名單、聊天、手機、小地圖、選角色。設 `on` build 出來跟現在完全一樣 | 4d3aebe.. |
| S53 | 城市居民 | DONE | S32, S35, S52 | 遊玩模式開啟時，街區人行道上有居民走來走去（跟玩家同一套 12 種 Kenney 角色輪流）；附近有人開槍、爆炸、打人、車撞車、居民倒地時，範圍內的居民往遠離的方向跑、跑完回到人行道；居民會被子彈、拳頭小刀、爆炸、高速的車打倒，倒地 10 秒後消失、20 秒後補一個；多人時大家看到同一群居民（主機同步）；遊玩模式關閉時沒有居民 | 417090f.. |
| S54 | 車速降到時速 100、時速表 | DONE | S47 | 汽車極速約時速 100 公里、摩托車約 110（起步加速度不變）；自己開車、騎車時右下角有圓形時速表（0～140 km/h 指針加中間數字，倒車顯示 R），聊天往上讓開；下車、開直升機飛機、當乘客時不顯示 | 28f2cf3.. |
| S55 | 跳車、慣性滑行、撞擊反彈、車身碰撞照實際形狀 | DONE | S54 | 開車、騎車時按 F 跳車：時速 80 以上摔死；20～80 照速度扣血、人往前滾一段；20 以下沒事；車子帶著速度往前滑（約滑 40 公尺才停），別人看到一樣；撞到牆、建築、桿子照力道往回彈、鏡頭震；機車撞得夠重（被擋住的速度換算時速 35 以上）人被甩出去（同跳車）；斜著開時車身沒碰到紅綠燈桿、路燈桿就不會被擋 | a2a6492.. |
| S56 | 通緝與警察 | DONE | S53, S55 | 打倒居民、打倒別的玩家、攻擊警察、在街上開槍、搶車會被通緝（最多三顆星，右上角顯示）；警察看不到你一陣子（星越多越久）或死掉、回俯瞰就消；1～3 星派 1～3 台警車，警察下車拿手槍追著打、警車會撞人；3 星加一架直升機在上空發火箭；警察與警車打得倒、炸得爛；多人時別人看得到追你的警察 | 3a5961c.. |

| S57 | 工單單號複製連結與全頁面檢視 | DONE | S51 | 在任一工單詳情點單號複製可直接開啟的連結；詳情可在側邊面板與全頁面之間切換，從看板、Backlog、城市進入後可返回原面板 | 5a0be06..a9ffdf3 |
| S58 | 工單標籤與 Backlog 操作改善 | DONE | S51, S57 | 詳情標籤改為搜尋浮層（可複選、搜尋不到可建立），列表與 Backlog 標題旁顯示標籤、點標籤快速篩選；負責人與父層改用共用搜尋浮層、可 hover 直接清除；詳情欄位對齊、面板內返回；Backlog 與 Sprint 區塊可收合、拖曳靠近邊緣自動捲動；細節見 `2026-11-03-issue-ui.md` | 07dca46..97e6c26 |
| S59 | 標籤顏色自選 | DONE | S58 | 標籤顏色可自選（10 種色票、沒有橘與紅，全站同名標籤同色）；沒設過的是預設灰色；待確認沿用既有醒目的 warning、不給選；有編輯權限的人可改、檢視者唯讀，別人改了即時同步；新增 `label_colors` 資料表與 `GET/PUT /api/labels/colors` | 627bb21..3f73a48 |
| S60 | 標籤改名與「···」選單 | DONE | S59 | 標籤浮層每列的「···」選單（參考 Notion）可改名稱與顏色；改名一次改掉所有工單上的同名標籤（含已刪除的），新名稱已存在就擋下、不自動合併，有編輯權限的人可改，送出前確認；待確認不能改名；新增 `POST /api/labels/rename`；Jira 重新匯入會還原匯入單的標籤名稱 | c5c9282 |
| S61 | Backlog 篩選與單清單一致 | DONE | S58 | Backlog 篩選列補上「搜尋標題或單號」，欄位順序與單清單一致（搜尋、狀態、類型、負責人、標籤），加「指派給我」「未指派」「清除篩選」快捷按鈕，條件依帳號記在 localStorage | d6e45d7, 2ee2dbb |
| S62 | 點數統一成固定寬度膠囊 | DONE | S51, S61 | Backlog 列、單清單的點數欄、詳情的子任務列的點數統一用 `PointsBadge`：36px 固定寬度（三位數）的灰色膠囊、只有數字、等寬數字；沒估點是淡色虛線的「－」；大型工作不適用、不畫；子任務列的狀態標籤固定 92px 欄寬讓膠囊各列對齊；單清單的點數欄標題與內容置中 | 70b7937..21c1c58 |
| S63 | 花台碰撞與飛機撞樓倒塌 | DONE | S40, S33 | 留白帶花台改貼人行道緣、長邊順著街，碰撞照模型的長方形，花台與建築之間至少 0.9（車 0.6 寬）；飛機撞樓那棟壓成瓦礫、60 秒後原地長回來，多人同步（`cl`），旁邊的人被砸扣血或壓死；同批小改：看板卡片直接改負責人（f20bf20） | |
| S64 | 小飛機載 10 個乘客 | DONE | S40, S35 | 別人開的小飛機停在地上時走過去按 F 上機（駕駛外最多 10 人，`planeride`），跟著飛、空中按 F 跳機可開傘，駕駛墜機陣亡乘客一起陣亡 | |
| S65 | 小飛機撞死人 | DONE | S40, S33 | 低飛、滑行中的小飛機（機身底在人高以內）照車撞人的規則撞到走路的人與居民：夠快撞死、慢的推開；擊殺通知照「撞死」記開飛機的人 | |
| S66 | 共用元件整理 1：issueMeta、狀態與優先度標籤、架構測試 | DONE | S62 | 新增 `issues/issueMeta.ts`（狀態、優先度顯示名稱與色票的單一事實來源）、`StatusTag`／`PriorityTag`；全站 8 個自己對應顏色的地方換成共用元件（選單、單清單分組標題、看板泳道標題、詳情子任務、城市手機、城市地圖）；新增 `architecture.test.ts` 擋下繞過共用元件的寫法（狀態、優先度、點數、標籤顏色，白名單為空）；元件目錄與開發規則寫進 CLAUDE.md；外觀不變（12 張畫面逐像素相同） | ff593aa..2eb0cf5 |
| S67 | 看板卡片資訊密度（Jira 式固定三區） | DONE | S66, S62 | 看板卡片固定三區且每排不換行：標題最多 3 行（超出省略）、單號與類型一排（子任務數靠右）、頁腳一排（負責人縮小、非 Medium 才顯示的優先度標籤、點數膠囊）；優先度從灰色小字換成 `PriorityTag` | 687e9c1 |
| S68 | 單清單「包含已完成」開關、已刪除檢視收進「⋯」選單 | DONE | S51, S66 | 單清單新增「包含已完成」開關（預設不含），有搜尋關鍵字、狀態選 Done、查看已刪除時自動包含；標題顯示「已隱藏 N 張已完成」可一鍵打開；剛改成 Done 的單留在清單裡；admin 的「只看已刪除」改收進「⋯」選單，進入後有「離開」按鈕 | f5a7747 |
| S69 | Backlog 已完成沉底並輕微淡化 | DONE | S61, S68 | Backlog 進行中、未開始的 Sprint 區塊裡，已完成的單排到區塊最下面（各自照優先度、單號排）並整列淡化（滑鼠移上去恢復）；Backlog 區塊本來就不顯示已完成；不加開關 | aa6cd28 |
| S70 | 共用元件整理 2：篩選列 | DONE | S66, S61, S68 | 單清單與 Backlog 的篩選列改用共用的 `FilterBar`（版面、欄位寬度、手機版換行一份），篩選條件的儲存與還原改用 `useFilterPrefs`（單清單的還原邏輯抽成 `listFilter.ts` 並補測試）；架構測試新增兩條規則；外觀不變（8 張畫面逐像素相同，含手機寬度） | 2ec032f..6ff165a |
| S71 | 狀態標籤邊框統一 | DONE | S66 | 狀態標籤全站一律無邊框：單清單分組標題、看板泳道標題、詳情子任務列原本有邊框（naive-ui 預設值的歷史遺留），其餘地方沒有；`StatusTag`、`PriorityTag` 拿掉 `bordered` prop | 見下 |
| S72 | 共用元件整理 3：列的欄寬常數 | DONE | S66, S70 | Backlog 列、詳情子任務列、優先度選單、點數膠囊的固定欄寬收進 `App.vue` 的 `--iini-col-status`／`--iini-col-priority`／`--iini-col-points`，詳情子任務列的狀態欄從 92px 改成跟 Backlog 同一個 108px；架構測試新增一條規則擋下寫死 px | 見下 |
| S73 | 拿掉武器店、子彈無限、警用飛彈什麼都炸 | DONE | S35, S56 | 拿掉市中心武器店與 `city-config.json`；七種武器一進城就全有、備彈無限，打空照樣要換彈匣；警用直升機的飛彈走跟玩家火箭同一套爆炸，炸得到居民、追擊中的警車警察、車流、別的玩家、直升機飛機 | |
| S74 | 火神機砲 | DONE | S35, S73 | 第八種武器：按住每秒 20 發、每發 15 血、射程 60，沒有彈匣不用換；子彈最先打到的是車（車流、別人開的、警車）、直升機（自己的、別人開的、警用）、小飛機，連打夠多發（車 10 發、直升機飛機 20 發）打爆；模型是 Poly Pizza 砲塔拆下的槍 | |
| S75 | 城市頁填滿視窗與載入畫面 | DONE | S21, S34 | 城市頁拿掉標題列、填滿頁首以下整個視窗（路由 `meta.bleed`），篩選與統計改浮在左上角；第一次進城市時工單與模型都還沒好之前，蓋一層「城市建設中…」載入畫面（樓群動畫、進度條） | |
| S76 | 專案（大型工作）篩選 | DONE | S61, S66 | 單清單、Backlog、看板都能依專案（大型工作）篩選，多選、含「未分類」；單清單與 Backlog 跟其他篩選一起記住；單清單的「已隱藏 N 張已完成」只算專案範圍內的 | |
| S77 | 詳情加 Sprint 欄位 | DONE | S76 | 詳情新增 Sprint 欄位（放在點數與負責人之間）：下拉選 Backlog 或進行中、未開始的 Sprint（標籤帶狀態），改了就儲存；大型工作與子任務不顯示，檢視者停用；新增 `stores/sprints`（新增單的 Sprint 下拉也改用它） | |
| S78 | 負責人篩選把子任務也算進去 | DONE | S76 | Backlog 與看板的負責人篩選改成「Story 本身或任一子任務的負責人符合都算」，靠子任務才命中的單標「含我的子任務」；「未指派」只看單本身；清單 API 多回傳 `child_assignee_ids`；單清單不改 | |
| S79 | Backlog 與看板可展開子任務、「子任務負責人也算」開關 | DONE | S78, S77 | Backlog 每列、看板每張卡片可展開子任務（手動點、工具列「展開子任務」整頁展開，一個請求取回）；負責人篩選靠子任務才命中的單自動展開、只列符合的，提示「符合 1／11」不多佔一行（純文字，要看全部按左邊箭頭）；工具列加個人偏好開關「子任務負責人也算」（Backlog 與看板共用）；詳情的 Sprint 欄位位置對所有類型保留（子任務唯讀顯示父層的 Sprint、大型工作寫明不排）；清單 API 的 `parent` 支援多個單號；架構測試擋下漏 import 的 naive-ui 元件 | |
| S80 | 地下道坑道口一片綠 | DONE | S35, S38 | 郊區草地整片鋪在城市底下，地下道坑道挖空的地方看得到它；草地挖掉城市範圍 | |
| S81 | 在單底下新增子任務、大型工作底下新增單 | DONE | S79 | 詳情的「子任務」（大型工作是「底下的單」）區塊標題旁加「＋ 新增子任務」／「＋ 新增單」，開現有的新增單表單、類型與父層先填好（大型工作底下類型可選 Story／Task／Bug／Feature，其他單底下只能選子任務）（標題寫「新增單（IINI-7 底下）」），建立後詳情重新載入；沒有子項目時也顯示這個區塊；子任務底下不能再有、檢視者看不到 | |
| S82 | 關聯改成搜尋選擇 | DONE | S81 | 詳情「新增關聯」的對象從手打單號改成可搜尋的下拉：打標題關鍵字或單號就列出符合的單（類型標籤、單號、標題），選一張；排除自己，已用同一種關聯連著的列出但停用；沒打字時列最新 20 張；搜尋走清單 API 的 `q`，不改後端 | |
| S83 | 環狀線鐵路 | DONE | S40 | 能搭乘的環狀線：四站，三站高架在市區（跨在城市外圍道路上）、一站在機場地下（航廈正下方）；一列兩節的列車照全城時鐘跑時刻表；走樓梯上月台等車、車門開了自己走進車廂、車廂裡自由走動、到站從車門走出去 | |
| S84 | 城市時間軸與日夜（第 1 階段） | DONE | S52, S75 | 遊玩模式（走進城市）的城市照遊戲時間走：現實 1 秒＝遊戲 1 分鐘、一天 24 分鐘，天空、霧、環境光、太陽（顏色、強度、位置）連續變化，日出日落各 90 遊戲分鐘、黃昏偏橘；路燈（燈泡與光暈）、機場燈與航廈塔台玻璃、列車車窗隨夜色漸亮；時間由現實時鐘推算、不用同步（所有人看到同一個時間）；（HUD 時鐘 2026-11-04 拿掉）；開發時網址 `?time=21:30` 固定時刻；俯瞰維持白天／夜晚兩態（跟深淺色）；四季、細節留給第 2、3 階段 | |
| S85 | 城市四季（時間軸第 2 階段） | DONE | S84 | 遊玩模式的城市有四季：照真實日期（氣象季節，交界前後 10 天漸變）、可手動切換（HUD 季節鈕、網址 `?season=`）；草地、樹葉（秋天橘紅黃、冬天沾雪）、地面換色；日照長短與太陽高度隨季節（冬天日短太陽低天灰）；春天下雨、秋天落葉、冬天下雪（粒子），夏天晴；下雨下雪時陰天；天氣由遊戲日期決定、不用同步 | |
| S86 | 看板、Backlog、單上方一致 | DONE | S70, S79 | 三頁共用頁面標題（`PageHeading`：標題一行、說明在下一行、按鈕靠右）與篩選列（`FilterBar`，看板也改用；開關統一放快捷列右邊 `ViewOptions`，順序固定）；間距由共用元件決定、三頁完全一樣；看板補搜尋框、指派給我／未指派／清除篩選，篩選依帳號記住；單的標籤篩選改多選（API `label` 可給多次）；沒有篩選時「清除篩選」停用、有篩選時標題寫「符合 N 張」；「子任務負責人也算」只在負責人篩選選了人時可切 | |
| S87 | 附件像 Jira：貼上、拖曳、直接看 | DONE | S86 | 描述與留言都能貼上（截圖、複製圖片、從檔案總管複製）或拖進檔案：先上傳成附件、在游標處插入（圖片直接顯示、其他檔案是 📎 連結）；附件區可拖檔上傳；圖片點了放大檢視（左右切換、Esc 關），PDF 開新分頁直接看，其他檔案下載；留言裡的附件圖片也顯示；順手修負責人、標籤選單第一次打開時整頁跳到最上面 | |
| S88 | 郊區賽道與多人競賽 | DONE | S38, S50, S32 | 媽祖廟那一邊兩側的空地：一側汽車賽道（平地、上坡、下坡、彎道），一側機車越野賽道（跳台、連續小起伏、括彎），平常可自由練習；手機「賽車」App 發起（選賽道、圈數 1～5），其他人收到邀請按加入，發起人按開始後全員傳送到起跑格、坐進同款賽車，倒數後開跑；依序過檢查點、即時名次，第一名衝線 60 秒後結束、跳成績表；成績不存檔 | |
| S89 | 點數就地編輯、負責人工作量與完成提醒 | DONE | S79, S86 | 列表／Backlog／看板直接編輯點數；詳情子任務可改點數與狀態；Backlog 依負責人分組；看板「⋯」內的管理員統計按子任務分配個人點數；父子點數不一致只提醒，父工單 Done 前確認未完成子工單；詳情主點數元件保留原樣 | 84cf217..dd28517 |
| S90 | 夜間場景與介面辨識度 | DONE | S84, S85, S89 | 夜間加強冷色環境補光與背光面亮度，保留深色天空；城市右上按鈕有主題底色與鍵盤焦點；Backlog 依負責人分區塊預設關閉、保留手動偏好；已完成子任務淡化，hover／focus 時恢復清晰 | 7db61fa..de4c14a |
| S91 | 城市離線名單清理 | DONE | S32 | city-leave 立即發 left；自身斷線清除舊名單；忽略已替換連線的延遲訊息  e2e45d0..9aa4f92 |
| S92 | 神社竹林與教堂庭園樹 | DONE | S50 | 竹叢有竹節與葉片；庭園樹有分枝與錯落樹冠；共用實例幾何與季節配色  e2e45d0..9aa4f92 |
| S93 | 可見天體與有形落葉 | DONE | S84, S85 | 太陽東升西落、夜間月亮星空；日出日落光暈；秋季落葉有葉形而非光點  e2e45d0..9aa4f92 |
| S94 | 附件列外觀整理 | DONE | S87 | 檔案類型圖示、一般字色檔名、次要大小資訊與右側操作；維持權限與預覽下載行為  e2e45d0..9aa4f92 |
| S95 | Backlog 依負責人分區塊以 Story 為主體 | DONE | S89 | 分組時 Story 為主列、該人的子任務以展開區塊樣式（↳）掛在底下可收合，Story 列標本人子任務數與點數小計、可照常拖移改 Sprint；區塊張數／點數仍只算個人工作項 | e2d44a1..4cec882 |
| S96 | 手榴彈蓄力投擲 | DONE | S35 | 長按左鍵蓄力、放開投出；短按近投、1.2 秒蓄滿遠投；有蓄力條，中斷不誤投 | a3742b7..5789d29 |
| S97 | 直升機撞人 | DONE | S65 | 低飛、在動的直升機跟小飛機一樣撞得死走路的玩家與居民，慢的推開 | 9a00c24..5014286 |
| S98 | 交流道間距加大 | DONE | S39 | 菱形交流道每邊每 90 一座（原本 45，兩座只隔約 10、幾乎黏在一起） | 6331869..598e52f |
| S99 | 飛機、直升機撞得到高架鐵路 | DONE | S83 | 鐵路橋墩柱與道床擋小飛機（撞了墜機）與直升機（撞了彈開） | 4eddc38..425130d |
| S100 | 分區塊子任務列上可改、本人 0 標頭、負責人選單依名字排 | DONE | S95 | 分區塊的子任務（SubtaskRow）可在列上改狀態點數負責人；自己負責但子任務都不是自己的單顯示本人 0 標頭；分區塊開關推版後重設一次；負責人選單不把目前選中的移到最前 | 3190080..a7a79be |
| S101 | 單清單父子列、上方分頁與到期日 | DONE | S100 | Backlog 風格緊湊列、共用 SubtaskRow、保留表頭；預設展開與子負責人開關；父子完成列不淡化；上方分頁；年月日日期僅逾期紅色 | a6d6623..64700aa |
| S102 | 賽車中死掉在賽道重生 | DONE | S88 | 比賽還沒跑完時死掉，4 秒後在最後過的檢查點換一台同款的車接著跑，不回城裡人行道 | d2b3e61..3600531 |
| S103 | 賽車檢查點看得出來 | DONE | S88 | 下一個檢查點立發亮拱門（終點綠色），過了畫面中間閃「✓ 檢查點 n / 7」、計分板顯示檢查點進度 | 4a35231..d728d32 |
| S104 | 比賽車種限制 | DONE | S88 | 汽車賽道只能開汽車、越野賽道只能騎機車才算在賽道上（報名、上起跑格）；比賽中死掉重生只換同款 | f41eb5d..461fac4 |
| S105 | 開車、騎車第一人稱 | DONE | S25 | 開車、騎機車時按 V 在追車鏡頭與駕駛座第一人稱之間切換（預設追車） | e9a2a7f..3bb6427 |
| S106 | 同車共犯、機車後座 | DONE | S56 | 同一台載具上有人被通緝，駕駛、乘客都跟著通緝（共犯）；駕駛不開了乘客跟著下車，機車騎士死了後座跟著摔死 | 3285b53..9840d5f |
| S107 | 列車玻璃車頂 | DONE | S83 | 環狀線列車車頂改成半透明玻璃 | 3285b53..9840d5f |
| S108 | 乘客往上瞄、第一人稱車內與機車傾斜 | DONE | S105 | 乘客往上看得到頭上的直升機、停手不轉回去；第一人稱補儀表罩、會動的錶、機車大燈罩前叉後照鏡；機車轉彎鏡頭跟著傾 | 24ace19..0efe420 |
| S109 | 工單與 Backlog 個人排序、互動式導覽 | DONE | S101 | 點表頭排序；兩頁拖整列保存個人排列；Backlog 同區塊個人排序、跨 Sprint 維持團隊排程；排序選單可恢復預設與重看新手導覽 | c6cc2e1..390e160 |
| S110 | 工作指南、開票提示與完整新手導覽 | DONE | S109 | 右上角書本入口、八篇白話指南與搜尋；共用六種票種知識；新增單僅提示用途、描述編輯才提供撰寫提示；角色分流及不寫入業務資料的導覽練習 | 7c9d609..9d1dbea |
| S111 | 八種工作面向的具體開票範例 | DONE | S110 | UI/UX、前端、後端、維運、PM、QA、文件研究與跨職能合作可切換查看；每例有標題、工作與完成條件；指南、描述提示及導覽共用案例 | cf3e95a..f0b1064 |
| S112 | 專案部署環境與已完成父工單追蹤 | DONE | S111 | 環境名稱與選填網址；總覽跨專案分區、篩選／分頁；不需部署；矩陣只讀；子任務不另選；共用工作清單與負責人選項 | `36cfffb` |
| S113 | 新手完整流程、排查指南與操作示範 | DONE | S112 | 完整交付情境／搜尋別名；部署導覽與連續練習；九種可手動切換的瀏覽器示意動畫，含拖曳與完成後的結果 | `c575667` |
| S114 | 附件上傳與貼圖的操作示範 | DONE | S113 | 新文章「怎麼附上截圖與檔案？」；示範把檔案拖進附件區、在描述貼上截圖（上傳中→圖片標記→儲存後顯示圖片並列進附件），最後提示留言也能貼圖 | e06c4d5..c3a447e |

- 狀態只有 `TODO`、`IN_PROGRESS`、`BLOCKED`、`DONE`；同一時間最多一段 `IN_PROGRESS`
- 下一段：由上往下第一個 `TODO`，而且它依賴的段落都已 `DONE`。有段落 `BLOCKED` 時先停下來問使用者，不自己跳去做別段
- 開工：`~/.claude/scripts/check-claude-md.sh --start-segment` 記起點；這段標 `IN_PROGRESS`，commits 欄先填 `<起點>..`（短 SHA；起點是空樹時填它印出的完整 SHA；回頭做 `BLOCKED` 過的段落時，欄裡原本的起點保留不改）；該段有「開工前提」就先查完，結果寫進「段落與小任務」該段底下。這些改動跟第一個小任務的 commit 一起送
- 每個小任務：照「段落與小任務」列的做，實作、驗證、commit，commit 訊息第一行結尾帶編號（例如 `（S2-1）`）。可用 `SKIP_DOC_CHECK=1` 先跳過 CLAUDE.md 檢查，gate 會記帳。測試照文件裡的測試清單加；想加清單以外的測試，先問使用者
- 小任務 commit 了不等於段落完成。小任務全部 commit 完，而且 SKIP 欠下的 CLAUDE.md 都補上了，才對整段跑步驟 3–8，範圍從表上這段的起點算。最後一個小任務用正常 commit；補 SKIP 改過的目錄的 CLAUDE.md 時，用 `git diff <起點> -- <目錄>` 看整段改了什麼，不要只看這次 staged 的（gate 只查 CLAUDE.md 有沒有一起送，不查寫了什麼）。步驟 6、7、8 的 commit 訊息第一行結尾帶段落編號（例如 `（S2）`）
- 標 `DONE`：步驟 3–8 全部跑完才標；commits 欄補上終點（標 `DONE` 之前最後一個 commit 的短 SHA，所以標 `DONE` 的 commit 自己不在範圍內），跟步驟 7、8 的 commit 一起送，7、8 都沒改檔就單獨開一個 docs commit。標到表上每段都 `DONE` 的那個 commit，刪掉根目錄 CLAUDE.md 的指路那段
- 接手：`IN_PROGRESS` 那段就是目前這段。拿「段落與小任務」的清單對 `git log --oneline <表上這段的起點>..HEAD` 裡結尾帶 `（S2-` 的 commit（不加範圍會對到別份文件的同編號 commit）。
  **前綴是「這一段自己的 ID 加一個 `-`」**，不是固定字串：插隊進來的 `S2.5` 要找的是 `（S2.5-`，
  拿 `（S2-` 去比對不到它，拿 `（S2` 又會把 S2.5 的 commit 誤算成 S2 的，還沒 commit 的小任務先做完。小任務都做完了，再看同一範圍裡有沒有帶 `（S2）` 的 commit：有，代表步驟 6 之後的步驟做到一半；沒有就從步驟 3 開始
- `BLOCKED` 用在這段要先停：外部卡住（等使用者決定、環境壞了），或使用者要先做別的事（別段、臨時修 bug）。狀態格寫 `BLOCKED` 和原因，外部卡住時停下來問使用者。先停之前，用正常 commit 補完這段 SKIP 欠下的 CLAUDE.md（不然 `--start-segment` 會拒絕）；回頭做這段時，範圍一樣從表上這段的起點算。依賴還沒完成的段落維持 `TODO`
- 做到一半冒出新工作：先問使用者，同意才加一列 `TODO` 排進該在的位置；ID 不重編，插在中間用 `S2.5`。
  **同一批要在「段落與小任務」補上這一段的小任務**（名稱、要動的檔案、驗證方式、commit 訊息）——
  只加表上那一列的話，接手的 session 照上面「接手」那條去對 commit，清單本來就是空的，
  它會判定「小任務都做完了」而直接跳到步驟 3，整段程式碼從頭到尾沒人寫。
  沒有小任務條目的段落不得標 `IN_PROGRESS`
- 每列一行，細節寫進 commit 訊息

## 段落與小任務

假設見上方「假設」一節。

### S1 專案骨架

- **S1-1** 建立 git repo、docker-compose（postgres:18）、Go API 骨架（gin、`/healthz` 含 DB ping、migration 機制）
  - 檔案：`.gitignore`、`docker-compose.yml`、`api/cmd/server/`、`api/internal/db/`、`api/migrations/`；本設計文件與根目錄 `CLAUDE.md` 一起 commit；`--start-segment` 在 `git init` 之後跑
  - 驗證：`docker compose up -d` 後 `curl localhost:8080/healthz` 回 200，停掉 DB 時回非 200（骨架無業務邏輯，用 curl 驗比寫測試合適）
  - commit：`chore: 建立專案骨架與 API 健康檢查（S1-1）`
- **S1-2** 建立 Vue 前端骨架（vite + ts + naive-ui + pinia + router，`/api` 走 dev proxy）
  - 檔案：`web/`
  - 驗證：`npm run build` 成功；dev server 開頁看得到頁殼並截圖到 `.screenshots/`（只有頁殼，無邏輯可測）
  - commit：`chore: 建立前端骨架（S1-2）`

### S2 帳號與權限

- **S2-1** 新增帳號資料表、登入 / 我的資料 / 改密碼 API、admin 管帳號 API、建第一個 admin 的 CLI
  - 檔案：`api/migrations/`、`api/internal/auth/`、`api/internal/user/`、`api/cmd/admin/`
  - 驗證：先寫 `api/internal/auth/auth_test.go` 確認失敗再實作，`go test ./internal/auth/...`；再 curl 登入
  - commit：`feat: 新增帳號登入與權限（S2-1）`
- **S2-2** 新增登入頁、路由守衛、成員管理頁
  - 檔案：`web/src/views/LoginView.vue`、`web/src/views/MembersView.vue`、`web/src/stores/auth.ts`、`web/src/router/`、`web/src/api/`、`web/src/components/`（使用者選單與改密碼）
  - 驗證：playwright 登入、登出、未登入被導回登入頁，截圖到 `.screenshots/`
  - commit：`feat: 新增登入頁與成員管理（S2-2）`

### S3 單的管理

- **S3-1** 新增單的資料表與 API（類型、狀態、優先度、父層、負責人、回報人、標籤、到期日、Markdown 描述、關聯；admin 軟刪除）
  - 檔案：`api/migrations/`、`api/internal/issue/`
  - 驗證：先寫 `api/internal/issue/issue_test.go`，`go test ./internal/issue/...`；再 curl CRUD
  - commit：`feat: 新增單的資料模型與 API（S3-1）`
- **S3-2** 新增清單頁與詳細面板
  - 檔案：`web/src/views/IssueListView.vue`、`web/src/issues/IssueDetail.vue`、`web/src/issues/IssueCreateModal.vue`、`web/src/api/issues.ts`、`web/src/stores/people.ts`
  - 驗證：playwright 篩選、開詳細、改欄位存檔後重整仍在
  - commit：`feat: 新增單的清單與詳細面板（S3-2）`

### S4 Sprint 與 2D 看板

- **S4-1** 新增 Sprint 資料表與 API（建立、開始、結束、排單）
  - 檔案：`api/migrations/`、`api/internal/sprint/`
  - 驗證：先寫 `api/internal/sprint/sprint_test.go`，`go test ./internal/sprint/...`
  - commit：`feat: 新增 Sprint API（S4-1）`
- **S4-2** 新增看板頁、Backlog 與 Sprint 規劃頁
  - 檔案：`web/src/views/BoardView.vue`、`web/src/views/BacklogView.vue`、`web/src/sprints/CompleteSprintModal.vue`、`web/src/api/sprints.ts`
  - 驗證：playwright 拖卡片換欄後重整狀態仍正確
  - commit：`feat: 新增 2D 看板與 Backlog（S4-2）`

### S5 留言與附件

- **S5-1** 新增留言與附件的資料表與 API（附件存 volume，上限 20MB）
  - 檔案：`api/migrations/`、`api/internal/comment/`、`api/internal/attachment/`
  - 驗證：先寫 `comment_test.go`、`attachment_test.go`，`go test ./internal/comment/... ./internal/attachment/...`
  - commit：`feat: 新增留言與附件 API（S5-1）`
- **S5-2** 詳細面板加上留言串與附件上傳
  - 檔案：`web/src/issues/IssueDetail.vue`、`web/src/issues/CommentThread.vue`、`web/src/issues/IssueAttachments.vue`、`web/src/issues/markdown.ts`、`web/src/api/client.ts`
  - 驗證：playwright 留言、上傳、下載
  - commit：`feat: 詳細面板加入留言與附件（S5-2）`

### S6 Jira 匯入

開工前提：查清 Jira ADF 格式、附件下載 API、使用者 email 是否可見（隱私設定可能藏起來），結果寫在本段底下。

開工前提查證結果（2026-10-07，唯讀查 Jira）：

- 資料量：840 張單（單號 IINI-1～859，有空號）、151 則留言（都內嵌在 `fields.comment.comments`，不用另外分頁）、100 個附件（共 31MB，最大 3.9MB，沒有超過 20MB）
- 使用者：單與留言上出現 10 位，**只有 1 位拿得到 email**（其他被 Jira 隱私設定藏起來）；displayName 都是 `henry.hung`、`yuying` 這種形式
- ADF 用到的節點：doc、paragraph、text、hardBreak、heading、bulletList、orderedList、listItem、taskList、taskItem、codeBlock、blockquote、rule、table / tableRow / tableHeader / tableCell、inlineCard、blockCard、mediaSingle、mediaGroup、media、emoji；mark：strong、em、code、strike、link、underline、textColor
- 內嵌圖片（media）39 處，34 處的 `attrs.alt` 是附件檔名
- 附件下載：`GET /rest/api/3/attachment/content/{id}`（Basic Auth，會轉址到 media 服務）
- Sprint：Jira 欄位 `customfield_10020` 是陣列（一張單待過的所有 Sprint，240 張有多個）；15 個 Sprint（14 closed、1 active，看板 34）；子任務 405 張也帶這個欄位（Jira 讓子任務沿用父層）
- 狀態：Done 721、IDEA 79、In Progress 20、IN REVIEW 20；優先度全是 Medium；關聯 Relates 272、Blocks 24、Cloners 2
- 時間格式：單與留言 `2026-03-09T10:00:50.994+0800`；Sprint `2026-03-09T02:00:50.994Z`

使用者決定（2026-10-07）：

- 撞號（新工具自己開的單佔了 Jira 的單號）就整批中止、不寫任何資料，回報撞號清單；過渡期建議只在 Jira 開單
- 上次匯入後在 Jira 被刪除或搬走的單：不動，只列在匯入報告
- 成員用 Jira displayName 轉小寫當帳號；已有同名帳號就接上（不改密碼、角色、啟用狀態），沒有就建成停用帳號等 admin 啟用
- 描述與留言裡的內嵌圖片轉成文字「📎 附件：檔名」，圖片本身在附件區看

使用者決定（2026-10-07，S6 code review 後）：

- 過渡期在新工具裡刪掉的 Jira 資料（單、留言、附件、關聯），重匯時都會回來（Jira 為準）
- Jira 上已刪的留言、附件、關聯，跟單一樣只列在匯入報告、不刪（關聯因此也記 `jira_id`）
- 新工具自己開又刪掉的單仍佔單號：撞號清單標「（已刪除）」，處理步驟寫進部署文件（S9-2）
- 同名接上的成員列在匯入報告，正式匯入前先試跑確認

注意（S4 code review）：Jira 的子任務會繼承父層的 sprint 欄位，匯入時只能替 Story / Task / Bug / Feature 寫 `sprint_id`；`complete` 搬單不分類型，DB 也沒有限制。

注意（S5 code review）：匯入附件時 `storage_key` 要用跟 `attachment.newKey` 相同的 32 字元 hex（下載時會檢查格式，不符就 404）；`content_type` 要跟 `save()` 一樣用 `http.DetectContentType` 從內容判斷，不要用 Jira 給的 mimeType；檔名要比照 `cleanFilename`。

- **S6-1** 新增匯入程式：使用者、Sprint、單、父層、關聯、標籤；ADF 轉 Markdown；以 Jira 單號 upsert
  - 檔案：`api/cmd/import-jira/`、`api/internal/importer/`
  - 驗證：先寫 `api/internal/importer/importer_test.go`（固定樣本資料），`go test ./internal/importer/...`；再對真實 IINI 實跑並核對數量
  - commit：`feat: 新增 Jira 匯入（S6-1）`
- **S6-2** 匯入留言與附件
  - 檔案：`api/internal/importer/`
  - 驗證：`importer_test.go` 加案例；實跑後抽查有附件的單
  - commit：`feat: Jira 匯入加入留言與附件（S6-2）`

### S7 3D 城市

- **S7-1** 新增城市佈局純函式（街區排列、樓層數、狀態對應外觀）
  - 檔案：`web/src/city/layout.ts`
  - 驗證：先寫 `web/src/city/layout.test.ts`，`npx vitest run src/city`
  - commit：`feat: 新增城市佈局計算（S7-1）`
- **S7-2** 新增 Three.js 城市場景（方塊建築、拖曳旋轉、滾輪縮放、點擊開詳細面板、依 Sprint / 負責人篩選）
  - 檔案：`web/src/city/CityScene.ts`、`web/src/views/CityView.vue`
  - 驗證：playwright 截圖、點建築開面板；量測 840 棟時的 FPS（3D 畫面無法用單元測試驗）
  - commit：`feat: 新增 3D 城市畫面（S7-2）`

### S8 即時同步

- **S8-1** 新增 WebSocket 廣播（單、Sprint、留言變更）
  - 檔案：`api/internal/realtime/`
  - 驗證：先寫 `api/internal/realtime/hub_test.go`，`go test ./internal/realtime/...`
  - commit：`feat: 新增即時同步廣播（S8-1）`
- **S8-2** 前端訂閱廣播並更新資料
  - 檔案：`web/src/realtime.ts`、`web/src/api/client.ts`、`web/src/App.vue`、各 view 與 `web/src/issues/IssueDetail.vue`（詳細面板的提示）
  - 驗證：playwright 開兩個 browser context，一邊改另一邊 2 秒內更新
  - commit：`feat: 前端接上即時同步（S8-2）`

### S8.5 依大型工作分區塊

（2026-10-07 使用者在測試看板與單清單後追加）

- **S8.5-1** 清單 API 加 `epic_key`（所屬大型工作：Story 層級是父層、子任務是祖父層、大型工作與沒有父層的是空值）
  - 檔案：`api/internal/issue/handlers.go`、`api/internal/issue/issue.go`
  - 驗證：先在 `api/internal/issue/issue_test.go` 加案例，`go test ./internal/issue/...`；再 curl 抽查真實資料
  - commit：`feat: 清單 API 回傳所屬大型工作（S8.5-1）`
- **S8.5-2** 共用分組函式與看板泳道（每個大型工作一條泳道橫跨 5 欄、可收合；分區塊開關記在 localStorage；拖卡片只改狀態）
  - 檔案：`web/src/issues/groupByEpic.ts`、`web/src/views/BoardView.vue`、`web/src/api/issues.ts`
  - 驗證：先寫 `web/src/issues/groupByEpic.test.ts`，`npm test`；再 playwright 看泳道、拖卡片、切換與收合
  - commit：`feat: 看板依大型工作分泳道（S8.5-2）`
- **S8.5-3** 單清單依大型工作分區塊（區塊標題點了開那張大型工作；每個區塊各自分頁）
  - 檔案：`web/src/views/IssueListView.vue`
  - 驗證：playwright 看分組、子任務歸屬、切換與收合、篩選後分組仍正確（畫面行為，無單元測試可測）
  - commit：`feat: 單清單依大型工作分區塊（S8.5-3）`

### S9 部署

開工前提（使用者 2026-10-07 決定）：
- 主機：`jason10225@192.168.50.155`，放在 `/srv/iini-city/`；程式 clone 到 `/srv/iini-city/app`，附件 `/srv/iini-city/attachments`，備份 `/srv/iini-city/backups`（子資料夾名稱是假設）
- 資料庫：測試站既有 PostgreSQL `192.168.50.149`，資料庫 `iini` 已建好、owner 是 `pd`，API 用帳號 `dev` 連；所以 compose 不起資料庫容器。`dev` 不是 owner，要確認它在 `public` schema 有 CREATE 權限，migration 才建得了表
- 先用 http（port 80），沒有網域；之後有網域再補 https
- 備份每日一次（`pg_dump` + 附件目錄打包），保留 30 天
- 登入失敗次數限制、清理過期 session 不在這段做（內網、9 位成員）；之後要再加

- **S9-1** 新增正式環境 compose（nginx 提供前端並代理 API、資料 volume、每日 `pg_dump` 備份）
  - 檔案：`deploy/`；nginx 要給 `/api/ws` 設 `proxy_http_version 1.1`、`Upgrade` / `Connection` 標頭、`proxy_read_timeout 120s`（S8 code review）；API 只開一個程序（即時同步的 Hub 在記憶體裡）
  - 驗證：在公司內部主機實跑，從另一台電腦登入；確認備份檔產生（部署設定只能實機驗）
  - commit：`feat: 新增正式環境部署設定（S9-1）`
- **S9-2** 撰寫部署與匯入操作文件（2026-10-07 已先寫好 S9-1 之前的規劃版 `docs/deploy.md` 與 `README.md`，S9-2 要依 S9-1 實際做法更新並照文件走一次）
  - 檔案：`docs/deploy.md`；要寫：Jira 匯入步驟（先 `-dry-run` 確認同名接上與撞號）、撞號的處理（新工具自己開的單要先在 DB 永久刪除或改號，含已軟刪除的）
  - 驗證：照文件在乾淨環境走一次
  - commit：`docs: 新增部署文件（S9-2）`

### S10 深色模式

使用者 2026-10-08 決定：預設跟隨系統；切換放在頁首右上的圖示按鈕（點一下輪流「跟隨系統 → 淺色 → 深色」，滑鼠移上去顯示目前模式）；深色時 3D 城市是夜晚（天空、地面深藍黑、月光，建築顏色不變，藍圖樓層發亮）。選擇存在這個瀏覽器（localStorage）。

- **S10-1** 新增主題切換並讓各頁支援深色
  - 檔案：`web/src/stores/theme.ts`（新）、`web/src/App.vue`（`n-config-provider` 換 `darkTheme`、頁首按鈕、全域顏色變數）、各頁與元件把寫死的淺色換成顏色變數（`views/` 的 Board、Backlog、IssueList、City，`issues/` 的 IssueDetail、CommentThread、IssueAttachments）
  - 驗證：`npm test && npm run build`；playwright 在淺色與深色下各截 5 個頁面與詳細面板，切換後重新整理仍記得
  - commit：`feat: 新增深色模式切換（S10-1）`
- **S10-2** 深色時 3D 城市改成夜晚
  - 檔案：`web/src/city/CityScene.ts`（`setTheme`：換天空與燈光，再用同一份佈局重建，人行道與藍圖的顏色在建立時決定；鏡頭不動）、`web/src/views/CityView.vue`（跟著主題呼叫、圖例顏色）
  - 驗證：`npm test && npm run build`；playwright 開 WebGL 截淺色與深色的城市，切換時鏡頭不跳
  - commit：`feat: 深色模式的夜晚城市（S10-2）`
- 不新增測試（行為在畫面上，用截圖驗）

### S11 點數

使用者 2026-10-08 決定：Story / Task / Bug / Feature 可以填點數，大型工作與子任務不行；任意非負數字，可留空；改類型成大型工作或子任務時自動清空（跟移出 Sprint 一樣）；Jira 匯入不帶點數（IINI 的 `customfield_10016` Story point estimate 沒有單填過，不帶入重匯才不會清掉本地填的點數；2026-10-15 S14.5 改為帶入）；詳細面板編輯、單清單一欄、Sprint 顯示總點數／已完成點數；3D 城市用建築占地反映點數（高度已是子任務數）。

2026-10-28 使用者改決定：子任務也能填點數（前端、後端各自估），只剩大型工作不行；改類型成子任務時保留點數；Story 詳細面板顯示「子任務合計 X 點／本單 Y」，對不上只提示、不擋存檔；Sprint 與看板的點數照舊只算 Story / Task / Bug / Feature，子任務不重複計；Jira 匯入也帶子任務的點數（規則同 Story）。

假設：範圍 0～999、最多一位小數，空白代表未估；「已完成點數」只算 Done 的單，沒填點數的單不計入加總；建立單的視窗不加點數欄，建好後在詳細面板填。

- **S11-1** 後端新增點數欄位
  - 檔案：`api/migrations/`（新 migration：`issues.story_points NUMERIC(4,1)` 可為空、`CHECK (story_points >= 0)`，並在 `migrations.go` 註冊）、`api/internal/issue/issue.go`（model 與 `summaryJSON` 加 `story_points`）、`api/internal/issue/handlers.go`（新增、修改時驗證，送 null 清空；改類型成大型工作或子任務時清空）
  - 驗證：先在 `api/internal/issue/issue_test.go` 寫會失敗的案例，`go test ./internal/issue/...`；再 `docker compose up -d --build api` 用 curl 打真實 API（`iini` 庫）
  - commit：`feat: 單新增點數欄位（S11-1）`
- **S11-2** 詳細面板編輯點數、單清單加點數欄
  - 檔案：`web/src/api/issues.ts`、`web/src/issues/IssueDetail.vue`、`web/src/views/IssueListView.vue`
  - 驗證：`npm test && npm run build`；playwright 在 `iini` 庫編輯一張單的點數、清空，看清單欄位（畫面行為，無單元測試可測）
  - commit：`feat: 詳細面板與單清單顯示點數（S11-2）`
- **S11-3** Sprint 顯示點數加總
  - 檔案：`web/src/sprints/points.ts`（新）、`web/src/views/BacklogView.vue`（每個 Sprint 區塊標題）、`web/src/views/BoardView.vue`（進行中 Sprint 標題）
  - 驗證：先寫 `web/src/sprints/points.test.ts`，`npm test`；再 playwright 截 Backlog 與看板標題
  - commit：`feat: Sprint 顯示點數加總（S11-3）`

### S12 城市反映點數

- **S12-1** 建築占地依點數變大
  - 檔案：`web/src/city/layout.ts`（`Building` 加占地尺寸：一格 `CELL` = 3，目前固定 `BUILDING_SIZE` = 2，改成依點數約在 1.2～2.6 之間、沒填用預設、有上限）、`web/src/city/layout.test.ts`、`web/src/city/CityScene.ts`（各部位照占地畫）、`web/src/views/CityView.vue`（圖例說明）
  - 驗證：先在 `layout.test.ts` 寫會失敗的案例，`npx vitest run src/city`；再 playwright 開 WebGL 截淺色與深色城市
  - commit：`feat: 城市建築占地反映點數（S12-1）`

### S13 城市道路與街道家具

使用者 2026-10-08 要求：城市加上道路與路邊裝飾（紅綠燈、人行道、斑馬線之類）。長期方向是第一人稱走進城市、建築換成寫實外觀；使用者決定這輪只做道路，寫實建築與第一人稱各自另開段落、先寫設計。寫實建築要**保留進度語意**（類型色當外牆主色、未完成樓層仍是藍圖、起重機與旗子照留，只加窗戶、屋頂等細節）。

假設：街道家具照真實比例（1 單位約 3.75 公尺），之後第一人稱不用重做；是環境不是單，不能點、篩選時不變淡；紅綠燈全城同步、東西向與南北向輪流放行。

- **S13-1** 道路與街道家具
  - 檔案：`web/src/city/layout.ts`（`roads`、`intersections`：街區之間與外圍一圈的路網；`signals`：紅綠燈站哪個轉角）、`web/src/city/layout.test.ts`、`web/src/city/CityScene.ts`（人行道緣、中心虛線、斑馬線、路燈＋夜晚光暈、會換燈的紅綠燈）
  - 驗證：`npm test && npm run build`；playwright 開 WebGL 截淺色與深色的全景與路口近景，讀紅綠燈顏色確認會換相位
  - commit：`feat: 城市加上道路與街道家具（S13-1）`

### S14 城市第一人稱漫遊

使用者 2026-10-13 決定：第一人稱漫遊先做，寫實建築排在後面。設計經使用者同意（2026-10-13）：

- 進出：城市右上角「走進城市」按鈕 → 游標變十字，點地面一處（點到建築就落在最近的可走位置）→ 鏡頭降到那裡的人眼高度（1.6 公尺 ≈ 0.43 單位）、面向城市中心。「回到俯瞰」按鈕或行走中按 `Q` 離開，鏡頭回到進入前的俯瞰位置與目標點。行走時俯瞰的 OrbitControls 停用
- 操作：點畫面鎖定游標（three 的 `PointerLockControls`），滑鼠轉頭、上下看有限制不會翻轉；WASD／方向鍵移動、Shift 跑步。速度取好走而非寫實：走路約 4 單位/秒、跑步 2.5 倍。`Esc` 由瀏覽器解鎖，解鎖後畫面中央顯示「點一下繼續走 · Q 回到俯瞰」
- 點建築：畫面中央有準心，對準 30 單位內的建築時建築變亮、顯示跟俯瞰一樣的資訊浮框；左鍵開詳細面板並自動解鎖，關掉面板後點畫面繼續走
- 碰撞：有樓層或鷹架的建築用占地方框（`Building.size` 加人的半徑）擋住，撞到沿牆滑；To Do 空地只有地基，走得過去；路燈、紅綠燈不擋；城市外圍邊界擋住
- 畫面：行走時相機 near 0.05、fov 70，霧拉近讓遠處淡出；街區路牌只顯示約 40 單位內的。篩選照常生效：被篩掉的建築一樣變淡、對準不到
- 重建（即時同步、換主題）時人留在原地、維持行走；原地被新建築占住就推到最近的可走位置

假設：碰撞只看 layout 的 2D 占地方框，不對網格做 raycast；只支援桌機鍵盤滑鼠。

S14 code review 後使用者決定（2026-10-13）：行走中開了詳細面板時暫停行走（移動鍵、Q 都交給面板，關掉面板後點畫面繼續走）；被篩選變淡的建築會擋住準心（跟碰撞一致，不會隔牆對到後面那棟）。使用者試走後回報「比例太奇怪」，同段一起調成真實比例：街區墊高約 19 公分、路面標線約 2 公分厚、紅綠燈約 4 公尺高，行走的視角以水平 90° 為準換算（寬畫面不會像魚眼）。

- **S14-1** 行走的移動與碰撞（純函式）
  - 檔案：`web/src/city/walk.ts`（`blockers(layout)`：擋路的方框；`moveWithin(pos, dx, dz, boxes, bounds)`：沿牆滑、不出邊界；`landingSpot(point, boxes, bounds)`：落地點在方框裡就推到最近的可走位置）、`web/src/city/walk.test.ts`
  - 驗證：先寫會失敗的測試，`npx vitest run src/city`；`npm run build`
  - commit：`feat: 城市行走的移動與碰撞計算（S14-1）`
- **S14-2** 進出行走模式與移動
  - 檔案：`web/src/city/CityScene.ts`（`enterWalk` / `exitWalk`、落地選點、`PointerLockControls`、鍵盤移動接 `moveWithin`、near / fov / 霧、路牌依距離顯示、重建時保持行走）、`web/src/views/CityView.vue`（「走進城市」「回到俯瞰」按鈕、選點提示、解鎖提示、`Q` 鍵）
  - 驗證：`npm test && npm run build`；playwright 開 WebGL：進入行走、按鍵走一段截圖、撞建築位置不穿過、按 Q 回俯瞰鏡頭回原位
  - commit：`feat: 城市可以走進去用第一人稱漫遊（S14-2）`
- **S14-3** 準心對準建築與開詳細面板
  - 檔案：`web/src/city/CityScene.ts`（以畫面中央 raycast、30 單位內、對準變亮、`hover` 浮框位置在準心旁、左鍵 `pick` 並解鎖）、`web/src/views/CityView.vue`（準心）
  - 驗證：`npm test && npm run build`；playwright：對準建築看到浮框、點擊開詳細面板且游標解鎖、篩掉的建築對準不到；淺色與深色各截一張
  - commit：`feat: 行走時用準心點建築開詳細面板（S14-3）`

### S14.5 Jira 匯入帶入點數

使用者 2026-10-15 決定：Jira 上開始填點數（`customfield_10016` Story point estimate），匯入要帶過來，推翻 S11 的「匯入不帶點數」。規則：Jira 有填就覆寫本地；Jira 沒填就保留本地填的；匯入後是大型工作或子任務的單一律清空（DB 的 CHECK）。

假設：Jira 的點數超出 0～999 時不寫入（保留本地），列在報告的警告，不讓整批因 CHECK 中止；小數第二位由 DB 四捨五入。

- **S14.5-1** 匯入讀 `customfield_10016` 並寫入點數
  - 檔案：`api/internal/importer/http.go`（`issueFields` 加欄位）、`source.go`（`StoryPoints *float64`）、`importer.go`（INSERT 帶點數、UPDATE 改成 Jira 有值才覆寫）、`importer_test.go`（`TestReimportKeepsStoryPoints` 改成驗新規則）、`testdata/issues.json`
  - 驗證：先改測試確認會失敗，`go test ./internal/importer/...`；`go vet ./...`
  - commit：`fix: Jira 匯入帶入點數（S14.5-1）`

### S19 城市房子外觀

使用者 2026-10-27 決定：建築改成模擬城市風的低多邊形房子（不走 GTA／絕地求生的寫實風：免費寫實素材找不到、整棟模型高度固定疊不了樓層、寫實貼圖跟藍圖樓層不搭）；素材用 Kenney 的 CC0 素材包；照舊一層一子任務。沿用 S13 定下的「保留進度語意」（類型色當外牆主色、未完成樓層仍是藍圖、起重機與旗子照留）。

素材查證（2026-10-27 下載檢查）：Building Kit 1.0（CC0）是零件式，牆 `wall*.glb` 寬 2、高 2.4，有帶窗（`wall-window-*`）、帶門（`wall-doorway-*`）、轉角（`wall-corner*`）、平屋頂（`roof-flat-*`）；全部共用一張色票貼圖 `Textures/colormap.png`（glb 以相對路徑引用，不內嵌），材質沒有底色係數，所以設材質色＝類型色就能染外牆；帶窗的牆另有半透明的 `glass` 材質。City Kit Commercial／Suburban 是整棟固定高度的模型，不能疊樓層，只拿 Suburban 的樹與花台當 S20 的裝飾。下載點：kenney.nl/assets/building-kit、city-kit-suburban。

假設：素材放 `web/public/models/`（glb 用相對路徑找貼圖；不是程式碼，不另寫 CLAUDE.md），只放用到的檔案並附 `License.txt`；樓層高維持 `FLOOR_HEIGHT` 0.8（約 3 公尺），牆高 2.4 等比縮放；一面牆放幾片依占地決定，占地與碰撞方框不變；門開在朝街區外緣、離路最近那面；屋頂只在全部樓層都蓋好時加；夜晚窗戶不另外發光；模型載入完成前只畫路與地基。

S19-2 實作時調整（2026-10-27）：模型載入完成前與載入失敗時改成照舊畫實心方塊（比一片空白好，載入失敗也還能用）；沒蓋完的建築在蓋好的最上層封一片樓板，從藍圖樓層看下去不是空心；屋頂與樓板保留素材的灰色，只有牆乘類型色；為了效能，牆改用寬版零件、影子由看不見的方塊代投。真實資料（402 棟）全景在 swiftshader 下約 7 FPS（方塊版約 18），有 GPU 的機器沒量過。

S19 code review 後使用者決定（2026-10-27）：效能先接受，使用者自己在有顯卡的電腦試；覺得卡再另開段落做遠近分級（遠處畫方塊、近處畫房子）。

- **S19-1** 房子零件配置（純函式）與素材
  - 檔案：`web/public/models/building-kit/`（用到的 glb、`Textures/colormap.png`、`License.txt`）、`web/src/city/house.ts`（`housePieces(building)`：每層每面放哪個零件、位置、縮放）、`web/src/city/house.test.ts`
  - 驗證：先寫會失敗的測試，`npx vitest run src/city`；`npm run build`
  - commit：`feat: 新增城市房子的零件配置（S19-1）`
- **S19-2** 城市場景改用零件畫房子
  - 檔案：`web/src/city/CityScene.ts`（GLTFLoader 載入、一個零件一個 InstancedMesh、外牆乘類型色、點擊對回單號、篩選、換主題）、`web/src/views/CityView.vue`（載入中狀態、圖例）
  - 驗證：`npm test && npm run build`；playwright 開 WebGL 截白天夜晚的全景與近景、點房子開面板、篩選變淡、走進城市撞牆不穿過、`window.__city.fps` 取多個樣本
  - commit：`feat: 城市建築改成 Kenney 零件拼的房子（S19-2）`

### S20 城市街景裝飾

使用者 2026-10-27 決定與 S19 一起做。假設：樹與花台是環境（同街道家具），不能點、篩選不變淡，行走時不擋路（跟路燈一樣）。

S20 code review 後調整（2026-10-27）：裝飾與房子模型分開載入，裝飾載入失敗只是不畫樹，房子不受影響。

### S24 選角色存在帳號上

使用者 2026-10-28 決定：角色存在帳號上（換電腦也記得，之後做多人同場用得到）；沒選過的人依帳號 id 從 12 個角色輪流（`id % 12`，前端算，DB 存 null）；入口放在右上角使用者選單「選擇角色」。

假設：角色名稱是 Mini Characters 的 `male-a`～`f`、`female-a`～`f`（12 個，S22 查證過每個都有 `idle`／`walk`／`sprint`）；`PUT /api/me/avatar` 照 `PUT /me/password` 只接受登入 session（API token 回 403），檢視者也能選（個人設定、不是改資料）；選角對話框用 Kenney 附的預覽圖（`Previews/*.png`）。

- **S24-1** 帳號加角色欄位與 API
  - 檔案：`api/migrations/`（新 migration：`users.avatar TEXT` 可為 NULL）、`api/internal/user/user.go`（`User.Avatar`、角色清單與檢查）、`api/internal/auth/auth.go`（`PUT /me/avatar`）、`api/internal/auth/auth_test.go`、`api/internal/auth/viewer_test.go`（白名單）、`docs/api.md`（`/me` 回應的 `avatar`）
  - 驗證：先寫會失敗的測試，`cd api && gofmt -l . && go vet ./... && go test ./...`；`docker compose up -d --build api` 後 curl 登入、`PUT /api/me/avatar`、`GET /api/me`
  - commit：`feat: 帳號加上城市角色欄位與 API（S24-1）`
- **S24-2** 選角色畫面與城市套用
  - 檔案：`web/public/models/mini-characters/`（12 個角色 glb、`Previews/` 預覽圖）、`web/src/stores/auth.ts`（型別、更新角色）、`web/src/components/UserMenu.vue` 與新的選角對話框、`web/src/city/CityScene.ts`（`setAvatar`）、`web/src/views/CityView.vue`（跟著登入者的角色）
  - 驗證：`npm test && npm run build`；playwright 選角色（後端 log 收到 PUT）、走進城市切第三人稱截圖看到換了角色、重新整理後還在
  - commit：`feat: 使用者選單可選城市角色（S24-2）`

S24 實作與 code review 後（2026-10-28）：審查沒有 Critical／Important；修掉的 Minor：`PUT /me/avatar` 沒送 `avatar` 欄位原本會靜默清掉角色（改回 400，只有明確送 null 才清）、回應的 `updated_at` 是舊值（改成存完重讀）、角色模型載入失敗後再選同一個不會重試（城市頁改 watch 整個 `auth.user`）。12 個角色共約 3 MB，每人只下載自己那個（約 240 KB）。

### S22 城市角色與第三人稱視角

使用者 2026-10-28 決定：角色只做「自己的角色＋第三人稱視角」，不做每人外觀、不做多人同步；另加 S23 路上跑車。

假設：進入行走預設第一人稱（維持現在行為），`V` 切換；角色用 Kenney Mini Characters（CC0）；鏡頭在角色後上方，從角色往鏡頭方向碰到建築方框就拉近；詳細面板開著時人暫停（照 S14）。

開工前提：下載 Mini Characters（kenney.nl 素材頁標 CC0、有 Animation；2026-10-28 用 curl 下載時被官網防機器人檢查擋下，使用者同意改用帶瀏覽器 UA 與 cookie 的 curl），確認有 glb、動畫名稱（站、走、跑）、檔案大小；沒有走路動畫時停下問使用者（改 Blocky Characters 或不擺腿）。

開工前提查證結果（2026-10-28）：kenney.nl 的下載連結 curl 拿不到（回 `Download link expired or invalid.`），使用者的瀏覽器也下載不了；改從 OpenGameArt 上 Kenney 本人上傳的副本下載（`https://opengameart.org/sites/default/files/kenney_mini-characters.zip`、`kenney_car-kit_3.0.zip`，`License.txt` 都是 CC0）。Mini Characters 有 `GLB format/`（12 個角色 `character-male-a`～`f`、`character-female-a`～`f`，各約 240 KB、約 730 個三角形，共用 `Textures/colormap.png`），每個 glb 內含 32 段動畫，用得到的是 `idle`、`walk`、`sprint`；原始高約 0.67～0.72、半寬 0.38，腳底在 y = 0。Car Kit 3.0 有 `GLB format/`（`sedan`、`taxi`、`suv`、`van`、`police`、`hatchback-sports`、`sedan-sports`、`delivery`、`truck`、`ambulance`、`garbage-truck`、`firetruck` 等，各約 170～260 KB、2,000～3,100 個三角形，共用 `Textures/colormap.png`），車身長沿 z（約 2.5～3.4）、寬沿 x 約 1.3～1.6、輪子底 y ≈ −0.3；車頭朝 +z 或 −z 留到 S23 截圖確認。

- **S22-1** 第三人稱鏡頭的碰撞距離（純函式）
  - 檔案：`web/src/city/walk.ts`（`clearDistance(from, to, boxes)`：從角色往鏡頭方向，碰到建築方框就停在牆前）、`web/src/city/walk.test.ts`
  - 驗證：先寫會失敗的測試，`npx vitest run src/city`；`npm run build`
  - commit：`feat: 新增第三人稱鏡頭的碰撞距離（S22-1）`
- **S22-2** 角色模型與視角切換
  - 檔案：`web/public/models/mini-characters/`（用到的 glb、貼圖、`License.txt`）、`web/src/city/CityScene.ts`（載入角色、`AnimationMixer` 切站／走／跑、`V` 切換、鏡頭跟在後上方）、`web/src/views/CityView.vue`（操作提示加 `V`）
  - 驗證：`npm test && npm run build`；playwright 走進城市、切第三人稱截白天夜晚、對牆走鏡頭不鑽牆、準心點建築開面板、`Q` 回俯瞰
  - commit：`feat: 城市行走加入角色與第三人稱視角（S22-2）`

S22 實作與 code review 後（2026-10-28）：角色模型正面是 +z（截圖看得到後腦勺）；審查沒有 Critical／Important，修掉的 Minor：背貼牆時鏡頭被拉到頭裡面改成隱藏角色、落地那格角色閃在舊位置、飛行中按 V 落地會跳、角色的骨架貼圖與 ImageBitmap 沒釋放。未處理：`WALK_SPEED`（約 15 公尺／秒）遠比走路動畫快，腳步會滑；鏡頭碰撞只看 2D 方框，靠近矮房子也會拉近。

### S23 城市路上跑車

假設：車用 Kenney Car Kit（CC0）；車靠右行駛，到路口隨機選一條相連的路（不迴轉，死路才迴轉）；遵守紅綠燈（使用者 2026-10-28 決定）：紅燈停在斑馬線前、綠燈走，只有丁字與十字路口有燈；車是環境：不擋人、人不擋車、點不到、篩選不變淡；詳細面板開著時車照跑；車數依路段數定、上限約 30 台，S23-2 依 FPS 調；同一個種子的車流可重現（測試用）。

開工前提：下載 Car Kit，確認有 glb、車款與大小、正面朝哪個軸。

- **S23-1** 車流計算（純函式）
  - 檔案：`web/src/city/traffic.ts`（新：從 `roads`／`intersections` 建路網、車沿右側車道走、路口轉彎、紅燈停）、`web/src/city/traffic.test.ts`（新）；紅綠燈相位從 `CityScene.ts` 的 `updateSignals` 抽成共用純函式
  - 驗證：先寫會失敗的測試，`npx vitest run src/city`；`npm run build`
  - commit：`feat: 新增城市車流計算（S23-1）`
- **S23-2** 把車畫進城市
  - 檔案：`web/public/models/car-kit/`（用到的 glb、貼圖、`License.txt`）、`web/src/city/CityScene.ts`（每款車一組 InstancedMesh、每格更新位置，用 `addDecor` 不進 `layers`）
  - 驗證：`npm test && npm run build`；playwright 截俯瞰與行走、紅燈時路口有車停、點車不開面板、篩選時車不變淡、`window.__city.fps` 取多個樣本跟 S21 比
  - commit：`feat: 城市道路加入行駛的車（S23-2）`

S23 實作與 code review 後（2026-10-28）：車模型正面是 +z；素材 7 款一般車（約 1.4 MB）；FPS 跟 S21 差不多（俯瞰約 5～6、行走約 9，三角形約 62 萬）。審查用模擬（20 座城市各 300 秒）抓到三個 Important 並修掉：兩台同一格轉進同一條車道整台疊著開（改成轉彎時預約下一條車道）、長度 0 的短路段闖紅燈（使用者決定車要守燈，改成只准同方向直行進去、終點紅燈就等）、在路口裡等的車被別的車穿過（改成停止線前就挑好下一條，塞住就停在停止線，路口裡不停車）；修完闖紅燈 0、同車道疊車 0、卡住 0。未處理：路口裡交叉的車互相穿過（左轉不讓直行，約 0.07% 的格數）；人和車互相穿過（假設就這樣定）。

### S34 城市小地圖

使用者 2026-10-30 決定（參考 GTA 的雷達）：地圖跟著人轉（上方永遠是面對的方向）；只看附近（約 150 公尺），開車時看得更遠；我的任務超出範圍時在地圖邊緣顯示指向它的箭頭；在手機選一張單，小地圖上那棟閃爍（沿道路畫路線是之後 GPS 的事，這次不做）。S34-2 做完後使用者再決定：小地圖留在左下角，走路時圖例放進手機的「圖例」分頁。S34-3 做完後使用者再決定加入全螢幕地圖：只在走路、開車時按 `M` 開（俯瞰本來就看得到整座城）；固定方向（跟 GTA 的大地圖一樣）；第一版不能縮放、拖曳，整座城市縮到塞滿畫面；點建築跳出小卡，有「開單」「前往」，我的任務多一個「標記」（同手機選取，小地圖閃爍）；批准兩組測試。全螢幕地圖的假設：上方是 −z（俯瞰預設鏡頭從 +z 那側看過去，跟俯瞰看到的方向一致）；開著時跟手機一樣暫停行走、放開游標，手機和地圖同時只開一個（開地圖先收手機，反之亦然）；畫法跟小地圖共用底圖；點的位置落在建築占地內才算點到，點空白處收起小卡；檢視者進不了城市，不用另外處理。

假設：左下角圓形、直徑 180px，走路半徑 40 單位（150 公尺）、開車 60 單位；只在走路、開車時顯示（飛行中、俯瞰、選點不顯示），圖例原本在左下角，改成只在俯瞰時顯示；面對的方向用鏡頭朝向（開車時是追車鏡頭，跟畫面看到的一致）；地面整片是道路，所以底色當道路、只畫街區與建築；建築顏色跟圖例一樣（空地、鷹架、施工、驗收用狀態色，完工用類型色），篩選掉的建築變淡；街區與建築在城市重建時畫成一張底圖，每格只依位置、朝向貼上去再疊標記，不吃 3D 的效能；「我的任務」跟手機同一份清單（指派給我、還沒 Done、有建築）；在線的人（S32）畫成藍色小點，不畫名字；在手機點任務卡（不是按鈕的地方）選它，選了保留到再點一次或選別張，手機關掉後照樣閃，那張單不再是我的任務時取消；邊緣箭頭貼在圓周內側、尖端朝外。

- **S34-1** 小地圖座標換算（純函式）
  - 檔案：`web/src/city/minimap.ts`（新：世界座標轉小地圖座標的矩陣與 `toMap`、超出範圍的點貼到邊緣 `toEdge`）、`web/src/city/minimap.test.ts`（新）
  - 驗證：先寫會失敗的測試，`npm test && npm run build`
  - commit：`feat: 新增城市小地圖的座標換算（S34-1）`
- **S34-2** 小地圖畫面與手機選單閃爍
  - 檔案：`web/src/city/CityMinimap.vue`（新：canvas 底圖、每格貼上、我的任務、邊緣箭頭、閃爍、在線的人）、`web/src/city/CityScene.ts`（`mapView()` 位置與朝向、`peerDots()`）、`web/src/city/CityPhone.vue`（點任務卡選取）、`web/src/views/CityView.vue`（小地圖、圖例只在俯瞰、選取的單）
  - 驗證：`npm test && npm run build`；playwright 走進城市看到小地圖、轉身地圖跟著轉、開車範圍變大、我的任務有黃框、範圍外的有邊緣箭頭、手機點任務卡那棟閃爍、俯瞰時小地圖收起圖例回來，截圖；`window.__city.fps` 跟 S32 比
  - commit：`feat: 城市左下角加入跟著轉的小地圖（S34-2）`
- **S34-3** 手機的圖例分頁
  - 檔案：`web/src/city/CityLegend.vue`（新：從 `CityView` 搬出來的圖例內容）、`web/src/city/CityPhone.vue`（「圖例」分頁）、`web/src/views/CityView.vue`（左下角改用 `CityLegend`）
  - 驗證：`npm test && npm run build`；playwright 走路時開手機切到「圖例」分頁、俯瞰的圖例照舊，截圖
  - commit：`feat: 城市手機加入圖例分頁（S34-3）`
- **S34-4** 全螢幕地圖
  - 檔案：`web/src/city/minimap.ts`（全城縮放置中 `fitView`、點的位置找建築 `buildingAt`）、`web/src/city/minimap.test.ts`、`web/src/city/mapDraw.ts`（新：小地圖與全螢幕地圖共用的底圖與標記畫法）、`web/src/city/CityMap.vue`（新：全螢幕地圖、小卡、圖例）、`web/src/city/CityMinimap.vue`（改用共用畫法）、`web/src/views/CityView.vue`（`M` 開關、跟手機互斥、暫停、開單、前往、標記）
  - 驗證：先寫會失敗的測試，`npm test && npm run build`；playwright 走路按 M 開地圖、整座城看得到、點建築出小卡、按「前往」移過去並關地圖、按「標記」小地圖閃爍、再按 M 關、俯瞰按 M 沒反應、開地圖時手機收起，截圖
  - commit：`feat: 城市按 M 打開全螢幕地圖（S34-4）`

S34 收尾時（2026-10-30）：這段原本叫 S33，rebase 時發現 Ryan 已經用掉 S33（城市碰撞、被撞死），使用者決定改成 S34（連小任務的 commit 訊息一起改）；S33 讓被撞死的那幾秒不能開手機（「前往」會把屍體瞬移走），全螢幕地圖也有「前往」，比照不能開；手機、地圖開著時暫停，S33 的碰撞本來就不撞暫停中的人。

S34 code review 後（2026-10-30）：沒有 Critical。Important 修掉：小地圖、全螢幕地圖各自畫一張底圖（最大 4096 px、約 64 MB），開著地圖時兩張、即時同步每次重載都重畫（改成 `CityView` 算一次共用、邊長上限 2048）；非整數縮放時 `SIZE * dpr` 有小數，小地圖每格重建 canvas（取整數）。Minor 修掉：每格重建整城的單號對照（改 `computed`）、全螢幕地圖開著時小地圖照樣在底下畫（收起來）、畫面比留白小時地圖鏡像（`fitView` 夾最小正值）、小卡在窄畫面跑出左邊、城市重建後小卡留在舊位置、任務卡沒處理空白鍵、小地圖 canvas 少 `role="img"`、地圖少 `aria-modal`、淺色主題的黃框看不清楚（加深色描邊）、任務卡當 `role="button"` 又包著按鈕（重測時「開單」被對到整張卡；改成卡片不當按鈕、動作列加「標記」按鈕，點卡片照樣能標記）、CLAUDE.md 舊的暫停寫法。未處理：邊緣箭頭只看建築中心（中心在圓周內側 8px 那圈的建築畫面上看得到一角卻顯示成箭頭）；建築只能用滑鼠點（有「改用清單」）；小地圖每格貼整張底圖靠 clip 裁（實測 FPS 跟沒有小地圖一樣）。審查列出、照現有寫法決定不改：全螢幕地圖蓋住右上角的「回到俯瞰」（地圖開著時 Q 本來就跟手機一樣被暫停擋住，M／Esc 關掉再按）；詳細面板開著時小地圖照樣顯示（在抽屜後面）；地圖的「標記」和手機的點選是同一個切換（設計寫「同手機選取」）。

### S35 城市攻擊與藏在城裡的槍

使用者 2026-10-30 要求：加攻擊系統，基本攻擊是拳擊；槍械藏起來；槍有手槍、步槍、狙擊槍。使用者決定：槍藏在城裡讓人去找；要有 GTA 那樣的換槍選盤（按住 Tab 叫出、滑鼠指向、放開換），所以三種槍各可以帶一把（撿到同種的補滿子彈），死掉全部沒了；拳頭只打其他玩家；有血量，被打幾拳會倒地；左鍵攻擊、開單改按 E；藏的槍先撿先贏，被撿走約 1 分鐘後再出現；拿著槍死掉槍就沒了，要再去找。

假設：血量 100，5 秒沒受傷後每秒回 10；拳頭打得到面前約 2 公尺內最近的玩家，一拳 20（5 拳倒地），被打的人往後退一點、畫面閃紅；倒地沿用 S33 的死亡畫面與復活；手槍一槍 34（3 槍）、每 0.35 秒一發、12 發、射程約 110 公尺；步槍一槍 25（4 槍）、按住連發每 0.1 秒、30 發、約 190 公尺；狙擊槍一槍 100、每 1.5 秒、5 發、約 450 公尺、右鍵開鏡；槍沿準心射、被建築擋住打不到，子彈打完槍就沒了；數字鍵 1～4 也能直接換（拳頭、手槍、步槍、狙擊槍），沒撿到的那格是灰的；選盤開著時世界放慢（只有自己一個人時，同 S33 慢動作）；藏槍點依佈局算（建築背面、不靠路那側），每個點固定一種槍，小地圖不顯示；誰撿到由車流主機決定（同 S32 的搶車）；打中由出手的一方判定、送「打中誰、用什麼武器」，血量與死亡由被打的人自己算（傷害照武器種類，對方送不了任意傷害；每種武器有出手頻率上限）——內部工具先接受出手方可以作弊；別人看得到出拳、拿槍、開槍的動作。

S35 使用者試玩後（2026-10-30）：開車的按鍵說明擋住前方，改成上車後只顯示 5 秒；開著狙擊鏡（右鍵按著）按左鍵不能開槍——已經按著一個鍵時再按另一個，瀏覽器只發帶 `button` 的 `pointermove`，改成三種事件共用 `aimButton`；藏槍種類改成手槍最多、步槍其次、狙擊槍只有一把，彼此至少隔 10 單位（約 37 公尺）；射擊要有回饋、打到不同地方不同（使用者決定先不要聲音）：人紅色碎屑加準心命中標記（打倒時變大）、建築水泥碎屑加彈孔、車與桿子火花、地面土色、樹綠色，槍口閃光、後座力；第一人稱的槍原大小擋住右下四分之一，縮成 0.55 倍。

S35 code review 後（2026-10-30）：沒有 Critical。Important 修掉：狙擊鏡的 12 度視角殘留到開車與死亡鏡頭（關鏡時放回、上車先收掉瞄準）；主機自己撿的槍在換主機後會再給一次（記進已給過）；被打的人的頻率上限看「跟上一下的間隔」，同一則訊息的兩發步槍會被丟掉（改成額度：一口氣 2 下、照冷卻補回）；沒鎖游標時 Tab 也被攔走（只在鎖著時攔）。使用者決定：開著手機、地圖、詳細面板時不會被打（跟看面板時不會被撞一致）；被打的人不檢查距離、對方狀態、隔牆（內部使用相信大家，改過前端的人可以隔空秒殺任何人）。Minor 修掉：飛行中按 E 會開舊的準心目標、死亡朗讀文字只說被車撞、開車與死掉時 1～4 照樣換武器、開車時顯示血條與槍、別人離開後出手紀錄沒清、彈道線上下瞄準時畫短。未處理：佈局變了（單的狀態改了）藏槍點編號會整個位移，被撿走的標記會落到別的點；第三人稱從鏡頭射出，站在你和鏡頭之間的人也打得到；步槍連發時別人看到的開槍動作會停在最後一格；每格有幾個小物件配置。

- **S35-1** 血量與拳擊
  - 檔案：`web/src/city/combat.ts`（新：血量、回血、出拳打到誰、驗證別人送的打擊）、`web/src/city/combat.test.ts`（新）、`web/src/city/CityScene.ts`（左鍵出拳、E 開單、被打扣血退後、倒地）、`web/src/city/peers.ts`（出拳動作）、`web/src/views/CityView.vue`（血條、閃紅、送與收打擊、說明文字）
  - 驗證：先寫會失敗的測試，`npm test && npm run build`；playwright 兩個玩家互打，被打 5 拳倒地出現死亡畫面，準心對建築按 E 開單
  - commit：`feat: 城市可以出拳打其他玩家，有血量會被打倒（S35-1）`
  - 實作後：被打往後退原本 0.15，一拳就退出拳頭範圍（0.55）、連打不到，改成 0.08；有打中人時一定送（兩拳內容一樣，照「沒變就不送」會晚一秒）
- **S35-2** 藏在城裡的槍
  - 檔案：`web/src/city/combat.ts`（`gunSpots`：藏槍點與種類）、`web/src/city/trafficSync.ts`（主機同步誰撿走、何時再出現）、`web/src/city/CityScene.ts`（畫槍、走過去撿、1／2 切換）、對應測試
  - 驗證：先寫會失敗的測試；playwright 走到藏槍點撿到槍、另一個瀏覽器看到那把不見、約 60 秒後再出現
  - commit：`feat: 城市藏了手槍、步槍、狙擊槍，先撿先贏（S35-2）`
- **S35-3** 開槍
  - 檔案：`web/src/city/combat.ts`（三種槍的數值、射線打中誰）、`web/src/city/CityScene.ts`（射擊、彈道、狙擊鏡、子彈打完、死掉沒槍）、`web/src/views/CityView.vue`（子彈數、準心、換槍選盤）、對應測試
  - 驗證：先寫會失敗的測試；playwright 三種槍各打倒另一個玩家要幾槍、隔著建築打不到、子彈打完槍消失、按住 Tab 出選盤換槍
  - commit：`feat: 城市可以用手槍、步槍、狙擊槍開槍，按住 Tab 開選盤換武器（S35-3）`
  - 實作後：手上的槍不綁骨架（角色只有整隻手臂 `arm-right`，擺動時槍亂轉），第三人稱放在右手附近、第一人稱放在鏡頭右下角；瀏覽器實測狙擊槍一開始打不中，查到是測試把人放在外圍道路上、開槍的人已經被車撞死（死掉不能出手），移到人行道後手槍 3 槍、步槍 4 槍、狙擊槍 1 槍倒地

### S36 頂樓跳傘

使用者 2026-10-30 決定（參考 GTA 的定點跳傘：從高處跳下、自己開傘、沒開就摔死）：蓋好的樓層（Done 的子任務）10 層以上的建築才能上頂樓；站在門口按 E，搭電梯時有個小效果（類似死亡畫面那種全畫面的效果）；自由落地、不計分；沒開傘或開太晚就死，沿用 S33 的死亡畫面，在旁邊的人行道復活；在線的人看得到你在空中和你的傘；重力比真實慢一點，約有 2 秒反應時間；批准一組測試。

假設：頂樓高度是蓋好的樓層 × 層高（跟建築模型一樣，藍圖樓層不算）；電梯效果是畫面變暗、中間樓層數字從 1F 跳到頂樓（下樓反過來），電梯期間不能動；上頂樓站在門那一側的屋頂邊緣、面向外面，頂樓上不能走（只能轉頭看），空白鍵往面對的方向、從那一側的屋頂邊緣跳下（推出去一點）；空中只撞頂樓比自己高的建築（2D 方框，跟走路一樣；飛得過矮房子），撞到就沿牆滑；落在比較矮的屋頂上就站在那棟頂樓（照樣搭電梯下樓）；開傘後的水平速度約時速 30 公里、往下約每秒 4 公尺；落地速度超過門檻就死；在頂樓、電梯裡、空中不能開手機和地圖（「前往」會把人瞬移走），Q 回俯瞰照樣可以；城市重建（即時同步）時在頂樓或電梯裡就回到門口；空中不會被車撞；別人看到的高度沿用多人的 `j` 欄位（上限放寬到頂樓高度），開傘是新的動作 `chute`、自由落體是 `fall`，舊版分頁看到不認得的動作就當站著。

S36-2、S36-3 做完後使用者再決定（2026-10-30）：空中碰到樹沿著樹滑開、照樣掉到地上；樹叢落地（不開傘落進花台或樹叢不會死，落點噴出葉子）、同步點（剛搭電梯上頂樓時鏡頭繞著人轉一圈，按任何鍵跳過）；併進 S36（S36-5），追加批准兩項測試。假設：樹冠、花台的大小與高度照模型量到的尺寸；「落進去」是這格從上面穿過樹冠或花台的頂（開不開傘都算），從旁邊撞到是擋住；空中只撞比自己高的樹冠，路燈桿、紅綠燈桿在空中不擋；落進去後站在樹幹、花台旁邊可以走的地方。使用者在 S36-2 實測時抓到：在頂樓開單按 Esc 會被丟回街上（關詳細面板會重新載入、重建城市，一開始寫成重建時一律回門口），改成那棟沒變就留在頂樓。

S36-5 做完後使用者再決定（2026-10-30）：開傘後再按空白鍵收傘，回到自由落體，可以再開；自由落體時 WASD 可以微調方向（才對得準樹叢）。使用者實測抓到：在頂樓不能調整面向、人浮在屋頂上——站的高度原本是模型頂（蓋好層數 × 層高），但模型的屋頂面比模型頂低（女兒牆、屋頂機房、塔樓），改成照每款模型量到的屋頂面；頂樓改成可以走（跟地上一樣跟著視線走、Shift 跑，走不出屋頂邊緣），推翻原本「頂樓上不能走」的假設。使用者實測後再決定：降落傘不要像長在頭上，改成真的跳傘那種長條形翼傘（翼展約 9 公尺、在頭上約 7 公尺、傘繩拉長，人吊在下面）。試過後使用者選回小圓傘、但仍像長在頭上：傘拉高到頭上約 4 公尺、傘繩拉長，並讓傘跟著加速度傾斜（轉彎往內傾、加速落後）、平常輕輕晃，不再跟身體硬黏在一起。

- **S36-1** 跳傘的判定與物理（純函式）
  - 檔案：`web/src/city/parachute.ts`（新：哪些建築能上頂樓、站在哪棟門口、自由落體與開傘的每格計算、落地死不死）、`web/src/city/parachute.test.ts`（新）
  - 驗收：`npm test` 通過
  - commit：`feat: 新增頂樓跳傘的判定與物理（S36-1）`
- **S36-2** 搭電梯上頂樓（計畫寫的 E，合併 S35 後改 R）
  - 檔案：`web/src/city/CityScene.ts`（門口提示、E 搭電梯、站上頂樓、E 下樓）、`web/src/views/CityView.vue`（提示、電梯效果、頂樓時不能開手機和地圖）
  - 驗收：瀏覽器站在 10 層以上的門口看得到提示，按 E 有電梯效果、到頂樓，再按 E 回到門口；不到 10 層的門口沒有提示
  - commit：`feat: 城市高樓門口按 E 搭電梯上頂樓（S36-2）`
- **S36-3** 跳下與開傘
  - 檔案：`web/src/city/CityScene.ts`（自由落體、開傘、滑翔、撞牆、落地或摔死）、`web/src/views/CityView.vue`（空中的提示）
  - 驗收：瀏覽器從頂樓跳下不開傘會死、開傘能安全落地
  - commit：`feat: 城市頂樓跳下與開傘（S36-3）`
  - 實作時 S36-2、S36-3 改在同一個 commit：電梯、頂樓、空中共用同一份狀態與每格更新，拆開的話 S36-2 那版頂樓的空白鍵沒有作用
- **S36-4** 別人看得到跳傘
  - 檔案：`web/src/city/peers.ts`（新動作 `fall`、`chute`，高度上限放寬）、`web/src/city/peers.test.ts`、`web/src/city/CityScene.ts`（送出高度與動作、畫別人的傘）
  - 驗收：兩個分頁一個跳傘，另一個看得到人在空中、開傘時有傘；`peers.test.ts` 既有的「跳太高夾住」照新的上限改期望值（不是新增測試）
  - commit：`feat: 城市跳傘時在線的人看得到（S36-4）`
- **S36-5** 撞樹、樹叢落地與同步點
  - 檔案：`web/src/city/parachute.ts`（樹冠、花台 `cushions`、空中擋人的樹 `treeBoxes`、落地判定 `landing`）、`web/src/city/parachute.test.ts`、`web/src/city/CityScene.ts`（撞樹、樹叢落地、葉子、同步點鏡頭）
  - 驗收：`npm test` 通過；瀏覽器不開傘落進樹冠活著、噴出葉子，落在旁邊空地摔死；低於樹冠橫著撞樹被擋；搭電梯上頂樓鏡頭繞一圈、按鍵跳過
  - commit：`feat: 城市跳傘撞樹、落進樹叢不會死、上頂樓鏡頭繞一圈（S36-5）`
- **S36-6** 落進樹叢彈出補血零食
  - 檔案：`web/src/city/snacks.ts`（新：三種零食與補血量、驗證主機廣播的零食清單）、`web/src/city/snacks.test.ts`（新）、`web/src/city/trafficSync.ts`（事件 `snack`、`eat`）、`web/src/city/CityScene.ts`（零食模型、掉在地上、主機同步、撿到的特效）、`web/src/views/CityView.vue`（送、收零食清單，補血時畫面閃綠）
  - 驗收：`npm test` 通過；瀏覽器不開傘落進樹叢，旁邊彈出零食，走過去撿到會補血、頭上飄出補了多少；另一個分頁看得到零食，被撿走就不見
  - commit：`feat: 城市落進樹叢彈出補血零食，大家都能撿（S36-6）`

合併 S35（城市攻擊）時（2026-10-30）：S35 把「E 開準心對到的建築」放在 E，跟電梯撞鍵，使用者決定電梯改按 R（門口上樓、頂樓下樓），E 只管開單；死亡事件的原因合併成 `hit`（被車撞、被打倒，朗讀沿用 S35 的「你倒下了」）與 `fall`（摔死）；在頂樓、空中被打不擊退（擊退是照街上的牆算的），也撿不到地上的槍

S36-6 使用者決定（2026-10-30）：落進樹叢成功時除了葉子，再彈出一樣能補血的零食；種類換成比較現代的洋芋片 +20、珍珠奶茶 +35、泡麵 +50（滿血 100）；滿血照樣彈，撿到只是沒補到；掉在地上大家都能撿，先撿先贏（跟 S35 的藏槍點一樣由主機決定給誰）；併進 S36；批准新增一項測試（補血量）。專案文件與程式不直接寫出致敬作品裡的動作與作品名，用描述性的用詞。假設：零食彈到離落點約 2.5 公尺（0.7 單位）的隨機方向，彈出 0.6 秒後才撿得到（不然一落地就撿到，沒有撿的感覺）；沒人撿 30 秒消失，地上最多 20 個；撿到時零食飛進身上、頭上飄字、畫面邊緣閃綠；零食模型用基本幾何拼（專案沒有食物模型）

S36 code review 後（2026-10-30）：沒有 Critical。使用者決定搭電梯、頂樓、空中先不能攻擊也不會被打（之後可能再開放；原本頂樓、空中的狙擊鏡壞掉，從地上一拳打得到頂樓的人，電梯裡步槍會一直連發）。Important 修掉：開傘、摔死落在地上沒推出擋人的方框（會站在只有藍圖樓層的建築裡）；下樓的電梯裡送的離地高度是 0，別人看到站在建築中間。Minor 修掉：死掉沒清同步點鏡頭、塔上還顯示上車提示、`travelTo` 沒清頂樓狀態；文件裡電梯還寫 E、死因還寫 `car` 的地方

### S38 郊區五座聖地

使用者 2026-11-02 提出：既有地圖外加「郊區」，必須開車才能去，郊區有教堂、寺廟、金字塔、神社，玩法參考 sansatemple.com（線上山寺：拜、108 念珠、合掌、木魚、念佛，早晚課一起聽，看得到別的訪客）與 inpeace.online（線上大教堂：點蠟燭、跟別人借火、坐著祈禱、煩惱寫下化成鴿子飛走、不送出），之後又加 mazu-temple.harper88888.workers.dev（線上媽祖廟：請香、七個香爐插香、擲筊、求籤附籤詩白話解析、金爐燒金紙、光明燈、天燈、平安符、供品、多殿）。

使用者決定：
- 安全區加參拜都要；城外接長的郊區公路，公路上不能走路，到了郊區可以下車走
- 素材先找 CC0，找不到先問：教堂用 CreativeTrio 的 Church（Poly Pizza，CC0）、金字塔用 Pixor 的 Pyramid（CC0）、神社用 Quaternius 的 Torii Gate（CC0）加幾何拼的本殿；兩座寺廟沒有合適的 CC0 素材，幾何拼
- 寺廟分成兩座、各自獨立不混用：**媽祖廟**（台式，幾何拼）請香拜拜插香（香爐看得到大家插的香）、擲筊（聖筊／笑筊／陰筊）、求籤（擲到聖筊才能抽，籤詩與白話解析）、金爐燒金紙、光明燈／天燈；**山寺**（韓式，蓋在山上，幾何拼）拜（持續拜到停）、108 念珠、合掌、木魚
- 擺法：東西南北四條郊區公路，北邊那條到底分叉，一邊上山到山寺、一邊到媽祖廟；教堂、神社、金字塔各佔另外三條
- 先做媽祖廟（公路與五座外觀先一起蓋好）
- 教堂：點蠟燭（放在燭台上大家看得到、可以從別人的燭火借火）、坐長椅祈禱、寫煩惱化成鴿子（只在自己畫面，不送出）
- 神社：參拜（搖鈴、二禮二拍手一禮）、抽御神籤
- 金字塔：打坐看風景、爬到塔頂、進墓室
- 參拜效果：參拜完補滿血，每個人每座有冷卻
- 聲音這段就做（找 CC0 音效）

假設（待實作時驗證、有疑問再問）：郊區不在單的城市版面裡，不參與篩選；車流的車不開去郊區；郊區公路上不能下車；別人的儀式姿勢照現有的 peer 姿勢同步；蠟燭由車流主機同步（同零食）。

- **S38-1** 郊區公路與五座聖地：城外四條公路（北邊分叉）、五個郊區平台、五座建築（模型＋幾何），走路的範圍是城市加五個郊區、開車多公路，郊區是安全區
  - 做法（S38-1）：`suburbs.ts` 算公路（有高架時比照城裡的交流道〔使用者看過後要求：不能從高架直接多出一條路〕：對齊城裡那側離邊中間最近的交流道，高架外側鏡像出兩條匝道，從外側車道順著高架分出去、彎出來降到地面才接公路，外側護欄在匝道處斷開；沒有高架從城市外緣出去）與平台（邊長 22，約 80 公尺），北邊公路長 45 後分叉：西邊上山（山高 2.6）到山寺、東邊到媽祖廟；東教堂、南神社、西金字塔。場景的 `keep` 取代原本只看高架的 `keepOnRoad`：走路只能在城市、高架、平台，開車多郊區公路；公路上按 F 不會下車；站在平台上 `canFight` 是 false（不能打、不受傷）、車撞不到。建築方框擋人擋車；教堂、金字塔、鳥居載入時照占地或高度縮放
  - 停車場（使用者追加）：每座平台在公路進來那側、偏一邊畫六格停車位（使用者測過後：停滿的話開車來的人沒位子），平常停兩台能開的車（車頭朝公路入口）；主機第一次見到時停兩台，之後整個停車場空了、8 單位內沒人，過 20 秒補一台（使用者選「補一台」，不是永遠留一台）。車就是車流裡停著的車（`free`），照原本的方式同步給大家
- 從俯瞰選點落在聖地平台上時，面向那座聖地（使用者測過後追加）
- **code review（2026-11-02，S38 整段）修正**：園區推回照多邊形（原本寫死三角形）、自動走路被取消或換目的地時排著的動作就地做（擲筊面板不再卡住）、從建築後面走到前面會繞過建築、卡住時直接站到終點、主機的光明燈過期會熄、念珠木魚離開再回來會重新坐下、那一邊沒有穿越道就不接外環（不穿過系統交流道）、機場那一邊不開穿越道（不留死路）、參拜定點座標只留一份。敲木魚一下就算完成參拜（補血，5 分鐘冷卻）維持 Cursor 原本的設計
- **郊區改成外環道路＋園區**（使用者 2026-11-02 rebase 接上同事的 S40 郊區機場後決定：五稜星不符合現代化的土地分配、機場夾在不同材質中間很怪）：高架（含機場）外一圈平面外環道路，城裡經過穿越道出城接外環；五座聖地是外環外側的方正園區（一塊一座、鋪自己的地面），機場那一邊不放（機場在外環內側緊鄰高架）、對面一座（媽祖廟）、兩旁各兩座（山寺與教堂、神社與金字塔）；山寺園區是一座山、髮夾彎上山；拿掉五稜星與護城河，外環外整片是可以開車的草地；機場範圍不算草地。下面「郊區地形與道路改版」裡五稜星、三角形腹地、護城河的部分由這條取代
- 郊區地形與道路改版（使用者看過 S38-2b 後陸續要求，取代上面 S38-1 做法裡的平台擺法與接法）：
  - 五稜星（參考五稜郭）：郊區是以城市中心為中心的五角星（凹口半徑照城市含交流道外緣再加 12、尖角是凹口的 2 倍），外緣一圈護城河（寬 6，車開不過去）；五座聖地各在一個尖角：北山寺、東北媽祖廟、東南教堂、西南神社、西北金字塔；東西南北四條公路通到尖角，南邊對著凹口，直走一小段 T 字分到教堂與神社
  - 腹地：每座聖地的腹地是整個尖角（兩個凹口與尖端圍成的三角形），都可以下車走、都是安全區，鋪碎石（山寺只鋪坡下與山頂）；按 E 參拜要走到離建築 6 以內才出現
  - 草地：星形裡的草地可以開車（不能走），車速壓到 5、後輪濺泥巴
  - 山寺：北尖角整片往尖端抬高（山高 3），平台前長 25 的一面坡，公路在坡上走兩個髮夾彎（半徑 3.5、路面加寬），下坡那側（彎道外側）有護欄、換邊就斷開
  - 接法：有高架時郊區公路不再接交流道外側匝道（使用者回報接在交流道道路外端跟匝道疊在一起），改走獨立穿越道（使用者選 own-underpass）：每邊在交流道之間另開一條地面道路，從城市外緣穿過高架下方出城、不接匝道；那邊放不下才退回接菱形交流道的地面道路
  - 腹地地面（使用者 2026-11-02 要求、選建議對應）：金字塔沙漠、山寺森林（加針葉樹）、神社竹林（加竹叢）、教堂草地、媽祖廟石子路；樹與竹子只是畫的，不擋人車
  - 體驗調整（使用者 2026-11-02 試玩後回報）：每個動作先走到那個東西前面再做（點蠟燭到獻燭台、搖鈴投賽錢到賽錢箱、淨手到手水舍、燒金紙到金爐…）、面板開著時鏡頭在人物前側方；打坐改成盤坐（原本用跪拜，像沉進地板）、教堂坐長椅有坐姿；放鴿子在 3D 裡飛走；五座背景音各自不同（之後使用者要更紓壓：改成柔和的正弦和弦）；動作改成人物自己走過去（不瞬移），鏡頭在人物側邊、不被東西擋住、不跳來跳去；天公爐縮到約 1.2 公尺（原本快 3 公尺，看不到香）；擲筊等筊在場景裡落地才揭曉結果，筊離手後鏡頭特寫地上的筊（使用者要求）；木魚、念珠有道具與敲、撥的動作；山寺的拜墊搬進殿內佛壇前，坐著的動作鏡頭從前面拍；盤坐、跪拜不再陷進地板（盤坐下沉 6 成腿長；跪拜腿往後斜、下沉 4 成，鏡頭改從側邊拍叩拜），坐著時鏡頭拉遠；面板開著時可以拖曳畫面繞人物轉鏡頭、滾輪拉近拉遠；燒金紙人物捧一整疊金紙、一張一張送進爐口、最後一張送完手上才空，第一張進爐冒火，鏡頭從側面拍手和爐口；聖地面板開著也能走動（走遠自動收起）；臨場模式（第一人稱、呼吸起伏、四周暗角、面板淡掉；拜、跪拜、祈禱、打坐時第一人稱鏡頭跟著頭鞠躬、跪下；擲筊、燒金紙、木魚、念珠照樣第三人稱特寫）；拜墊壓薄到約 4 公分、面板開著時不顯示「按 E」提示（跪坐、盤坐不再像被吃掉）；教堂祈禱跟坐長椅分開（坐不坐自己決定，站著也能祈禱，起身退到走道）；石棺縮成約 1.1 × 2.5 公尺（原本 3 × 5 公尺）；媽祖廟、教堂外觀重做（三川殿、龍柱、重簷燕尾、剪黏；哥德鐘樓、尖拱彩窗、扶壁、玫瑰窗）
  - 開車經過不同地面（使用者要求，選「顆粒＋車速不同」）：草地濺泥巴、沙漠揚黃沙（最慢 3.5）、石子路彈碎石（不減速）、森林捲落葉、竹林捲竹葉（4.5），一般草地照舊 5
  - 下車改走場景的 `keep`：在郊區下車不會被推回高架路面、夾回城市
  - 山寺那座山高過 `DECK_LEVEL`，rebase 接上 S39 的「上下層不互碰」後被當成高架、山上建築不擋人；`onDeck` 改成那一點真的有高架路面才算
- 工單小互動（使用者決定，跟著各聖地的儀式一起做）：只讀不寫，點了打開單的抽屜；**不綁單也照樣能參拜**。要做的：媽祖廟求籤附一張「今日宜處理」的待辦單、光明燈替某張單或 Sprint 點燈（大家看得到）、金爐把本週結掉的單當金紙燒掉；山寺 108 念珠每撥一顆回顧一張最久沒動的單；金字塔頂顯示 Sprint 進度、墓室陳列老單。不做：擲筊標今日焦點、木魚／冥想計時、教堂鴿子飛向負責人、蠟燭數等於完成單數、御神籤看逾期
- **S38-2** 媽祖廟儀式：請香拜拜插香、擲筊、求籤、金爐、光明燈／天燈
  - 做法（S38-2）：站在媽祖廟平台上按 E 開面板，五個分頁：參拜（請香、三拜、插香，天公爐多一把香，只有自己看得到、燒 10 分鐘）、擲筊、求籤（抽到後最多擲 3 次筊，聖筊才算，沒有就重抽；籤詩自編 20 支〔使用者選〕，附白話與「今日宜處理」：自己負責、還沒結、優先度最高的隨機一張）、金爐（冒火 6 秒，列本週結掉的單；沒有結案時間，用 Done 加本週有更新近似）、光明燈（使用者選只在線上同步：主機收、跟車流一起廣播，每人最多 3 盞、燈架 30 格、亮 8 小時，大家離開就熄）
- **S38-2b** 山寺儀式：拜、念珠、合掌、木魚
  - 做法（S38-2b）：站在山寺平台上按 E 開面板：參拜（合掌、三拜）、念珠（108 顆一圈，每撥一顆回顧一張自己負責、還沒結、最久沒更新的單，點了打開；沒有單時顯示一句靜心的話，撥滿一輪記圓滿）、木魚（點一下敲一下）；3D 沒有效果，聲音留到 S38-7
- 參拜動作（接手 Cursor 未 commit 的工作，對應「別人的儀式姿勢照現有的 peer 姿勢同步」那條假設）：媽祖廟持香三拜、擲筊（筊真的拋出去落地，結果由種子決定，大家看到的一樣）、山寺跪拜與合掌，角色做動作、別人看得到；同步只送動作、開始時間、種子（`rt`），各自照公式播。面板按鈕會觸發，站在聖地前的定點（天公爐前、拜墊）按 E 也會做；移動、跳就停。教堂、神社、金字塔還沒有動作（教堂坐長椅別人看到的仍是站著）
- **S38-3** 教堂儀式：蠟燭（主機同步、借火）、坐長椅、鴿子
  - 做法（S38-3，接手 Cursor 中斷時未 commit 的工作）：教堂改成方塊拼、走得進去（正門開著、兩側長椅、祭壇、獻燭台、鐘樓），不再用 CC0 模型；擋人照牆加家具、車照整棟、第三人稱鏡頭只看牆。站在教堂平台或教堂裡按 E 開面板：獻燭（跟光明燈一樣只在線上同步：主機收、跟車流一起廣播，每人最多 3 根、燭台 24 格、燒 30 分鐘，可以借別人的火）、祈禱（坐到最近的空長椅、面向祭壇，坐下後計時）、鴿子（寫下煩惱放飛，只有動畫，不送出不存）。Cursor 多做的告解（列自己逾期的單）與代禱（替別人卡住的單點燭）超出設計，使用者決定拿掉。坐姿還沒同步給別人看（別人看到站著）
- **S38-4** 神社儀式：參拜、御神籤
  - 做法（S38-4，接手 Cursor 未 commit 的工作）：神社改成方塊拼（鳥居、參道石燈籠、手水舍、走得進去的拜殿、高床本殿），按 E 開面板：參拜（淨手、投賽錢、搖鈴、二拜二拍手一拜，鈴與賽錢 3D 看得到、只有自己）、御神籤（自編 12 支大吉～凶，照運勢指一張自己的單；抽完可以綁在籤架上）、繪馬（挑一張自己的單寫本週目標，只存在這台電腦的瀏覽器，每週最多 5 塊）。御神籤指單與繪馬超出原設計，使用者決定全部保留
- **S38-5** 金字塔：打坐、爬塔頂、墓室
  - 做法（S38-5，接手 Cursor 未 commit 的工作）：金字塔改成方塊拼、走得進去（正面入口、通道、中間墓室有石棺與石碑），按 E 開面板：打坐（計時、輪流一句風景，使用者要求補上）、石碑（專案統計含進行中 Sprint 的點數進度，代替爬塔頂）、墓室（30 天沒動、還沒結的單，推開石棺才看到，可只看自己的）、秤心（挑一張單跟真理之羽比重，看它拖了多少）。沒有爬到塔頂；秤心超出原設計，使用者決定保留。五座聖地都改成方塊拼後 CC0 模型（`public/models/sacred/`）用不到，刪掉
- **S38-6** 參拜補滿血與冷卻
  - 做法（S38-6，接手 Cursor 未 commit 的工作）：完成一次參拜就補滿血，每人每座聖地各自冷卻 5 分鐘（只記在場景、離開城市頁重置；滿血時不耗冷卻）；完成參拜的是：媽祖廟插香、山寺三拜圓滿或敲木魚、教堂祈禱結束、神社參拜走完、金字塔打坐起身；每座面板上方顯示能不能補、還要等多久。走進聖地平台時武器收起來（Cursor 加的，聖地是安全區）
- **S38-7** 音效（CC0）
  - 做法（S38-7，接手 Cursor 未 commit 的工作）：不用音檔，全用 Web Audio 即時合成（沒有授權問題，取代原本找 CC0 音效的計畫）：梵鐘、磬、木魚、擲筊、籤筒、火、念珠、教堂鐘、神社鈴、拍手，接在各聖地面板的動作上；靠近聖地有環境音（風聲、鳥叫、遠處隔一陣子敲鐘，金字塔只有風），離開淡出；右上角可以關聲音（記在瀏覽器）；瀏覽器規定要使用者點過或按過鍵才出聲

### S37 補血零食改用 Food Kit 模型、販賣機

使用者 2026-10-30 決定：S36-6 的零食改用素材，不用程式裡的基本幾何拼；用 Kenney Food Kit 2.0（CC0，使用者用瀏覽器下載，官網擋程式下載）。素材包沒有洋芋片袋、杯麵，使用者挑：汽水 `soda-can`（取代洋芋片，一樣 +20）、珍珠奶茶 `frappe`（有蓋子和吸管的飲料杯）、泡麵 `bowl-broth`（有配料的拉麵碗）。

假設：只放用到的三個 glb、共用的 `Textures/colormap.png` 和 `License.txt`（共約 65 KB），放在 `web/public/models/food-kit/`；三種共用一個縮放、保留模型間的真實大小差（review 後使用者選的；最大的那個最大邊約 0.2 單位），原點放在中間；跟車、樹一樣在 `loadKits` 載入，但載完不重建城市（零食是彈出、撿到時才建模型）；還沒載好時彈出的照舊用幾何拼的（洋芋片袋改成紅色鋁罐）；線上的種類索引不變（第 0 種從洋芋片變汽水），舊版分頁收到只是名稱不同。

- **S37-1** 零食換成 Food Kit 模型
  - 檔案：`web/public/models/food-kit/`（新：`soda-can`、`frappe`、`bowl-broth`、貼圖、`License.txt`）、`web/src/city/snacks.ts`（洋芋片改汽水）、`web/src/city/snacks.test.ts`、`web/src/city/CityScene.ts`（載入、`makeSnack` 用模型）
  - 驗收：`npm test && npm run build` 通過；瀏覽器看得到三種零食模型，撿到照樣補血、飄字
  - commit：`feat: 城市補血零食改用 Food Kit 的汽水、珍奶、拉麵模型（S37-1）`
- **S37-2** 販賣機（使用者 2026-10-30 決定）：人行道靠建築擺 6～10 台（建築門那面、門旁邊，依城市版面固定位置）；**只有拳頭打才算**（小刀、槍不算）；每拳 30% 機率從正面掉一樣、掉了那台冷卻 20 秒，主機決定（不是主機的送 `vend` 事件）；掉的只有罐裝、瓶裝飲料和包裝零食：汽水 +20、瓶裝汽水 +25、巧克力 +15、牛奶 +15、洋芋片 +10（樹叢照舊只掉汽水、珍奶、泡麵）。模型：Kenney Mini Arcade 的 `vending-machine`（CC0），新零食用 Food Kit 的 `soda-bottle`、`chocolate-wrapper`、`carton-small`、`bag-flat`
  - 假設：販賣機擋人、擋車、擋子彈（算金屬）；每拳都晃一下（冷卻中也晃）；主機對同一條連線最快照出拳冷卻收一次；`SNACK_KINDS` 新的種類只往後加，舊版分頁看不到新種類的那幾個（parseSnacks 只跳過那一筆）
  - 檔案：`web/src/city/vending.ts`（新）、`web/src/city/snacks.ts`、`web/src/city/trafficSync.ts`、`web/src/city/CityScene.ts`、`web/public/models/mini-arcade/`（新）、`web/public/models/food-kit/`
  - 驗收：`npm test && npm run build` 通過；瀏覽器打販賣機會晃、會掉、掉完冷卻
  - commit：`feat: 城市販賣機，揍它有機會掉飲料零食（S37-2）`

### S33 城市碰撞、真實車速與被撞死

使用者 2026-10-30 要求：所有物體都有碰撞（紅綠燈、樹木）；車子像真的開車那樣緩慢起步；人可以被撞死、人不能卡住車子；人被撞死後有像 GTA5 那種「Wasted」的死亡畫面。使用者決定：你開的車與車流的車都緩慢起步（車流綠燈慢慢起步、紅燈與前車前慢慢煞停）；車流看到人站在車道上先減速，等約 2 秒就直接開過去；車速超過門檻才會撞死，慢的只把人推開（車流的車、你開的車、別人開的車、被撞開滑行的車都算）；死亡畫面約 4 秒後在死掉的地方旁邊的人行道復活。

假設：碰撞的物體是路燈桿、紅綠燈桿、樹（只擋樹幹，樹冠下走得過去）、花台，人和車都擋，鏡頭拉近不看它們；死亡由被撞的人自己的分頁判定（位置由自己決定，跟 S32 一樣），別人看到他播倒地動畫；死亡畫面是自己做的樣式（慢動作、畫面轉灰、鏡頭拉高繞著屍體、大字），不照抄遊戲的字型與版面。

- **S33-1** 路燈、紅綠燈、樹、花台也擋
  - 檔案：`web/src/city/layout.ts`（`lampPosts`、`ROADSIDE` 從場景搬來）、`web/src/city/walk.ts`（`propBlockers`）、`web/src/city/CityScene.ts`（`walkBoxes`、`driveBoxes` 加上它們）、`web/src/city/walk.test.ts`
  - 驗證：先寫會失敗的測試，`npm test && npm run build`；playwright 走向紅綠燈、樹被擋住，開車撞路燈停住，截圖
  - commit：`feat: 城市的路燈、紅綠燈、樹、花台也會擋人和車（S33-1）`
- **S33-2** 緩慢起步與慢慢煞停
  - 檔案：`web/src/city/drive.ts`（油門加速度隨車速遞減）、`web/src/city/traffic.ts`（`Car.v` 車速：起步加速、照前方要停的距離慢慢煞停）、`web/src/city/trafficSync.ts`（同步車速）、對應測試
  - 驗證：先寫會失敗的測試；`traffic.test.ts` 的 20 座城市模擬照樣不疊車、不卡住；playwright 開車看起步、看車流在紅綠燈前慢慢停
  - commit：`feat: 城市開車與車流都慢慢起步、慢慢煞停（S33-2）`
- **S33-3** 人不卡車、被撞死
  - 檔案：`web/src/city/traffic.ts`（擋在前面的人等超過約 2 秒就不讓）、`web/src/city/drive.ts` 或新檔（車撞人：車速超過門檻死、慢的推開）、`web/src/city/CityScene.ts`（自己被車流、別人的車、滑行的車撞到的判定；你開車不再為別人停）
  - 驗證：先寫會失敗的測試；playwright 站在車道上被車流撞死、慢慢開車只推開人
  - commit：`feat: 城市人不會卡住車、被車撞到會死並在人行道復活（S33-3）`
- **S33-4** 死亡畫面與復活
  - 檔案：`web/src/city/CityScene.ts`（倒地動畫、慢動作、鏡頭、復活點）、`web/src/views/CityView.vue`（轉灰與大字）、`web/src/city/peers.ts`（別人看到倒地）
  - 驗證：playwright 被撞死看到死亡畫面、約 4 秒後在人行道復活；另一個瀏覽器看到倒地，截圖
  - commit：`feat: 城市被撞死時有死亡畫面，別人看得到倒地（S33-4）`

S33 使用者試玩後（2026-10-30，第二次）：被撞的車滑太遠（`KNOCK` 0.9、`FRICTION` 6，最高速撞上去約 50 公尺），改成 0.5、10：最高速約 9 公尺、時速 80 公里約 2 公尺；改完瀏覽器量到只滑 0.5 公尺，因為你撞完跟它一樣快、它減速比你快，你追上去再撞一次、用變慢的速度重設讓它急停，加 `stronger` 原本滑得比較快就照舊，修完量到 2～3 公尺（撞上時約時速 110 公里）。

S33 使用者試玩後（2026-10-30）：自己跑去撞車也會死（原本只看車速），改成車往人衝過來的速度超過門檻才死，撞側面、車尾只會被推開；走路、跑步原本是時速約 54、135 公里（比車流快三倍多），使用者選寫實：走路約 5、跑步約 15（`WALK_SPEED` 0.37、`RUN_FACTOR` 3），大城走一趟要好幾分鐘。

S33 code review 後（2026-10-30）：沒有 Critical。Important 修掉：讓人的秒數沒同步，別人那邊的車永遠讓不滿、停住後被車流包一格一格跳過人身上（同步 `y`）；紅燈、前車擋著停的時間也算讓人，綠燈一亮直接撞上去（只在人真的是限速原因時累積）；第三人稱鏡頭被路燈桿、樹幹拉近（另外給 `camBoxes`）；死亡慢動作用「走路開車的人」判斷只有自己，俯瞰的主機會被拖慢（改由 CityView 照完整在線名單給）。使用者決定：看詳細面板時不會被撞（自己當一般障礙，車一直等）；慢的車把人推到側面、人活下來（原本往前推，會被一路推著加速撞死）。Minor 修掉：跳到一半死掉屍體浮空、死亡鏡頭鑽進建築、別人的屍體照樣擋人擋車、死亡大字螢幕閱讀器不念、reduced motion 時畫面照樣慢慢轉灰。未處理：前車在動時後車照「前車停著」算煞車距離，跟車距離約是原本的兩倍（每個綠燈過的車變少）；車流會為等一下要轉走的那條路上、站在轉角正前方的人煞車；`checkRunOver` 每格建一個小陣列。

S33 實作中（2026-10-30）：車流為人只看前方 `AHEAD` 1.6 時全速煞不住、車頭撞上人直接撞死（瀏覽器實測抓到，沒有「先減速」），改成人在前方 3 內就照距離煞停；死亡慢動作只在自己一個人時放慢世界（車流共用，放慢會拖到別人或被主機拉回去）。

### S32 城市多人在線

使用者 2026-10-30 要求：看得到其他進入城市的朋友並且可以互動。使用者決定：第一版互動是頭上名牌＋彼此碰撞互擋；走路與開車都顯示（俯瞰的人列在在線名單，不出現在城裡）；車流要同步（大家看到同一批車，撞開的車也同步）；分三段做。

假設：沿用 `/api/ws`，前端每秒最多約 10 則自己的狀態（模式、位置、朝向、動作；開車加車款），伺服器補上連線編號與帳號後轉發給其他連線，不解讀內容；名字與角色由前端用帳號 id 對成員清單（`people` store）；你撞到別人（人或他開的車）只會停下、不會把對方撞開（對方的位置由他自己的分頁決定）；車流由最早進城（連線編號最小）的分頁當主機，跑車流與被撞開的車並約每 0.1 秒廣播，其他分頁只畫並插值、撞到車流的車時把撞擊送給主機算；主機離開由下一位接手（車流可能小跳一下）；大家的佈局要一樣才對得上，單資料重抓的時間差會讓車暫時對不上。

- **S32-1** 後端轉發城市狀態
  - 檔案：`api/internal/realtime/hub.go`（`city` 轉發給其他連線並補 `from`／`user`、限流、斷線發 `left`、`ready` 帶連線編號；`Authenticator` 回傳帳號 id）、`api/internal/server/server.go`、`api/internal/realtime/hub_test.go`
  - 驗證：先寫會失敗的測試，`go test -race ./internal/realtime/...`、`go test ./...`
  - commit：`feat: WebSocket 轉發城市裡的多人狀態（S32-1）`
- **S32-2** 看得到別人並互相擋
  - 檔案：`web/src/realtime.ts`（送、收 city／left）、`web/src/city/`（別人的角色與車、名牌、插值、碰撞）、`web/src/views/CityView.vue`（在線名單）
  - 驗證：`npm test && npm run build`；playwright 開兩個帳號的瀏覽器，一邊走路、開車，另一邊看得到角色、名牌、車並被擋住，截圖
  - commit：`feat: 城市看得到其他在線的人並互相擋（S32-2）`
- **S32-3** 車流同步
  - 檔案：`web/src/city/`（選主機、主機廣播車流、其他分頁照畫、撞擊送給主機、換主機）
  - 驗證：`npm test && npm run build`；playwright 兩個瀏覽器看到同一批車、一邊撞開車另一邊看得到、主機關掉後車流繼續跑，截圖
  - commit：`feat: 城市車流由主機同步給所有在線的人（S32-3）`

S32-3 實作後（2026-10-30）：不是主機的分頁照樣在本機跑車流（不然 10 次／秒的位置會一格一格跳），收到主機的就照車的編號校正；紅綠燈改用電腦時間（各分頁的 `performance.now()` 從開頁算起，燈號本來就不一樣）；車流包約 1.7KB（30 台），停著的車會一直累積，後端 `maxMessage` 從 4KB 調到 32KB、前端最多打包 300 台。實測：加入 2 秒後兩邊同一台車差約 0.3（兩邊讀的時間差約 0.1 秒）、搶車主機那邊移掉並補車、撞車主機那邊被撞開、下車兩邊同一處出現停著的車、主機關掉後另一邊接手車流照跑。

S32 code review 後（2026-10-30）：沒有 Critical。Important 修掉：路網變了重建車流時編號從 1 重來，留下來的停著的車跟新車撞號，對方整包不收（重建改成接著舊的編號）；在背景的主機分頁不跑車流，大家的車每秒被拉回凍住的那包（背景分頁送 `bg`，不當主機）；city 轉發給所有登入的分頁，看板、Backlog 也收到每秒十包整個車流（伺服器只轉給在城市頁的連線，離開送 `city-leave`）；任何分頁能狂送停車事件讓主機卡住（每人每秒最多 5 個事件、停車要在城裡、最多替人停 60 台）。Minor 修掉：斷線時 left 可能比最後一則 city 早到（先等讀取結束才發 left）、斷線中的車流事件會丟（送出去才清）、換主機時晚 0.1 秒才生效、同編號換車款沒重畫、打包上限 300 台可能超過 32KB（降到 150）、名單每則訊息都重排。使用者決定：檢視者也能搶車、撞車、停車（唯讀只管單的資料；rebase 後上游已改成檢視者不能走進城市，實際上只會以俯瞰出現在名單上）；分頁在背景照樣顯示、只是不當主機；不是主機時超過 1 秒沒對上主機的車流就自己撞開車。未處理：任何人可以撞、搶任何編號的車（不檢查離他多近）；兩人同時搶同一台會各開一台；不同電腦的系統時間差很多時燈號不一致；不是主機的人下車後車可能閃一下；剛加入的一兩秒車流還沒對上。

### S31 城市按 T 開手機

使用者 2026-10-30 決定（參考《臺北狂飆》的遊戲內手機）：走路和開車時才能開（俯瞰不能）；「前往」在開車中先自動下車再移過去；任務依狀態排（進行中 → 驗收中 → 待辦 → IDEA），同狀態再由近到遠。

假設：資料用城市頁已載入的單與 Sprint，不加 API；任務＝`assignee_id` 是自己、不是 Done、在城市裡有建築（Story／Task／Bug／Feature）；點數當「報酬」顯示，沒填顯示「未估」；距離是人（開車時是車）到建築中心的水平距離 × 3.75 公尺，四捨五入到 10 公尺；「開單」跟點建築一樣推 `/city/:key`；「前往」用 `landingSpot` 站到那棟門口那面外面、面向建築；手機開著時沿用詳細面板的暫停（`setPaused`）並放開游標，關掉後點畫面繼續走；暫停時場景不處理按鍵，所以 `T` 由 `CityView` 自己聽（焦點在輸入框時不算）；詳細面板開著時不能開手機；檢視者不會被指派，任務分頁顯示說明。

- **S31-1** 手機任務清單（純函式）
  - 檔案：`web/src/city/phone.ts`（新：`myTasks(issues, me, from, buildings)` → 排好的任務與距離）、`web/src/city/phone.test.ts`（新）
  - 驗證：先寫會失敗的測試，`npm test && npm run build`
  - commit：`feat: 新增城市手機的任務清單計算（S31-1）`
- **S31-2** 手機畫面與 T 鍵
  - 檔案：`web/src/city/CityPhone.vue`（新：任務、Sprint 兩個分頁）、`web/src/views/CityView.vue`（`T` 開關、暫停、開單）、`web/src/city/CityScene.ts`（`player` 位置、`travelTo(key)`）
  - 驗證：`npm test && npm run build`；playwright 走進城市按 T 開手機、看任務排序與距離、按「開單」開面板、按「前往」移到建築旁（開車中先下車）、再按 T 關掉、俯瞰按 T 沒反應，截圖
  - commit：`feat: 城市按 T 開遊戲內手機（S31-2）`

### S30 城市甩尾與跳躍

使用者 2026-10-30 決定（參考《臺北狂飆》）：開車按空白鍵拉手煞車甩尾；只做輪胎痕、不做冒煙；走路時空白鍵是跳躍。收尾審查後使用者再決定：側滑撞車照實際滑行的合速度撞開（S29 的「依你的車速」指實際速度，不只車頭方向）；按住手煞車和方向盤可以甩過 180 度迴轉（方向照拉手煞車那一刻是往前還是倒車），並加兩個測試（已批准）。

假設：車多記一個側向速度 `slip`（往車的左邊為正）；沒拉手煞車時抓地力高，側向速度很快歸零，`slip` 為 0 時跟原本的公式完全一樣；拉手煞車時保留原本的行進方向（車身轉了、車照原方向滑），側向抓地力低、轉向約 1.6 倍、車速每秒少約 7（不吃油門）；撞到建築或車時，沿車頭與側向實際走得出去的那部分保留，其他歸零；輪胎痕是後輪兩條，側滑超過門檻才畫，最多約 400 段、10 秒後淡掉，放在 `city` 群組外（重建不清掉）；追車鏡頭改成往行進方向偏一些；跳躍只是眼高的拋物線（約 0.5 秒、最高約 1 公尺），只能從地面起跳，碰撞照舊只看 2D 方框（跳不上建築、也跳不過車），用角色模型內建的 `jump` 動畫（0.5 秒，跟滯空時間一樣，`fall` 用不到）；跳躍不寫單元測試（使用者只批准 `drive.test.ts` 的手煞車案例），用瀏覽器驗。

- **S30-1** 手煞車與側滑（純函式）
  - 檔案：`web/src/city/drive.ts`（`DriveState.slip`、`DriveInput.handbrake`）、`web/src/city/drive.test.ts`
  - 驗證：先寫會失敗的測試，`npm test && npm run build`
  - commit：`feat: 開車可以拉手煞車側滑（S30-1）`
- **S30-2** 城市裡甩尾、輪胎痕、跳躍
  - 檔案：`web/src/city/CityScene.ts`（空白鍵、輪胎痕、追車鏡頭、跳躍與動畫）、`web/src/views/CityView.vue`（操作提示）
  - 驗證：`npm test && npm run build`；playwright 開車按住空白鍵轉彎截圖看車身打橫與輪胎痕、沒按時開法不變、側滑撞牆停下、走路按空白鍵跳起來又落地、`window.__city.fps` 取樣跟 S29 比
  - commit：`feat: 城市開車甩尾、走路跳躍（S30-2）`

### S29 城市開車撞開別的車

使用者 2026-10-29 決定：開車撞到別的車要能撞開；停著的、車流的車都撞得開；車流的車被撞開就變成停著的車（跟搶車一樣補一台）；手感是「彈開滑一段」。

假設：被撞的車速度是你撞上時的車速 × 0.9，方向是兩車中心連線加上一半你的車頭方向，偏離中心撞會轉；滑行摩擦約 6 單位/秒²；你的車撞到後剩一半速度；滑行中的車照停著的車處理（擋人、擋車流、可以搶），撞到建築、其他車、人就停在那裡；人走路碰到車不會撞開。

- **S29-1** 撞開與滑行（純函式）
  - 檔案：`web/src/city/drive.ts`（`drive` 回報撞到哪台、`knock`、`slide`）、`web/src/city/drive.test.ts`
  - 驗證：先寫會失敗的測試，`npm test && npm run build`
  - commit：`feat: 新增撞開車與滑行的計算（S29-1）`
- **S29-2** 在城市裡撞開車
  - 檔案：`web/src/city/CityScene.ts`（撞到就 `knock`、車流的車變停著的並補車、每格 `slide`、滑行中更新擋人的方框）
  - 驗證：`npm test && npm run build`；playwright 開車撞停著的車與車流的車，看被撞的車滑開、車流補車、你的車減速，截圖
  - commit：`feat: 城市開車可以撞開別的車（S29-2）`

S29 code review 後（2026-10-29）：沒有 Critical；Important：偏一邊撞時被撞的車轉錯方向（車頭甩回你的路線上），改正並加測試。使用者決定：被撞開的車滑停後 15 秒消失（不然大部分停在車道或路口裡，撞越多台被封的路越多），你自己下車停的車照舊留著。Minor 修掉：斜著滑過來的車停下時人會在它擋人的方框裡（改成落進方框也算撞到人）。未處理：卡頓的格（dt 0.1）滑行的車一步最多約 1.26，可能穿過人；滑行和開車撞車都停在撞上前那格，兩車之間會留一點空隙；車流補車可能補在停著的車或你的車上（S25 就有）。

### S28 城市靠近車的上車提示

使用者 2026-10-29 要求：靠近車子要提示可以按 F 搶車。假設：提示放在準心下方（不擋準心，上方是「點一下繼續走」）；開車中改成顯示駕駛按鍵；判斷跟按 F 上車共用 `nearestCar()`；暫停（詳細面板開著）時不顯示。

- **S28-1** 上車提示
  - 檔案：`web/src/city/CityScene.ts`（`car` 事件、`nearestCar`、`updateCarHint`）、`web/src/views/CityView.vue`（`car-hint`）
  - 驗證：`npm test && npm run build`；playwright 走遠沒提示、站到車旁出現「按 F 上車」、上車後顯示駕駛按鍵、回俯瞰消失，截圖
  - commit：`feat: 城市行走靠近車時提示按 F 上車（S28-1）`

S28 code review 後（2026-10-29）：沒有 Critical；Important：準心旁的建築浮框（右下、最高約 90px）會蓋住提示一半，提示改放準心下方 120px。Minor 修掉：提示改在車流更新後才算（跟按 F 時的車位置一致）、CSS 註解放錯位置、開車提示補上方向鍵。未處理：剛下車時離車 0.8 在上車範圍內，提示馬上又出現「按 F 上車」（確實按得上去）。

### S27 城市車跟車都會擋

使用者 2026-10-29 要求人跟車、車跟車都要保持碰撞；停著的車停在車道上時「一直擋、一直塞」（使用者決定：車流不換車道超車、不消失，排隊等到你把車開走）。

假設：路口裡疊車用「一個路口同時只讓一台車在裡面」解決（直行對直行其實不衝突，但這樣最簡單、保證不疊；吞吐量下降，綠燈 6 秒約過 4～5 台）；停止線前看到路口有車就停在停止線，維持「過了停止線的車一定進得了路口」；停著的車由場景當障礙傳給 `stepTraffic`（跟人、你開的車同一套）。

- **S27-1** 路口一次一台、停著的車擋車流
  - 檔案：`web/src/city/traffic.ts`（路口占用）、`web/src/city/traffic.test.ts`（20 座城市各跑 300 秒：車身不重疊、沒有卡住的車）、`web/src/city/CityScene.ts`（`obstacles()` 加上停著的車）
  - 驗證：先寫會失敗的測試，`npm test && npm run build`；playwright 把一台車停在車道上，看後面的車排隊停住、開走後恢復
  - commit：`feat: 路口一次一台車、停著的車擋車流（S27-1）`

S27 實作與 code review 後（2026-10-29）：審查用旋轉方框模擬（最多 60 座城市 × 3 種子 × 1200 秒）量到疊車 0、闖紅燈 0、沒有互卡死，吞吐量降約 7%；Important：一台停著的車幾分鐘內讓整座城卡死（車在停止線前就決定好下一條、不改；轉到一半被擋住的車一直占著路口）。使用者決定「等太久就改走別條」：等超過 5 秒改道、挑路時避開被擋的車道與路口、別無選擇才迴轉、路口裡有障礙就不進去；修完停在車道中間全城 0 台卡住、停在路口正中央最多 2 台（本來就開往那裡排隊的）。Minor 修掉：疊車測試改用旋轉方框（中心距離 0.9 只抓得到約一半）、`traffic.ts` 開頭註解過期。未處理：停止線前判斷可進路口後，0.3 秒內被對向搶先，會在斑馬線上等一整個紅燈（不闖紅燈，S23 就有）；障礙用圓近似，橫停的車頭伸進車道太多時車流會穿過；人或你開的車擋在路口轉彎車前時，整個路口暫時卡住。

### S26 Backlog 篩選

使用者 2026-10-29 要求：Backlog 加類型、狀態、負責人篩選。

假設：前端過濾（Backlog 已經載入全部要顯示的單，不加 API 參數）；類型只列 Backlog 會出現的 Story／Task／Bug／Feature；負責人選項跟看板一樣有「我的」，再加單清單的「未指派」；區塊標題的張數與點數不受篩選影響（照看板的做法：點數是規劃容量），篩選中另外顯示「符合 n 張」；篩選不記在 localStorage，換頁就清掉。

- **S26-1** Backlog 篩選
  - 檔案：`web/src/sprints/filter.ts`（新：`matchesFilter(issue, filter, me)`）、`web/src/sprints/filter.test.ts`（新）、`web/src/views/BacklogView.vue`（三個下拉、每區過濾、「符合 n 張」、空狀態）
  - 驗證：先寫會失敗的測試，`npm test && npm run build`；playwright 開 Backlog 選類型、狀態、負責人截圖，確認列數與「符合 n 張」、清掉篩選恢復
  - commit：`feat: Backlog 可依類型、狀態、負責人篩選（S26-1）`

S26 code review 後（2026-10-29）：沒有 Critical／Important；狀態選項改成只算一次。未處理：選了某人後那人被移除，下拉會顯示原始 id、全部「沒有符合的單」（看板的負責人篩選也一樣）；只選 Done 時 Backlog 區塊一定是空的（Backlog 本來就不放 Done）。

### S25 城市開車與搶車

使用者 2026-10-29 決定（多人連線先不做）：走到車旁按 `F` 上車，開著的、停著的車都搶得到；下車後車停在原地當障礙（人走不過去，車流的車照樣穿過——S27 使用者改成也擋車流）；開車時建築和車流都擋（撞到車流的車會停，車流的車碰到你的車也停下等）；鏡頭在車後跟著車。

假設：上車距離是車身中心 1.1 單位內（約 4 公尺）；車的碰撞用半徑 0.55 的圓近似（車長約 1.2、寬約 0.6，正面撞牆時車頭會略伸進牆）；最高速 14 單位/秒（比跑步 10 快）、倒車 3；停著的車跟著車流保留，路網變了（重建車流）也帶過去；開車時不對準建築、不顯示角色；下車點在車的左側，被擋就推出去。

- **S25-1** 開車的移動與車流讓車（純函式）
  - 檔案：`web/src/city/drive.ts`（新：油門、煞車、轉向、撞建築沿牆滑、撞車停）、`web/src/city/drive.test.ts`（新）、`web/src/city/traffic.ts`（`Car.free`：離開車流的車；`stepTraffic` 多收障礙點，前方有障礙就停）、`web/src/city/traffic.test.ts`、`web/src/city/walk.ts`（`blockers` 可指定半徑）
  - 驗證：先寫會失敗的測試，`npx vitest run src/city`；`npm run build`
  - commit：`feat: 新增開車的移動與車流讓車（S25-1）`
- **S25-2** 在城市裡上車、開車、下車
  - 檔案：`web/src/city/CityScene.ts`（`F` 上下車、每格開車、追車鏡頭、停著的車擋人）、`web/src/views/CityView.vue`（操作提示）
  - 驗證：`npm test && npm run build`；playwright 走到車旁按 F、開一段截圖、撞牆停、下車後車停在原地、`Q` 回俯瞰
  - commit：`feat: 城市行走可以搶車、開車（S25-2）`

S25 實作與 code review 後（2026-10-29）：審查沒有 Critical；修掉的 Important：按住 F 系統連發會上車下車一直切（F、V、Q 不認 `e.repeat`）、車流的車只在玩家車中心對準車道時才停（橫停壓線會被穿過，障礙改成帶半徑）；Minor 修掉停著的車被新建築占住會畫在建築裡（重建時推出去）。使用者決定：搶走車流的車要補一台（`addCar`），路上車數不變；人和車流的車也要互相擋（推翻 S23「人車互穿」）：人走不進車、人站進車道車會停，站在路邊人行道上不擋。未處理：邊界照人的半徑夾，開到城市最外緣車身會超出外圍道路一半；停著的車擋人的方框是軸對齊，人會從車頭斜角切進去一點；車開上人行道會陷進去約 19 公分；下車後第一人稱視線還是追車鏡頭的俯角。

### S21 城市房子改用整棟模型

使用者 2026-10-27 看了 S19 的零件房子後決定：房子要像 Kenney City Kit Commercial／Suburban 官網圖那樣，改用整棟模型（推翻 S19「零件一層層疊」的做法；樓層語意改成「高度對得上」，窗戶排數不再等於子任務數）。類型顯示：牆維持素材原色，只把招牌、遮雨棚、屋頂這類點綴色換成類型色；點綴色在色票貼圖上分不出來時退回「整棟淡淡染類型色」並告知使用者。

素材查證（2026-10-27 解析 glb）：Commercial 一層約高 0.4（`building-c`／`e` 0.893 約 2 層、`a`／`b`／`d`／`h` 1.293 約 3 層、`f`／`g`／`i`／`j` 約 1.69 約 4 層、`l` 2.27、`n` 2.48、`m` 3.15），摩天樓 `building-skyscraper-a`～`e` 高 2.88～5.47；Suburban 住宅 `building-type-a`～`u` 高 0.74～1.24（1～2 層）。依占地放大約 2 倍時一層約 0.8，跟 `FLOOR_HEIGHT` 相近。每棟約 800～5,000 個三角形。真實資料（`iini_jira`）蓋好的層數：0 層 85 棟、1 層 234、2 層 27、3～7 層 41、8 層以上 15（最高 17）。

開工前提：從 Commercial、Suburban 的 `colormap.png` 找出點綴色（招牌、遮雨棚、屋頂）在色票上的位置，確認換色不會連牆一起換。

開工前提查證結果（2026-10-27，用三角形面積加權統計每個模型用到哪些色格、再把候選色格換成類型色截圖比較，`.screenshots/s21-sw-*.png`）：色票每格寬 64、高 128 像素，以（欄, 列）稱呼，列 1 是最上面那排彩色。Suburban 的綠色格 (0,1) 是斜屋頂（占 18～47%），換掉後屋頂就是類型色；平頂的 `building-type-p`、`q` 沒有 (0,1)，不用。Commercial 的綠色 (0,1) 只占 0.6%（零星遮雨棚），面積大的是灰紫 (0,2) 48%（窗框、屋簷細邊）、白 (3,2) 26%（牆）、深灰 (1,2) 14%（一樓底座與屋頂面）、淺藍 (5,1) 11%（玻璃）；換 (1,2) 時一樓底座與屋頂面變類型色，俯瞰最明顯，所以 Commercial 換 (1,2) 與 (0,1)（遮雨棚不然永遠是 Story 綠），牆的白、窗框的灰紫不動。

假設：依蓋好層數挑區間內的模型，同區間依單號輪流（同一張單永遠同一個模型）；縮放讓模型較長的一邊等於占地、高度剛好等於蓋好層數 × `FLOOR_HEIGHT`（垂直會小幅伸縮）；超過最高摩天樓的層數就拉高；大樓正面朝 `doorSide` 那面；藍圖樓層、地基、鷹架、起重機、旗子照舊；影子照舊由看不見的方塊代投；效能預期比零件版低，做完記錄。

- **S21-1** 模型挑選（純函式）
  - 檔案：`web/src/city/model.ts`（新：模型表、`pickModel(building, door)` → 模型、縮放、朝向）、`web/src/city/model.test.ts`（新）；刪除 `web/src/city/house.ts`、`house.test.ts`（S19 批准的測試由 `model.test.ts` 取代，使用者 2026-10-27 批准）
  - 驗證：先寫會失敗的測試，`npx vitest run src/city`；`npm run build`
  - commit：`feat: 新增城市建築的整棟模型挑選（S21-1）`
- **S21-2** 場景改用整棟模型、類型色換到點綴色
  - 檔案：`web/src/city/CityScene.ts`（載入用到的模型、每個模型一個 InstancedMesh、依類型換點綴色）、`web/public/models/`（放入用到的 Commercial／Suburban 模型與色票，拿掉 Building Kit）、`web/src/views/CityView.vue`（圖例需要時調整）
  - 驗證：`npm test && npm run build`；playwright 開 WebGL 截白天夜晚全景與近景、點房子開面板、篩選變淡、走進城市撞牆不穿過、`window.__city.fps` 取多個樣本
  - commit：`feat: 城市建築改成 Kenney 整棟模型（S21-2）`

S21 實作與 code review 後（2026-10-27）：`house.ts` 延到 S21-2 才刪（S21-1 時場景還在用）；模型正面其實是 −z（店面、門廊），一開始照 +z 做、整城背對馬路，審查抓到後修正；有貼圖的模型篩選改在 shader 裡往天空色混（白天原本幾乎看不出變淡）；hover 改成乘倍數。真實資料全景約 49 萬三角形、swiftshader 約 4～8 FPS，模型檔約 5.4 MB。審查的 Minor（重建時幾何重複上傳、窄模型或斜屋頂上起重機可能懸空、影子與碰撞方框比窄模型大、藍圖樓層底面壓在斜屋脊上）未處理，列給使用者。

- **S20-1** 裝飾擺放位置（純函式）
  - 檔案：`web/src/city/decor.ts`（`decorSpots(layout)`）、`web/src/city/decor.test.ts`
  - 驗證：先寫會失敗的測試，`npx vitest run src/city`
  - commit：`feat: 新增城市街景裝飾的擺放計算（S20-1）`
- **S20-2** 場景畫出樹與花台
  - 檔案：`web/public/models/city-kit-suburban/`（`tree-large`、`tree-small`、`planter` 與 `License.txt`）、`web/src/city/CityScene.ts`（`addDecor` 畫、不進 `layers`）
  - 驗證：`npm test && npm run build`；playwright 截白天夜晚、點樹不開面板、篩選時樹不變淡
  - commit：`feat: 城市街區加上樹與花台（S20-2）`

### 測試清單（使用者 2026-10-06 批准）

- `api/internal/auth/auth_test.go`：登入成功；密碼錯 401；停用帳號 401；member 建帳號 403；DB 存的是預設
- `api/internal/auth/auth_test.go`（S2 code review 後追加，2026-10-06 批准）：停用、沒設密碼、不存在的帳號登入都會跑一次密碼比對；密碼超過 72 bytes 回 400
- `api/internal/user/user_test.go`（S2 code review 後追加，2026-10-06 批准）：兩個 admin 同時互相降級或停用後仍至少剩 1 位啟用中的 admin；清空 Email 存成 NULL
- `api/internal/issue/issue_test.go`：新增、修改、查詢；子任務父層規則；缺標題或狀態不合法 400；member 刪除 403、admin 刪除為軟刪除
- `api/internal/issue/issue_test.go`（S3 code review 後追加，2026-10-06 批准）：救回時層級不合法回 400；同時互相加關聯不死鎖；關聯 API（新增、雙向顯示、重複擋下、刪除、指向已刪除單的關聯不能刪）；關鍵字 % 跳脫與含空白的標籤篩選
- `api/internal/sprint/sprint_test.go`：同時只能一個進行中 Sprint；把單移進 Sprint
- `api/internal/sprint/sprint_test.go`（S4 code review 後追加，2026-10-06 批准）：結束 Sprint 與搬單同時進行不死鎖；已結束 Sprint 裡未完成的單算 Backlog、可改類型；開始日期規則
- `api/internal/comment/comment_test.go`：只有作者能改自己的留言
- `api/internal/attachment/attachment_test.go`：超過 20MB 被擋；未登入下載 401
- `api/internal/importer/importer_test.go`：ADF 轉 Markdown 各寫法；連跑兩次數量不變；欄位變更會更新；子任務先於父層出現仍接得上
- `api/internal/importer/importer_test.go`（S6 code review 後追加，2026-10-07 批准）：試跑不改單號 sequence；新工具自己建的子項目因 Jira 改類型不合層級時警告
- `api/internal/importer/importer_test.go`（S6 開工時追加，2026-10-07 批准）：撞號整批中止、不寫資料；Jira 已沒有的單不刪、只列在報告；成員對應（同名帳號接上且不改密碼角色、沒有的建成停用帳號）
- `web/src/city/layout.test.ts`：同資料排出同城市；樓層數 = 子任務數；狀態對應外觀
- `api/internal/realtime/hub_test.go`：有訂閱的連線收得到變更；未登入連線被拒
- `api/internal/issue/issue_test.go`（S8.5，2026-10-07 批准）：`epic_key` 對 Story 層級、子任務、大型工作、沒有父層的單都正確
- `web/src/issues/groupByEpic.test.ts`（S8.5，2026-10-07 批准）：依大型工作分組、未分類排最後、區塊依單數由多到少
- `api/internal/realtime/hub_test.go`（S8 code review 後追加，2026-10-07 批准）：訊息太大被擋；資料庫出錯不當成登入失效（逾時也改用不同關閉碼）；留言／附件／關聯通知帶單號
- `api/internal/issue/issue_test.go`（S11，2026-10-08 批准）：新增、修改帶點數；送 null 清空；負數、超過 999、超過一位小數回 400；大型工作與子任務填點數回 400；改類型成大型工作或子任務時點數清空；清單回傳 `story_points`
- `api/internal/importer/importer_test.go`（S11 code review 後追加，2026-10-08 批准）：重匯保留本地點數；Jira 把類型改成大型工作時點數清空、匯入不因 CHECK 失敗
- `web/src/sprints/points.test.ts`（S11，2026-10-08 批准）：總點數與已完成點數正確；沒填點數的單不計入；小數相加沒有浮點誤差（0.1＋0.2 顯示 0.3）
- `web/src/city/layout.test.ts`（S12，2026-10-08 批准）：點數越多占地越大；沒填點數用預設大小；點數再大也有上限、不超出格子
- `web/src/city/walk.test.ts`（S14，2026-10-13 批准）：撞到建築沿牆滑、不穿過；To Do 空地走得過去；走不出城市邊界；落地點在建築上時推到最近的可走位置
- `web/src/city/house.test.ts`（S19，2026-10-27 批准）：蓋好的每層四面都有牆；只有一樓有門；屋頂只在全部樓層蓋好時加；藍圖樓層不放牆；零件縮放後不超出占地；To Do 空地（0 層）沒有零件
- `web/src/city/model.test.ts`（S21，2026-10-27 批准，取代 `house.test.ts`）：依蓋好層數挑對應區間的模型；同一張單永遠同一個模型；縮放後不超出占地；高度等於蓋好層數 × 層高；0 層不放模型
- `web/src/city/decor.test.ts`（S20，2026-10-27 批准）：同資料擺出同位置；不壓建築占地；不在路上；不跟路燈、紅綠燈重疊；都在街區內
- `web/src/city/walk.test.ts`（S22，2026-10-28 批准）：`clearDistance` 沒擋時回全長；中間有建築時停在牆前；角色貼牆時不回負值
- `web/src/city/traffic.test.ts`（S23，2026-10-28 批准，固定種子的亂數城市）：車永遠在路面上、在右側車道；到路口只轉到相連的路；紅燈停在停止線前、綠燈會走；同種子結果一樣
- `api/internal/auth/auth_test.go`（S24，2026-10-28 批准）：選了角色後 `/me` 帶回來；不在清單的名稱回 400；送 null 清回預設；API token 回 403；檢視者可以選
- `web/src/city/drive.test.ts`（S30，2026-10-30 批准）：沒拉手煞車時開起來跟原本一樣、不側滑；拉手煞車轉彎時車身側滑、轉得比平常多；放開後側滑收回；拉手煞車會減速；側滑中撞牆照樣被擋住；按住手煞車和方向盤可以甩過 150 度、一直往同一邊轉（每格 0.1 秒、1/60 秒各跑一次）；打橫側滑撞車照實際滑的方向和速度推開（後兩項收尾審查後追加批准）
- `web/src/city/phone.test.ts`（S31，2026-10-30 批准）：只列指派給我、還沒 Done 的單；依狀態再依距離排序；距離換算成公尺；沒有位置時只依狀態排
- `web/src/city/minimap.test.ts`（S34，2026-10-30 批准）：座標換算正確；跟著轉時面對的方向在上方；範圍外的點貼在邊緣、並指出方向；全城縮放置中（整座城塞得進畫面、置中）；點的位置對到建築（點空白處沒有）（後兩項 S34-4 追加批准）
- `web/src/city/parachute.test.ts`（S36，2026-10-30 批准）：蓋好 10 層以上的建築才能上頂樓；站在門口附近才找得到那棟；自由落體越掉越快，開傘後慢下來、能往前滑；落地太快會死，及時開傘能安全落地；不開傘落進花台、樹叢不會死（落在其他地方照樣摔死）；空中碰到樹會沿著樹滑開（後兩項 S36-5 追加批准）
- `web/src/city/snacks.test.ts`（S36-6，2026-10-30 批准；S37 洋芋片改汽水）：汽水、珍珠奶茶、泡麵補的血不一樣，補到滿就停

### S39 高速公路改版：菱形交流道、中央分隔、橫貫城市的高架

使用者 2026-11-02 回報：匝道接上高架有明顯落差；兩條匝道接同一條路等於路口，真實的交流道只往同方向的車道銜接；高速公路中間要有實體分隔。之後又要一條中間橫跨城市的高架。

使用者決定：
- 外側方向用菱形交流道：地面道路從城市穿過高架下方到外側，內外各一上一下兩條匝道（高架下那段是上下兩層）
- 橫貫線兩端用系統交流道接環線（T 型，匝道立體交叉跨過對向）；城裡不設出入口（街道只有 11 公尺寬，放匝道會佔掉車道）；方向照城市較長那邊、走最靠近中心且一路通到底的路
- 匝道併進高架的加減速車道要斜斜收進去（使用者看到第一版方方的一塊凸在旁邊）

實作時發現：街區一排一排擺，東西向的路一定通到底、南北向的常被下一排擋住，城市多半南北較長，所以較長那邊沒有一路通到底的路就換另一邊；系統交流道每端要占環線直線段約 ±25，小城市放不下就不蓋橫貫線

做法：同一個水平位置可能有好幾層路面，高度與碰撞都帶「腳下現在多高」，只算同一層（`highway.ts` 的 `highwayHeight`／`keepOnRoad`）；別人走路多送腳下路面高度 `l`。

- **S39-1** 匝道不落差、中央分隔島、菱形交流道（高架下的地面道路、上下兩層）
- **S39-2** 橫貫城市的高架與兩端的系統交流道

### S40 郊區機場、境外飛機、可以開的飛機

使用者 2026-11-02 提出：郊區蓋機場，有境外飛機起降，地面停一台飛機可以開，機場位置跟著城市大小移動。

使用者決定：
- 飛機用簡化街機式：W／S 油門、在跑道上衝到起飛速度後拉起；A／D 轉彎、機身自動傾斜；不會失速，落地太快或太斜才墜機
- 從環城高架接一條路過去（交流道道路延伸成聯絡道），可以開車去、下車走、走到飛機旁邊上機
- 境外客機照時間表起降、大家看到一樣（照電腦時間算，同紅綠燈），只能看、撞不到也打不下來
- 機場放在城市較長那邊的外側，之後 S38 的郊區公路繞開

- **S40-1** 機場：位置、跑道、滑行道、停機坪、航廈、塔台、聯絡道，走路開車的範圍
- **S40-2** 境外客機照時間表起降
- **S40-3** 可以開的飛機（上下機、起飛降落、墜機、多人看得到）

### S41 直升機、客機、小飛機換成現成模型

使用者 2026-11-02 問飛機有沒有模型可用（Kenney 沒有飛機包），在 Poly Pizza 挑了三個（都是 CC-BY 3.0，要標示作者，見 `web/public/models/poly-pizza/License.txt`）：

- 直升機：「Helicopter」by jeremy（取代 S35 照黑鷹拼的）
- 境外客機：「very cute airplane」by Akash Rudra（實際是 Delta 塗裝的 A320，機身有 DELTA 字樣）
- 可以開的小飛機：「Jet」by Poly by Google（商務噴射機，取代上單翼螺旋槳機）

做法：載入後轉正（客機原始檔歪了約 17.4 度，照機身主軸量出來）、縮到原本的大小（直升機全長 2.3、客機 8、小飛機 2.4），原點擺回原本的位置（直升機在旋翼軸正下方），碰撞與鏡頭的常數不動；直升機的主旋翼跟起落架、尾翼混在同一塊，照高度切出三片槳葉來轉，模型沒有尾旋翼；客機原本的紅色塗裝換成兩家航空的顏色。模型還沒載好或載入失敗照舊用基本幾何拼的，載好時已經放上去的直升機、小飛機就地換掉。

使用者看到小飛機貼著地、問沒有輪胎：Jet 模型是收起起落架的飛行姿態，機身抬高約 45 公分、加上前輪與兩個主輪；使用者要起飛自動收輪：離地超過約 1 公尺就在 0.6 秒內縮進機腹，降落接近地面再放下（別人在開的也看得到）。

### S42 Backlog 顯示標籤、待確認醒目、標籤篩選

使用者 2026-11-02 要求：story 標了「待確認」（`iini-story` 開單時用的標註）要在 Backlog 列表一眼看得出來。原本 Backlog 每列完全不顯示標籤，篩選也沒有標籤。

假設：前端處理（清單 API 本來就帶 `labels`）；標籤篩選是多選、單有任一個選中的標籤就符合（跟 Jira 一樣）；選項從 Backlog 已載入的單收集；醒目只針對「待確認」一個標籤，顏色用 naive-ui 主題的 warning 色（深色模式跟著換）。

- **S42-1** Backlog 顯示標籤、待確認醒目、標籤篩選
  - 檔案：`web/src/sprints/filter.ts`（`BacklogFilter` 加 `labels`、`NEEDS_CONFIRM` 常數）、`web/src/sprints/filter.test.ts`、`web/src/views/BacklogView.vue`（列上標籤、`row--confirm`、標籤下拉）
  - 驗證：先寫會失敗的測試，`npm test && npm run build`；playwright 在 `iini` 庫開一張標「待確認」的單，Backlog 截圖確認橘色標籤與邊線，選標籤篩選確認列數
  - commit：`feat: Backlog 顯示標籤、待確認醒目、可依標籤篩選（S42-1）`

S42 code review 後（2026-11-02）：沒有 Critical／Important；標籤選項改成只收各區塊裡的單（不含 Backlog 不顯示的已完成單），列上的標籤把「待確認」排第一個（太多被截斷時才看得到）。未處理：選了的標籤之後沒有單用時仍留在篩選裡（類型、狀態也一樣）。
### S43 摩托車
使用者 2026-11-02 要求加入摩托車，模型挑 Poly Pizza「Motorcycle」by Poly by Google（CC-BY 3.0）。
使用者決定：
- 只停在固定地點（不混進車流）：停在部分路燈旁的人行道上，每 12 棟建築一個點、3～10 個；空了 30 秒由主機補一台
- 手感「更靈活」：車身約 2.2 × 0.9 公尺（鑽得過汽車過不去的縫）、起步比汽車快、轉彎半徑小、極速跟汽車差不多，轉彎時車身往內傾
- 看得到騎士：自己和別人騎車時角色坐在車上（模型內建的 drive 動作），跟著車傾斜
- 可以載一個後座（汽車是加駕駛共四人，摩托車兩人），後座也看得到人（sit 動作）
做法：摩托車是第 8 種車款，跟汽車共用搶車、下車停車、被撞開、燒黑、爆胎、車流同步這一整套；車身大小與操控跟著車款走（汽車的數值不變）。

### S44 道路換成 Kenney City Kit Roads 的樣式

使用者 2026-11-02 下載了 Kenney City Kit Roads（CC0，2.2 版）要套用。零件是 1 × 1 方格（彎道 2 × 2、圓環 3 × 3），城裡的格狀街道拼得起來，但環城高架的圓角、匝道的平滑曲線拼不出來。使用者決定：城裡街道用零件拼；高架、匝道保留形狀與開車手感，只換成 Kenney 的配色、車道線、護欄與橋墩樣式；路燈、紅綠燈換成 Kenney 的模型，另外加高速公路指示牌、施工路障。

- **S44-1** 城裡街道用零件拼：直路、斑馬線、丁字、十字、轉角、死路六塊，放大成路寬；斑馬線零件壓短，讓斑馬線留在原本的位置（車流停止線不動）；地下道坑道不鋪
- **S44-2** 高架、匝道、橫貫線、聯絡道換成 Kenney 的配色、車道線、淡紫護欄與橋墩（做了：顏色從零件貼圖取，地下道也換；橋墩照 Kenney 的上寬下窄方柱畫，不載模型）
- **S44-3** 路燈、紅綠燈換成 Kenney 的模型（做了：燈號照舊跟車流同步，三顆燈是自己畫、疊在 Kenney 的燈箱上）
- **S44-4** 交流道前的綠色指示牌、施工中的建築旁擺路障（做了：每個交流道沿環線兩邊各一座門架，牌面朝外；施工中建築門口旁一座混凝土護欄加兩個三角錐；都只是裝飾、不擋人車）

### S45 新車款跑車、換警車模型

使用者 2026-11-02 在做 S44 中途插進來：加一款車（Poly Pizza「CAR Model」by Ignition Labs，藍寶堅尼 Aventador，CC-BY 3.0）、警車換成「Police Car」by Quaternius（CC0）。跑車是第 8 款汽車、混進車流；兩台都照現有汽車的大小縮放，碰撞跟其他汽車一樣。摩托車的車款編號從 7 改成 8。

### S46 汽車全部換成 Poly Pizza 的模型

使用者 2026-11-02 要求路上的車全部改用 Poly Pizza 的車型。挑了 Quaternius 一整套（CC0、風格一致，S45 的警車也是他的）：轎車、計程車、休旅車、跑車、貨車，作者沒有廂型車，`van` 那款放皮卡；跑車（藍寶堅尼）照舊。車款編號不變，碰撞大小不變；Kenney Car Kit 刪掉。作者另外還有一台銀色轎車、DeLorean（CC-BY）、銀色跑車沒用上。

### S47 車變矮後調開車視角

使用者 2026-11-02 看到 S46 換成寫實比例的車後問視角要不要跟著調：轎車從約 0.65（2.4 公尺，Kenney 玩具風）變成約 0.34（1.3 公尺），照原本的追車鏡頭整台車擠在畫面最下面、被操作提示擋住一半。汽車的鏡頭距離、高度乘 0.85，看的點往下壓 0.4（摩托車共用）；別人開車的名牌從車頂上 0.75 降到 0.55。射擊判定的車頂高度維持 0.4（轎車 0.34、休旅車 0.45 之間）。

### S48 每款車都看得到

使用者 2026-11-02 回報整座城找不到跑車，問是不是主機的關係。查證：車流一開始照固定種子每台隨機抽車款，測試庫那座城 30 台裡跑車只抽到 1 台（計程車 6 台）；車流的車被搶走會補同款，但先被開走停在路邊、之後被撞爛就不補，那一台沒了整座城就沒有。主機的影響是：大家都跟著主機的車流，主機分頁沒關就一直沿用，要等所有人離開城市再進來才會重建。改成車款輪流分（車道已經洗牌，位置照樣隨機），各款台數最多差 1。

### S49 跟隨別人的視角

使用者 2026-11-02 要求在左上在線名單加「跟隨」按鈕，自己決定要跟誰的視角。使用者決定只在俯瞰時能跟隨（走路、開車時人還在路上，鏡頭跑去別處會被撞、被打卻看不到）。鏡頭在對方身後跟著（直升機、飛機時拉遠），不能拖曳旋轉；狀態沒送對方的鏡頭方向，所以看到的不是他自己畫面上的視角。

### S50 前往聖地的路各有變化、每座聖地一位 NPC

使用者 2026-11-02 提出（S38 收尾時）：為了郊區更有可玩性，前往聖地的路都要像山寺一樣有變化、但不要都一樣；每座聖地至少一名 NPC，服裝符合各自風格。

使用者決定：
- 五座的路照提案：山寺髮夾彎（維持）、媽祖廟進香大道（牌樓、兩旁紅燈籠、拱橋過水池，開太快會小跳）、教堂林蔭大道（行道樹夾 S 彎、教堂前噴水池圓環）、神社千本鳥居參道（窄路連續彎穿過一整排鳥居，擦到柱子會被擋）、金字塔沙漠路（沙丘起伏、沙丘頂可以飛起來、被沙蓋住的路段減速）
- 要有挑戰性的設計（起伏、飛躍、窄路會被擋），不是純觀景
- NPC：廟公（深藍唐裝、手上一把香）、僧人（灰僧袍褐袈裟、光頭、念珠）、神父（黑長袍白羅馬領、十字架）、巫女（白上衣紅袴、神樂鈴）、祭司（白亞麻長袍、藍金頭巾、金項圈）；沿用 Kenney 角色換色塊加方塊配件；固定位置、走近時面向你並冒一句招呼、做儀式時回應（例如擲到聖筊廟公說話）；先不在園區裡走動。每個人各自畫、規則固定，不經主機同步
- 道路與 NPC 平行做
- 聖地是避難所（使用者 2026-11-03 決定，S56 通緝與警察做完後補問）：被通緝時開進聖地園區，警察不進園區、在門口外等；人在園區裡算沒被看到，通緝照 S56 的規則慢慢退掉，退掉後警察離開
- NPC 沿用居民（S53）同一套 Kenney 角色與動畫載入，換色加配件；居民只在城裡，不進郊區

假設（實作時驗證、有疑問再問）：園區要加深（約 45～55）才放得下；路面起伏沿用山寺「路面帶高度」的做法；飛起來是車離開路面時照速度往上拋、落回路面；陷沙比照草地限速。

- **S50-1** 基礎：園區加深、每座的進園道路與裝飾各自一個檔（suburbs 照表呼叫）、路面起伏與飛躍的車輛物理（車子目前沒有垂直速度，要新增離開路面、落地，接上 S55 的撞擊與慣性）、聖地避難所（警察不進園區、園區裡算沒被看到）
  - 做法（S50-1）：園區加深到 52，平台移到園區後段，前面是進園的路；每座一個產生函式檔（`roadMazu.ts` 等，回傳帶高度的路面、擋人擋車的東西、裝飾資料），畫裝飾在 `campusDecor.ts`，S50-2～5 各改各的檔；車子在郊區可以離開路面（`airborne.ts`：拋物線高過路面才在空中、空中油門方向盤沒作用、落地震鏡頭）；聖地避難所：在園區裡時警察的目標改成園區門口、算沒被看到
- **S50-2** 金字塔沙丘路（起伏、飛躍、陷沙）
- **S50-3** 神社千本鳥居參道（窄路、鳥居柱擋車）
- **S50-4** 媽祖廟進香大道（牌樓、燈籠、拱橋）
- **S50-5** 教堂林蔭大道與噴水池圓環
  - 做法（S50-2～5，平行做、各改各的檔）：金字塔三座尖頂沙丘（最高 1.75、最陡約 27%）與三段蓋沙路（沙上限速 3、濺沙）；神社寬 1.5 的參道四次左右彎、每 1.2 一座鳥居（柱子擋車）、兩旁石燈籠；媽祖廟門口牌樓（柱子擋車）、中段尖拱橋（最高 0.5）跨水池、兩旁紅燈籠；教堂兩列行道樹夾 S 彎、半徑 4.6 的噴泉圓環。合併時抓到：園區裡原本一律回平台的高度，拱橋、沙丘的高度場景讀不到（改成建築平台以外在路上就照路面），並用場景的路面高度模擬驗證速度 6 會飛、速度 2 不會
- **S50-6** 五座聖地的 NPC（服裝、面向、招呼、配合儀式說話）
- **S50-7** 在聖地打掃消通緝（使用者 2026-11-03 追加，取代「躲進園區通緝自己慢慢退」）：被通緝時躲進園區，警察照樣在門口等，但通緝不會自己退；要先找那座的 NPC 按 E 領打掃用具，再把建築前廣場的幾堆落葉灰塵掃乾淨（走到旁邊按一下 E 就開始掃那一堆、不用按住，走開會中斷、進度保留），全部掃完才清掉通緝；要掃多久照通緝星數（1 星 15 秒、2 星 25 秒、3 星 35 秒，平均分到每一堆）。NPC 頭上的表情跟著進度換：😠 進園區、😤 領走用具、🤨 掃不到一半、🙂 過半、😌 剩最後一堆、😊 掃完、🙏 之後一段時間、😒 掃到一半跑掉，關鍵時機各說一句（例：廟公「又是你，把廟弄得亂七八糟！」）
  - 做法（S50-7）：`cleaning.ts` 純函式（髒東西位置、每堆秒數、進度、表情、台詞），場景 `updateCleaning`／`cleanAction`，新的角色動作 `sweep` 拿掃帚；畫面下方進度條；表情用系統的 emoji 字型顯示（截圖環境沒有彩色 emoji 會顯示方框，Windows／Mac 正常）
  - 追加（使用者 2026-11-03 解除限制）：平常（沒被通緝）也能在聖地打掃，每座各自一份、掃完 `CLEAN_AGAIN` 120 秒後才再髒，掃完只有 NPC 開心道謝（😊 → 🙏，沒有其他獎勵，使用者決定）；聖地裡左鍵可以打 NPC、走路撞上去會推開他（一點點、最多離原位 1.2，之後慢慢走回去），只換表情與台詞、不會受傷、不加通緝（使用者決定）：被打 😵 再 💢，3 秒內連打三下 😡，被推 😣；掃帚（竹柄、紅繩、扇形稻草）有髒東西時靠在 NPC 身邊，領走後拿在手上；掃地動作改成一下一下往同一邊掃、掃把頭貼地、收回時抬起、腰跟著扭（使用者回報原本左右擺不像）；領用具、掃那堆的距離縮小（0.6～1.0），站遠一點 E 就是參拜，兩個不搶同一個鍵（使用者回報重疊）
  - 做法（S50-6）：五位 NPC 沿用居民同一套 Kenney 角色，站在建築門口側邊（避開參拜點位）；服裝：頭部不動（保留原本的臉，挑髮型合適的角色當底：僧人用本來就光頭的、巫女用黑髮的），身體不用貼圖、每個頂點照高度直接上上衣或褲子的顏色（手、鞋子保留原色）——一開始改色票，相鄰的顏色漏到臉、衣服出現橫紋（使用者截圖），再加方塊配件（盤扣與香、袈裟與念珠、羅馬領與十字架、神樂鈴、頭巾與項圈）；走到約 3 內轉身打招呼（同一位冷卻 20 秒），擲筊、燒金紙、參拜完成等儀式時回應；每個人自己畫、不經主機。收尾時把祭司頭巾移到 male-f 頭頂以上，增加側垂片，待本機目視確認
  - 收尾檢查：官方 `code-simplifier` agent 在此環境未安裝，改由收尾 agent 針對 S50 全段差異人工做簡化檢查，減少重複計算並整理清理程式；Codex code review 以 `880a680` 為起點審完整段，修正城市重建後打掃髒東西留在舊位置、飛起的車高度未同步給他人、NPC 釋放共用頭部材質三項；前端 `npm test` 323 項與 `npm run build` 通過
  - 本機真人驗收：使用者 2026-11-03 回報已在本機測試。

### S51 工單操作優化：快速修改、新增、篩選

使用者 2026-11-02 決定：先做清單快速修改、新增工單加強、快速篩選（先前討論的 1、2、3），負責人篩選改複選；依本專案慣例排入開發順序。原本開成 S40，跟同事的 S40（郊區機場）撞號，2026-11-02 改號為 S51（S50 已被聖地道路與 NPC 的計畫用掉）。

排程：使用者 2026-11-02 指定開始實作（當時 S38 暫停；S38 已於同日完成）。程式碼在舊的本機 main 上做了一部分、沒有 commit，改號時搬到最新的 main 上接著做；段落起點腳本在本機不存在，commits 欄記錄接續實作前的 HEAD `4d3aebe`，整段以此為起點審查。S51 內依 S51-1 → S51-2 → S51-3 → S51-4 → S51-5 → S51-6 → S51-7 執行。

範圍與操作規則：

- 清單快速修改先做單清單的狀態、優先度、負責人；點欄位不觸發整列開詳情，選值後 PATCH，只送被修改的欄位。負責人可清空；可指派對象沿用啟用且非檢視者的規則。
- 儲存中避免重複送出，成功原地更新、失敗提示並保留伺服器原值。篩選、換頁與即時同步不得讓舊回應蓋掉新結果，編輯中不因背景重抓遺失選擇。檢視者及已刪除工單不提供快速修改入口。
- 新增保留類型、標題、父層的精簡入口，另提供負責人、優先度、Sprint 選填；預設未指派、Medium、不排 Sprint。Sprint 只限 Story／Task／Bug／Feature，候選為進行中或未開始；類型切成大型工作／子任務時清掉 Sprint，父層沿用既有層級規則。
- 「建立」維持現有建立後行為；「建立並繼續新增」成功後留在表單，清空標題、保留仍合法的類型／父層／負責人／優先度／Sprint 並聚焦標題；失敗保留輸入、不重複建單。檢查空白標題與子任務父層必填。
- 快速篩選與條件保留套用單清單；使用者接續實作時追加 Backlog 與看板的負責人下拉同步改複選（保留「我的」、未指派，前端過濾、不新增條件保留）；負責人下拉可搜尋、複選，多人之間為 OR，與狀態／類型／標籤／關鍵字之間為 AND。「未指派」可與具名負責人並選；空選取代表所有負責人。每張工單仍只有一位負責人。
- 「指派給我」「未指派」快捷按鈕切換對應選項，不清掉其他已選人；檢視者不顯示「指派給我」。篩選候選沿用停用但有單的帳號可供查找，與可指派對象分開。
- 一鍵清除所有查詢條件（含只看已刪除），保留分組／收合偏好。條件依帳號、頁面存在本機瀏覽器，換頁與重新整理後恢復；無效或已移除的人員選項清掉，避免顯示原始 id。本段取代單清單不保留條件的現況，Backlog 與看板負責人依本段追加需求改複選，其餘頁面規則暫維持。
- API `assignee` 擴充為逗號分隔 id 與 `none`（例如 `assignee=12,34,none`），相容現有單值呼叫；非法值回 400，混合未指派的 OR 須加括號，不能繞過其他條件或軟刪除限制。同步更新 `docs/api.md`。

小任務：

- **S51-1** 單清單直接修改狀態、優先度、負責人
  - 檔案：`web/src/views/IssueListView.vue`、`web/src/issues/`（需要時抽共用快速編輯元件）、`web/src/api/issues.ts`；受影響目錄及上層 `CLAUDE.md` 隨實作更新。
  - 驗證：`cd web && npm test && npm run build`；Playwright 驗證三欄修改與重新整理後結果、下拉點擊不開詳情、儲存失敗還原、連續操作與即時同步、檢視者／已刪除工單唯讀；截圖存 `.screenshots/`。
  - commit：`feat: 工單清單支援直接修改常用欄位（S51-1）`
- **S51-2** 新增工單選填欄位與連續建立
  - 檔案：`web/src/issues/IssueCreateModal.vue`、`web/src/views/IssueListView.vue`、`web/src/views/BacklogView.vue`（共用新增元件事件）、`web/src/api/issues.ts`、`web/src/api/sprints.ts`；若新增 API 尚不接受欄位，再補 `api/internal/issue/handlers.go` 與 `docs/api.md`；受影響目錄及上層 `CLAUDE.md`。
  - 驗證：前端測試與 build；在隔離測試庫 `iini_test_s51_browser` 用 Playwright 驗證兩種建立方式、選填值持久化、連續建立不跳走、類型／父層／Sprint 規則、失敗保留草稿與防重送；確認清單與 Backlog 原有新增流程。涉及後端時按專案流程重建 API、跑 Go 檢查並用 curl 驗證。不得在 `iini_jira` 測新增。
  - commit：`feat: 新增工單支援常用欄位與連續建立（S51-2）`
- **S51-3** API 支援負責人複選查詢
  - 檔案：`api/internal/issue/handlers.go`、`api/internal/issue/issue_test.go`、`docs/api.md`；受影響目錄及上層 `CLAUDE.md`。
  - 驗證：既有單值、多人、多人加未指派、非法值，以及與狀態／標籤／軟刪除條件的組合查詢；按專案流程啟動測試 DB、`gofmt -l .`、`go vet ./...`、`go test ./...`，重建 API 後 curl 驗證。
  - commit：`feat: 工單查詢支援多位負責人與未指派（S51-3）`
- **S51-4** 單清單快速篩選、負責人複選與條件保留，Backlog 與看板同步複選
  - 檔案：`web/src/views/IssueListView.vue`、`web/src/issues/`（篩選序列化／偏好 helper 視需要新增）、`web/src/api/issues.ts`、`web/src/views/BacklogView.vue`、`web/src/views/BoardView.vue`、`web/src/sprints/filter.ts`、`web/src/sprints/filter.test.ts`；受影響目錄及上層 `CLAUDE.md`。
  - 驗證：前端測試與 build；Playwright 驗證多人 OR、搭配其他條件 AND、未指派混選、我的快捷切換、清除全部、換頁／重新整理恢復、帳號隔離、已移除選項處理、檢視者操作；確認分組與詳情連結照常；Backlog 與看板多人／未指派／我的混選、清空恢復，區塊總張數與點數不受篩選影響。
  - commit：`feat: 工單清單加入快捷篩選並同步看板與 Backlog 複選（S51-4）`

驗證規劃：實作時沿用專案每段開工記起點、commit、簡化、審查、整合驗證與文件維護流程。本段已開工；上述為驗收情境。沿用 `filter.test.ts` 更新負責人多選的既有案例，API 以 `TestAssigneeMultiFilter` 覆蓋多人與未指派查詢。

- **S51-5** Backlog 直接改負責人、Jira 式「指派給我」
  - 使用者接續追加：Backlog 每列可直接選擇／清空負責人；「指派給我」是修改工單負責人，不是篩選。單清單、Backlog、工單詳情與新增表單在負責人下拉第一項提供「指派給我」（使用者後續指定，不放外部按鈕），選取後轉成實際帳號 id、欄位顯示姓名，已指派自己時停用該項，檢視者不可用。
  - 檔案：`web/src/issues/IssueAssigneeSelect.vue`（單清單與 Backlog 共用）、`web/src/issues/IssueDetail.vue`、`web/src/views/IssueListView.vue`、`web/src/views/BacklogView.vue` 與各層 `CLAUDE.md`。
  - 驗證：前端既有測試與 build；Playwright 驗證兩個清單直接指派／清空、四處下拉第一項「指派給我」、防重送、失敗還原、即時同步不打斷編輯、檢視者唯讀；儲存後重新整理確認持久化。
  - commit：`feat: Backlog 可直接指派負責人並加入指派給我（S51-5）`

- **S51-6** 工單類型彩色標籤
  - 使用者接續追加：Story、Task 等類型有固定顏色，一眼區分；保留文字名稱，不只靠顏色。
  - 檔案：`web/src/issues/IssueTypeTag.vue`（共用）、`web/src/App.vue`（淺深色變數）、單清單／Backlog／看板／工單詳情及各層 `CLAUDE.md`。
  - 配色：沿用城市的 Story 綠、Task 藍、Feature 紫、Bug 琥珀方向；大型工作玫紅、子任務灰藍；淺深色都有可讀文字與淡底。
  - 驗證：前端測試與 build；Playwright 截淺深色的單清單、Backlog、看板與詳情，確認標籤一致且原有操作不變。
  - commit：`feat: 工單類型加入一致的彩色標籤（S51-6）`

- **S51-7** 負責人姓名前加使用者配色圓點
  - 使用者接續追加：實際人名左側有小圓點，優先自選色、未選沿用城市 `colorOf` 的帳號預設色；未指派中性灰；姓名與停用文字保留。
  - 負責人的下拉選項、選定值、多選標籤共用同一種顯示；「指派給我」是快捷動作、純文字不帶圓點，選完顯示實際姓名與該使用者圓點。
  - 檔案：`web/src/issues/PersonLabel.vue`、`web/src/issues/usePersonLabel.ts`、負責人選擇器／新增／詳情、單清單／Backlog／看板／城市的負責人選單，及各層 `CLAUDE.md`。
  - 驗證：前端既有測試與 build；Playwright 驗證自選色、預設色、即時改色、選項與選定值／多選標籤一致，以及指派給我選項無圓點。
  - commit：`feat: 負責人選單與姓名顯示個人配色圓點（S51-7）`

S51 收尾（2026-11-02）：簡化器整理單清單選單處理與新增表單；程式審查找出 Backlog 同列修改與背景重抓的競態，已將優先度、Sprint、負責人統一由 `patchRow` 處理並鎖住儲存中的列，修正後複審無 Critical／Important。實際驗收使用隔離庫 `iini_test_s51_browser`：前端 37 個測試檔、259 項測試與 build 通過；Go `gofmt -l .`、`go vet ./...`、`go test ./...` 通過；curl 驗證單人／多人／未指派及非法負責人參數；Playwright 驗證清單、Backlog、看板的複選及原有統計、三欄快速修改與慢速請求、連續新增與失敗保留、檢視者唯讀、指派給我選單、類型標籤及使用者配色圓點。提交先 rebase 最新 `origin/main`，保留並整合 S52 的遊玩模式改動；本機 `http://127.0.0.1:5174/` 持續提供手動驗收。

### S52 遊玩模式開關

使用者 2026-11-02 提出：專案主要是 Jira，GTA 式玩法要能在部署前決定開或關。使用者決定：開關在前端 build 時決定（不讀 API、後端不擋）；沒設定時是關閉；關閉時連會動的東西也不畫。

**開關**：`web/src/play.ts` 匯出 `PLAY = import.meta.env.VITE_PLAY_MODE === 'on'`，前端其他地方都看這個常數。正式與開發都用同一個變數名 `VITE_PLAY_MODE`（Vite 只把 `VITE_` 開頭的變數放進前端程式）：正式環境在 `deploy/.env` 寫 `VITE_PLAY_MODE=on`，`deploy/docker-compose.yml` 以同名 build arg 傳給 `deploy/web.Dockerfile`（`ARG VITE_PLAY_MODE`，`npm run build` 時就是環境變數），改值要 `docker compose up -d --build web`；開發時在 `web/.env.local`（不進版控）寫 `VITE_PLAY_MODE=on` 或 `VITE_PLAY_MODE=on npm run dev`，改了要重開 dev server。

**關閉時的城市**：
- 畫出來的：房子（模型、藍圖樓層、地基、鷹架、起重機、旗子）、城裡道路與斑馬線、車行地下道、施工路障、樹、花台、路燈、紅綠燈（燈號固定一個顏色）
- 俯瞰操作：旋轉、縮放、平移、點房子開單、hover、篩選變淡、圖例、深色模式
- 只載入上面用到的模型檔
- 環城高架、橫貫線、交流道指示牌與機場（S35、S39、S40）不畫（使用者 2026-11-02 看過關閉模式後要求）
- 郊區外環與五座聖地園區（S38）不畫：它們是參拜玩法的場地，不是單轉成的城市（使用者 2026-11-02 確認）

**開啟時**：城市的行為跟開關加入前一樣，包含走進城市、開車、載具、武器、商店、手機、聊天、在線名單與跟隨、小地圖、擊殺訊息、選角色、郊區與聖地、城市同步。之後新增的城市玩法（例如 S50 的聖地道路與 NPC）也只在開啟時出現，做的人要用 `PLAY` 判斷。

**後端**：不改。關閉時前端不送城市同步訊息，即時同步只收單的變更通知。

假設：選角色只在城市畫面出現，關閉時一起隱藏；一般成員改 build 參數的情境不考慮（部署由管理員負責）。

- **S52-1** 開關常數與 build 管道
  - 檔案：`web/src/play.ts`（新）、`web/env.d.ts`（`VITE_PLAY_MODE` 型別）、`deploy/web.Dockerfile`（`ARG VITE_PLAY_MODE`）、`deploy/docker-compose.yml`（build args）、`deploy/.env.example`、`docs/deploy.md`、`README.md`（開發說明）
  - 驗證：`npm run build` 兩種值各一次，`grep` dist 確認常數被換成 true／false
  - commit：`feat: 新增遊玩模式開關（S52-1）`
- **S52-2** 關閉時場景只畫靜態的城市
  - 檔案：`web/src/city/CityScene.ts`（`PLAY` 為 false 時不建車流、摩托車、載具、販賣機、零食、武器店、郊區，不載這些模型，紅綠燈固定，不接走路與按鍵玩法）、需要時加純函式判斷與測試
  - 驗證：`npm test && npm run build`；playwright 關閉模式截白天夜晚全景，按 Q、F 沒反應，點房子開面板
  - commit：`feat: 關閉遊玩模式時城市只畫靜態街景（S52-2）`
- **S52-3** 關閉時城市畫面只留俯瞰介面
  - 檔案：`web/src/views/CityView.vue`（隱藏走進城市按鈕、在線名單、聊天、手機、小地圖、擊殺訊息、商店、選角色，不連城市同步）、其他用到城市玩法的元件
  - 驗證：`npm test && npm run build`；playwright 兩種模式各 build 一次截圖比較，關閉時 `docker compose logs api` 看不到城市同步訊息、開啟時跟原本一樣
  - commit：`feat: 關閉遊玩模式時城市只留俯瞰介面（S52-3）`

S52 code review 後（2026-11-02）：沒有 Critical／Important；把只用一次的 `paintStatic` 併回 `setLayout`、UserMenu 重複的註解合併。未處理（Minor）：關閉時機場仍建出藏著的境外客機物件（不畫、不動）。開發環境預設也是關閉，要測走路、開車、武器時記得 `VITE_PLAY_MODE=on`。

### S53 城市居民

使用者 2026-11-02 提出：城裡加入居民，平常在路上走，對武力動作有反應並逃離。使用者決定：多人時跟車流一樣由主機同步；居民會被打倒、過一陣子補人；模型從 Poly Pizza 找（選了 Quaternius 同一套 CC0 動畫人物：Man ×2、Man in Long Sleeves、Man in Suit、Woman、Woman Casual、Woman in Dress、Woman in Tank Top，各約 2,000 三角形、沒有貼圖，內建 Walk、Run、Death、Idle）。

**平常**：人數每 3 棟建築一個（8～30），模型輪流；每個人沿出生街區的人行道（街區邊緣往內一圈）繞著走，轉角有時停一下、有時回頭；平常不過馬路。

**受驚與逃跑**：開槍（約 12）、爆炸（約 20）、出拳小刀（約 4）、附近居民倒地（約 8）、車撞開車（約 6）範圍內的居民改播 Run，往遠離事件的方向跑約 8 秒（建築擋住沿牆滑，可以衝過馬路），跑完回到最近的人行道繼續走。自己與別人的動作都算（別人的開槍、爆炸由現有同步得知）。

**受傷與補人**：子彈、拳頭小刀、爆炸範圍、超過 `KILL_SPEED` 的車撞到就倒地（播 Death），10 秒後消失；主機 20 秒後在離玩家遠一點的人行道補一個。擊殺通知不列居民。

**同步**：主機跑全部居民、跟車流一起廣播（編號、模型、位置、朝向、狀態、進入狀態的時間）；不是主機的本機照樣跑、收到就往主機的位置拉；不是主機打到居民送車流事件 `npc`，主機驗距離後才倒地。

**遊玩模式**：只在 `PLAY` 開啟時載模型、建居民。

- **S53-1** 居民的走路、受驚、倒地、補人與線上格式（純函式）
  - 檔案：`web/src/city/residents.ts`、`web/src/city/residents.test.ts`
  - 驗證：先寫會失敗的測試，`npx vitest run src/city`
  - commit：`feat: 新增城市居民的行為計算（S53-1）`
- **S53-2** 場景畫出居民、受驚逃跑、被打倒，主機同步
  - 檔案：`web/public/models/poly-pizza/residents/`（8 個 glb）與 `License.txt`、`web/src/city/CityScene.ts`、`web/src/views/CityView.vue`
  - 驗證：`npm test && npm run build`；playwright 開兩個分頁，開槍後附近居民跑走、打倒的居民倒地後補人、兩邊居民位置一致、`window.__city.fps` 取樣
  - commit：`feat: 城市加入會逃跑的居民（S53-2）`

S53 code review 後（2026-11-02）：沒有 Critical；修了 Important 三項——居民固定在地面那層（原本橫貫線底下的人會畫到橋面上、被橋上的車撞死）、模板與複製骨架沒釋放、主機的街區數跟自己不同時整包丟掉（改成那個人走回人行道）；Minor 修了不是主機打倒後站起來又倒（主機那包晚到，2 秒內維持倒地）、場景還沒建好時嚇人事件累積、走回人行道被建築擋住卡住。未處理：逃跑只避建築（會穿過橋墩、路燈、停著的車、地下道坑道）；`rs` 約 1.7KB，沒重算全部欄位加起來的最壞封包大小（後端上限 32KB）。

S53 之後（2026-11-02）：使用者看了玩家角色後要求路上行人換成玩家能選的那 12 個 Kenney Mini Characters（原本的 Quaternius 寫實人物比例跟玩家的 Q 版不搭），Quaternius 的 8 個檔拿掉。

### S54 車速降到時速 100、時速表

使用者 2026-11-02 回報汽車極速還是太快，要再降並加時速表。使用者決定：汽車極速時速 100 公里（`MAX_SPEED` 14 → 7.4，1 單位 3.75 公尺）、摩托車照比例約 110（`MOTO.top` 15 → 8.15）；時速表是右下角圓形表（指針加中間數字，倒車顯示 R），只在自己開車、騎車時顯示。

- **S54-1** 降極速、加時速表
  - 檔案：`web/src/city/drive.ts`（極速）、`web/src/city/CityScene.ts`（`speedometer()` 給目前時速）、`web/src/city/CitySpeedometer.vue`（新）、`web/src/city/CityChat.vue`（時速表出現時往上讓開）、`web/src/views/CityView.vue`
  - 驗證：`npm test && npm run build`；playwright 開車加速到底，時速表停在約 100、倒車顯示 R、下車時收起來；騎摩托車約 110
  - commit：`feat: 車速降到時速 100、開車騎車時顯示時速表（S54-1）`

S54 實作時（2026-11-02）：極速降了之後原本的加速度 2 秒就到頂，跟 S33「像真的車慢慢起步」不符，`ACCEL` 從 5 降到 2.5（0 到時速 100 約 4 秒，摩托車的加速度另外設、不變）；被撞的車滑行距離的測試原本照極速算，改成照舊的時速 190 驗摩擦力。自己檢查過 diff：車流（時速 40）、郊區地面限速（草地 5、沙漠 3.5）都比新極速低，手感差別照舊。

### S55 跳車、慣性滑行、撞擊反彈、車身碰撞照實際形狀

使用者 2026-11-02 提出：加入慣性，汽車、機車跳車時車會繼續往前滑，高速跳車要摔死；之後補充撞到東西要照撞擊力道有反作用力回饋，並截圖回報車斜著開時看起來沒碰到紅綠燈桿卻卡住。使用者決定：時速 80 以上跳車摔死；沒有快到會死就照速度扣血、往前滾一段（時速 20 以下不扣）；撞擊回饋是車子反彈加鏡頭震動，機車撞得夠重把人甩出去（不做駕駛照撞擊扣血）。

**跳車**：只有自己按 F 下車算（Q 回俯瞰、手機前往、在車裡被炸不算）。人照車速：時速 `BAIL_KILL_KMH` 80 以上摔死（死因 `fall`，畫面「你摔死了」）；`BAIL_SAFE_KMH` 20 到 80 之間扣 `BAIL_MAX_DAMAGE` 9 成 × 比例的血（最少留 1）、帶著車速的一半往前滾（`tumble`，每秒少 `TUMBLE_FRICTION`，滾完才能自己走，動作是 `fall`）。

**慣性滑行**：下車時車還在動就照車速放進 `slides`，`Slide.roll` 用比較小的 `COAST_FRICTION`（時速 100 約滑 40 公尺），不倒數消失；不是主機的 `park` 事件帶 `vx`／`vz`，主機停的那台照樣滑；車流同步的 `sl` 多帶 `roll`。

**撞擊**：`drive()` 回傳 `impact`（被擋住的速度，照這一步碰到前走了幾成換算回撞上去那一刻的速度），撞牆、建築、桿子（不是別的車）時速度扣掉被擋住的再往回彈 `BOUNCE` 3 成（擦過去的 `BOUNCE_MIN` 以下不彈）；場景照力道震鏡頭；機車 `impact` 換算時速 `MOTO_THROW_KMH` 35 以上就照撞上去的速度跳車（同上，致死、扣血、滾），機車留在原地。

**車身碰撞**：`moveCar` 用斜放的車身長方形跟方框做分離軸判斷、二分逼近走到碰到前，剩下的沿 x 或 z 滑；只有轉向讓車身轉進方框時才照舊用外框推出去。原本是把車身的軸對齊外框加到方框上，斜著開時外框比車身大一圈（汽車半寬從 0.3 變約 0.64），紅綠燈桿、路燈桿看起來沒碰到就卡住。

- **S55-1** 跳車、慣性滑行、撞擊反彈、車身碰撞
  - 檔案：`web/src/city/drive.ts`、`drive.test.ts`、`trafficSync.ts`、`trafficSync.test.ts`、`CityScene.ts`
  - 驗證：`npm test && npm run build`；playwright：時速 100 跳車死、時速 50 跳車扣到 55 並往前滾、車往前滑；撞建築往回彈、鏡頭震；機車撞牆被甩出去
  - commit：`feat: 跳車與慣性滑行、撞擊反彈、車身碰撞照實際形狀（S55-1）`

S55 code review 後（2026-11-02）：Critical——轉向讓車身轉進牆裡被推出來時撞擊力道被放大 20 倍（機車一貼牆就被甩出去），改成被推出來的不算撞擊、不彈；Important——跳車的滾動在死掉、手機前往、回俯瞰、再上車後還留著（改成都清掉、暫停時不滾）；在車裡被炸的殘骸會往前滑（改成不滑）；不是主機時機車甩人後主機照樣讓機車滑（停車事件不帶速度）；撞到別的車用自己的全速當撞擊力道（改成相對速度）。測試新增「被推出來與撞車不算撞擊」，拿掉修正會失敗。

### S56 通緝與警察

使用者 2026-11-02 提出：像 GTA 的通緝，犯了暴力事件有警察來追，最多三顆星，第三顆星派直升機；警察所有行為都要置你於死地（武器、車撞、直升機發飛彈，飛彈共用火箭筒的）。使用者決定：加星的犯罪是打倒居民、打倒別的玩家、攻擊警察、在街上開槍或搶車；躲開警察視線一陣子或死掉就消；多人時追誰就由誰的分頁跑警察、別人看得到；要有下車開槍的徒步警察。模型選 Quaternius 的「SWAT」（Poly Pizza，CC0，內建 Run、Run_Shoot、Idle_Gun_Pointing、Gun_Shoot、Death）。

**通緝等級**：搶車、開槍沒有星時變 1 星；打倒居民至少 1 星再加 1；打倒別的玩家至少 2 星；攻擊警察至少 2 星再加 1；最多 3 星。警察看得到你時計時歸零，看不到開始閃，1／2／3 星分別躲 15／25／35 秒就清掉；死掉、回俯瞰也清掉。右上角擊殺通知下面顯示星星。

**警車與徒步警察**：1～3 星各 1～3 台警車（每台 2 名警察），在視線外約 30～40 的路上出現，用開車物理直接朝你開（不走路網，被擋住倒車轉向）；你在走路時直接撞你；靠近就停車，警察下車拿手槍邊跑邊開，照距離算命中率；你開車跑遠就回車上追。警察 100 血、可以被打倒或撞死，警車可以被炸爛；打倒的從遠處再派。

**直升機**：3 星時一架，在你上空盤旋，每 4 秒朝你發一枚火箭（火箭筒的飛彈與爆炸，只炸被通緝的人），被火箭打下來 30 秒後再派。

**同步**：被通緝的人自己跑他的警察，狀態多帶警車、警察、直升機的位置與動作，別人照著畫；警察的彈道、火箭、爆炸沿用現有的 `sh`／`bm`；別人打到他的警察送事件給他驗。

限制（使用者知道）：警車不走路網，死巷可能卡一下；swiftshader 量不出 AI 手感。

- **S56-1** 通緝等級（純函式）與右上角星星
  - 檔案：`web/src/city/wanted.ts`（新）、`wanted.test.ts`（新）、`CityScene.ts`（犯罪時加星、死掉回俯瞰清掉、`wanted` 事件）、`web/src/city/CityWanted.vue`（新）、`web/src/views/CityView.vue`
  - commit：`feat: 城市通緝等級與星星（S56-1）`
- **S56-2** 警車與徒步警察（追、撞、下車開槍、被打倒）
  - 檔案：`web/src/city/police.ts`（新，純函式）、`police.test.ts`、`web/public/models/poly-pizza/police/swat.glb`、`CityScene.ts`
  - commit：`feat: 通緝時警車與警察追捕（S56-2）`
- **S56-3** 3 星直升機發火箭
  - commit：`feat: 3 星警用直升機發火箭（S56-3）`
- **S56-4** 多人同步
  - commit：`feat: 別人看得到追你的警察（S56-4）`

S56-2、S56-3 實作時（2026-11-02）：警察用玩家同一套 Kenney 角色換成深藍制服加警帽（使用者選，原本要用的 Quaternius SWAT 比例跟 Q 版角色不搭）；警車實測卡住改了三次——開上人行道被路燈樹卡住（改成只開到你最近那條路上）、直線被建築擋住倒車來回（改成沿路網 Dijkstra 找路，起點不能只挑最近的路口，不然剛開過的路口又被當起點，車來回）、沿路中心線撞上橫貫線的橋墩（改成靠右開）、被停在車道上的車流擋住（改成撞開）；塞車的路口偶爾還是會卡。直升機的火箭不走一般的爆炸（那會打到別的玩家、讓你被算攻擊警察），只炸被通緝的人。

S56-4（2026-11-02）：別人看得到追你的警察（警車、下了車的警察、直升機），但只有畫面；設計寫的「別人打到他的警察送事件給擁有者驗」沒做——別人打不到、撞不到你的警察，你的警察也只打你。

S56 code review 後（2026-11-03）：Critical——開直升機、飛機、當乘客時地上的警察照樣打得死你，死在載具上不會復活（改成打不到）；Important——看面板手機時警察與火箭照打（改成不算）、不是主機時警車頂著車流的車每格送 knock（限頻）、同步上限太小 3 星時整包被拒（打包時先截）、你的車和人會穿過警車（改成雙向擋）、警車把高架上的車流當障礙撞飛（只看地面那層）；攻擊警察加星使用者決定改成打中至少 2 星、打倒才再加；Minor 修了爛車的警察消失、警車低 FPS 穿桿子（切小步）、別人的警車重用時被畫成燒黑、在屋頂高架上被地上的警察打到。

線上回報沒有警察來追（2026-11-03）：線上版跟 HEAD 同一份 build，原因是正式站城市大——犯罪當下就開始算躲藏，1 星 15 秒，警車沿路開過來常超過 15 秒，還沒到星星就消了、警察收掉；而且警車看得到就直線開，視線只看建築，切過街區被樹、路燈、花台卡住。改成：警察找到你之前不算躲（星星不閃），一直沒找到 `FIND_SECONDS` 60 秒才放棄；警車一律沿路網開（從自己這段路的兩頭挑沿路到你最近那條路最短的），轉彎、進路口前先減速（全速轉彎半徑約 6，會甩出去撞路口的燈桿），開到最後那點停下就下車（你站得離路比較遠也一樣）；頂著車流的車超過 0.5 秒就有 2 秒可以穿過車流（撞開只推得動幾公分，被撞的車停著變成牆，整排卡在路口）。離線模擬 20 座亂數城市 100 次（不含車流）全部 18 秒內開到，原本 15% 永遠到不了。使用者同時要求（2026-11-03）：不要憑空生警車——通緝時車流裡的警車（車款 `police`）全部離開車流、從原地接著追，車流裡的警車都叫走了能追的又不夠才憑空派；通緝結束叫來的警車（含被打爛的）還回車流。多人：不是主機時送車流事件 `cop`（請主機移出、不補）。審查後（同日）：使用者決定城裡固定兩台警車（不管有沒有通緝，比較不吃效能），1 星叫最近的一台、2 星以上兩台，都被打爛了才憑空派；不一台一台還，主機在沒人被追時慢慢補回兩台（照還回數量的話被追的人中途離開、警車被打爛都會永遠少車）；警察要停在終點附近才下車（剛生出來、等紅燈的不下）；警車靠右開改成沿那段路的右車道（原本等於沒偏，轉出路口沿中心線撞上橫貫線橋墩），到過的路口不回頭（轉彎時在路口邊來回抖）。瀏覽器實測：1 星一台從車流開過來約 24 秒到、下車開槍打中。

城市邊與高架底下能開（2026-11-03 使用者截圖要求）：草地從城市外緣起算（原本只到高架外緣以外，城市與高架之間、高架底下開不過去），只有環線與匝道的橋墩、低到鑽不過去的匝道擋；在高架底下時路面高度、追車鏡頭都改成照地面那層。使用者接著要求不限行動範圍：地面那層走路開車都不限（機場也是），只有地圖最大範圍、東西的方框、低到鑽不過去的匝道擋；在高架、匝道上照舊留在路面上。警察也一樣（使用者要求追捕時移動範圍跟玩家一樣）：直線過去沒被擋、或已經在城外就直接開向你，城裡被擋才照路網繞；你在城外時開到城市邊就直接開出去追。瀏覽器實測：站在高架外的草地上，警車從城裡開出來、越過草地到你附近下車開槍。

### S57 工單單號複製連結與全頁面檢視

使用者 2026-11-03 要求：工單詳情的單號可點擊複製分享連結，詳情能從側邊面板切換為全頁面；全頁面入口是側邊面板右上角 X 旁的圖示。複製的連結使用 `/issues/:key/full`，登入後可直接開啟；從單清單、看板、Backlog、城市切到全頁面時，「側邊檢視」回原入口。內網 HTTP 無 Clipboard API 時仍要能複製。

- **S57-1** 共用詳情加入複製連結與全頁面切換
  - 檔案：`web/src/issues/IssueDetail.vue`、`IssueDrawerHeader.vue`（新）、`web/src/views/IssueFullView.vue`（新）、四個側邊面板頁面、`web/src/router/index.ts`，及受影響目錄的 `CLAUDE.md`
  - 驗證：前端 `npm test`、`npm run build`；瀏覽器確認面板切全頁面、複製連結可直接開啟、返回原面板
  - commit：`feat: 工單詳情複製連結與全頁面檢視（S57-1）`

S57 收尾（2026-11-03）：前端 326 項測試與 build 通過；Chromium 驗證單號複製、內網 HTTP 的備援複製、分享連結直接進全頁面、切回單清單及看板原面板，並目視確認全頁面圖示緊鄰抽屜 X。官方 `code-simplifier` agent 未安裝；`codex review --base 5a0be06` 因工具用量上限中斷，改由本輪人工檢查整段差異，未發現需修正事項。

### S58 工單標籤與 Backlog 操作改善

使用者 2026-11-03 要求改善工單標籤、負責人／父層選取與 Backlog 規劃操作。範圍與驗證紀錄寫在獨立文件 `docs/designs/2026-11-03-issue-ui.md`（標籤搜尋、建立與快速篩選；負責人與父層搜尋浮層；詳情對齊、返回及 Backlog 收合與拖曳自動捲動）。純前端，沒有資料庫結構或 API 格式變更。

- **S58-1** 標籤浮層、共用搜尋浮層、Backlog 收合與拖曳自動捲動
  - 檔案：`web/src/issues/` 與 `web/src/views/BacklogView.vue`、`IssueListView.vue`
  - commit：`feat: 改善工單標籤與 Backlog 操作`（`07dca46`；此 commit 未帶段落編號，已推前不改寫）

### S59 標籤顏色自選

使用者 2026-11-03 要求標籤配色不要侷限在少數幾色，並決定：顏色全域（同名標籤全站同色）、預設色票約 10 種、有編輯權限的人可以改。後端新增 `label_colors` 資料表（名稱→色票 id；標籤本身仍存 `issues.labels`，不是標籤字典）與 `GET/PUT /api/labels/colors`，前端新增 `stores/labelColors.ts`、共用的 `IssueLabelTag.vue` 與標籤浮層裡的色票選擇器。色票沒有橘與紅，醒目只給「待確認」一個標籤；沒有人設過顏色的標籤一律用預設灰色（只有手動選過顏色才上色，避免跟優先度、狀態的顏色撞色）；「待確認」沿用 S42 既有的 warning 加粗、固定不走色票（使用者確認只醒目這一個標籤）。細節與驗證寫在 `docs/designs/2026-11-03-issue-ui.md`。

- **S59-1** 後端：`label_colors` migration、`internal/label`、路由與 realtime 資源 `labels`
  - 驗證：`go vet`、`go test ./internal/label/... ./internal/realtime/...`（測試 DB 連 15433 埠）
- **S59-2** 前端：色票與預設灰色、store、`IssueLabelTag`、色票選擇器
  - 驗證：`npm test`、`npm run build`
  - commit：`feat: 標籤顏色自選（S59）`

### S60 標籤改名與「···」選單

使用者 2026-11-03 參考 Notion 的選項選單，要求標籤可以改顏色或名稱。決定：改名一次改掉所有工單上的同名標籤；新名稱已有同名標籤時擋下並提示（409），不自動合併；有編輯權限的人都能改（跟改顏色一致）；送出前確認。後端新增 `POST /api/labels/rename`（見 `api/internal/label/CLAUDE.md`），前端把色點按鈕換成「···」選單，裡面有名稱輸入與色票。

- **S60-1** 後端：`rename` handler、realtime（資源 `issues` 加一則 `labels`）、測試
- **S60-2** 前端：`IssueLabelsSelect.vue` 的「···」選單、`labelColors.rename`、`notifyLocalChange`、`IssueDetail` 的 `renamed` 處理
- **限制（已寫進文件與確認文字）**：Jira 重新匯入時匯入進來的單的標籤會被覆蓋，改名會被還原；別人正開著含該標籤的詳情不會跳「有人更新了」；「待確認」不能改名（醒目邏輯照名稱判斷）
- 驗證：後端 `go vet`、`go test ./...`（測試 DB 連 15433 埠）通過；前端 `npm test`、`npm run build` 通過；API 容器重建後以 Chromium 實測：開「···」→ 輸入新名稱 Enter → 出現確認 →「確定改名」，確認 POST 內容正確、詳情標籤換成新名稱，再改回原名還原測試資料（開發庫 `iini`）。**未驗證**：兩個分頁間的即時同步（別人改名後另一個分頁的標籤與顏色更新）、改名後 Backlog／單清單同分頁重抓的畫面

### S61 Backlog 篩選與單清單一致

使用者 2026-11-03 要求 Backlog 的篩選欄位跟單清單一樣（兩張截圖對照：Backlog 少了「搜尋標題或單號」、欄位順序不同）。做法：`BacklogFilter` 加 `q`（標題或單號，不分大小寫，前端過濾）；篩選列改成單清單同一組版面與 class（搜尋、狀態、類型、負責人、標籤；下面一排「指派給我」「未指派」「清除篩選」）；條件依帳號記在 localStorage `iini.backlog.filters.<帳號 id>`，還原時丟掉壞資料與已不存在的選項（`parseBacklogFilter`，有測試），負責人若已不在成員清單就移除。Backlog 的類型、狀態、標籤維持多選（比單清單的標籤單選更彈性，沒有改）。

- 驗證：前端 `npm test`（含關鍵字與 `parseBacklogFilter`）、`npm run build` 通過；Chromium 實測搜尋「會員系統」102 → 5 列、再按「未指派」→ 1 列、重新整理後條件還在、「清除篩選」回到 102 列

### S62 點數統一成固定寬度膠囊

使用者 2026-11-03 要求討論點數欄位的呈現。原本三處三種外觀（Backlog 純數字無單位、單清單深色數字、詳情子任務灰色「N 點」），沒估點與不適用（大型工作）都是空白。參考 Jira 的灰色小膠囊，使用者選方案 A：所有地方統一成 `web/src/issues/PointsBadge.vue`。使用者看過後要求：單清單點數欄置中、膠囊固定預設三位數的寬度。

- 有點數：灰色底（`--iini-sunken`）、深色數字、`tabular-nums`，固定 36px 寬（點數最多 999.9，放得下）
- 沒估點：淡色虛線的「－」膠囊，`title`／`aria-label` 是「未估點」
- 不適用（`hasStoryPoints(type)` 為 false，大型工作）：什麼都不畫
- 單位只放在欄位標題與加總（Sprint 標題的「N 點」），每列不重複
- 詳情子任務列：狀態標籤包進固定 92px 的 `.child-status`，不然狀態標籤寬度不一（IDEA／To Do／IN REVIEW）會把前面的膠囊擠得左右跳
- 後續（同日，使用者要求）：看板卡片與城市手機的任務卡也換成同一個膠囊。看板卡片原本完全沒顯示點數，現在放在頁腳右側、跟負責人同一排；城市手機的「N 點／未估」文字換成膠囊放在地區與距離前面。沒動：城市 3D 懸停提示框（`pointsText`，浮在 3D 畫面上的小字）、Sprint 標題的加總（之後可考慮升級成 Jira 的三顆膠囊）
- 驗證：前端 `npm test`、`npm run build`；Chromium 實測看板 44 張卡片都有膠囊、城市手機（遊玩模式、走進城市按 T）任務卡的膠囊顯示正常；Chromium 實測 20 個子任務的膠囊 x 位置全相同、寬度 36px；單清單點數欄標題與膠囊中心對齊（x 都是 958）；淺色與深色截圖

### S63 花台碰撞與飛機撞樓倒塌

使用者 2026-11-03 截圖回報車卡在花台與建築之間，接著要求飛機可以撞建築、建築要倒塌。

- 花台：原本放在留白帶中線（離人行道緣 1.05）、碰撞是 0.3 的正方形（比模型 0.3 × 0.225 大），沒填點數的建築（占地 2）旁只剩 0.65，車 0.6 寬要完全打直才過得去。改成留白帶的花台貼人行道緣（`EDGE_CLEARANCE + PLANTER_HALF.short`）、長邊順著街，碰撞照轉向的長方形（`decorHalf`），至少 0.9；`decor.test.ts` 30 座亂數城市驗
- 倒塌（使用者選：一段時間後重建、大家都看得到、附近的人也會受傷）：`collapse.ts` 純函式——倒 2.5 秒壓到 6%、瓦礫留 60 秒、3 秒長回來；離牆 0.4 內壓死、1.5 內扣 40 血；`cl` 訊息格式
- 場景：`planeBlocked` 記下撞到哪棟，`planeStep` 墜機時 `collapse`（自己開的才送給大家；沒人開滑過去撞的每人各自算，同墜機）；`updateCollapses` 照 `layers` 把那棟每個 instance 以地面為軸壓扁、往機頭方向歪，影子代投方塊也改進 `layers` 一起倒，起重機、旗子藏起來；倒塌到重建好之前 `roofTop` 是瓦礫高度（飛機飛得過去、直升機落得下去）；揚灰用加大、放慢的煙團；砸到人：各自的分頁判自己（`crushSelf`：在那棟頂樓、電梯裡一定死，走路照離牆距離；開車、載具上、聖地裡不算），擊殺通知「壓死」記撞的人；居民由主機判
- shortcut：晚進城的人看不到正在倒的樓（只送事件、主機沒廣播清單）；瓦礫照舊用原本的方框擋人擋車；車不會被砸
- 驗證：前端 `npm test`（349 項）、`npm run build`；Chromium 遊玩模式實測飛機撞最高那棟（3 層）墜機、那棟開始倒、屋頂高度從 2.01 變 0.19；站在另一棟牆邊 0.2 倒那棟當場死；俯瞰截圖看倒下、瓦礫揚灰、長回原狀

### S64 小飛機載 10 個乘客

使用者 2026-11-03 問飛機能不能載人，要載 10 個。沿用 S35 直升機、汽車的乘客做法（`riding`），多一種 `plane`：

- 線上模式 `planeride`，座位 1～`PLANE_SEATS`（10）；直升機、汽車照舊 3 個
- 上機：別人開著、停在地上、`PLANE_ENTER` 內、有空位，提示「按 F 上飛機」；只能在地上上，空中不能
- 跟飛：鏡頭同駕駛的追機鏡頭；駕駛跳機或斷線後跟著自己城裡那台往下滑，要自己按 F 跳機（同直升機，使用者 S35 的決定）
- 駕駛墜機陣亡（含撞樓）乘客一起陣亡、擊殺通知「墜機」；空中跳機帶約最慢飛行速度（飛行速度沒同步）
- shortcut：兩個人同時搶同一個座位不會擋；乘客從別人飛機跳機的速度是固定值
- 驗證：前端 `npm test`（349 項）、`npm run build`；兩個瀏覽器（各自 context）實測：B 走到 A 停著的飛機按 F 拿到 1 號座位、A 看到 B 搭飛機，A 拉到高度 10 時 B 跟著到 10，B 空中按 F 進入跳傘；B 再上機後 A 撞樓，B 跟著陣亡、B 那邊也看到那棟倒塌

### S65 小飛機撞死人

使用者 2026-11-03 問飛機應該也能撞死人。沿用 S33 車撞人的 `runOver`（夠快撞死、慢的推到側面外）：

- `planeHazards()`：別人在開的小飛機（速度照收到的位置變化 `p.motion`，飛行速度沒同步）、自己城裡沒人開還在空中滑的那台（地上停著的 `speed` 可能留著降落時的值，不算）；自己在開的不算
- 機身當 2.4 × 2.4 的長方形（`PLANE_BODY`，翼展約 3、翼尖細就不算），機身底離人腳下 `PLANE_HIT_LOW`（約一個人高）以內才撞得到——高空飛過頭上沒事
- 被撞的人自己的分頁判（`checkRunOver`），擊殺通知「撞死」記開飛機的人；居民由主機判（`residentCars`），自己開飛機撞倒的算自己打倒居民（通緝）
- 使用者回報撞不死其他玩家，兩個瀏覽器重現（飛機從 B 前面 6 開到後面 −237，B 沒事）：原本只看這格飛機停在哪一點、速度用收到的位置變化（`p.motion`）——快的飛機一格就跳過人，訊息間隔不勻時速度變 0。改成 `planeSweep`（`plane.ts`，純函式）：每架記上一格的位置（`planeLast`），掃過這格整段路線，速度照這格實際移動算；一格超過 `SWEEP_MAX` 當瞬移不掃；`plane.test.ts` 驗一格從人前面跳到後面也撞死

### S66 共用元件整理 1：issueMeta、狀態與優先度標籤、架構測試

使用者 2026-11-04 反映前端元件太分散：每次都要特別指名要改哪些頁面，沒提到的頁面就不會調整，預期元件應該共用。盤點結果：狀態標籤在 8 個地方各自寫 `<n-tag :type="STATUS_TAG[…]">`、優先度渲染三套、單清單與 Backlog 的篩選列各複製一份 CSS、列的欄寬各頁各自調；做對的有 `IssueTypeTag`、`PersonLabel`、`PointsBadge`、`IssueLabelTag`。討論後採「成熟產品的分層」（token → 基礎元件 → 領域元件 → 模式元件 → 頁面），一次一個概念垂直切：建元件、全站換完、刪舊寫法、加護欄。城市的 3D 疊層不納入整理，但可以使用共用元件。

- **S66-1** `issues/issueMeta.ts`（`STATUS_META`、`PRIORITY_META`，每項 `{ label, tone }`，key 順序是選單與 Backlog 排序的順序，有測試鎖住）；`api/issues.ts` re-export `STATUS_LABELS`、`PRIORITY_LABELS`，移除 `STATUS_TAG`
- **S66-2** `StatusTag.vue`、`PriorityTag.vue`（`size`、`bordered`），8 個使用處換成它
- **S66-3** `web/src/architecture.test.ts`：三條規則（狀態與優先度標籤、點數、標籤顏色），`allowedIn` 寫明刻意的例外（`IssueDetail` 的「子任務合計 X 點／本單 Y」整句、城市 3D 懸停提示框），`baseline` 目前為空；已用一個臨時違規檔確認會失敗並印出該改用哪個元件
- **刻意保留的不一致（邊框已由 S71 統一）**：單清單分組標題、看板泳道標題、詳情子任務列的狀態標籤原本有邊框，其他地方沒有；看板卡片的優先度是純文字（只有非 Medium 才顯示），其他地方是彩色標籤（這一項已由 S67 處理，換成 `PriorityTag`）。重構要求外觀不變，所以用 `bordered` prop 保留現況，沒有統一（邊框這一項仍待使用者決定）
- **沒動**：篩選列（S67）、欄寬 token（S68）、大檔案拆分、城市 3D 提示框
- 驗證：前端 `npm test`（365 項）、`npm run build`；Chromium 在 Backlog、看板、單清單、詳情（大型工作與有子任務的 Story）、狀態選單各截淺色與深色共 12 張，重構前後逐像素比對差異為 0
- **審查修正（同日）**：`StatusTag`／`PriorityTag` 原本直接讀 `STATUS_META[status].tone`，遇到不認得的值（後端新增狀態、舊資料、空字串）會丟 `TypeError` 讓選單或整頁渲染失敗，舊寫法只會顯示空白；改成走 `statusMeta()`／`priorityMeta()`，查不到退回預設樣式、名稱顯示原值（有測試）。架構測試補一條依賴方向的守護（`issueMeta.ts` 只能 `import type` api/issues，已用一次臨時改成一般 import 確認會失敗）並在檔頭寫明文字比對的限制。審查另提：`stripComments` 與點數規則是文字比對、會漏抓刻意的繞過（已寫進限制，不改正則）；狀態標籤仍有有／無邊框兩套外觀（已列為待使用者決定）

### S67 看板卡片資訊密度（Jira 式固定三區）

使用者 2026-11-04 先試了把看板卡片的優先度換成彩色標籤（S66 留下的待決定項），發現放在單號那排會讓「子任務 0/1」掉到下一行、卡片高度參差，改問 Jira 怎麼在小卡片塞很多資訊，並選「層級 2」：固定分區、每排不換行。Jira 的做法（憑印象，沒有現查）是：類型、優先度用圖示、負責人用頭像、次要資訊固定位置、有事件才出現的欄位（到期日、旗標）平常不佔空間、欄位可自訂、永遠不換行。我們先做不涉及圖示化的部分。

- 標題 `.summary` 最多 3 行（`line-clamp`），`title` 看全文
- `.card-meta`：左單號加類型標籤、右子任務數；`.card-foot`：左負責人、右非 Medium 才顯示的 `PriorityTag` 加 `PointsBadge`
- `IssueAssigneeSelect` 在卡片裡覆寫成可縮小（預設固定 140px，右邊多了標籤後會互相壓到），Backlog 與單清單不受影響
- **取捨**：長標題被截成 3 行（原本會一路撐高卡片）；負責人名稱在 Highest 這種寬標籤旁會被省略
- **沒做（層級 3，待使用者決定）**：類型與優先度的圖示版、負責人改頭像
- 驗證：前端 `npm test`（367 項）、`npm run build`；Chromium 用真實資料加上「畫面上攪亂優先度、每 5 張加長標題」（不寫資料庫）量測 44 張卡片：單號那排換行 0、頁腳換行 0、標題最多 3 行；淺色與深色截圖。真實資料的進行中 Sprint 44 張卡裡只有 3 張（2 Highest、1 Low）會出現優先度標籤

### S68 單清單「包含已完成」開關、已刪除檢視收進「⋯」選單

使用者 2026-11-04 提出：「是否顯示已完成」開關的用途是「目前篩選出來的單要不要包含已完成」，是篩選條件之一，不是「單獨看已完成」或「只看已刪除」那種模式切換。使用者先選了「預設不含已完成」與 Backlog、單清單都加，並要求取代單清單的「只看已刪除」；我指出那是 admin 唯一的救回入口，使用者改成「不取代，把只看已刪除改成三個點」。接著使用者想先看 Jira 怎麼預設，查到（官方說明加社群討論，年代不一）：Backlog（沒排 Sprint 的）隱藏已完成（狀態對應到看板最右欄就隱藏）、進行中的 Sprint 看得到已完成、已結束的 Sprint 不再出現在 Backlog 與進行中的 Sprint，Kanban 看板有「隱藏超過 N 天的已完成」設定，沒有「顯示已完成」開關。結論：Backlog 本來就跟 Jira 一致，不加開關（方案 A）；單清單加開關。

- 單清單「包含已完成」預設不含，依帳號記住，「清除篩選」還原
- 自動包含（開關顯示開且停用）：搜尋關鍵字、狀態選了 Done、查看已刪除
- 在畫面上過濾，標題顯示「已隱藏 N 張已完成」，點了打開開關；剛改成 Done 的單留在清單裡直到重新篩選
- admin 的「⋯」選單：查看已刪除的單（可救回），進入後篩選列出現「離開」按鈕
- **沒做**：看板的「隱藏超過 N 天的已完成」（Jira Kanban 的做法）
- 驗證：前端 `npm test`、`npm run build`；Chromium 實測預設「共 372 張 · 已隱藏 236 張已完成」（共 608 張）、點提示變 608 張、搜尋關鍵字時自動包含（開關停用）、狀態選 Done 顯示 236 張、查看已刪除與離開都正常（測試庫沒有已刪除的單，所以顯示 0 張）；**未驗證**：在清單裡改狀態成 Done 後該列留在清單的互動

### S69 Backlog 已完成沉底並輕微淡化

使用者 2026-11-04 查過 Jira 後（見 S68），問 Backlog 已完成的單除了 Jira 式的劃線變灰還有什麼表現方式；列了五種（只靠狀態標籤、整列淡化、開頭打勾圖示、沉到最下面、收合成「已完成（N）」子區塊），使用者選「沉底加輕微淡化」先試。

- 進行中、未開始的 Sprint 區塊：已完成的單排到最下面（`sprints/order.ts` 的 `byDoneLast`，未完成與已完成各自照優先度、單號排）
- 已完成的列整列淡化（opacity 0.6，不劃線），hover 或聚焦恢復；Backlog 區塊本來就不顯示已完成；不加開關；區塊標題的加總不變
- **行為**：在列上把單改成 Done 會立刻跳到區塊最下面（跟改優先度會立刻重排同一個行為）；沒有加分隔線
- **沒做**：可收合的「已完成（N）」子區塊（E 方案，若沉底還是不夠清楚再升級）
- 驗證：前端 `npm test`（370 項，含排序單元測試）、`npm run build`；Chromium 實測第一個 Sprint 區塊 44 張中前 39 張未完成、最後 5 張已完成，淺色與深色截圖；**未驗證**：改狀態後跳到最下面的互動

### S70 共用元件整理 2：篩選列

S66 盤點時留下的缺口：單清單與 Backlog 各複製一份篩選列的 CSS（`.search-filter`、`.select-filter` 等，S61 我是照著抄的），篩選條件存 localStorage 的程式也各寫一份。使用者 2026-11-04 要求先做這個，並要求 commit 整理乾淨、記得 rebase。

- **S70-1** `components/FilterBar.vue`：`fields`／`shortcuts` 兩個 slot、`divided` 分隔線；寬度用 `:slotted()` 與 class 約定（`filter-search`、`filter-select`、`filter-select--wide`），手機版（700px 以下）換行規則也在這裡
- **S70-2** `issues/useFilterPrefs.ts`（依帳號存取，key 沿用 `iini.issues.filters.<id>`、`iini.backlog.filters.<id>`，已存的條件不會丟）、`issues/listFilter.ts`（單清單的篩選型別與還原函式，原本內嵌在頁面裡沒有測試）
- **S70-3** 兩頁改用上面的元件，刪掉各自的篩選列 CSS 與儲存程式碼；架構測試新增兩條規則（篩選列版面、篩選條件的儲存），已用臨時違規檔確認會失敗
- **沒動**：篩選的邏輯（單清單是伺服器端篩選、Backlog 是前端篩選，本質不同，刻意不合併）、各頁的快捷按鈕與開關內容
- 驗證：前端 `npm test`（379 項加架構測試新增規則）、`npm run build`；Chromium 在單清單與 Backlog 各截 1280 淺色、1280 深色、820、420 寬共 8 張，重構前後逐像素比對差異為 0；實測兩頁搜尋加「未指派」後重新整理條件都恢復、「清除篩選」都還原

### S66 到 S70 審查修正

`code-review`（medium，範圍 `21c1c58..2ec032f`）回報 8 項，逐項對照程式碼後：

- **已修**：`keepDone` 只加不刪（改回非 Done 要移除）；標籤下拉的選項改成取自載入的全部單再加上已選的標籤（選的標籤其單全是已完成被隱藏時選項會消失）；已刪除檢視持久化後重新整理，「包含已完成」被強制開啟且停用卻沒有說明，補上說明文字；`IssueStatusMenu` 的無障礙名稱直接取 `STATUS_LABELS[status]`，未知狀態會變成「undefined」，改走 `statusMeta()`；Backlog 留下空的 `@media` 區塊、`.row--done` 的註解插在「待確認」註解與 `.row--confirm` 之間；`.deleted-toggle` 已不存在的選擇器
- **不改**：`useFilterPrefs` 在 `auth.user` 未載入時 key 會不一致——路由守衛 `beforeEach` 會先 `await auth.ensureUser()`，頁面載入時 user 一定已經有了，這個行為舊程式就是這樣，沒有實際發生的路徑；Backlog 區塊永遠用不到 `.row--done`（Backlog 區塊本來就濾掉已完成），無害的樣式，兩處排序規則分開寫是因為 Backlog 區塊不需要沉底；`has(STATUS_LABELS, v)` 把未知狀態從還原的篩選丟掉是對的，因為下拉選項裡沒有它

### S59 到 S70 簡化（`/simplify` 四個角度）

`code-simplifier` 這台機器沒有，改用內建的 `simplify`（重用、簡化、效率、根因深度四個角度各一個審查，只回報、由主流程去重後修）。範圍 `97e6c26..HEAD` 的前端與後端（不含城市頁、文件、測試）。

- **已修（不改行為）**：`IssueLabelsSelect` 的 `available` 與 `counts` 是同一份資料，合併成只存 `counts`、`available` 由它推出；`create()` 第二個永遠不成立的 guard；`issueMeta.ts` 多餘的 `Meta`／`TagTone` export；`labelColorVars` 每個色票只建一次物件、tiny 圓角 override 改模組常數；標籤的 `max-width` 與省略號收進 `IssueLabelTag`（使用端不再各補一份 `:deep`）；`hub.go` 改名的特例改成 `pathResources` 對照表（路徑只出現一次，補測試鎖住「改名同時發 issues 與 labels」）；後端改名的顏色搬移縮成 `DELETE` 加 `UPDATE` 兩個語句（改名成功後前端「本地搬顏色、不再重抓」那一項，後來被審查推翻、改回 `refresh()`，見下）；`useFilterPrefs` 與 `useGroupPrefs` 共用 `safeStorage`；標籤長度 50 抽成 `MAX_LABEL_LEN`
- **刻意不做**（會改行為或範圍太大）：每個標籤實例掛載都呼叫 `ensure()`（要加失敗節流會改變失敗後的重試行為）；看板卡片的負責人選單改成點了才展開（S67 的取捨，會改互動）；詳情頁用一串 `:deep` 對齊各種控制項（要碰 3 到 4 個元件並做視覺回歸，記為已知債務）；`labelColors` 與 `people` 兩個 store 的載入樣板合併（要動全站共用的 people store）；兩個篩選還原函式共用解析小工具（只省幾行，兩邊語意又不同）
- 驗證：前端 `npm test`（385 項）、`npm run build`；後端 `go vet`、`go test ./internal/label/... ./internal/realtime/...`；Chromium 在單清單與 Backlog 各截 8 張與 S70 之前的基準逐像素比對，差異只有頁首右上角臨時帳號的顯示名稱；量到 Backlog 的 tiny 標籤圓角 4px、浮層裡的小標籤 5px、`max-width` 100% 與省略號都在

### S71 狀態標籤邊框統一

S66 重構要求外觀不變，所以用 `bordered` prop 保留了「有三處有邊框、其他沒有」的不一致，並請使用者決定。我查了所有文件與當初的 commit，沒有任何地方說有邊框是刻意設計（那三處當初直接寫 `<n-tag>` 沒指定 `bordered`，naive-ui 預設有邊框）。使用者 2026-11-04 同意統一。

- 全站一律無邊框（淡底），跟優先度、點數、工單標籤同一種風格；`StatusTag`、`PriorityTag` 拿掉 `bordered` prop，三個使用處各少一個參數
- 驗證：前端 `npm test`、`npm run build`；Chromium 在三個位置（單清單分組標題、看板泳道標題、詳情子任務列）各截淺色與深色共 6 張，統一前後並排對照：無邊框的 Done、In Progress、IDEA 在兩種主題下都看得清楚

### S59 到 S71 第二輪審查修正

`code-review`（medium，範圍 `6ff165a..547cf2a`）回報 5 項，逐項對照程式碼後：

- **已修**：`labelColors.rename` 成功後改回 `refresh()`——上一輪為了省一次 GET，在前端本地照後端規則搬顏色，但這是把後端的規則複製一份，快取過期時算出來的顏色會跟資料庫不同，而且發動改名的分頁會擋掉自己的 realtime 通知，沒有東西修正它；為了一個低頻操作省一次小請求不值得。`label.go` 改名的顏色搬移不再用寫死表名的原生 SQL，改用 GORM model（表名只在 model 裡出現一次）。`labelColorVars` 回傳的共用物件型別標成唯讀。順手清掉 `IssueLabelsSelect` 不再使用的 `NTag` 匯入
- **不成立**：`max-width` 與省略號只對經過 `IssueLabelTag` 的標籤有效——`IssueLabelsSelect`、`IssueLabelFilterTag` 裡已經沒有直接寫 `n-tag`，所有標籤都走 `IssueLabelTag`；`available` 由 `counts` 推出——抓取失敗時舊寫法的 `available` 也是空的，改名時兩者本來就同步更新，不是退步

### S72 共用元件整理 3：列的欄寬常數

S66 盤點後留下的最後一項：列表類畫面為了欄位上下對齊把欄寬寫死，數字散在各檔案（Backlog 的狀態欄 108px、詳情子任務列 92px，優先度選單 98px、點數膠囊 36px 各自定義），同一種「放狀態標籤的欄位」沒有共用。使用者 2026-11-04 同意用「層級 2」：CSS 變數加架構測試規則，不做「讓標籤元件自己決定寬度」（會牽動標籤元件，而且依賴中文字型的實際寬度）。

- 四個變數定義在 `App.vue`（併在同一個 `:root`）：`--iini-col-status: 108px`、`--iini-col-priority: 98px`、`--iini-col-points: 36px`、`--iini-col-assignee: 90px`；`BacklogView`、`IssuePrioritySelect`、`PointsBadge`、`IssueDetail` 的子任務列改用它們
- 詳情子任務列的狀態欄原本 92px，現在跟 Backlog 一樣 108px：外觀有一處刻意的變動（點數膠囊與狀態標籤整組往左移 16px），其餘不變
- 架構測試新增一條：`.status`／`.points`／`.child-status`／`.priority-editor` 的 `width` 不准寫死 px，白名單為空；已用臨時違規檔確認會失敗
- **沒做**：單清單 `n-data-table` 的欄寬（那是表格自己的 `width` 屬性，格式與 CSS 不同）；讓 `StatusTag` 自己決定寬度（層級 3）
- 驗證：前端 `npm test`（388 項）、`npm run build`；Chromium 在 Backlog（1280 淺色、深色、820）與詳情子任務列（大型工作與有子任務的 Story，各三種主題寬度）共 9 張改前改後逐像素比對：Backlog 三張差異為 0，子任務列差異範圍只在點數膠囊與狀態標籤那一帶（x 360 到 467），並排對照確認就是往左移 16px
- **審查修正（同日，`code-review` 6 項）**：已修——架構規則的正則會把 `min-width`／`max-width` 誤判成違規（`\bwidth` 在 `-` 後也成立）、也漏掉 `flex-basis` 與 `flex: 0 0 Npx` 簡寫，改成不誤判並補上，用六種寫法（三種違規、`min-/max-width`、已用變數、看板自己的 `flex: 1`）驗證；Backlog 的 `.assignee { width: 90px }` 我漏收了，補上 `--iini-col-assignee` 並納入規則；`App.vue` 兩個相鄰的 `:root` 併成一個；`PointsBadge` 的註解與 `issues/CLAUDE.md` 還寫 36px 的敘述更新。審查提的「窄寬度沒檢查」：量了 420px 與 360px 下 20 個子任務列，都沒有溢出、整頁也沒有橫向捲動，420px 時標題區少 16px（121px 對 137px）。不改——`PointsBadge` 的 `var(--iini-col-points)` 不加 fallback：所有頁面都在 `App.vue` 底下，變數是全站定義，加 fallback 等於把 36 再寫一份，違背單一來源

### S73 拿掉武器店、子彈無限、警用飛彈什麼都炸

使用者 2026-11-03 要求拿掉中央的武器店、武器彈藥改成無限子彈但還是要換彈匣；接著要求警用直升機的飛彈對所有物件都有傷害（路人、追擊中的警車等）、也不用 `city-config.json` 了。使用者選：七種武器一進城全都有、死掉復活照樣全有；火箭筒、手榴彈一樣無限、照原本換彈時間。

- 武器：拿掉 `shopModel.ts`、`CityShop.vue`、場景的 `placeShop`／`nearShop`／`buy`／`giveGun`、`shop` 事件與提示；備彈（`reserve`）整個拿掉，換彈匣（R 或打空自動）`RELOAD` 秒後補滿 `MAG`；第一次進城 `giveStarter` 每把裝滿、拿步槍，死掉補滿、手上換回拳頭；畫面顯示「彈匣 / ∞」
- 設定檔：拿掉 `city-config.json`（`parseLoadout`／`Loadout`、`CityView` 的 `loadConfig`、正式站 compose 的 `./config` 掛載、範本、`docs/deploy.md`「城市設定」、`.gitignore` 兩行）
- 警用飛彈：`policeBlast` 改走 `explode(at, 'rocket', true)`（`police`）：居民、追你的警車與警察、車流、別的玩家（打擊帶 `cop: 1`，`parseHits` 只對爆炸物認，對方擊殺通知沒有兇手）、直升機飛機都炸；都不算你犯罪、不算你打中（命中標記）；不炸警用直升機自己與別人的警察；最後 `policeHitMe` 照原本判你
- shortcut：警用飛彈炸到別的玩家時，別人那邊照自己被打的頻率限制（同一人每種武器的額度），短時間連炸可能少算一下

### S74 火神機砲

使用者 2026-11-03 要求加一把火神機砲：不用換彈匣，子彈可以把車子跟直升機打爆。

- `combat.ts`：`Gun` 多了 `minigun`（`WEAPONS` 15 血、冷卻 0.05 秒〔每秒 20 發〕、射程 60；`MAG` 是 `Infinity`、`RELOAD` 0，打不空也不會換）；`breaksVehicles(w)`（爆炸物或火神機砲）取代載具判斷裡的 `isExplosive`：`takeHit` 開飛機、開直升機、開車、當乘客時被它打到就打爆，`takePoliceHit` 炸警車、擊落警用直升機也照它；選盤 `WHEEL_SLOTS` 變八格（步槍後面）
- 場景：按住連發（同步槍）；`shoot` 每個載具目標帶一個打爆的動作，火神機砲最先打到載具就做（車流、停著的車 `wreckCar`：主機 `blowUp`、不是主機送 `blast`；別人開的車、直升機、飛機打給他；自己的警車 `blowCruiser`、別人的警車警用直升機 `hitPeerPolice`；自己城裡的直升機 `shootDownHeli`、小飛機 `crashPlane`；警用直升機 `wreck`、算打警察），打到車不再算輪胎；S74 起 `shoot` 也算得到警用直升機與小飛機（當成 `PLANE_BODY` 的方盒、高 `PLANE_TOP`）
- 耐打（2026-11-04 使用者：火神機砲不該一發打爆）：`VEHICLE_HP` 車 150、直升機飛機 300（10／20 發，約 0.5／1 秒），`wearDown(wear, key, hp, dmg, now)` 在開槍的人這邊照哪一台累積，`WEAR_RESET` 5 秒沒再打到歸零；`shoot` 的 `chew` 包住每個打爆動作
- 模型（同日使用者要求找模型）：Poly Pizza 搜不到手持的，用「Gatelng Gun Turret」by Zsky（CC-BY 3.0，https://poly.pizza/m/T8ofhRSenf）`minigun.glb`，`GUN_MODELS.drop` 拿掉底座、支架、彈箱節點只留槍（`fitGun` 照名字開頭比對），`yaw` π/2；又粗又高，第一人稱再乘 `VIEW_SHRINK` 0.6；方塊版留著當載入前的樣子與縮放外框
- 畫面：沒有彈匣的只顯示「∞」
- 驗證：前端 `npm test`、`npm run build`；Chromium 遊玩模式實測進城就有火神機砲、對車流的車連打第 10 發燒黑、對機場停著的飛機第 20 發墜毀爆炸，彈數一直是 ∞；第一、第三人稱截圖看模型槍管朝前、沒有底座
- 換模型（2026-11-04，使用者指定）：火箭筒換 CreativeTrio「Bazooka」（CC0，`bazooka.glb`，取代 `rpg.glb`；模型只有一塊，`GUN_MODELS.tip` 0.2 在 `fitGun` 把前面的彈頭切出來給換彈動畫）、狙擊槍換 Quaternius「Sniper Rifle」（CC0，`sniper.glb`，取代 `awp.glb`）；截圖確認槍口朝前、換彈時彈頭掉出去
- shortcut：傷害只記在開槍的人那邊，兩個人一起打不合併；警用直升機原本步槍、手槍打不到（只有火箭），現在所有槍都打得到機身、只有火神機砲打得爆

### S75 城市頁填滿視窗與載入畫面

使用者 2026-11-04 要求城市頁改成全螢幕，進城市前加一個載入動畫（不然會停在城市上空等讀取）。使用者選「填滿視窗、保留頁首」（不藏頁首、不用瀏覽器全螢幕 API）。

- 版面：路由 `meta.bleed`（`/city`、`/city/:key`）讓 `App.vue` 的內容區不加內距；`--iini-header-h` 52px（頁首 `min-height`），城市頁高 `100vh - --iini-header-h`；城市畫面拿掉圓角；原本的標題列（「城市」、統計、Sprint 與負責人篩選）改成俯瞰時浮在左上角（`.top-left`，下面接在線名單，走路時只剩在線名單），窄於 640px 時排到右上角按鈕那排下面；頁首在窄於 600px 時縮內距、連結不斷字、整排可以換行
- 載入畫面：`CityScene` 新事件 `loading(done, total)`，`loadKits` 每組模型（建築、裝飾、街道、車、飛機、武器、零食、警察、居民、販賣機；遊玩模式關閉時只有前三組）用 `track` 包起來，成功失敗都算完成（完成時已經用它重建好城市）；`CityView` 在工單第一次抓完（成功失敗都算）而且模型都完成前蓋住整個城市（`.boot`：七棟樓輪流長高、進度條、「讀取工單」／「載入模型 n / N」），淡出後不再出現；之後即時同步重抓照舊用 `n-spin` 轉圈；減少動態時樓群不動、不淡出
- 驗證：前端 `npm test`、`npm run build`；Chromium 遊玩模式截到載入畫面（進度條、「載入模型 9 / 10」），收起後城市填滿頁首以下、頁面不捲動（1280 × 800）、左上角篩選與統計；看板頁頁首高度與排版不變；420 寬時篩選在按鈕下面
- shortcut：手機寬度頁首擠成兩行時城市頁照 52px 算，整頁會多捲約 24px；自己的角色模型（`setAvatar`）沒算進載入進度

### S76 專案（大型工作）篩選

使用者 2026-11-04 提出新問題：想增加「專案」篩選，另外團隊習慣先建立 Story、再由各自的負責人建立子任務，造成 (2a) 最外層負責人不是自己就無法快速確認自己的工作、(2b) 無法快速看到 Story 裡的子任務。逐項討論後的決定：**專案＝大型工作**（系統沒有獨立的專案欄位，只有一個 Jira 專案 IINI）；2a 負責人篩選改成「Story 或子任務任一是我都算」（S78）；2b Backlog 每列可展開子任務、篩選命中時自動展開（S79）。使用者接著又問到「單裡面不能直接建立子任務」與「詳情不能改 Sprint」，排成 S77（詳情的 Sprint 欄位，先做）與 S80（在單底下新增子任務、大型工作底下新增 Story）。幾件事拆成獨立段落，這是第一個。

- 新增 `issues/epicFilter.ts`（`epicOf`、`matchesEpic`、`epicOptions`、`parseEpicList`，有測試）與 `issues/EpicFilterSelect.vue`；每張單所屬的大型工作：大型工作本身是自己、Story 層級取 `epic_key`（父層）、子任務取 `epic_key`（祖父層）、都沒有是「未分類」
- 單清單、Backlog、看板各加一個下拉（放在搜尋框後面）；都是在畫面上過濾，不動 API（清單回應本來就帶 `epic_key`）
- 單清單先依專案縮小，再決定要不要隱藏已完成，所以「已隱藏 N 張已完成」只算專案範圍內的
- 看板的專案篩選跟負責人篩選一樣只記在頁面裡、不存 localStorage
- 驗證：前端 `npm test`（398 項，含 `matchesEpic`、`parseEpicList`、`BacklogFilter` 與 `ListFilters` 還原的新案例）、`npm run build`；Chromium 實測選「會員中心改版」：單清單 80 張（52 張顯示加 28 張已完成隱藏，含子任務）、Backlog 15 列、看板 7 張卡，三個數字都用資料庫查詢核對相同；單清單選了兩個專案（加「未分類」）會變成 76 張並顯示兩組、重新整理後條件還在、清除篩選還原

### S77 詳情加 Sprint 欄位

使用者 2026-11-04 問「現在詳細頁不能改 Sprint 嗎」。確認：不能，詳情完全沒有 Sprint 欄位（連目前在哪個 Sprint 都看不到），Sprint 只能在 Backlog（拖曳或列上的「移到」下拉）與新增單時設；後端 `PATCH sprint_id` 本來就支援，缺的只是詳情的介面。使用者決定：下拉選「Backlog」或進行中、未開始的 Sprint，改了就儲存，子任務與大型工作不顯示。

- 欄位放在點數與負責人之間；選項來自 `sprints/sprintField.ts`：Backlog 在最前面、進行中排在未開始前面、標籤帶狀態（例如「S31 測試 Sprint（進行中）」，名稱可能很像）、已結束的 Sprint 不能選；目前值不在進行中或未開始的 Sprint 裡（含停在已結束 Sprint）就顯示 Backlog，跟 Backlog 頁的判斷一致
- 只有 `SPRINT_TYPES`（story、task、bug、feature）顯示，大型工作與子任務不顯示（後端也不允許）；檢視者停用；改了走一般的儲存回饋（轉圈打勾）
- 新增 `stores/sprints.ts`（Sprint 清單，同個頁面生命週期只載一次）；新增單的 Sprint 下拉改用同一個 store，不再自己抓一份；`BacklogView`（建立 Sprint、改日期、改名稱與目標）、`StartSprintModal`、`CompleteSprintModal` 成功後呼叫 `notifyLocalChange('sprints')`，因為自己造成的 realtime 通知會被 origin 擋掉，不通知的話 store 會停在舊的
- **沒做**：Backlog、看板、城市頁的 Sprint 清單仍各自跟著單一起載入，沒有改用 store
- 驗證：前端 `npm test`（402 項，含 `sprintFieldOptions`／`sprintFieldValue` 的測試）、`npm run build`；Chromium 實測 Story IINI-42 顯示「S31 測試 Sprint（進行中）」、下拉有 Backlog 與進行中的 Sprint（另用畫面上塞入一個未開始的 Sprint、不寫資料庫，確認第三個選項是「下一個 Sprint（未開始）」並排在進行中後面）、改成 Backlog 送出 `{"sprint_id":null}` 並出現儲存回饋、重新整理後還是 Backlog、Backlog 頁確實把它放在 Backlog 區塊、再改回進行中送出 `{"sprint_id":1}`（資料已還原）；大型工作 IINI-322 與子任務 IINI-409 都沒有 Sprint 欄位。**未驗證**：檢視者的停用狀態、別人建立 Sprint 後 store 的即時更新（只確認了呼叫點）

### S76、S77 審查修正

`code-review`（medium，範圍 `a38c78d..b39290e`）回報 9 項，逐項對照程式碼後：

- **已修**：Sprint 清單載入失敗（或還在載入）時，詳情的 Sprint 欄位會把所有單誤顯示成 Backlog、選了還會把單移出 Sprint——改成 store 有 `loaded` 旗標，沒載入成功時欄位停用並顯示載入中；Sprint store 的重抓沒有防競態——加請求序號，只採用最後一次；自己建立、開始、結束、改名的 Sprint 用 `notifyLocalChange('sprints')` 通知，會讓 Backlog、看板自己的 `onDataChange` 又重抓整頁（建立 Sprint 時還和 `await load()` 重複一次）——改成直接 `sprintStore.refresh()`；單清單改專案篩選沒有清掉 `keepDone`；還原回來的專案若已不存在（被刪除或改成別的類型）會讓下拉顯示成原始單號、清單莫名全空——載入大型工作後用 `pruneEpics` 丟掉
- **不成立**：Sprint 欄位的單停在已結束的 Sprint 時，選 Backlog 不會 emit——這種單在整個系統本來就被當成 Backlog（使用者決定過），殘留的 `sprint_id` 沒有功能上的影響；Story 的 `epic_key` 指向已刪除的大型工作而篩選不到——後端禁止刪除還有未刪除子項目的大型工作，這種資料不會存在；`SPRINT_STATE_LABELS` 重複定義——專案裡沒有既有的 Sprint 狀態對照（只有城市頁行內寫的字串），這是第一個集中定義；專案下拉選項重算——只在傳進來的陣列換了才算，影響太小
- 驗證：前端 `npm test`（403 項，含 `pruneEpics`）、`npm run build`

### S78 負責人篩選把子任務也算進去

使用者 2026-11-04 提出：團隊習慣先建 Story、再由各自的負責人建子任務，所以 (2a) 最外層負責人不是自己時，篩「指派給我」整張 Story 就消失，無法快速確認自己的工作。使用者決定：Story 或子任務任一是我都算。

- **根因**：Backlog 與看板只載入 Story 層級的單（`type=story,task,bug,feature`），子任務根本不在資料裡；負責人篩選又只比對單本身的負責人
- 後端清單多回傳 `child_assignee_ids`（未刪除的子項目有指派的負責人 id，去重由小到大，沒有就不帶），不需要把子任務整個載進來
- 前端 `matchesAssigneeDeep`：單本身符合，或任一子任務符合都算；**「未指派」只看單本身**（否則「有未指派的子任務」會讓幾乎所有 Story 都命中）；靠子任務才命中的單要讓人看得出原因，不然看起來像篩選壞了（S78 先在 Backlog 標題後面與看板卡片上標文字「含我的子任務」，使用者覺得不直觀，S79 改成自動展開、直接列出符合的子任務）
- **單清單不改**：它本來就把子任務列成一列，篩選時子任務自己就命中
- 開發庫裡只有 3 個子任務的負責人跟父層不同（IINI-401、410、411），所以用它們實測；其他資料的子任務幾乎都沒指派
- 驗證：後端 `go vet`、`go test`（新增 `TestChildAssigneeIDs`）；前端 `npm test`（411 項，含 `matchesAssigneeDeep` 等的新案例）、`npm run build`；Chromium 實測 Backlog 與看板篩「UX Preview」：2 張（他自己的 IINI-45 加靠子任務命中的 IINI-396，標「含符合的子任務」），與資料庫查詢的期望值相同；篩「未指派」59 列、沒有任何標記
- **過程中踩到的雷**：gorm 對 `ChildAssigneeIDs` 這種 `IDs` 結尾的欄位名會命名成 `child_assignee_i_ds`，第一次測試掃不到值，要指定 `gorm:"column:..."`

### S79 Backlog 與看板可展開子任務、「子任務負責人也算」開關

S78 在列上標文字「含我的子任務」，使用者看了覺得不直觀（`↳ ●` 的版本更不直觀），要求找其他表現方式；比較了四種草圖（文字標籤、放在負責人欄、直接列出命中的子任務、數量加名字），使用者選「**直接把命中的子任務列在底下**，並且一起做完整展開」。接著又要求：因為每個人習慣不同，加一個開關決定負責人篩選要不要算子任務；詳情的 Sprint 欄位位置要留著、只是對子任務與大型工作用不同的提示；以及問「那一行『只列出符合篩選的 1 個，共 11 個子任務　顯示全部』有必要嗎」。

- **展開**：Backlog 每列最左邊固定留一欄展開鈕（沒有子任務的放空位，各列欄位才對齊），子任務接在列下面，欄位跟上面的列用同一組 `--iini-col-*` 欄寬上下對齊；看板卡片上的「子任務 0/11」變成按鈕，展開在卡片裡。工具列「展開子任務」開關整頁展開。子任務展開才向後端取（兩頁仍只載入 Story 層級的單），`GET /issues?parent=A,B,…` 一次取多張，打開開關時**一個請求**取回（第一版是一張一個請求，84 張 Story 就 84 個請求，審查前自己量到後改掉）
- **自動展開**：負責人篩選靠子任務才命中的單自動展開、只列符合的子任務；手動收起要贏過自動展開；點展開鈕一路輪替、不會卡在某一格：只列符合 → 全部 → 收起 → 回到只列符合（沒有自動展開的單是收起 ⇄ 全部）；負責人篩選或「子任務負責人也算」一變，手動的結果就清掉（審查抓到：不清的話舊的手動結果會一直贏過新篩選的自動展開）
- **「只列出符合…」那一行**：資訊是必要的（沒有它，使用者會以為這張 Story 只有 1 個子任務），但獨立一行太重——Backlog 改放在最後一列右邊本來就空著的 Sprint 欄，看板直接把按鈕文字寫成「符合 1／11」。原本旁邊還有「顯示全部」連結，後來拿掉：它跟列最左邊的展開鈕重複，而且點了之後回不到「只列符合」、版面變多；現在 Backlog 只留純文字「符合 1／11」，要看全部按展開鈕
- **「子任務負責人也算」開關**：負責人篩選要不要算子任務，個人偏好（預設開，Backlog 與看板共用、依帳號記住，**不是篩選條件，「清除篩選」不重設它**），關掉就只比對單本身、也不會自動展開
- **詳情的 Sprint 欄位**：位置對所有類型都保留；子任務唯讀顯示父層的 Sprint 並寫「子任務跟著父層 IINI-xxx 的 Sprint，要改請到父層」（單號可以點），大型工作寫「大型工作不排 Sprint，底下的 Story 各自排」
- **子任務列的對齊**：單號固定 68px（位數不同標題才會對齊，`IINI-8`／`IINI-10`）；負責人欄固定 140px（跟上面列的負責人選單同寬，原本用 `--iini-col-assignee` 的 90px，右邊每欄比上面的列偏了 50px，S79 第一版聲稱對齊其實沒有，用瀏覽器量才發現）
- **Backlog 標題旁的總覽**：「共 103 張（另有 337 個子任務）」，篩選中是「符合 2 張（其中 1 張是子任務符合）· 共 103 張」（`summary` computed）；一開始放在每個 Sprint 區塊標題右邊，使用者指出預期在頁面標題旁（跟單清單的「共 372 張」一樣），移過去後區塊標題還原
- **Backlog 列的單號與類型欄**：單號 62px、類型欄 66px（原本各 76px，標籤到標題的間距比單號到標籤大一截）；試過讓標籤撐滿欄寬（寬度一樣、間距均勻），使用者與我比較兩種截圖後選「各自寬度、靠左」（Notion 式，Bug 太厚、整列變重）；考慮全站通用，共用的 `IssueTypeTag` 不為某一頁撐寬，對齊靠欄寬。長遠的方向是改成圖示（Jira、Azure DevOps 的做法），影響全站，另開一段
- **開關用字**：「含子任務」會被誤會成顯示子任務，跟「展開子任務」搞混；討論過「負責人也比對子任務」「也找子任務」「連子任務一起篩」，最後選「**子任務負責人也算**」（避開「我」：選別人時不準）
- **審查修正（S79）**：`useSubtasks.clear()` 原本清空暫存且不管已送出的請求——舊回應會寫進新暫存、之後不重抓，每次即時同步也讓展開區塊閃回「載入子任務…」；改成暫存標成過期（`stale`）、`generation` 加一讓舊請求回來不採用；詳情子任務的唯讀 Sprint 在 Sprint 清單沒載入時顯示「載入中…」（不再誤寫成 Backlog），按「重新載入」會重抓父層。**沒修**：多張 Story 一次取子任務時總數超過 5000 筆會被清單上限截斷（全部約 860 張單，理論上才會碰到）、`subs.visible(i)` 每列重算幾次、看板與 Backlog 各讀一份同一個偏好、`expandAll` 別名重複、架構測試的 import 檢查是文字比對
- 測試庫 `iini` 的 463 個子任務標題原本是「IINI-7 子任務 1」，改成依所屬大型工作準備的像真的標題（只動 `iini`、不動 `iini_jira`），方便看版面
- 移除 C 方案（`↳ ●`）的 `ChildMatchMark` 與 `matchingChildIds`；`child_assignee_ids` 維持去重
- 順手：`IDList.Scan` 與 `Labels.Scan` 共用 `jsonBytes`；**架構測試新增一條**：模板裡用到的 `<n-xxx>` 一定要有對應的 import——Backlog 加「子任務負責人也算」開關時漏了 `NSwitch`，Vue 把它當成不認得的 HTML 標籤，畫面上什麼都沒有、建置與型別檢查都不報錯，實測才發現
- **沒做**：展開的子任務不能拖、不能勾選（跟著父層）；單清單沒有展開（它本來就把子任務列成一列）
- 驗證：後端 `go vet`、`go test`（新增 `TestListByMultipleParents`）；前端 `npm test`（420 項，含 `expansionMode`、`visibleChildren`、`groupByParent`、`parseAssigneePrefs`、`sprintLabel` 等）、`npm run build`；Chromium 實測：Backlog 手動展開 IINI-408 得 3 個子任務、收合；篩「UX Preview」IINI-396 自動展開只列 IINI-401、他自己的 IINI-45 不展開，提示在最後一列右邊（沒有獨立提示行），按展開鈕變 11 個，再按收起，再按回到只列符合開；關「子任務負責人也算」只剩 IINI-45；「展開子任務」開關展開 84 張 Story、337 個子任務，**取子任務的請求只有 1 個**；看板同一張卡片按鈕寫「符合 1／11」、點一下變「子任務 0/11」並列出 11 個；偏好重新整理後維持、「清除篩選」不重設、Backlog 與看板共用；詳情 Story 照舊、子任務與大型工作顯示唯讀提示且左起點與其他欄位對齊、點父層單號跳到父層
- **過程中踩到的雷**：`v-model` 綁 `subs.expandAll`（物件裡的 ref）型別不通過，模板只會自動展開最上層的 ref，要先 `const expandAll = subs.expandAll`；`matchesAssignee` 把空陣列當「全部」，只選「未指派」時 `visibleChildren` 把所有子任務都列出來，單元測試抓到

### S80 地下道坑道口一片綠

使用者 2026-11-04 截圖：地下道坑道口整片是綠的，但車照樣開得過去。原因是 S38 的郊區草地（`placeSuburbs`）是一整片鋪在 y −0.02、範圍是城市外再加 200，連城市底下都有；城裡平常被地面蓋住，坑道挖空的地方就露出來（坑道路面更低，車在草地下面開）。

- 修正：郊區草地用 `boxMinus` 挖掉 `cityArea`（城市地面本來就比它大一圈，不會留縫），同高架外那圈草地的做法
- 驗證：前端 `npm test`、`npm run build`；Chromium 遊玩模式站在地下道坑道旁截圖，坑道是柏油、看得到車在裡面，沒有草地
### S81 在單底下新增子任務、大型工作底下新增單

使用者問「現在不能直接在單裡面建立子任務嗎」：原本要到頂端「新增單」自己選類型、再選父層。

- 詳情的「子任務」區塊（大型工作是「底下的單」）標題右邊加「＋ 新增子任務」（Story／Task／Bug／Feature）或「＋ 新增單」（大型工作，類型預設 Story、可換成 Task／Bug／Feature——大型工作底下本來就能放這四種，一開始只做 Story 是錯的，使用者指出）；子任務底下不能再有、檢視者看不到；沒有子項目時區塊也顯示（原本沒有子項目整塊不出現，沒地方放按鈕）
- 開的是現有的 `IssueCreateModal`，多兩個 props `presetType`、`presetParent`：類型與父層先填好，標題寫「新增單（IINI-7 底下）」；其他欄位（負責人、優先度、Sprint）照常，「建立並繼續新增」可連續建多個；類型下拉只列這張單底下放得下的（`types` prop）；換類型時原本的父層還在候選裡就留著、不在了才清掉（原本是一律清掉，改成依候選判斷後就不需要 `keepParent` 旗標）
- 建立後詳情 `load()` 重新載入（清單多一筆）並 `emit('updated')`；Backlog、看板的子任務數要等關掉面板重抓
- **審查修正（S81）**：①`loadCandidates` 回傳這次是不是最新一次，被取代的不拿 `candidates`（那是舊類型的清單）去清父層——連續換類型時預設父層會被誤清；②新增表單放到詳情最外層（`childParent` 記下是在哪張單底下）、不放在會隨載入重建的區塊裡——「建立並繼續新增」後重新載入失敗時 `issue` 變 null，表單原本會跟著被銷毀；元件掛載時 `show` 已是 true，所以 `watch(show)` 改 `immediate`；③換單（`issueKey` 變）就關掉表單，不然父層還是舊的；④「底下可放哪些類型」改從 `parentTypesFor` 反推，不再用 `SPRINT_TYPES`（語意是「能排 Sprint」，只是剛好相同）。**沒修**：建立後 Backlog、看板的子任務數要關面板才更新（已知取捨）、預設父層不在候選清單（實際不會發生）、`typeOptions` 轉型寫法、載入中沒停用按鈕
- 驗證：前端 `npm test`（426 項）、`npm run build`；瀏覽器：Story 詳情點「新增子任務」→ 類型預設子任務、`POST /issues` 帶 `parent_key`、子任務數 3→4；大型工作的按鈕是「＋ 新增單」、類型選項 Story／Task／Bug／Feature，換成 Bug 後父層仍是 IINI-1、POST 帶 `type: bug`；子任務詳情沒有按鈕。測試用的單（IINI-609）建完已刪除。**沒寫單元測試**：邏輯在元件的 watch 裡，專案目前沒有元件測試

### S82 關聯改成搜尋選擇

使用者指出詳情的「新增關聯」要先知道單號再手打（`IINI-12`），應該能用搜尋去關聯。

- 新增 `issues/IssueLinkSelect.vue`（`n-select` 的 `filterable remote`）取代單號輸入框：打標題關鍵字或單號就列出符合的單，每個選項是「類型標籤、單號、標題」（跟其他地方的單一樣）；停 300ms 才查（`seq` 只採用最後一次）；聚焦時還沒打字就列最新的 20 張，讓人知道這裡可以搜；搜尋失敗、搜尋中、找不到各有空狀態文字
- 純函式 `issues/linkSearch.ts` 的 `linkCandidates`（有測試）：排除這張單自己；已經用**目前選的關聯類型**連著的單列出但停用並標「已關聯」（使用者才知道是找到了、只是已經連了，不是搜不到）；保留清單 API 的順序（新到舊），自己排除後最多 20 筆
- 不改後端：清單 API 的 `q` 本來就比對標題與單號（ILIKE），後端的關聯規則（重複、自己、刪除的單）也維持原樣，所以直接手打完整單號搜尋照樣找得到
- 詳情的 `newLink.target` 從字串改成 `string | null`；換成另一種關聯類型時，選好的對象若已經用那種連著就清掉；換單時清掉選好還沒送出的對象
- **審查修正（S82）**：①選中的那張（`picked`）原本會一直留在選項裡——送出或換單後，它繞過「排除自己」和「已關聯停用」，再選一次會送出重複或自我關聯；改成值被清掉（送出、換單、換關聯類型）就跟著清，而且只在「現在的值就是它」時才補進選項；選取時改從目前的選項取那張單，不從 `found` 找（選的瞬間 `found` 可能剛被新搜尋換掉）；②停頓 300ms 的去抖期間也算搜尋中（`loading`，並讓路上的上一次搜尋作廢），不然會閃「找不到符合的單」或停在上一次結果；③超過 20 筆沒列出的，選單最後加一個停用的提示「還有 N 筆，請輸入更精確的關鍵字」（`hiddenCandidates`，有測試），不然使用者不知道漏看了結果；④`addLink` 擋送出中的重複點擊。**沒修**：清單 API 沒有 `limit`，每次搜尋最多回 5000 筆、前端只用 20 筆（目前全部約 860 張單，要處理得在後端加 `limit` 或做搜尋專用端點）、關聯對象單號的大小寫比對（目前一律大寫）
- 驗證：前端 `npm test`（432 項，新增 `linkCandidates` 4 項、`hiddenCandidates` 2 項）、`npm run build`；Chromium 實測：聚焦列出 20 張且不含自己、搜「權限」列出符合的 20 張（搜尋請求只有「空字串」與「權限」兩個）、選一張送出 `POST …/links` 帶 `{type: relates, target_key: IINI-469}`、關聯列出現、同一種關聯再搜同一張時該選項停用、移除後關聯列歸零
- **過程中踩到的雷**：把「換單時清掉選好的對象」寫進 `issueKey` 的 immediate watch 裡，那時 `newLink` 還沒宣告，丟 TDZ 錯誤、整個詳情面板空白、建置與型別檢查都不報錯，實測看到 h4 全空才發現——跟 `summaryDraft` 那次同一類（見 `issues/CLAUDE.md`）；改放在 `newLink` 宣告之後的獨立 watch

### S83 環狀線鐵路

使用者要求加一條能搭乘的環狀線，四個站，一站在機場而且地下化，其他三站高架；做到一半改成「車站在市區內：三站市區、一站機場」。

- 路線（`web/src/city/rail.ts`）：走城市外圍道路正上方（高 3.6，約 13 公尺，跨過 2.6 的橫貫線），靠機場那一邊從城市兩角斜斜跨過高架接到機場，沿航廈中間的直線兩邊各 36 的坡下到地下，機場站在航廈正下方；第一版整圈在高架外面（站在郊區），使用者改成市區
- 市區三站在三邊中間、跨在外圍道路上，月台與樓梯塔在外圍道路外緣外（城裡街區、路面不動），被郊區公路、匝道擋到就沿邊挪；市區的橋墩也立在路外、伸橫樑過來，車流照常
- 列車照 `Date.now` 跑同一份時刻表（加減速、停站 14 秒，人要自己走進走出），每個分頁算出來一樣，不用同步也不用主機
- 搭乘（第二版，使用者要求不要一鍵上車）：月台與樓梯走得上去（高架站樓梯在月台外側、地下站樓梯從下車處下去）；列車停站時月台那側車門滑開，人自己走進車廂（門口附近會順著對準）、車廂裡整列相通可以自由走動、人跟著列車移動；到站車門開了從門口走出去就下車，走下樓梯回地面。第一／第三人稱照 V（一開始做成強制第一人稱，使用者問為什麼，改回照原本設定）。列車改成整條路線只有一列、一列兩節（使用者要求）；開著車時不再提示可以走動（使用者要求）。搭車時不能打、不會被撞
- 第一版是走到入口按 F 進站、列車停進來自動上車、到站按 F 下車
- shortcut：在車站、車廂裡對別人送俯瞰（別人看不到你）；不能跳；直升機、飛機穿得過軌道；小地圖沒畫鐵路
- 驗證：前端 `npm test`、`npm run build`；Chromium 遊玩模式（`iini` 測試庫）鳥瞰三座市區站與機場引道、第一版從西門站與機場站各搭一段；第二版第三人稱實測：跑上西門站樓梯、站上月台、車門開了走進車廂、行駛中在車廂裡往後走、到北門站從車門走出去（各階段截圖）

### S84 城市時間軸與日夜（第 1 階段）

使用者要為城市加時間軸（1 秒 = 1 分鐘）、白天黑夜、四季。討論後分三階段（1 時間軸與日夜、2 四季、3 細節〔雪覆蓋屋頂、星空月亮、雲〕），決定：四季照真實日期、可手動覆寫（第 2 階段）；深淺色只管介面，城市在遊玩模式跟時間、俯瞰維持現狀（深色＝夜晚）；時間軸只在遊玩模式啟用（所以正式環境預設〔遊玩模式關閉〕看不到）；遊玩模式的城市不受深淺色影響、頁首的深淺色切換保持可用。本段是第 1 階段。

- **為什麼不是只加一個時鐘**：原本只有 `DAY`／`NIGHT` 兩組調色盤，而且建築、道路、草地、聖地的底色是建立場景時就烤進去的，切換主題是整城重建。連續的日夜不能每分鐘重建。**做法**：遊戲時間模式下建築底色一律照白天烤（`palette` 固定 `DAY`），夜晚全靠光線變暗；只有會發光的東西（路燈、機場燈、玻璃）登記在 `nightFx`，每格照夜色更新。這樣進出遊玩模式只有「深色模式使用者」會重建一次城市（淺色模式本來就是 DAY，不用重建）
- 新增 `city/atmosphere.ts`（純函式，有測試）：`gameMinute(nowMs)`（現實時間推算，大家的時鐘一樣就看到同一個時間，所以不用同步）、`nightAt(分鐘)`（0 白天～1 深夜；日出 5:30–7:00、日落 17:30–19:00）、`atmosphereAt(分鐘)`（天空色、半球光、太陽顏色強度位置，黃昏黎明偏橘）、`clockText`／`parseClock`（`HH:MM`）、`mixHex`。太陽 6:00 東升 18:00 西落、仰角 22°～70°（再低影子會拉出影子鏡頭範圍）；**月亮從太陽落下的地方接著走、經過北邊走到太陽升起的地方**，日出日落時兩者幾乎在同一點、混合時光源不橫掃（第一版月亮固定在另一邊，黃昏光源每遊戲分鐘跳 8 個單位，測試抓到）
- `CityScene`：`setTimeDriven(on)`（`setMode` 呼叫，`PLAY && mode === 'walk'`；選落點仍算俯瞰）、`updateAtmosphere(dt)`（每格；`timeMix` 在 0〔照調色盤〕與 1〔照遊戲時間〕之間 1.5 秒漸變，進出遊玩模式時光線不跳）、`clockMinute()`、`nightness()`、`timeDriven`、`setClockOverride(分鐘)`；遊玩模式裡 `setTheme` 只記下 `themeDark`、不換調色盤，回俯瞰時照它換回；有貼圖的建築被篩掉時混的天空色改成共用的 `dimSky`（原本每個材質各建一個 Color，天色變時改不到）
- 發光件：路燈燈泡與光暈（遊玩模式白天也先建光暈、不透明度 0）、機場跑道燈、航廈與塔台玻璃、列車車窗，用 `litEmissive`／`litColor` 登記進 `nightFx`；`lampOn(n)`：夜色 0.3 起亮、0.7 全亮（黃昏天還有光時不要亮得太早）；`clearCity` 清掉登記
- `CityView`：（原本）遊玩模式、行走時 walk-bar 顯示遊戲時間 `HH:MM`，**2026-11-04 使用者要求拿掉**，只剩聲音與開發用的網址覆寫；舊的描述：walk-bar 顯示遊戲時間 `HH:MM`（`data-testid="city-clock"`，每秒更新）；網址 `?time=21:30` 固定時刻（測試、展示用）；聖地的夜晚環境音在遊玩模式跟夜色（過半算夜晚），俯瞰照深淺色
- **還沒做**（第 1 階段的邊界）：聖地裡的燈光（神社燈籠、媽祖廟光明燈與天公爐的火光是建築時烤的 `night` 判斷，遊戲時間模式下夜晚不亮）、建築窗戶不會亮（Kenney 的建築是貼圖窗戶、不是自發光，要亮得改著色器）、被篩掉的「藍圖樓層」往天空色混是繪製時算的（天色變了不會跟著更新）、車頭燈仍是玩家按 H（沒做自動）、小地圖不變、沒有星月與雲（第 3 階段）、沒有季節（第 2 階段）
- **審查修正（S84）**：①深色模式進遊玩模式時光線先閃成白天——`setTimeDriven` 原本呼叫 `applyPalette` 把光線一起換成 DAY，再從白天漸變到夜晚；改成 `lightPalette`（光線起點，跟深淺色）與 `palette`（底色）分開，只換底色，量天空亮度確認 23:00 全程 0.03 沒有跳動；②`paint()` 被篩掉的建築往 `palette.sky`（遊玩模式固定是白天的天空）混，改用 `dimSky`，天色變多就重畫；③每格都在算 `atmosphereAt`（一堆十六進位字串轉換）——改成每 0.25 遊戲分鐘算一次、顏色先轉 `Color`；④`?time=` 只在掛載時讀、聲音的夜晚判斷沒有遲滯——加 `watch` 與 0.45／0.55 的遲滯；⑤（導覽修正的）`sessionStorage` 讀寫失敗時變成沒有防無限重新載入保護——改成失敗就不自動重新載入。第二輪審查再修三個：夜晚的聲音照 `clockNight()`（遊戲時間此刻的夜色）而不是畫面上漸變中的夜色；`applyPalette` 改照 `lightPalette`（原本照 `palette`，靠 `setTheme` 的 early return 才不出錯）；移除沒用到的 `tmpB`。**第二輪沒修**：整個遊玩 session 防無限重新載入只靠 10 秒間隔（伺服器長時間壞掉時每隔 10 秒點一次導覽會重新載入一次，可接受）、框線表格在清單或引用裡、或中間有空行被拆成多段時各段分開判斷（只剩一行的仍靠 `overflow-wrap` 換行、不會撐破版面）、有篩選時天色變動會重畫 `paint()`（O(建築數)，幾百棟不到 1 毫秒）。**沒修**：進出遊玩模式時深色模式使用者會重建一次城市（已寫進文件，淺色模式不會）、夜晚專屬的烤進去的外觀（郊區、聖地、列車內裝）夜間仍是白天顏色（已寫進「還沒做」）
- 驗證：前端 `npm test`、`npm run build`；Chromium 遊玩模式（`VITE_PLAY_MODE=on`）`?time=` 固定時刻：12:00 白天（nightness 0）、18:20 偏橘、00:30 深藍且路燈光暈亮、21:00 夜色 1、06:10 夜色 0.58（日出中）；時鐘文字與時間一致；淺色模式進出遊玩模式不重建；深色模式俯瞰夜色 1、進遊玩模式 12:00 變白天（夜色 0）、回俯瞰換回夜晚；沒有頁面錯誤
- **過程中踩到的雷**：測「進入行走」時第一次點落點常停在 `choose`（swiftshader 很慢、點太早），要輪詢 `mode === 'walk'` 再點；`5174` 常被使用者自己的開發伺服器占用——它可能連的是別的 API／資料庫（登入回「帳號或密碼錯誤」），測試時改開自己的埠（例如 5188）

### S85 城市四季（時間軸第 2 階段）

承 S84 的決定：四季照真實日期、可手動覆寫；只在遊玩模式；冬天先做「白色地面加飄雪」、不做光禿的樹。

- 新增 `city/season.ts`（純函式，有測試）：`seasonWeights(date)`（氣象季節，台灣：春 3–5、夏 6–8、秋 9–11、冬 12–2；交界前後各 10 天兩季漸變，總和 1）、`seasonColor`（草地、樹葉、針葉樹、地面各自在四季的樣子）、`seasonEnv`（日出日落、太陽高度、天空色、光線強弱）、`weatherAt`（天氣）；`atmosphere.ts` 的 `atmosphereAt` 多一個 `env` 參數（日照、天空色、光線倍率、陰天），不給就跟 S84 一樣（原本的測試全過）
- **顏色烤進建立時、天色不用重建**：建築以外的底色（草地、樹葉、聖地園區）照目前這一季烤（`bakedSeason`，遊玩模式才有），換季重建一次城市；天色、日照、天氣每 0.25 遊戲分鐘重算，不用重建
- **樹葉換色**：街道的樹（Kenney）葉子與樹幹在同一個網格、同一張色票的不同色格，所以逐頂點到貼圖取色（`seasonalGeometry`），綠的乘上倍率寫進頂點色；秋天三種（橘、紅、黃）各一份幾何、每棵依位置挑一種。第一版用整個網格的 instance 色（取 UV 平均位置的像素，落在樹幹的紅褐色格、判成「不是樹葉」）完全沒換色，截圖看到才發現；第二版倍率上限 4、秋天只偏黃綠，改 12 才夠
- **天氣**（`weatherFx.ts`）：跟著鏡頭的方盒裡的粒子，雪 1400、雨 1600、落葉 260；春天常下雨（時段隨機、約三分之一的時間）、夏天晴、秋天落葉與偶爾毛毛雨、冬天一直下雪（強弱會變）；由遊戲日期與時段決定（所有人看到一樣的天氣、不用同步），時段之間平順過渡；下雨下雪時天空偏灰、陽光變弱（`overcast`）
- 季節鈕（HUD 時鐘前面，🌸☀️🍂❄️，點一下輪流切換）與網址 `?season=winter`：**2026-11-04 使用者要求拿掉季節鈕與時鐘**（不讓使用者自己選季節、也不顯示時間），網址覆寫只留在開發時（`import.meta.env.DEV`）；季節一律照真實日期
- **沒做**：城裡的街區地面、道路、建築不隨季節變（冬天只有樹和粒子有雪，沒有屋頂積雪，第 3 階段）、光禿的冬天樹、春天的花、星月與雲（第 3 階段）。**進出遊玩模式現在各重建一次城市**（不分深淺色，季節顏色要換）
- **審查修正（S85）**：①`clockNight()`（聲音）沒帶當季日照，冬天 17:00 畫面已在變暗、聲音還是白天——改成帶 `seasonEnv(seasonNow()).daylight`；②`addTrees` 每次 `setLayout`（秋天最多三次）都重 clone 幾何、逐頂點取樣——結果只跟（網格、季節、變種）有關，加快取；③`textureData` 在貼圖還沒好時把「沒有」永久快取、沒有 2D canvas 時直接丟例外——改成沒好不快取、沒有 canvas 回 null；④`?time=` 固定時刻時天氣的遊戲日仍照真實時鐘，每 24 分鐘跳一天——固定時刻時日期也固定成 0；⑤閏年的季節交界差一天（`STARTS` 用固定天數）——改成照實際日期算，加閏年測試；⑥`seasonKey` 與 `DEFAULT_DAYLIGHT` 的重新匯出沒人用——刪掉；⑦`CLAUDE.md` 還寫日出日落固定。**沒修**：進出遊玩模式各重建一次城市（淺色使用者也要，已寫進文件）、冬天一直下雪沒有晴天（設計如此，使用者要看雪）、粒子只跟著鏡頭位置（不會被屋簷隧道遮蔽，開車時雨雪看起來貼在鏡頭旁）
- 驗證：前端 `npm test`、`npm run build`；Chromium 遊玩模式 `?season=` 春夏秋冬各進城：HUD 顯示對的季節與「手動」、春天 `rain` 有強度且雨粒子可見、夏天沒有天氣粒子、秋天 `leaves` 可見、冬天 `snow` 可見；秋天遠處的樹有橘紅黃三種、冬天樹沾雪；沒有頁面錯誤
- **過程中踩到的雷**：headless 沒有彩色 emoji 字型，HUD 的 🌸🍂 在截圖裡是方框（使用者的瀏覽器有）；季節鈕要 `@mousedown.prevent`，不然點完有焦點，之後按空白鍵（跳）會再切一次季節

### S86 看板、Backlog、單上方一致

- **起因**：使用者反映「欄位越來越多，版面混亂不一致」——看板沒用 `FilterBar`、開關跟標題擠一排，三頁開關位置與順序都不同，標題說明有的接在右邊、有的在下一行，間距各頁自己寫。
- **決定**：①開關**攤開不收進選單**（先做了收進「檢視」面板，使用者要常用的一眼看得到，改回攤開）；順序固定：包含已完成 → 依大型工作分區塊 → 展開子任務 → 子任務負責人也算。②「子任務負責人也算」沒選負責人（或只選未指派）時停用、畫成關（停用時保留原值會是淡綠色，使用者看不懂），偏好本身不動。③標題排法比照看板。④單頁篩選列下的分隔線拿掉（只有這頁有）。
- **共用元件**：`components/PageHeading.vue`（架構測試新增規則：`<h2>` 只能在它裡面，成員管理、API Token 頁列 baseline 待整理）、`components/ViewOptions.vue`、`sprints/SubtaskAssigneeSwitch.vue`；`FilterBar` 多 `view` slot、自己帶 `margin-bottom: 20px`、拿掉 `divided`。實測三頁的標題、篩選欄位、快捷列、內容開頭的 y 座標完全相同（76／139／181／229）。
- **單的標籤多選**：後端 `label` 改成可以給多次（`label=a&label=b`，其中任一，跟其他條件 AND）；不用逗號分隔，因為標籤名稱可以有逗號。前端 `ListFilters.label` 改成 `labels` 陣列，舊的存檔 `label` 還原成一個元素的陣列；點列上的標籤是「加進」篩選。
- **看板篩選**：沿用 `BacklogFilter` 格式存 `useFilterPrefs('board', …)`、比對用 `matchesFilter`（類型、狀態、標籤固定空陣列），載入時 `pruneAssignee`、`pruneEpics`；標題說明多「（符合 N 張 ·）共 M 張」。
- **單的張數**：單清單是後端篩選，拿不到篩選前的總數，所以篩選中只寫「符合 N 張」不寫「共」。
- **審查修正（S86）**：①API `label=`（空值）改版後變成一律 0 筆（AI 用 token 組出空變數時會靜默拿到空清單）——空值忽略，全部空值等於沒篩，加測試；②「子任務負責人也算」停用時游標仍是手指（`ViewOptions` 的 `:slotted` 權重較高）——選擇器加強；③文件過期（views 的 S70／S76 段落、元件目錄表沒補新元件）。**沒修**：看板與 Backlog 每次重抓都重新指派 `filter.assignee`（多寫一次 localStorage，沒有功能錯誤，既有模式）；開關的 `<label>` 包 `n-switch`（`div role=switch`）沒有可讀名稱、點文字不會切換（既有問題，這次沒變差）

### S87 附件像 Jira：貼上、拖曳、直接看

- **起因**：使用者要像 Jira 一樣拖曳上傳、在留言或描述 Ctrl+V 貼圖，而且看檔案不要每次都下載。Ryan 同天先做了描述貼圖（`48e6518`），這段抽成共用、補上留言、拖曳與預覽。
- **使用者決定**：拖曳只在輸入框與附件區（拖到整個面板容易誤傳）；預覽先做圖片與 PDF（影片、純文字之後再說；Word／Excel 要轉檔，不做）。
- **共用**：`issues/attachments.ts`（型別、20MB、插入的 Markdown、下載、PDF 開分頁、`handleAttachmentClick`）、`issues/useAttachmentInsert.ts`（貼上／拖進輸入框，`on(draftRef)` 回傳 `paste`／`dragover`／`drop` 給 `v-on`）、`issues/AttachmentViewer.vue`（放大檢視）。
- **貼上的判斷**：剪貼簿有 `text/plain` 就照一般貼上——從 Excel、Word 複製儲存格會同時帶文字與一張圖，使用者要的是文字；只有截圖、複製圖片、從檔案總管複製檔案（沒有純文字）才上傳。Ryan 原本只看「有沒有圖片檔」，從 Excel 貼會變成貼一張圖。
- **附件連結**：`[📎 檔名](/api/attachments/<id>)`；`markdown.ts` 把這種連結的 href 改成 `#attachment-<id>`、加 `data-attachment-link`（直接連過去沒帶 token 會 401），點了由 `handleAttachmentClick` 處理。
- **PDF**：不用改後端——前端 `apiBlob` 抓下來，**強制包成 `application/pdf` 的 blob** 再開分頁（就算檔案其實是 HTML 也只會被當 PDF、不會執行）；後端仍然只有圖片能 `inline`，安全設計不變。分頁要在點擊當下同步 `window.open('')`，等下載完才開會被擋彈出視窗；被擋就退回下載。
- **檢視器**：Teleport 到 body（`n-drawer` 有 transform，`fixed` 會被框在抽屜裡）；Esc 在 window 捕獲階段攔下並 `stopImmediatePropagation`，不然抽屜也收到 Esc、連詳情一起關；固定深色，按鈕自己畫（naive-ui 按鈕會跟淺色主題變成深字、看不到）。
- **負責人、標籤選單跳到頂**（使用者回報）：`IssueSearchMenu`、`IssueLabelsSelect` 第一次打開時浮層還沒定位好就 `focus()` 搜尋框，瀏覽器捲過去、整頁跳到最上面；改成 `inputElRef.focus({ preventScroll: true })`。實測 Backlog 捲到中間點負責人：修前第一次打開跳回 0，修後停在原位。
- **驗證**：playwright 以合成的 `ClipboardEvent`／`DragEvent` 實測描述貼圖、帶純文字的貼上不攔、描述拖 PDF、留言拖圖、附件區拖檔（虛線框出現、放開後消失、多一個附件）、描述與留言的附件圖片都補上 blob、點圖開檢視器「1 / 3」→ 右鍵「2 / 3」→ Esc 只關檢視器、詳情還在、點 PDF 連結開出 blob 分頁；測完刪掉測試附件、留言並還原描述。
- **審查修正（S87）**：①佔位換成 Markdown 用 `String.replace` 的字串版，檔名有 `$'`、`$&`、`$$` 時會被當成取代樣式、把草稿弄壞（Ryan 原本的貼圖就有，這次擴大到所有檔案與留言）——改成函式取代；②附件連結開不開成 PDF 只看連結文字（任何人都能手寫 `[x.pdf](/api/attachments/7)`）——下載回來的 blob 不是 PDF 就關掉分頁改下載；③PDF 分頁先設 `opener = null`。**沒修**：上傳中換單，新單的送出／儲存也會暫時停用到上一張傳完（計數綁在元件上，不會把內容寫錯地方）；沒有編輯權限的人把檔案拖到面板上，瀏覽器會直接打開檔案（舊版就有）；從留言點開別張單的附件圖片時檢視器沒有檔名；n-drawer 鎖住焦點，Tab 移不到檢視器的按鈕（滑鼠不受影響）
- **補修（S87，使用者同意）**：檔案拖到不收檔案的地方（標題、關聯、面板空白、其他頁面、沒有編輯權限的人拖到任何地方），瀏覽器預設會打開檔案、整個網站被換掉、沒存的描述留言消失——加了拖曳上傳後誤拖會變多。`web/src/fileDropGuard.ts` 在 window 冒泡階段擋下沒人收的檔案拖曳（`dropEffect = 'none'`，游標顯示禁止）；收檔案的地方先 `preventDefault` 過的不管；只認 `Files`，看板、Backlog 的拖曳不受影響。實測：檔案的 dragover／drop 被擋、純文字的拖曳不動

### S88 郊區賽道與多人競賽

- **起因**：使用者要在郊區找塊空地做賽道，分汽車與機車（越野摩托車那種），並能多人競賽。
- **使用者決定（2026-11-05）**：有人發起、大家按加入；成績只在當場顯示；比賽時發同款車、車會互撞；在手機「賽車」App 發起；越野賽道要跳台、連續小起伏、括彎（不要泥地減速）。
- **位置**：媽祖廟那一邊（機場對面）外環外，媽祖廟兩側的空地：一側汽車、一側機車，各從外環開一個入口；空地往外加深到約 90（郊區範圍 `zone` 跟著擴大），一圈才不會太短。平常不比賽時誰都能開進去練。
- **汽車賽道**：封閉迴圈，平地直線、上坡、坡頂、下坡、彎道；柏油、兩側護欄；起跑格最多 6 格、終點拱門。
- **越野賽道**：封閉迴圈，大小跳台（衝上去照 `stepAir` 飛起來、落地震）、連續小起伏、外側墊高的括彎。
- **比賽流程**：
  1. 手機「賽車」App 選賽道與圈數（1～5，預設 3）發起；發起人是這場的主持人。
  2. 城市裡其他人畫面上方跳邀請，按加入；主持人看得到名單、按開始。
  3. 開始時參賽者傳送到起跑格、坐進同款賽車（汽車賽道發汽車、越野賽道發機車），原本的車留在原地。
  4. 倒數 3、2、1 才能動；倒數與比賽中不能開槍、不能下車。
  5. 依序過檢查點才算一圈（抄捷徑不算）；畫面顯示圈數、即時名次、時間。
  6. 第一名衝線後 60 秒，沒跑完的算未完成；最後跳成績表，按「回到原地」。
- **同步**：走現有城市即時同步（`sendCity`），後端不改。主持人廣播報名名單、開始時間、各人檢查點進度與最後名次；每個人自己判斷過檢查點後回報給主持人。主持人離線，比賽結束。
- **程式結構**：`raceTrack.ts` 產生兩條賽道（帶高度的郊區道路 `SubRoad`，畫路、高度、飛起來都沿用現有程式）、檢查點與起跑格；`race.ts` 比賽規則（報名、倒數、檢查點順序、名次、未完成）純函式；`CityScene` 接起來；`CityRace.vue` 手機 App、邀請與名次畫面。
- **小任務**：S88-1 汽車賽道 → S88-2 越野賽道 → S88-3 單人計時（檢查點、圈數）→ S88-4 多人競賽；每個做完都能先玩。（S88-1～4 與入口停車場都已完成）
- **S88-1、S88-2 做法（2026-11-05，使用者中途要求「把所有機車跟汽車的賽道做完，不要只有一個環，要多點變化」，兩條一起做）**：`raceTrack.ts` 用「一圈轉折點＋直路上的地形＋土堤彎」定義賽道。汽車：起跑直線 → S 彎 → 爬坡直線（高 2，坡頂稍微騰空，兩側護欄）→ 遠側髮夾彎 → 回程直線兩個小坡頂，一圈約 300。越野：四排來回折返，桌台（1.2）、連續小起伏、大桌台（1.6）、回程三個土丘，折返的彎外側有擋車的土堤，一圈約 370。從側面往上跨太高一律擋住（`tooSteep`），車不會從側面被墊上架高路段；郊區路面查詢加了每條路的外框快取，賽道取樣密也不會變慢。
- **S88-1、S88-2 驗證**：單元測試（高度連續、坡度上限、整圈轉角多於兩圈、不自己壓到自己、在範圍裡、起跑格在平地路面、四種城市規模不重疊）；瀏覽器自動駕駛（每 0.1 秒把車頭轉向前方 6 單位的中心線、油門到底）兩條各跑完一圈不卡住：汽車最高 1.95、坡頂有騰空；越野最高 2.15（大桌台 1.6 被飛過去）、離地取樣 128 次；截圖看得到坡道護欄、越野土堤。機車實際騎越野賽道留到 S88-4 發車時驗（這次用汽車跑）。
- **S88-3 單人計時（2026-11-06）**：每條賽道 8 個檢查點（第 0 個在終點線），開車順著方向衝過終點線就開始計時，依序過完全部檢查點回到終點線記一圈；右上角顯示第幾圈、這圈時間、檢查點、上一圈、最佳；開出賽道範圍或下車就結束。判斷量這一格移動的整段線段，快車不漏判；跳過檢查點抄捷徑、倒著開都不算。驗證：單元測試（兩條賽道各 5 項）；瀏覽器自動駕駛跑一圈多，畫面顯示「汽車賽道 · 第 2 圈、檢查點 0 / 7、上一圈、最佳」，`practice` 記到一圈。
- **入口停車場（2026-11-06，使用者要求「賽車場路口放一個停車場，各放上四台該賽道的車輛」）**：起終點直線往內挪（`NEAR` 6 → 14），入口路旁一排 4 格；汽車賽道停跑車（超跑、小鋼砲，空了照聖地停車場補），越野賽道停機車（併進摩托車停車點，被騎走 30 秒補）；停車場可以下車、換車。瀏覽器驗證：汽車停車場 4 格都是跑車、越野停車場 4 格都是機車，站在停車場上看得到「按 F 上車」。
- **S88-4 多人競賽（2026-11-06）**：使用者中途改成**不發車，讓玩家自己開過來**：報名中每人回報自己是不是開著車在那條賽道上，主持人看得到誰已經到了；按開始時名單裡在賽道上的人連自己的車移到起跑格，倒數 3、2、1（油門沒作用、車速 0）後開跑；沒開過來的這場不參加。主持人的狀態帶 `rc`、參賽者帶 `rp`，後端不改；檢查點、圈數照 S88-3 各自判斷，主持人照回報排名次，第一名衝線 60 秒後或全部跑完結束、跳成績表；主持人離開或取消時大家收到提示、車留在原地；比賽中不能開槍、下車、「前往」。開車時滑鼠鎖著點不到按鈕，所以邀請、開始、關成績表都有鍵盤（Y／N）。
- **S88-4 驗證**：單元測試（`raceSync` 驗資料、名單、名次、結束時機）、型別檢查與建置；兩個帳號在瀏覽器實測過邀請、按 Y 加入、名單顯示兩人「已在賽道上」、開始後兩邊都倒數且車速 0、主持人比賽中顯示圈數名次、跑完跳成績表（第二人沒跑完顯示「未完成」）。實測時發現開車鎖滑鼠點不到邀請按鈕，加了 Y／N。讀程式另外修掉兩個 bug：比賽結束後才收到的人會被送上起跑格（改成只有比賽中才上）；主持人上不了起跑格時每格重試、提示一直跳（改成退出＝取消）。使用者要求不再試玩，兩人跑完整場、互相顯示名次沒有完整驗到。
- **驗證**：單元測試賽道不與媽祖廟、外環重疊，路面高度連續（跳台例外），檢查點順序與名次；瀏覽器開兩個帳號，一個發起、一個加入，跑完一場看倒數、名次、成績表，跳台飛起來能正常落地。

### S89 點數就地編輯、負責人工作量與完成提醒

本段於 2026-11-05 實作並推送，2026-11-06 補齊文件。補文件前已 fetch，遠端 S88 是其他人進行中的賽道功能，因此回補本段為 S89，不更改已推送的歷史 commit。實作範圍為 `84cf217..dd28517`（不含起點），共四筆 commits：`2fcc5ea`、`f343b7b`、`48a68b2`、`dd28517`。

#### 最終操作與範圍

- **點數就地編輯**：單清單、Backlog 列與看板卡片用 `EditablePoints` 包住 `PointsBadge`；點擊輸入，Enter／blur 儲存、Esc 取消；清空送 null，0 是已估。先檢查 0～999、最多一位小數；失敗保留輸入供重試。大型工作不顯示，檢視者只看不可改。不提供常用點數選擇器。
- **詳情主點數不改版**：使用者最後決定維持原本 `n-input-number`，常駐無框、保留 ＋／－ 與清除，blur／Enter 才存；沿用基本資訊旁的儲存動畫，不加編輯圖示、額外勾號或常駐說明。試作的點擊展開數字元件已撤除。
- **詳情子任務**：點數用 `EditablePoints`，狀態用 `EditableStatus`（內部沿用 `IssueStatusMenu`）；點單號／標題才開啟子工單，編輯欄位不誤開詳情。儲存後更新子工單並重抓父單，重算合計；Backlog 與看板更新工作量快取。原本 Backlog／看板展開的 `SubtaskRow` 仍是展示列，未加就地編輯。
- **父子點數提醒**：`EditablePoints` 儲存後使用回傳的 detail 及 `childPointsCheck` 比對；不一致時只顯示一則 warning，包含單號、本單點數與子任務合計，4.5 秒自動消失、可手動關閉，不再另外疊成功訊息，也不需要確認。子任務全未估時沿用既有規則不比較；詳情主點數欄位仍以子任務區塊的比對提示為準，未加此浮動提醒。
- **完成確認**：詳情、單清單、Backlog 狀態操作及看板拖到 Done 共用 `confirmCompletion`，先 GET 最新詳情，檢查直接子工單。未完成時由 App 掛載的 `CompletionPrompt`（Naive UI dialog）列出全部未完成子單及狀態；按「仍設為 Done」才 PATCH，取消不存。只改父單，不連動子單，不設後端硬性阻擋；API 呼叫不經過此 UI 提醒。沒有未完成子單時不跳窗。
- **取消及換單**：詳情等確認完成後才 `beginSave()`，取消不顯示已儲存；確認期間切到別張單則不送舊畫面的修改。讀取子工單失敗時沿用各入口錯誤處理，不靜默略過檢查。

#### 分組、個人點數與權限

- Backlog 在各 Sprint 與 Backlog 區塊內增加「依負責人分區塊」開關，預設關（2026-11-06 使用者調整）、以 `backlog.groupAssignee` 記在瀏覽器；人員區塊可收合，顯示張數、點數、未估張數，未指派獨立一組。有子任務的父單以子任務列取代，用子任務直接負責人歸組；這些子任務不能單獨拖移或修改 Sprint。關閉分組回到原父工單列表。
- 共用 `sprints/assigneeWork.ts`：只要有未刪除子任務，個人工作量就取子任務，父工單不再計入個人；沒有子任務才取父工單。`workloadByAssignee` 再按直接負責人加總，null 計未估、0 視為已估，總和四捨五入至一位小數。
- **例子**：父單 A 負責／8 點，子任務 B 負責／3 點、C 負責／5 點，個人為 B：3、C：5，不算給 A。Sprint 總點數仍是 8，不變成 16。若子任務只有 3 點，差額 5 點不自動歸給 A 或其他人。
- 父單未估、任一子任務未估或父子合計不同，列入 `assigneeWork.mismatches`。Backlog 只顯示「點數待確認：N 張 ▾」，點開才列單號與原因，點單號開詳情；避免整串單號常駐佔版面。這個檢查比 `childPointsCheck` 嚴格：子任務全未估也會列入待確認。
- **看板不新增依負責人分組**，保留原本大型工作泳道。每人統計入口收在篩選列右側「⋯ → 查看每人接單與點數」，入口與統計彈窗都以 `auth.isAdmin` 限制顯示。一般成員的原有讀單、看點數權限不變；本次沒有新增受管理員限制的統計 API。
- 看板統計取整個目前 Sprint，不隨看板篩選改變；使用與 Backlog 相同的個人分配規則，列工單數、已估點數、未估張數。點人名在彈窗內看實際計入的單，再點單號開詳情（含子任務與未指派），不藉父工單篩選推算個人明細。
- 子任務依父單所屬 Sprint 納入，透過既有 `GET /issues?parent=...` 每批最多 200 個父單載入；未改 API 格式、資料庫或部署環境。

#### 驗證與手動驗收

實作階段已通過前端型別檢查、69 個測試檔／506 項測試及正式版建置；最後取消確認修正後通過型別檢查與 55 項相關測試。單元測試包含：子任務取代父單、不重複計點、未指派、0 點與未估、小數加總、點數不一致、完成確認繼續／取消。瀏覽器實測曾發現可選 boolean prop 未明訂預設值而隱藏詳情點數入口，已修正 `EditablePoints.applicable` 預設 true；詳情主欄位最終恢復原元件。

2026-11-06 補文件時同步遠端後，`npm run build`（含型別檢查）及 69 個測試檔／508 項測試皆通過。首次測試與建置並行時，一項城市山坡測試超過預設 5 秒；建置完成後單獨重跑全套通過，沒有修改該城市測試。另以 `git diff --check` 及腳本確認 S89 表列／章節各一筆、S88 維持 IN_PROGRESS、commit 範圍與元件引用正確。

本機驗收清單（測試單號為本機資料，不代表所有環境都有）：

1. 單列表、Backlog、看板點數輸入後 Enter／離開儲存、Esc 取消；清空為未估、0 為已估；負數、1000、兩位小數應報錯。
2. 詳情主點數仍顯示原本 ＋／－；詳情子任務點數與狀態可直接改，點單號／標題才換單。
3. 在列表搜尋 IINI-408「上線搜尋頁」（驗收時本單及子任務合計皆 3 點），將本單改為 8 點並按 Enter，應只顯示已儲存但合計不一致的提醒；改回原值後恢復成功提示。測試前先確認目前資料，測完還原。
4. 有未完成子單的父工單改 Done：取消維持原狀且不顯示已儲存；繼續則只改父單。子單全 Done 不跳確認。詳情、列表、Backlog、看板拖拉各確認一次。
5. Backlog 開／關負責人分組，確認子任務歸實際執行者、未指派獨立、0 不計未估；父子差額只提示，不硬塞給某人；Sprint 總點數不隨個人分配重算。
6. 「點數待確認」平常只有數量，點開才顯示單號，單號可開詳情。
7. 管理員看板的「⋯」可開個人統計及人員明細；一般成員無該入口。統計應與 Backlog 同規則，修改子任務後確認點數更新。
8. 看板保留大型工作分組；詳情主點數、原有負責人篩選、Sprint 移動與儲存動畫維持既有操作。

#### Review 修正紀錄

- 2026-11-06 使用者補充：Backlog 負責人分組預設改為關閉，仍保留明確的手動選擇；共用 `SubtaskRow` 的 Done 子任務與父列一樣淡化（0.6），hover／focus-within 恢復清晰，未完成子任務不因父單 Done 而淡化。瀏覽器以本機 Done 子任務 IINI-528、未完成子任務 IINI-610 確認透明度分別為 0.6／1，Done 列 hover 恢復 1。
- `48a68b2`：點數儲存後提供父子不一致提醒；詳情修改後同步 Backlog 子任務快取，避免個人點數沿用舊資料。
- `dd28517`：完成確認取消不再顯示儲存成功，並檢查確認期間是否已切換工單。
- 架構檢查發現看板明細直接印 `story_points`，已改回共用 `PointsBadge`。

### S90 夜間場景與介面辨識度

2026-11-06 使用者回報夜晚車輛、角色與素材太暗，右上「回到俯瞰／聲音」按鈕也看不清楚；另指定 Backlog「依負責人分區塊」應預設關閉。

- **原因**：遊玩模式的遊戲時間與介面主題獨立，淺色介面的 Naive UI 按鈕是透明底、深色文字，疊在夜空上對比不足。夜間半球光只有 0.42、月光 0.35，且半球光的地面色接近黑，素材背光面幾乎融進背景。
- **場景光線**：`atmosphereAt` 保留原深色天空 `#0d1524` 與日夜漸變，夜間半球光提高至 0.85、月光至 0.65；冷色天空補光與地面反射色調亮，讓角色、車輛與建物的暗面可辨識。俯瞰 NIGHT 調色盤同樣改善半球光顏色與強度（0.95），白天照明端點不變。沿用原有兩個光源，不增加即時光源或修改模型材質。
- **城市按鈕**：`CityView.cityButtonTheme` 只套右上行走工具列的 Naive UI 按鈕，以 `--iini-overlay`／`--iini-card`／`--iini-sunken` 提供正常、hover、按下與聚焦底色；文字仍照介面主題。加上陰影與可見鍵盤焦點，不切換全站主題、不影響其他頁面。
- **分組預設**：`backlog.groupAssignee` 只有儲存值為 `1` 才開啟，未設定或其他值都關；手動切換後照常記住，既有明確開啟的選擇不強制重設。同步修正 S89 的預設值說明。
- **完成子任務**：Backlog 與看板展開的 Done 子任務降至 0.6 透明度，hover／focus-within 恢復至 1；只看子任務自身狀態，不因父工單已 Done 而淡化未完成子任務。
- **驗證**：型別檢查與天色、季節、個人點數、架構共 63 項測試，以及加入子任務淡化後的全套 508 項測試通過。瀏覽器固定 `?time=00:00&season=summer` 比對修改前後，天空維持原色；檢查夜間淺色介面按鈕由透明底變為主題底色，並確認日間及深色介面顯示。夜間深色介面、聲音開關、返回俯瞰與 768px 視窗的按鈕可見性均已瀏覽器實測，沒有頁面錯誤；另實測未設定時負責人分組為關、手動開關各自重新整理後保留偏好。截圖與臨時驗證腳本放在 `/tmp`，不提交測試帳密或本機截圖。


### S91 城市離線名單清理

2026-11-06：離開城市頁的 city-leave 原本只停止接收，沒有廣播離開；off 訊息經過限流，可能未送達。補上不受 city 限流的 left 廣播。前端 WebSocket 關閉或 stop 時發本地 reset，清空名單與場景角色／車輛；舊 socket 的延遲訊息不再採用。突發的遠端斷網仍保留原有 5 秒心跳逾時機制，不宣稱能瞬間辨識斷網。新增 TestCityLeaveNotifiesPeers 回歸測試。

### S92 神社竹林與教堂庭園樹

2026-11-06：vegetation.ts 自製程序幾何，不引入外部素材。竹叢五根高低不同竹竿、竹節與多層細長葉；教堂改用分枝樹幹及八簇錯落樹冠，沿用 InstancedMesh、季節顏色與原有碰撞範圍。

### S93 可見天體與有形落葉

2026-11-06：SkyBodies 在遊玩模式跟隨鏡頭，畫出太陽、月亮與固定種子的星空；日出日落依 seasonEnv.daylight，太陽由 +X 東方升起、往 −X 西方落下，月亮於夜間同向運行。可見天體的地平線軌跡與保留安全仰角的陰影光源分開；陰天降低星空與光暈，濃雲隱藏日月。秋季橘黃色點原本是落葉共用雪的柔邊貼圖，改成帶葉脈與葉柄的獨立 CanvasTexture。無月相、天文曆法或寫實大氣散射。


### S94 附件列與詳情標題整理

- 附件列約 52px：固定 40×44 圖示占位，上下各 4px；文件輪廓內保留副檔名，圖片採 contain 縮圖及淡棋盤格。decode 失敗釋放 object URL 並回退圖片圖示。檔名與次要格式／大小兩行對齊，列內不畫分隔線、hover／focus-within 淡底。
- 每列常駐可聚焦的「⋯」，選單提供下載及按原權限顯示的刪除。圖片點擊預覽、PDF 開啟與一般檔案下載沿用既有流程。
- 刪除採 card modal：檔名、次要警語、中性取消與紅色刪除。送出期間 loading、防重複送出及關閉；失敗保留供重試。切換工單關閉舊確認框，舊請求回來不修改新單的附件清單。
- IssueSectionHeading 共用於描述、子任務、附件：28px 最低高度、相同字重與計數，右側動作均為 tiny quaternary；空子任務標題無額外底距。各區塊保留原有主題細分隔線，附件列不逐列畫線。完整頁與側邊面板共用。

### S91～S94 驗證與待辦

- 前端建置含型別檢查通過；全套前端 69 個測試檔／508 項測試通過；WebSocket 離開／轉發兩項後端回歸測試通過。
- 瀏覽器夜景、附件頁未出現 pageerror。夏季 05:15 太陽 x=230、19:00 x=-230；午夜月亮可見、星空透明度 1，正午星空透明度 0。建築會遮擋天體，手動看夕陽用 `?season=summer&time=18:50`，進遊玩模式在郊區看西側地平線。
- 落葉改由城市闊葉樹及教堂樹冠生成，保存世界座標飄落，空地無樹時粒子數 0；單樹 6 片、位置不高於樹冠的瀏覽器檢查通過。下降速度 0.3 世界單位／秒，教堂樹冠約 8 秒落地。竹林與針葉林不產生秋季闊葉。
- **已確認**：落葉已由固定朝向 Points 改為 InstancedMesh 雙面葉片；每片獨立角度、大小（0.11～0.18）、翻轉與擺動，下降速度有少量差異，重生時重新分散位置與延遲；MeshLambertMaterial 讓葉片隨環境光明暗變化。建置與瀏覽器檢查（無樹 0、有樹 6、樹冠以下與角度差異）通過，使用者已在 5173 確認並要求收尾推送。
- S91 名單僅列城市頁使用者。突然遠端斷網仍可能等待原有 5 秒逾時；本次補齊 city-leave 廣播及自身斷線清理，尚未重現使用者原始幽靈在線情境，不宣稱所有情境均已解決。
- 本機 API 已重建，5173 與代理 API 健康檢查均為 200。S91～S94 本輪收尾推送；`.claude/` 不納入本批。

Review 修正：附件刪除補上換單保護；city-leave 只有 inCity 真正由 true 變 false 才廣播 left，避免重複離開訊息造成不必要的廣播。

2026-11-06 收尾 review：使用者確認翻轉落葉效果，S93 改為 DONE；附件區最後使用共用標題列、文件類型圖示、52px 緊湊列與右側更多選單。蓄力功能屬後續需求，不包含在 S91～S94。

### S95 Backlog 依負責人分區塊以 Story 為主體

2026-11-06 使用者回報：S89 的分組把有子任務的 Story 整張換成子任務，畫面上只剩子任務、看不出屬於哪張 Story。改為：

- 每人區塊內，該人負責的子任務縮排排在所屬 Story 標頭列下面；同一張 Story 的子任務分給多人時，Story 會出現在每個人的區塊。只列這個人的子任務。
- Story 標頭列就是一般 Story 列（可勾選、拖移、改 Sprint、改欄位），不顯示展開鈕、也不接展開子任務區塊（避免同一批子任務重複），另標「本人 n／總數 · x 點」。主點數欄仍顯示 Story 自己的點數（使用者同意）。
- 區塊標題的張數、點數、未估張數不變，仍只算 `assigneeWork` 給的個人工作項，Story 標頭不重複計入。沒有子任務的 Story 照舊是一般列。
- 子任務列不再顯示父單欄（父單就在上面），Sprint 欄放同寬空位讓欄位與 Story 列對齊。
- 實作：`sprints/assigneeWork.ts` 新增 `withParents(rows, parents)`（有測試）。
- Review 修正：Story 的 `parent_key` 是所屬 Epic，縮排與隱藏父單欄改判 `type === 'subtask'`（原本判 `parent_key`，掛在 Epic 下的 Story 也被縮排、Epic 標籤消失）。
- 2026-11-06 使用者回饋：子任務原本畫成完整的可編輯列再加縮排，跟展開子任務的樣子不同。改成跟展開子任務一樣：Story 列有 ▾，底下用 `SubtaskRow`（↳、灰底、唯讀，點一下開詳情）只列這個人的子任務。分組時子任務不能在列上直接改狀態／點數／負責人了，要開詳情改，跟展開子任務一致。`withParents` 改回傳 `{ issue, kids?, points? }`，主迴圈不再有子任務列，先前的縮排、隱藏父單欄、Sprint 空位都拿掉。
- 2026-11-06 使用者回饋：分組時子任務不受「展開子任務」開關影響（一律展開）。改成跟其他列一致：開關關時預設收起、開時預設展開，▾ 一張一張點可以翻轉，切開關時清掉逐張點的結果（同 `useSubtasks`）。

### S96 手榴彈蓄力投擲

2026-11-06 使用者指定手榴彈蓄力。選擇手榴彈後長按左鍵，放開才投出；短按初速 3、向上速度 1.2，1.2 秒蓄滿初速 8、向上速度 2.5，期間線性增加。滿力後繼續按住不自動投出，HUD 在準心外圍顯示蓄力圓弧，滿力短暫亮起，放開消失；未蓄力時準心下方顯示「長按蓄力」。只改投擲初速，不改傷害／爆炸半徑；引信仍是投出後 2.5 秒，不做手持倒數。

- `grenadeCharge.ts`：純函式蓄力比例與初速，時間／比例有上下界、非有限數值回最低力度。
- `CityScene`：按下檢查可攻擊、彈藥、冷卻及換彈，按住不扣彈；放開按目前準心投出並沿用 shoot 的檢查、spend 及 myShots 初速同步，無需新增網路格式。其他槍械仍按原操作。
- Esc／游標解鎖、失焦、暫停、死亡、切換武器、選盤、換彈及 pointercancel 都取消蓄力，不投出、不扣彈。取消也停止 firing，避免換成連發武器後誤射。
- 驗證：建置含型別檢查通過；蓄力與 combat 22 項測試通過。瀏覽器注入操作流程驗證按住 1.35 秒未投擲且彈藥未減、放開新增一顆並扣一發、stopAiming 可取消、沒有 pageerror。原生滑鼠操作與距離手感待使用者在 5173 手動確認。
- 手動測試：走進城市、Tab 選手榴彈；短按近投、長按遠投；按住超過滿力不應自動投，放開才投；蓄力時按 Esc 或切武器應取消。

S96 視覺確認：依使用者回饋移除底部黑框，改準心外圈 48px SVG 蓄力弧，車上跟準心一起移到畫面 30% 高度。蓄滿亮起一次，遵循 prefers-reduced-motion；提示不擋滑鼠。

S96 審查修正：
- 聖地裡拿手榴彈左鍵回到原本的拍 NPC（蓄力分支曾把 attack 整個繞過）。
- 上下車一律取消蓄力（使用者決定）：上車原本就經 stopAiming，補上自己下車 getOut 與乘客下車 leaveRide。
- pointercancel 改接 onPointerCancel，只收瞄準與蓄力，不再像失焦那樣放開 WASD。
- 「長按蓄力」提示在直升機、飛機、列車上隱藏，條件與武器標籤一致。
- 驗證：510 項前端測試與建置通過；Chromium 注入流程確認按住 1.35 秒不投不扣彈、放開投一顆扣一發、聖地左鍵拍 NPC 不蓄力、pointercancel 取消蓄力且 W 仍按著、下車取消蓄力，無頁面錯誤（僅合成 pointercancel 讓 OrbitControls 釋放不存在的 capture，屬測試產物）。
- Esc 不再被鎖回（使用者決定併入 S96）：按住左鍵時按 Esc 放開游標，放開左鍵時 onUp 原本會 lockPointer 鎖回，舊版步槍按住時也一樣。onDown 記 `downLocked`，onUp 只在按下時也沒鎖才鎖定，沒鎖時點畫面照舊鎖定。驗證：Chromium 注入事件確認中途 Esc 不鎖回也不投出、沒鎖時點擊照舊鎖定、正常投擲不重鎖，559 項前端測試通過。
- 未處理：蓄力期間每幀發 charge 讓 CityView 重繪最多 1.2 秒，影響小，暫不節流。

### S97 直升機撞人

2026-11-06 使用者要求直升機跟飛機要能撞死人。小飛機 S65 已經撞得死（機身底離腳下 `PLANE_HIT_LOW` 內、速度超過 `KILL_SPEED`），直升機完全沒有撞人判定。

- `sweepPlanes()` 也列直升機：別人開的（`planeLast` 編號＝連線編號＋`HELI_ID`，不跟他的飛機撞號）、自己城裡那台（`-2`；有人在開別人的就不算；自己在開的標 `mine` 只撞居民；沒人開時只有沒停好〔`!parked`〕才算）。機身用 `HELI_BODY`（同 `heliBox` 的半長半寬），中心往後 `HELI_BOX_BACK`。判定沿用 `planeSweep`、`checkRunOver`、`residentCars`，擊殺 `how: 'car'`（撞死）。旋翼不算（在機身頂上，人高以內只有機身）。
- 驗證：前端測試與建置通過；開發伺服器 `VITE_PLAY_MODE=on` 用 `window.__city` 注入：沒人開的直升機離地 0.4、時速 8 單位衝向居民，第 4 格撞倒；走路的自己第 2 格陣亡。同一腳本在改動前跑（stash）兩者都沒事、直升機直接穿過。
- 沒驗：別人開直升機撞人（要兩個帳號）；警察的直升機不撞人（一直在高空）。

### S98 交流道間距加大

2026-11-06 使用者截圖回報交流道生成太頻繁、太接近。一座菱形交流道沿高架方向佔約 35（兩邊匝道各 `RAMP_REACH` 11 加 `TAPER` 6.5），`EXIT_EVERY` 45 時兩座之間只剩約 10（約 37 公尺）。改成 `EXIT_EVERY` 90（每邊照長度四捨五入、至少一座，系統交流道占掉的照舊跳過），兩座之間約 55。

- 量測（`highway.test.ts` 同款的城市，不含系統交流道）：200 棟 6 → 4、405 棟 4 → 2、600 棟 4 → 2；郊區穿越道數量不變。
- 驗證：城市相關 411 項測試、建置通過。開發用的 `iini` 城市每邊約 70，改前改後都一樣，沒有在畫面上看到差別；真實資料（`iini_jira`）沒開瀏覽器看。

### S99 飛機、直升機撞得到高架鐵路

2026-11-06 使用者回報飛機可以穿過鐵路的柱子跟鐵軌（S83 留的 shortcut：直升機、飛機穿得過高架軌道）。

- `railHit(p, y, top, pad)`：橋墩柱（`rail.pillars` 的 `cx`／`cz`，寬 `RAIL_PIER`，柱頂以下）與道床（離地的 `rail.pts`，軌面下 `RAIL_DECK` 到軌面上 `RAIL_TOP`，半寬 `BED_HALF`；路線每 1 取一點，照最近的點量、多留 0.5）。小飛機 `planeBlocked`（機身高 `PLANE_TOP`、寬 0.6，撞了照原本規則墜機，不觸發倒塌）、直升機 `heliBlocked`（每個 `HELI_POINTS`，高 `HELI_TOP`、寬 `HELI_PROP_R`，撞了照原本規則彈開打轉）都多查它。`addRail` 的柱寬、道床厚改用同一組常數。
- 沒算：市區柱頂伸向軌道的橫樑、高架站的月台與雨棚、列車本身（shortcut 註解在 `railHit`）。
- 驗證：前端測試與建置通過；`VITE_PLAY_MODE=on` 用 `window.__city` 讓沒人開的小飛機以速度 12 從側面 3 外衝向軌道正下方的橋墩（離地 1）→ 墜毀；兩柱中間機身頂擦到道床底 → 墜毀；從軌面上 0.4 飛過 → 沒事。改動前同一腳本三種都穿過去。直升機沒在瀏覽器測。

### S100 分區塊子任務列上可改、本人 0 標頭、負責人選單依名字排

2026-11-06 使用者回報。這段原本在本機開成 S97，跟同事的 S97～S99 撞號後改成 S100。

同事在 S95 的使用者回饋裡已經把分區塊的子任務改用 `SubtaskRow`（↳），也跟「展開子任務」開關連動（`kidsOpen`／`toggledKids`）。本段以那個結構為基礎，補上以下幾項：

- **子任務在列上可改**（使用者決定外觀照抄、保留可編輯）：
  - `SubtaskRow` 的狀態、點數、負責人改成 slot（`#status`／`#points`／`#assignee`），預設唯讀；Backlog 分區塊時塞入可編輯選單。
  - 塞進去的選單平常藏起下拉箭頭、內容貼齊唯讀時的位置，滑過或聚焦整列才露出。
  - 優先度、類型、標籤、待確認邊線維持不顯示，跟展開子任務一致（使用者決定）。
  - 架構測試加一條：`↳` 只能出現在 `SubtaskRow.vue`（使用者要求元件共用；本機第一版曾在 BacklogView 仿一份 CSS，看起來仍不一致）。
- **本人 0 標頭**（使用者回報，S89 起就有）：篩「我的」並分區塊時，自己負責、但子任務都未指派或是別人的單（測試庫的 IINI-45、IINI-87）會整張消失，Sprint 顯示「符合 2 張」底下卻空白。
  - 使用者決定在自己的區塊放「本人 0／n · 0 點」標頭，展開看全部子任務；區塊張數與點數仍只算子任務。
  - 實作：`ownedWithoutWork(parents, children)` 找出這種單；`withParents` 多收 `owned`、`children`，標頭多一個 `count`（本人張數，不能再用 `kids.length`）。整份依清單順序排，`kids` 依單號舊到新，排序共用 `subtaskExpand.numberOf`。
  - 分區塊後一組都沒有時，顯示 `group-empty` 提示，不留白。
- **分區塊開關推版後重設一次**（使用者決定）：localStorage key 從 `backlog.groupAssignee` 換成 `backlog.groupAssignee.s100`，之後照常記住。
- **負責人下拉**：除了「指派給我」，其餘照名字排（後端 `ORDER BY display_name`，DB collation `en_US.utf8`）。
  - `IssueSearchMenu` 原本會把目前選中的移到最前，負責人選單改傳 `keep-order`；父層選單不變。
  - 負責人停用或是檢視者時，那筆唯讀的目前值仍在最前。
- **效能**：分區塊結果改在 `sections` computed 每區算一次（`sec.groups`），原本模板裡呼叫兩次。
- **審查**：沒有 Critical、Important。選單停用（儲存中）時點下去不會誤開詳情，Chromium 已實測。
- **驗證**：前端 565 項測試與建置通過。Chromium 在測試庫 `iini` 確認：
  - 舊 key 為開時，新版重整後是關閉；打開後重整維持打開。
  - 展開後子任務列的高度、↳、單號、標題、狀態、點數、人名位置與區塊底線，都和展開子任務一致；下拉箭頭平常隱藏、滑過出現；點狀態開選單不開詳情，點標題開詳情。
  - 篩 UX Preview 時，S31 出現 IINI-45（本人 0／4）、IINI-87（本人 0／1），展開依序是 IINI-46、47、48、610。
  - 負責人選單在「指派給我」之後依名字排；沒有頁面錯誤。
- **踩雷**：用「先清空再寫入」的腳本改檔時，Vite 剛好讀到空檔，把空模組快取住，Backlog 路由載入失敗、頁面空白。`touch` 該檔讓它重讀就好。


### S101 單清單父子列、上方分頁與到期日

2026-11-06 使用者確定保留原本尚未提交的子任務階層、排序、上方分頁及逾期判斷，再納入本輪單清單的 Backlog 風格呈現。

- `IssueListRows` 用緊湊 flex 列與表頭取代 n-data-table 樹狀表格；子任務共用 `SubtaskRow`、淡底與 ↳，可直接改狀態、點數、負責人。
- 子任務預設展開，逐張收合；「展開子任務」開關可全開／全收，切換會清除逐張操作，重進頁恢復預設開。
- 篩選父單不符合時，符合的子任務仍獨立呈現，不丟失結果；上層排序共用 Backlog 的完成沉底與優先度規則，子任務按單號排序。
- 上方分頁：分組 20／頁、不分組 50／頁，子任務跟著父單；篩選換頁重設，資料減少時頁碼夾回有效範圍。
- 「子任務負責人也算」沿用共用偏好及 `matchesAssigneeDeep`；負責人在前端過濾以保留靠子單符合的父單，「未指派」只看本單。
- 單清單父單、子任務已完成都不淡化；`SubtaskRow.dimDone` 預設 true 保留 Backlog、看板行為。
- 日期顯示 YYYY/MM/DD，無 icon，只有未完成且早於今天的日期標紅，滑鼠提示逾期天數；今天到期維持一般文字色。
- Review 修正：補回載入中提示、切換子負責人時重設分頁、已刪除模式的點數改唯讀、對齊父子救回欄位。
- 範圍排除：本輪嘗試的「顯示設定」popover、管理者選項搬移及 Backlog／看板選項重整已撤回；既有 ⋯ 入口保留。

- 驗證：570 項前端測試、型別檢查與 Vite production build 通過；Chromium 在 5173 以攔截測試資料確認預設展開、全域與逐張收合、已完成不淡化／不標紅、上方分頁、子負責人開關與孤立子任務、管理者救回入口，無頁面錯誤。未寫入真實資料。


### S102 賽車中死掉在賽道重生

2026-11-06 使用者回報：比賽中被炸死，會在城裡的人行道復活，比賽卻還在跑，要自己再開回賽道。

- 比賽中、還沒跑完（`race.finish === null`）時，`updateDeath` 復活後改走 `raceRespawn`：在最後過的檢查點（`lap.next − 1`；還沒開跑就是終點線）換一台車，車頭照檢查點方向、車速 0，圈數與檢查點進度不變。
- 車從車流挑沒燒黑的，優先跟死掉那台同款（`dieInCar` 記在 `race.variant`），沒有就隨便一台；開走的動作跟 F 上車共用 `takeCar`（主機補車、不是主機送 `take`），不算搶車通緝。
- 移過去那一步不算經過檢查點（`lapPrev = null`）。
- 驗證：瀏覽器模擬過了 2 個檢查點後被炸死，復活時開著同款的新車、在第 2 個檢查點上、仍在比賽中；舊版同一段腳本復活成走路。
- shortcut：重生點在檢查點正中間，若別人的車剛好停在那裡會疊在一起（之後碰撞會推開）；車流沒有可用的車時退回人行道復活。

### S103 賽車檢查點看得出來

2026-11-06 使用者回報：比賽中看不出有沒有通過檢查點（檢查點原本沒畫，只有單人計時的右上角有數字）。

- 3D：比賽開跑後、單人計時中，下一個要過的檢查點立一座黃色拱門（兩根柱、橫樑、一閃一閃的半透明門面；下一個是終點線換綠色），過了就移到下一個（`updateGateMark`，接在 `updateLapTimer` 後面）。拱門不擋車，放在 `scene`，不在 city 群組。`Gate` 多了 `y`（路面高，迴圈有架高段）。
- 比賽畫面（`CityRace.vue`）：計分板多一行「檢查點 n / 7」；過檢查點時畫面中間閃「✓ 檢查點 n / 7」，過終點線換一圈時閃「✓ 第 n 圈」。進度讀主持人廣播的名次列（`g`），參賽者會晚一包狀態。
- 驗證：瀏覽器跑單人比賽，開跑後拱門在檢查點 1；開過去後閃「✓ 檢查點 1 / 7」、計分板 1 / 7、拱門移到檢查點 2。
- shortcut：跑完最後一圈不閃（直接出成績表）；沒有音效。

### S104 比賽車種限制

2026-11-06 使用者回報：機車可以混進汽車賽道的比賽一起跑。

- `raceAt(track)` 多看車種：越野賽道（`moto`）要騎機車（`MOTO_VARIANT`）、汽車賽道要開汽車；報名名單的「已在賽道上」、主持人按開始、上起跑格都走它，車種不對就跟沒在賽道上一樣（照原本的提示退出，提示文字補上「汽車賽道開汽車、越野賽道騎機車」）。邀請與等待開始的提示改成「騎機車／開汽車到…」。
- S102 的重生原本找不到同款就隨便拿車流的一台：機車不在車流裡，越野比賽死掉會變成開汽車。改成只拿同款（車流優先，機車就拿路邊停著的），沒有就照舊在人行道復活。
- 驗證：瀏覽器在兩條賽道起跑格分別放汽車與機車，`raceAt` 只有車種對的兩種是 true；越野比賽中被炸死，重生仍是機車。

### S105 開車、騎車第一人稱

2026-11-06 使用者要求開車跟機車加入第一人稱。

- 開車、騎機車時按 `V` 切 `carFirstPerson`（預設追車鏡頭，跟走路的 `thirdPerson` 分開記；切過的狀態留到場景 dispose）。操作提示補「V 切換視角」。
- `driverView`：鏡頭在駕駛座頭的位置（`CAR_SEAT`：離路面 0.3、偏左 0.06，看得到引擎蓋；`MOTO_SEAT`：離路面 0.42），方向照車頭，滑鼠轉的 `yaw`／`pitch` 與停手後轉回車頭沿用追車鏡頭那套；側滑時看的方向同樣往行進方向偏。騎機車時藏起自己的騎士。
- 驗證：瀏覽器分別開汽車、騎機車按 V，截圖看得到引擎蓋／前方賽道，機車看不到自己的身體。
- 車內（同日使用者要求補）：`makeCockpit` 用方塊拼汽車的儀表板、方向盤、A 柱、擋風玻璃上緣、後照鏡，機車的龍頭、握把、碼表；跟著車擺，只有 `driverView` 時顯示。零件塞在車模型裡面會被車身蓋住，所以不做深度測試、照加入順序畫在最上面。位置照寬螢幕的垂直視角 45 度（`walkFov`）擺。
- 驗證：截圖看得到方向盤上半圈、儀表板、A 柱、後照鏡；機車看得到龍頭與碼表。
- shortcut：零件畫在最上面，車頭鑽進牆時牆不會蓋住方向盤；只有一組造型，不分車款。

### S106 同車共犯、機車後座

2026-11-06 使用者要求與回報。

- **同車共犯**（使用者要求：被通緝的人，跟他同一車的不管駕駛還是乘客都繼承星星）：
  - 開車、開飛的、當乘客時，狀態多送 `ws`（幾顆星，`parsePeer` 收成 `stars`，0～`MAX_STARS` 的整數，走路時不收）。
  - `crewStars`：當乘客是駕駛加同一台的其他乘客；自己開就是坐自己車的乘客（`ride === connId`）。直升機、小飛機也算。
  - `shareStars`（`wanted.ts`）：同車的人比自己多就跟著變多，但只在剛同車或對方又加星時跟；對方慢慢消星不跟，不然兩個人互相抄、永遠消不掉。下車再上車重新算。
- **機車後座**（使用者回報：騎士撞死，後座的人消失）：駕駛不開了（下車、死掉、斷線），乘客原本留在 `riding`，沒了車別人畫不出後座、自己也懸在原地。改成跟著下車站到旁邊；機車騎士死了（狀態 `die`），後座跟著摔死（使用者要求，擊殺通知「crash」）。
- 驗證：同一帳號開兩個分頁連線，A 開車、B 上車：A 犯罪 2 星，B 跟著 2 星；B 再加到 3 星，A 跟著 3 星。A 換騎機車、B 坐後座，A 被炸死，B 跟著死。
- shortcut：機車騎士不管怎麼死（被槍打死也是）後座都跟著死，分不出死因；騎士被甩下車但沒死時，後座只是下車。

### S107 列車玻璃車頂

2026-11-06 使用者要求：電車屋頂改成透明或玻璃。車頂從白色車身移到車窗那組半透明玻璃，從上面看得到車廂裡。

### S108 乘客往上瞄、第一人稱車內與機車傾斜

2026-11-06 使用者要求與回報。

- **乘客往上瞄**（使用者：乘客視角要能往上射到直升機）：乘客的鏡頭（`followHeli`）原本看著載具上方固定一點，滑鼠往上推只是鏡頭壓低，準心抬不起來。改成 pitch 負的時候看的點跟著往上抬（`LOOK_UP_MAX` 1.2），乘客的範圍 `RIDE_PITCH` 到 −0.75；當乘客時停手不轉回車後（瞄著天上，鏡頭不能自己往下掉）。實測準心仰角：平視 2.8 度、推一半 33 度、推到底 64 度，停手後維持。
- **第一人稱車內**（使用者：太簡陋）：汽車補方向盤後的儀表罩、時速轉速兩個錶、暗的中控螢幕；機車補前叉、大燈罩、儀表座與兩個錶、往後掠的龍頭、煞車拉桿、往外的後照鏡。錶是深色錶面、發亮外圈、紅色指針，指針照車速轉（`NEEDLE_KMH` 200 滿刻度，轉速每 1/4 換一檔掉回去）。
- **機車傾斜**（使用者：轉彎為什麼不會傾斜）：第一人稱沒用到騎士的 `lean`。改成車內零件跟 `placeSeated` 一樣繞前後軸傾，頭的位置用 `localToWorld` 算，鏡頭 `rotateZ(−lean)`。
- 驗證：兩個分頁，B 坐 A 的車量準心仰角；截圖看機車直走、按 A 轉彎（lean −0.6，畫面跟著傾）、汽車的錶與指針。
- shortcut：車內只有一組造型，不分車款；零件畫在最上面，車頭鑽進牆時牆不會蓋住它們。


### S109 工單與 Backlog 個人排序、互動式導覽

2026-11-09 使用者要求：工單表頭可排序、使用者可自由拖曳排列且不影響他人；Backlog 比照、沿用整列拖曳不增加符號；用互動式教學取代常駐說明，並保留恢復預設的入口。

- 兩頁表頭依升冪、降冪、自訂／預設循環；共用 `personalOrder.ts`，單號依數字、優先度依既有等級、負責人依名字、空值放最後。
- 兩頁皆拖整列、沒有額外拖曳符號；工單頁單擊仍開詳情，子任務跟著父工單。Backlog 同區塊只存個人順序、跨 Sprint 保留原排程 API 與權限；選取多張可成批移動。
- 個人順序依帳號、頁面存目前瀏覽器，不跨裝置同步；「⇅ 排序」可回到上次自訂排序、恢復預設、重看教學，沒有額外常駐說明列。
- `SortingTour.vue`：第一次有資料時顯示，依帳號／頁面記住完成或跳過；有聚焦遮罩、上／下一步、Escape、焦點循環。Backlog 特別說明跨 Sprint 會影響團隊。
- Review 修正：移除重複 CSS 與失效拖曳事件，避免選取拖回自身覆寫排序；修正深色導覽背景、資料重抓重啟導覽及點數表頭間距；整合共用排序與選取區塊移動函式。
- 驗證：前端完整測試、型別檢查、正式建置通過；Chromium 登入本機測試庫驗證兩頁拖整列、表頭、恢復預設、導覽完成與跳過後不重複顯示。個人拖曳沒有工單修改請求或瀏覽器執行錯誤。
- 詳細操作及儲存 key：`docs/designs/2026-11-03-issue-ui.md` 的 2026-11-09 段落；功能提交範圍 `c6cc2e1..390e160`。


### S110 工作指南、開票提示與完整新手導覽

2026-11-09 使用者要求並確認 Phase 1 方案後實作，所有文案以初次使用者也能看懂為原則。

- 右上角深淺模式按鈕旁的書本圖示進入工作指南，首頁可主動開始導覽。八篇內容可搜尋／分類，涵蓋入門、票種、開票、拆分、流程、排程、跨職能範例與 FAQ。
- 團隊目前做法：大型工作（Epic）用來區分專案。這是團隊用法；系統依然允許 Story／Task／Bug／Feature 不填父層。Feature 與 Story 的團隊分界未定，不自行新增限制。
- 知識集中在 `guide/articles.ts` 與 `guide/issueTypes.ts`；新增單的類型下僅放一句用途，描述編輯時才提供撰寫問題及範例。避免在不能輸入描述的地方教使用者填描述。
- 共用導覽支援跨頁、穩定 data-tour 目標、角色分流、手機底部卡片、鍵盤焦點、Escape、缺少目標退回文字卡、結束與重播。教學採本機練習資料，不修改真實工單／留言／排程。
- S109 排序教學改用共用元件、保留舊完成紀錄；排序與拖曳教學集中到工作指南的「新手教學」區，不再包排序選單，有變動才直接顯示恢復預設按鈕，完整指南由書本入口進入，同一時間只顯示一個導覽。
- 驗證：前端完整測試、型別檢查及正式建置；Chromium 管理員完整流程、練習、手機範圍及表單提示；成員／檢視者以前端回應模擬驗證分流，未變更帳號權限。缺少目標、Escape、焦點、完成／結束後重新載入均已檢查，導覽練習無業務寫入請求或執行錯誤。
- 詳細內容與維護方式：`docs/designs/2026-11-09-guide-center.md`、`web/src/guide/CLAUDE.md`。

- S110 補充：已上線使用者可見一次性指南提示（查看指南／知道了）與書本小圓點，按帳號存在目前瀏覽器。查看或關閉後不再提醒，不強制開始導覽。

- S110 收尾驗證：585 項測試、型別檢查、正式建置及 Chromium 實測通過。功能提交 `9d1dbea`，review 範圍 `7c9d609..9d1dbea`；rebase origin/main 無衝突。


### S111 八種工作面向的具體開票範例

使用者回報原範例不夠通俗，要求各面向分別提供例子，並補充 PM／QA。

- `workExamples.ts` 集中八個面向、各五種票種的 40 個案例，加上一個各面向共用的 Epic 專案範例；每例包含標題、要做的事與怎樣算完成，子任務另列父工單。
- `WorkExamples.vue` 供票種指南、案例文章、描述編輯提示及導覽練習共用。票種頁一次切換全部卡片的面向，案例文章可看同面向的不同票種寫法。
- PM 的上線範圍整理、QA 的測試情境可用 Task；真實功能缺陷才用 Bug。票種依工作目的選，不按職務固定配對；Feature 與 Story 的團隊分界仍未定案。
- 搜尋納入全部案例，搜尋上線範圍或訂單消失可找到動態顯示的內容。
- Review：內容共用，沒有新增業務寫入或改變票種規則；新增單仍只顯示用途，不在沒有描述欄位的地方放撰寫提示。
- 驗證：586 項前端測試、型別檢查與正式建置通過；Chromium 驗證 PM／QA 面向切換、六種票種案例、手機無水平溢出，沒有瀏覽器執行錯誤。


### S112 專案部署環境與已完成父工單追蹤

使用者要求大型工作各自管理部署環境，已完成工單可複選，並提供總覽與對照表。後續確認：以父工單為單位，子任務不用選；總覽可用下拉複選，矩陣只讀；矩陣列為工單、欄為環境；即使未選環境／未設定環境也保留表格。

- `deployments.go`／新 migration 提供獨立環境與工單多對多紀錄；名稱必填、網址選填；只允許已完成 Story／Task／Bug／Feature 選同專案環境，寫入需有編輯權限。
- 重新開啟保留紀錄但隱藏於完成追蹤；換專案清理舊勾選；有使用紀錄的環境不能刪除；環境部分修改保留省略的欄位。
- `DeploymentsView.vue` 總覽未選專案時分區，矩陣必選專案；欄位依單號／類型／標題／負責人排列，環境勾號只供查閱。支援多選篩選、不需部署、各專案獨立分頁及統計；兩種檢視共用 WorkTable。環境管理在 Drawer，新增／編輯用 NForm 小型 Modal；大型工作詳情共用環境元件，子任務沒有部署欄位。
- 工單、Backlog 與部署追蹤共用 `workTable.css` 表頭與緊湊列，沿用 PageHeading／FilterBar／ViewOptions 與既有主題變數。沒有採用管理頁的框線表格樣式。
- API 啟動會先執行 migration，本機已套用；正式發布先更新 API，再更新前端。更新部署勾選只記錄結果，不執行實際部署或 migration。
- 驗證：後端完整測試與 go vet、前端 588 項測試／型別檢查／正式建置通過。Chromium 實測父工單範圍、子任務無欄位、總覽複選、矩陣唯讀與方向、空環境保留表格、小視窗、手機無溢出，並比對工單與新頁表頭底色／字色／字級一致。測試資料已清理；另保留使用者要求的本機示範專案 IINI-638，不作為正式種子。
- 詳細規則：`docs/designs/2026-11-09-deployment-tracking.md`；API：`docs/api.md`；工作指南新增部署追蹤文章。

S112 收尾：功能與文件提交 `36cfffb`。Review 修正共用選單寬度的架構違規與分區頁碼邊界，統一四頁負責人選項。588 項前端測試、型別檢查／正式建置、完整後端測試與 go vet 通過；Chromium 確認指南、不需部署、矩陣統計、快捷篩選、分頁與手機版。遠端同步檢查無需 rebase。


### S113 新手完整流程與操作示範

由 E2E 檢視補上完整工作情境、找不到單與儲存排查、部署互動教學及常見搜尋詞；練習上／下一步沿用同一張單，不寫入業務資料。

- 九種操作示範共用設定與元件，含個人拖曳／跨 Sprint 移動；可手動切步驟、播放、暫停、重播，使用瀏覽器示意外框與實際共用元件。
- 首次播放先顯示游標再計時；Sprint 變更會移動區塊；最後回到可見結果（列表、描述閱讀狀態或父工單子任務清單）。
- 示範畫面照真實的工單、Backlog、部署追蹤、新增單與父工單頁排版；下拉點擊後才展開、文字逐字打出、換頁多停並淡入。
- 部署追蹤的 `?view=` 改成只暫時切換、不覆寫個人偏好（review 發現，使用者決定）。
- 詳見 `docs/designs/2026-11-09-guide-e2e-improvements.md`。

S113 收尾：功能提交 `c575667`，simplifier 與 review 修正另提交。Review 無 Critical；修正部署檢視偏好被導覽覆寫、視窗縮放後重新定位、鍵盤按到頭時焦點、移除不會觸發的 watcher，並補步驟資料測試（target／選單錨點、狀態名稱、打字欄位）。595 項前端測試、型別檢查與正式建置通過；Chromium 逐步截圖比對真實頁面（含深色）、量測自動播放停留時間與幽靈列起點、下拉點擊後才展開、部署 `?view=` 不寫入偏好。遠端同步檢查無需 rebase。

### S114 附件上傳與貼圖的操作示範

使用者 2026-11-09 提出：系統支援拖曳上傳、在描述或留言貼圖片，希望也用動畫示範。

- 新增指南文章 `attachments`（「把工作說清楚」分類），配一支第十種操作示範，沿用 S113 的瀏覽器示意框、「點了才有反應」規則。
- 示範照真實行為：拖檔到附件區出現虛線框與「放開即可上傳」；貼上時游標處先出現 `[上傳中 1：image.png…]`、儲存鍵變「上傳中…」不能按，傳完換成 `![image.png](…)`；儲存後描述顯示圖片，附件列表也多一筆。
- 貼上後輸入框一定會出現圖片標記（Markdown），示範照實呈現，用說明文字告訴使用者「這行代表圖片，不用改它」，避免實際操作時被嚇到（使用者同意）。

S114 收尾：功能提交 `d0f6481`，simplifier 與 review 修正 `c3a447e`。Review 無 Critical；修正為示範直接呼叫真實的 `uploadingHolder`（由 `useAttachmentInsert` 匯出）與 `attachmentMarkdown`、附件游標改指整個附件列（拿掉寫死座標的錨點）、文章補上取消編輯不會刪掉已上傳的附件、Mac 用 ⌘+V、Excel／Word 內容照文字貼上、非圖片變檔案連結、檢視者不能上傳，並補兩條步驟資料測試。597 項前端測試與正式建置通過；Chromium 逐步截圖確認拖曳虛線框、上傳中停用儲存、圖片標記、儲存後顯示圖片與附件列。拖曳卡片陰影沿用既有幽靈列的寫死顏色，未在本段改動。
