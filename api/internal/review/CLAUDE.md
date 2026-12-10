# api/internal/review/

績效自評與評核的 API（S148 成員自評、S149 管理員評核）。設計、狀態規則、欄位見 `docs/designs/2026-11-16-performance-review.md`。

## 關鍵檔案

- `review.go`：`Register(g, db, dir)` 掛在 `/api/reviews`，`server.go` 外層掛 `auth.Middleware` + `auth.RequireMemberSession`（檢視者、任何 API token 都 403，讀取也擋）
  - `GET /me`：自己的歷年列表（新到舊）；`GET /me/:year`：沒寫過回 404
  - `PUT /me/:year`：`{"self": {...}}` 新增或修改。新增只能今年、明年（`CurrentYear()` 用台灣時間），否則 400；已存在的不論哪一年，`draft`／`submitted` 都能改，`reviewing`／`done` 回 409
  - `POST /me/:year/submit`：`draft`／`submitted` → `submitted`（記 `submitted_at`），之後一樣能改
  - `POST /me/:year/confirm`（S149）：模板第 5 部分「成員回覆確認內容無誤」，只有 `done` 能按（否則 409），記 `member_confirmed_at`，同時把 `confirm.replied` 勾上（使用者 2026-11-16 決定）
  - 成員的回應：`prep`（主管準備）、`interview`（面談紀錄）不給；`rating`、`goals`、`confirm`、`completed_at`、`member_confirmed_at`、`reviewer_name` 只在 `done` 時給（`toMember`，使用者 2026-11-16 決定）。S161（使用者 2026-11-19）：`done` 時另給 `overall_comment`（`prep.overall` 整體評價）與 `member_questions`（`interview.questions` 成員提出的問題或意見），空字串省略；已完成的舊資料也直接開放
  - 自評格式（S150 考核表）：`items`（`WorkItem` 工作績效：`content` 考核內容＋`grade` 自評＋`images` 附圖編號）、`ratings`（核心職能 `skill`／`teamwork`／`initiative`＋`overall`）、`difficulties`／`did_well`／`could_improve`／`direction` 是 `[]string` 條列；工作績效與每個條列最多 20 項（`maxRows`）。S148 舊資料是字串，後端只把 `self` 當 RawMessage 原樣回傳、不解析，相容交給前端 `normalizeSelf`
  - OEMI 評分只收 `O`、`E`、`M`、`I` 或空字串；每個文字欄位最多 `MaxText`（5000）字
- `admin.go`（S149）：`RegisterAdmin(g, db, dir)` 掛在 `/api/reviews/admin`，`server.go` 外層掛 `auth.Middleware` + `auth.RequireAdmin`（API token 一律 403）
  - `GET ""?year=`：某年度（預設今年）大家的狀態 `{year, items}`；列成員與管理員，不含檢視者、已移除、自己，停用的只在那一年有寫過才列；`status` 是 null＝還沒寫；`self_overall`／`manager_overall` 是整體評分（草稿的 `self_overall` 一律空字串）
  - `/:userId/:year` 群組先過 `target`：**不能評自己**（403，連讀都不行，管理員之間互評）；`GET` 整份（含 prep、interview、`reviewer_id`；**草稿回 403**，送出前只給看狀態，使用者 2026-11-16 決定）、`PUT /manager` 存 `prep`／`rating`／`interview`／`goals`／`confirm`（只有 `reviewing` 而且是開始評核的那位主管能存）
  - 狀態轉換 `transition`（同一句 SQL 判斷原狀態；`saveManager` 和它共用 `respondUpdated`：沒改到列時這份還在就 409、不在就 404）：`start` submitted→reviewing（記 `reviewer_id`、`review_started_at`）、`return` reviewing→submitted（`rating = rating - 'items'`：清掉逐列主管評核，S150 使用者決定，退回後成員可能改了列的順序）、`complete` reviewing→done（記 `completed_at`）、`reopen` done→reviewing（清 `completed_at`、`member_confirmed_at`，`confirm.replied` 取消勾選）。**`start` 之外的轉換與存檔只有 `reviewer_id` 本人能做**（SQL 加 `reviewer_id = @me`；`respondUpdated` 的 `ownerState`：狀態對但人不對回 403、狀態不對回 409），其他管理員只能看；退回後任何管理員都能重新 `start`、主管改成重新開始的那位（使用者 2026-11-16 決定）
  - 主管評分 `rating` 也是 `Ratings`：`items` 照成員工作績效的順序一一對應（評核中成員改不了；退回時清掉，重新評核要重填），`evidence` 在這裡是「主管意見」
  - 欄位型別 `Prep`（回饋最多 20 筆，`kind` 只能 `good`／`improve`）、`Interview`、`Goals`（最多 20 筆）、`Confirm`（三個勾選）；文字一樣每欄最多 5000 字
- S152 績效評核 token（使用者 2026-11-16，推翻 S148「績效不給 AI」）：`server.go` 的 `/reviews/admin` 改掛 `auth.RequireReviewAdmin`（網頁管理員或管理員建的績效評核 token）。token 能 GET 列表、整份、附件；**改等級的 `PUT /manager` 與 `start`／`return`／`complete`／`reopen` 掛 `auth.SessionOnly`**（評分人工打）
  - `PATCH /:userId/:year/notes`（`saveNotes`）：網頁與 token 都能用，只改文字：`prep`、`interview`、`goals` 帶了就整塊換、`comments`（`Comments`，各鍵是指標，帶了才改）只寫 `Rating.Evidence`、等級保留（`mergeComments`）；`comments.items` 照成員有內容或等級的工作績效順序，不能比它多（trim 後算，跟前端 `filledItems` 一致）。條件同 `saveManager`（`reviewing` 而且 `reviewer_id` 是自己，403／409），在交易裡 `SELECT … FOR UPDATE` 判斷；交易內已回應錯誤時回 `errNotesRejected` 讓交易回滾
  - `notes_test.go`：成員不能建績效 token、一般 token 403、績效 token 打其他 API 403、草稿與自己的 403、token 不能開始評核或 `PUT /manager`、評核前 409、唯讀與非主管 403、只改文字等級保留、沒帶的不動、完成後 409、主人降成成員後失效；`TestReviewsTokenOnlyReviewAdmin` 遍歷 `e.R.Routes()`，績效 token 打 `/api/reviews/admin` 以外每條要登入的路由都要 403
- `attachments.go`（S151）：績效附件，`files{db, dir}`（`dir` 是 `ATTACHMENTS_DIR`，跟工單附件同目錄；`Register`／`RegisterAdmin` 的第三個參數）。表 `performance_review_attachments`（`review_id` 刪自評時 cascade、`section` 為 `work`／`notes`／`item`，其中 `item` 是工作績效各列附圖、限可預覽圖片，存自評時 `cleanOrphanItems` 會清掉已不在 `items[*].images` 的 `item` 附件）
  - 成員 `GET/POST /me/:year/attachments`、`GET/DELETE /me/:year/attachments/:id`：只查自己那份的 `review_id`；沒自評 404（前端第一次上傳前先存草稿）；每區最多 `maxFiles`（20）個
  - 管理員 `GET /:userId/:year/attachments`、`…/:id`：過 `target`（不能看自己），草稿 403；不能上傳、刪除（使用者 2026-11-16：權限照自評）
  - 上傳、下載標頭共用 `attachment.ReadUpload`／`Store`／`Serve`／`IsPreviewable`／`ValidKey`；附件 JSON 沒有 `url`，前端照 API 前綴自己組下載路徑
- `attachments_test.go`：沒自評 404、section 驗證、別人拿不到（列表、下載、刪除都 404）、管理員草稿 403／看自己 403／送出後看得到、評核中上傳刪除 409、退回後能刪
- `admin_test.go`：只給管理員（成員 403、管理員 token 403、沒登入 401）、不能評自己、列表不含檢視者／已刪除／自己、狀態流程（沒送出不能開始、退回後成員可改、評核中才能存主管欄位、完成後不能存、重開清確認）、成員在完成前看不到主管內容、完成後看得到評分／目標／確認與整體評價、成員提出的問題（S161），但看不到 prep／interview 的其他欄位、只有 done 能確認（確認時 replied 自動勾上、主管其他勾選保留，重開時取消）、兩位管理員互評、草稿 403 且列表不給評分、`TestOnlyReviewerEdits`（非主管只能看：存檔／退回／完成／重開 403，狀態不對仍 409；退回後別人能重新開始）
- `review_test.go`（測試 DB `iini_test_review`）：權限（401、檢視者 403、可寫 API token 403）、年份範圍、送出後可改、評核中 409、往年未評核可改、OEMI 驗證、字數上限、回應不含主管欄位、只拿得到自己的

## 慣例與約束

- **成員的查詢走 `memberQuery`（`memberCols`）**：`prep`、`interview` 只用 `->>` 讀 `overall`、`questions` 兩個鍵（S161，`COALESCE` 成空字串），其他鍵連讀都不讀，避免哪天 view 漏擋就外洩；要再開放別的鍵也照這樣逐鍵加，不要整塊讀；`rating`、`goals`、`confirm` 有讀，由 `toMember` 看是不是 `done` 決定給不給。存自評的 `RETURNING` 用 `returningCols`（能存的一定還沒評核）
- 成員能不能改的判斷寫在 `INSERT … ON CONFLICT … DO UPDATE … WHERE status IN ('draft','submitted')` 同一句 SQL，沒回傳列就是鎖住（409）；不要拆成先查再寫，否則會跟管理員按「開始評核」互相蓋掉
- 附件同理：上傳是 `INSERT … SELECT … FROM performance_reviews WHERE status IN ('draft','submitted')`、刪除是 `DELETE … USING performance_reviews … status IN (…)`，同一句 SQL 判斷鎖住；上傳時檔案先寫進硬碟，沒寫進 DB（409 或出錯）就刪檔
- 成員 API 只有 `/me`，沒有用 id 查別人的路徑；別人的資料一律走管理員 API（`admin.go`）
- 新增 `/reviews/admin` 底下會改等級或狀態的路由要掛 `auth.SessionOnly`，不然績效評核 token 也打得到（S152）

## 與上層的關係

由 `internal/server` 掛在 `/api/reviews`；依賴 `internal/user`（`user.Current`）。資料表由 `migrations/202611161200_create_performance_reviews`、`202611171200_create_performance_review_attachments`（S151）建；附件存檔與下載依賴 `internal/attachment`。

- S246：管理員評核清單（`admin.go` 的 list）列 `admin`、`member`、`newcomer`（新人權限同成員、能寫自評），檢視者不列。
