# 績效自評與評核（S148、S149）

進度登記在主設計文件 `2026-10-06-iini-city-design.md` 的進度表（S148、S149 兩列），規則照那張表下方的規則。本文件放設計、小任務與測試清單。

## 來源

- 使用者 2026-11-16 口述：最近要做績效考核，成員要有地方寫今年度自評；成員看得到自己歷年的自評、看不到別人的；檢視者不用績效；管理員有介面看大家的自評、評核大家的分數。
- 模板：「成員績效面談紀錄模板.docx」（成員填第 1 部分）、「績效面談紀錄模板.docx」（完整 1～5 部分）。內容整理在下方「欄位」。
- OEMI 評分（使用者截圖）：O 傑出／E 超出期望／M 符合期望／I 需改進；M 是正面評價。五個項目（工作成果與目標達成、專業能力、溝通與團隊合作、主動性與問題解決、整體評分）各有自評、主管評分、依據（具體事例）。「成員先填自評，主管面談前填主管評分，面談時一起對照落差。每個評分都要寫依據。」

## 決策（使用者 2026-11-16）

1. 評分用 OEMI，見上。
2. 主管事前準備（第 2 部分）只有管理員看得到；目標（第 4 部分）、面談後確認（第 5 部分）在面談完成後給成員看；主管評分也在面談完成後給成員看。
3. 送出後，在主管開始評核前都還能改。
4. 管理員也要寫自評；管理員之間可以互評（不能評自己）。
5. 年度預設今年，只能新增今年和明年，不能新增往年（A）。
6. 已存在的某年度自評，只要主管還沒開始評核就能改，不管現在是哪一年（B：面談常在隔年初）。
7. 成員還沒送出的草稿，管理員只看得到「草稿」狀態，內容與評分都不給看（S149 審查後決定）。
8. 開始評核之後只有按「開始評核」的那位主管能填寫、退回、完成、重開，其他管理員只能看；退回後任何管理員（本人除外）都能重新開始，主管改成重新開始的那位（S149 審查後決定）。
9. 成員按「確認內容無誤」時，自動勾上第 5 部分「成員回覆確認內容無誤」；重開時一起取消（S149 審查後決定）。
10. S150 改成考核表（使用者 2026-11-16 看過畫面後要求，參考 Excel 考核表）：工作績效一項一列、每列後面 OEMI 自評，按「＋ 新增項目」加列；核心職能（專業能力、溝通與團隊合作、主動性與問題解決）固定三列，加整體評分；主管每列填主管評核與「主管意見」（取代原本每項的依據）；困難、做得好、可以更好、發展方向改成不評分的條列（每點一行、按 ＋ 加一點）。原本的「工作成果與目標達成」一項由工作績效各列取代。
11. 退回時清掉逐列的主管評核與意見（退回後成員可能增刪、調換工作績效，逐列評核照順序對應會對錯列）；核心職能、整體與第 2～5 部分保留。S148 舊格式資料不轉換（使用者 2026-11-16：還沒有人填）（S150 審查後決定）。
12. S151 附件（使用者 2026-11-16）：「一、工作績效」與「三、困難、自評與發展方向」各一個附件區（不是逐列），可上傳圖片或檔案；權限照自評規則：本人與評核的管理員看得到（管理員看不到自己的、草稿送出前看不到），`draft`／`submitted` 時成員能上傳、刪除，主管開始評核後鎖住。我的績效的「等級定義」預設展開。
13. S152 績效評核 token（使用者 2026-11-16，推翻 S148「績效不給 AI」）：管理員建 token 時可勾「績效評核」，只有管理員能勾；這種 token 只能用在 `/api/reviews/admin`（其他 API 一律 403，外流時影響範圍小），一般 token 照舊不能碰績效。能讀整份評核與附件（跟網頁上管理員看到的一樣）；能寫的只有文字：主管事前準備、面談紀錄、下一階段目標、主管意見，**評分等級一律人工在網頁打**；開始評核、退回、完成、重開也只能在網頁。寫入條件跟網頁一樣：評核中、token 的主人是開始評核的那位主管。
14. S160 整體評分獨立、成員看得到整體評價與自己的問題（使用者 2026-11-19，部分推翻決策 2 與假設「第 3 部分只有管理員」）：整體評分從核心職能表拉出來獨立一區（自評、主管評分、主管意見、整體評價），一眼看得出是這次面談的整體評分；面談完成後成員看得到整體評價（`prep.overall`）與面談中自己提出的問題或意見（`interview.questions`），方便後續追蹤。主管準備、面談紀錄的其他欄位仍只有管理員看得到。**線上已完成的面談也直接開放**（使用者選擇，不搬資料、不改 schema，只多讀這兩個鍵）。

## 假設（使用者 2026-11-16 批准）

- 「主管評核前」＝管理員按「開始評核」之前。之後要讓成員再改，由管理員按「退回」。
- 第 3 部分（面談紀錄）跟第 2 部分一樣只有管理員看得到。
- 依據分成員一欄、主管一欄；主管的依據跟主管評分一起在面談完成後給成員看。
- 基本資訊：姓名用帳號名稱；職稱／團隊由成員填；評核期間預設該年度（成員可改）；面談日期由管理員填；主管＝按「開始評核」的管理員。
- 全部只能網頁登入使用，API token 一律 403（寫進 `docs/api.md`）。
- 不在根目錄 CLAUDE.md 加「進度以…為準」：主表同時有十幾段 IN_PROGRESS，加了會讓別人的 session 照表停下；改在「目前開發」加一行。

## 狀態

| status | 誰造成 | 成員能改自評 | 成員看得到主管的內容 |
|---|---|---|---|
| `draft` | 成員第一次存 | 能 | 否 |
| `submitted` | 成員按「送出」 | 能 | 否 |
| `reviewing` | 管理員按「開始評核」（只有 `submitted` 能開始） | 否 | 否 |
| `done` | 管理員按「完成面談」 | 否 | 目標、確認、主管評分與依據、整體評價、成員提出的問題或意見（S160） |

管理員可以「退回」（`reviewing` → `submitted`）、「重開」（`done` → `reviewing`，成員確認紀錄清掉）。成員在 `done` 時可以按「確認內容無誤」（記時間）。

## 欄位

- 自評 `self`：職稱／團隊、評核期間、最有成就感的事、困難與需要的支援、做得好的地方、可以更好的地方、接下來想發展的方向、五項 OEMI 自評與依據
- 主管準備 `prep`（只有管理員）：具體回饋（類型 做得好／需要改進、事例、影響，多列）、整體評價（S160 起面談完成後成員看得到）、核心訊息、不好談的回饋第一句
- 主管評分 `rating`：五項 OEMI 主管評分與依據（面談完成後成員看得到）
- 面談紀錄 `interview`（只有管理員）：面談日期、六個階段的筆記、成員提出的問題或意見（S160 起面談完成後成員看得到）
- 目標 `goals`（面談完成後成員看得到）：目標、怎麼算達成、期限、需要的支援（多列）、下次追蹤時間
- 確認 `confirm`（面談完成後成員看得到）：三個勾選項；成員確認時間（成員按）、主管確認時間（完成面談時記）

## 段落與小任務

### S148 成員績效自評

- **S148-1** 新增 `performance_reviews` 表與成員 API
  - 檔案：`api/migrations/202611161200_create_performance_reviews.go`、`api/migrations/migrations.go`、`api/internal/review/`（`review.go`、`review_test.go`、`CLAUDE.md`）、`api/internal/server/server.go`、`api/internal/auth/`（匯出只限網頁登入的 middleware）
  - API：`GET /api/reviews/me`（自己的歷年列表）、`GET /api/reviews/me/:year`、`PUT /api/reviews/me/:year`（新增或修改自評）、`POST /api/reviews/me/:year/submit`
  - 驗證：先寫 `review_test.go`（測試清單 S148），`cd api && go test ./internal/review/...`；全套 `gofmt -l . && go vet ./... && go test ./...`；curl 打真實 API
  - commit：`feat: 新增績效自評資料表與成員 API（S148-1）`
- **S148-2** 新增「我的績效」頁
  - 檔案：`web/src/api/reviews.ts`、`web/src/reviews/`（`review.ts` 純函式、`review.test.ts`、OEMI 共用元件、`CLAUDE.md`）、`web/src/views/ReviewView.vue`、`web/src/router/index.ts`、`web/src/App.vue`（導覽列，檢視者看不到）
  - 驗證：`cd web && npm test && npm run build`；playwright 登入成員，填寫、存、送出、切年度看唯讀，截圖到 `.screenshots/`；檢視者看不到入口、直接開網址被導回首頁
  - commit：`feat: 新增我的績效自評頁（S148-2）`

### S149 管理員績效評核

- **S149-1** 新增管理員評核 API 與成員確認
  - 檔案：`api/internal/review/`（`admin.go`、測試、`CLAUDE.md`）、`api/internal/server/server.go`、`docs/api.md`
  - API：`GET /api/reviews/admin?year=`（成員列表與狀態，不含檢視者、已刪除、自己）、`GET /api/reviews/admin/:userId/:year`、`PUT …/manager`（存 prep、rating、interview、goals、confirm）、`POST …/start`、`…/return`、`…/complete`、`…/reopen`；成員 `POST /api/reviews/me/:year/confirm`
  - 驗證：先寫測試（測試清單 S149），`go test ./internal/review/...`；curl 打真實 API
  - commit：`feat: 新增管理員績效評核 API（S149-1）`
- **S149-2** 新增「績效評核」頁與成員看面談結果
  - 檔案：`web/src/views/ReviewAdminView.vue`、`web/src/api/reviews.ts`、`web/src/reviews/`、`web/src/views/ReviewView.vue`、`web/src/router/index.ts`、`web/src/App.vue`
  - 驗證：`npm test && npm run build`；playwright 兩位管理員互評、成員送出 → 管理員開始評核 → 成員不能改 → 完成面談 → 成員看到結果、按確認，截圖
  - commit：`feat: 新增績效評核頁，成員面談後看得到結果（S149-2）`

### S150 考核表改版

- **S150-1** 自評改成考核表：工作績效條列與逐列自評、核心職能固定三列、整體評分；主管逐列評核與主管意見；四個不評分的條列
  - 檔案：`api/internal/review/review.go`（`Self.Items`、`WorkItem`、`Ratings.Items`、條列改 `[]string`、最多 20 項）與測試；`web/src/api/reviews.ts`；`web/src/reviews/`（`ScoreSheet.vue` 取代 `RatingTable.vue`、`BulletList.vue`、`SelfBasics.vue`／`SelfNotes.vue` 取代 `SelfForm.vue`、`review.ts` 的 `CORE_ITEMS`／`NOTE_LISTS`／`withoutBlankSelf`／舊格式相容）；兩個頁面；`architecture.test.ts`
  - 驗證：`go test ./internal/review/`、`npm test && npm run build`、playwright 成員新增兩列與條列、送出後重新整理內容還在、空白列不存；管理員逐列評核與主管意見；面談完成後成員看得到
  - commit：`feat: 績效自評改成考核表，工作績效條列、逐列自評與主管意見（S150-1）`

### S151 績效附件與等級定義展開

- **S151-1** 績效附件與等級定義預設展開
  - 檔案：`api/migrations/202611171200_create_performance_review_attachments.go`、`api/migrations/migrations.go`、`api/internal/attachment/attachment.go`（匯出上傳、下載共用的部分）、`api/internal/review/`（`attachments.go`、測試、`CLAUDE.md`）、`api/internal/server/server.go`；`web/src/api/reviews.ts`、`web/src/issues/attachments.ts`（下載、開 PDF 改吃路徑）、`web/src/reviews/ReviewAttachments.vue`、`SelfNotes.vue`、兩個頁面；`docs/api.md`
  - API：成員 `GET/POST /api/reviews/me/:year/attachments`（POST multipart `file`＋`section`＝`work`／`notes`）、`GET/DELETE /api/reviews/me/:year/attachments/:id`；管理員 `GET /api/reviews/admin/:userId/:year/attachments`、`GET …/attachments/:id`
  - 驗證：先寫測試（別人拿不到、管理員看不到自己與草稿、評核中鎖住、section 只收兩種），`go test ./internal/review/`；`npm test && npm run build`；playwright 成員上傳圖片與 PDF、重新整理還在、刪除；管理員看得到、不能刪
  - commit：`feat: 績效自評可上傳附件，等級定義預設展開（S151-1）`

### S152 績效評核 API token

- **S152-1** 績效評核 token 與文字欄位 API
  - 檔案：`api/migrations/202611171300_add_api_token_reviews.go`、`api/internal/auth/`（`apitoken.go` 的 `reviews` 欄位與建立規則、`auth.go` 的 `RequireReviewAdmin`／`SessionOnly`、`RequireWriter` 擋績效 token、測試、`CLAUDE.md`）、`api/internal/review/`（`admin.go` 新增 `PATCH …/notes`，`PUT …/manager` 與狀態轉換改成只限網頁、測試、`CLAUDE.md`）、`api/internal/server/server.go`；`web/src/views/TokensView.vue`、`web/src/api/types.ts`；`docs/api.md`
  - API：`PATCH /api/reviews/admin/:userId/:year/notes`，body 可帶 `prep`、`interview`、`goals`（整個物件換掉）、`comments`（主管意見：`items` 照工作績效順序、`skill`／`teamwork`／`initiative`／`overall`），沒帶的不動；等級保留原值
  - 驗證：先寫測試（一般 token 403、成員不能建績效 token、績效 token 打其他 API 403、唯讀績效 token 不能寫、只能寫文字不能改等級、不是主管 403、狀態不對 409、不能用 token 開始評核或改等級），`go test ./internal/auth/ ./internal/review/`；curl 用 token 讀與寫；playwright 管理員建績效 token、成員看不到勾選
  - commit：`feat: 新增績效評核 API token，AI 可填評核文字欄位（S152-1）`

### S160 整體評分獨立、成員看得到整體評價與自己的問題

- **S160-1** 整體評分獨立一區與成員可見範圍
  - 檔案：`api/internal/review/review.go`（`memberCols` 只多讀 `prep->>'overall'`、`interview->>'questions'`，`toMember` 在 `done` 才給 `overall_comment`／`member_questions`）、`admin_test.go`；`web/src/reviews/OverallScore.vue`（新）、`ScoreSheet.vue`（核心職能拿掉整體評分列）、`web/src/api/reviews.ts`、`web/src/architecture.test.ts`、兩個頁面；`docs/api.md`、`web/src/guide/articles.ts`
  - 資料安全：沒有 migration、不改既有資料；整體評分仍存在 `self.ratings.overall`／`rating.overall`，整體評價仍存在 `prep.overall`，只是換位置顯示；`COALESCE` 處理 `prep`／`interview` 沒有該鍵的舊列
  - 驗證：`go test ./internal/review/`（完成後成員看得到這兩欄、其他 prep／interview 欄位看不到）；`npm test && npm run build`；curl 跑完整流程（完成前看不到、完成後只多這兩欄）；playwright 成員完成畫面、管理員抽屜、重開後在畫面改整體評分與整體評價存回後端（其他 prep 欄位保留）
  - 新手指南：更新「我的績效」與「管理員怎麼進行績效評核？」兩篇的可見範圍說明（`articles.ts`）；互動示範、導覽沒有畫到整體評分，不用改
  - commit：`feat: 績效整體評分獨立一區，面談完成後成員看得到整體評價與自己提出的問題或意見（S160）`

### 測試清單（使用者 2026-11-16 批准）

S148 `api/internal/review/review_test.go`（測試 DB `iini_test_review`）：
- 沒登入 401、檢視者 403、API token 403
- 能新增今年、明年；去年、後年 400
- 送出後仍可改；`reviewing` 之後改回 409；已存在的往年自評在主管開始評核前可以改
- OEMI 只收 O/E/M/I 或空白
- 成員的回應永遠不含主管欄位

S149：
- 一般成員打管理員 API 403；管理員評自己 403
- 列表不含檢視者、已刪除、自己
- 沒送出不能開始評核；退回後成員可以再改
- 完成面談前成員看不到主管任何內容；完成後看得到目標、確認、主管評分與依據，看不到第 2、3 部分
- 只有 `done` 能確認；兩位管理員可以互評

前端 `web/src/reviews/review.test.ts`：可新增的年份、能不能編輯的判斷。
