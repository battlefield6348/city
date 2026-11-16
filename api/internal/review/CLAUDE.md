# api/internal/review/

績效自評與評核的 API（S148 成員自評、S149 管理員評核）。設計、狀態規則、欄位見 `docs/designs/2026-11-16-performance-review.md`。

## 關鍵檔案

- `review.go`：`Register(g, db)` 掛在 `/api/reviews`，`server.go` 外層掛 `auth.Middleware` + `auth.RequireMemberSession`（檢視者、任何 API token 都 403，讀取也擋）
  - `GET /me`：自己的歷年列表（新到舊）；`GET /me/:year`：沒寫過回 404
  - `PUT /me/:year`：`{"self": {...}}` 新增或修改。新增只能今年、明年（`CurrentYear()` 用台灣時間），否則 400；已存在的不論哪一年，`draft`／`submitted` 都能改，`reviewing`／`done` 回 409
  - `POST /me/:year/submit`：`draft`／`submitted` → `submitted`（記 `submitted_at`），之後一樣能改
  - OEMI 評分只收 `O`、`E`、`M`、`I` 或空字串；每個文字欄位最多 `MaxText`（5000）字
- `review_test.go`（測試 DB `iini_test_review`）：權限（401、檢視者 403、可寫 API token 403）、年份範圍、送出後可改、評核中 409、往年未評核可改、OEMI 驗證、字數上限、回應不含主管欄位、只拿得到自己的

## 慣例與約束

- **成員的查詢只 `Select(selectCols)`**：主管欄位（`prep`、`rating`、`interview`、`goals`、`confirm`）連讀都不讀，避免哪天 view 漏擋就外洩；要給成員看的主管欄位（S149，面談完成後）另外明列
- 成員能不能改的判斷寫在 `INSERT … ON CONFLICT … DO UPDATE … WHERE status IN ('draft','submitted')` 同一句 SQL，沒回傳列就是鎖住（409）；不要拆成先查再寫，否則會跟管理員按「開始評核」互相蓋掉
- 成員 API 只有 `/me`，沒有用 id 查別人的路徑；別人的資料一律走管理員 API（S149）

## 與上層的關係

由 `internal/server` 掛在 `/api/reviews`；依賴 `internal/user`（`user.Current`）。資料表由 `migrations/202611161200_create_performance_reviews` 建。
