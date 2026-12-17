# api/internal/auth/

登入 session、個人 API token、驗證 middleware、本人帳號 API。

## 關鍵檔案

- `auth.go`
  - `Register(api, db)`：`POST /auth/login`（公開）；`POST /auth/logout`、`GET /me`、`PUT /me/password`、`PUT /me/avatar`、`PUT /me/color`、`GET/POST /tokens`、`DELETE /tokens/:id`（需登入；除了 `/me` 都掛 `sessionOnly`，用 API token 打回 403）
  - `Middleware(db)`：讀 `Authorization: Bearer <token>`；`iini_` 開頭走 `authenticateAPIToken`（context 放 `apiTokenKey`），其他查 `sessions`（未過期，context 放 `sessionKey`）→ 查 `users`（必須 active），把登入者用 `user.SetCurrent` 放進 context；任一不符回 401。**績效評核 token（S152）在這裡統一擋**：`c.FullPath()` 不是 `reviewAdminPath`（`/api/reviews/admin`）開頭就 403——含 `GET /me` 這種沒掛 `RequireWriter` 的路由，新路由也不會漏（`review/notes_test.go` 的 `TestReviewsTokenOnlyReviewAdmin` 遍歷全部路由檢查）
  - `Authenticate(db, token)`：不走 HTTP 標頭時驗證 token（WebSocket 第一則訊息用），規則跟 `Middleware` 同一個 `authenticate`；token 無效回 `ErrInvalidToken`，資料庫出錯回其他錯誤（Middleware 對後者回 500，不當成 401）
  - `RequireAdmin`：非 admin 回 403，用 API token 一律 403「管理動作只能在網頁操作」；必須掛在 `Middleware` 之後
  - `RequireReviewAdmin`（S152）：`/api/reviews/admin` 用。網頁登入走 `RequireAdmin`；API token 只有「績效評核 token」（`Reviews` 而且 `ownerAdmin`）能過，唯讀的只能 GET／HEAD，其他 token 403
  - `SessionOnly`（S152）：匯出的 `sessionOnly`，績效評核裡只能在網頁做的動作（`PUT …/manager` 改等級、狀態轉換）掛它
  - `RequireMemberSession`（S148 績效）：檢視者、任何 API token（含可寫）都回 403，讀取也擋；必須掛在 `Middleware` 之後
  - `RequireWriter`：檢視者（`viewer`）或唯讀 API token 送 GET、HEAD 以外的請求回 403，必須掛在 `Middleware` 之後；登出、`PUT /me/password`、`/tokens` 掛在 `Register` 自己的群組，不受影響（檢視者也能建唯讀 token）
  - `RevokeSessions(tx, userID)`：刪掉該帳號所有 session 與 API token（token 一起撤銷是使用者決定），交給 `user.Register` 在重設密碼、停用帳號時用
  - `changeAvatar`（`PUT /me/avatar`，S24）：`{"avatar": "female-b"}` 選本人的城市角色，`null` 清回預設；不在 `user.Avatars` 的名稱、非字串、**沒送 `avatar` 欄位**（`{}`、欄位名打錯）都回 400「沒有這個角色」（用 `json.RawMessage` 分出「沒送」與「送 null」，不然打錯欄位名會靜默清掉）；跟改密碼一樣 `sessionOnly`（API token 回 403）、不掛 `RequireWriter`（個人設定，檢視者也能選）；存完從 DB 重讀本人再回（`updated_at` 才是新的）
  - `changeColor`（`PUT /me/color`，S35）：`{"color": "#12ab34"}` 選本人的顏色（城市裡指派給他的單屋頂用），`user.NormalizeColor` 收大小寫、存成小寫，`null` 清回預設（前端依 id 分配）；格式不對、非字串、沒送欄位都回 400「顏色要是 #rrggbb」（同 `changeAvatar` 用 `json.RawMessage`）；`sessionOnly`、不掛 `RequireWriter`（個人設定）；realtime 把這個路徑當成 `users` 的變更（別人的屋頂要跟著變）
- `apitoken.go`：個人 API token（給成員的 AI 或服務用，對外說明在 `docs/api.md`）
  - 原文 `iini_` + 64 字元 hex，DB（`api_tokens`）只存 SHA-256 與開頭 11 字元（`prefix`，清單上給人認）；原文只在 `POST /tokens` 回一次
  - `authenticateAPIToken`：未過期（`expires_at` NULL＝不過期）+ 帳號 active；**管理員的 token 在這裡被降成 member**，所以 `RequireAdmin` 與 handler 裡各種 admin 判斷（刪別人留言、附件、`deleted=only`）都會擋（使用者決定：這些都算管理動作，只能在網頁做）；副作用是用 token 打 `/me` 看到的角色是 member；`last_used_at` 一分鐘內只寫一次，寫失敗只記 log、不擋請求；`currentAPIToken(c)` 取這次請求的 token（session 時是 nil）
  - `createToken`：`name`（1～100 字）、`read_only`（必填）、`reviews`（S152 績效評核 token，選填，只有管理員能送 true，否則 400）、`expires_in_days`（30 / 90 / 365，null＝不過期）；檢視者送 `read_only: false` 回 400
  - `APIToken.ownerAdmin`（未匯出，gorm 不碰）：`authenticateAPIToken` 把管理員降成成員前記下；績效評核 token 的主人不再是管理員時 `RequireReviewAdmin` 就擋（`api_tokens.reviews` 由 `202611171300_add_api_token_reviews` 加）
  - `revokeToken`：只能刪自己的，別人的、id 不是數字都回 404
  - WebSocket（`Authenticate`）只認登入 session，不認 API token
- `auth_test.go`：打真實路由（`server.NewRouter`，附件目錄用 `t.TempDir()`）+ 測試 DB `iini_test_auth`
- `viewer_test.go`（測試 DB `iini_test_auth_viewer`）：檢視者讀取 200；遍歷 `e.R.Routes()` 的每條非 GET 路由都要 403（白名單只有登入、登出、`PUT /me/password`、`PUT /me/avatar`、`PUT /me/color`、`POST /tokens`、`DELETE /tokens/:id`；檢視者選顏色也測），新加的寫入 API 沒擋到檢視者會在這裡失敗
- `apitoken_test.go`（測試 DB `iini_test_auth_apitoken`）：可讀寫／唯讀 token 的讀寫、清單不含原文與雜湊、token 不能管理 token／改密碼／登出、撤銷與過期後 401、輸入驗證、檢視者只能建唯讀、管理員 token 不能做管理動作（含刪別人留言、建立 Sprint、`/me` 顯示 member）、重設密碼與停用撤銷 token
- `export_test.go`：把 `checkPassword` 開放給外部測試替換（計算 bcrypt 呼叫次數）

## 慣例與約束

- session token 是 32 bytes 隨機數的 hex（64 字元，不會以 `iini_` 開頭），DB 只存 SHA-256；有效期 `SessionTTL` = 7 天，不滑動延長
- 登入一律先跑一次 bcrypt 再判斷：帳號不存在或沒設密碼（Jira 匯入的停用帳號）就比對 `dummyHash`，最後才看 `active`；任何失敗都回 401「帳號或密碼錯誤」，回應時間不洩漏帳號狀態
- 停用帳號時刪掉該帳號全部 session（使用者 2026-10-06 決定：重新啟用後舊登入不會恢復，要重新登入）；middleware 也每次檢查 `active`
- 本人改密碼：舊密碼要對，新密碼過 `user.ValidatePassword`，成功後刪掉其他 session、保留目前這個；API token **不**撤銷（使用者決定，懷疑外洩時到「API Token」頁撤銷）
- 錯誤回應格式 `{"error": "<中文訊息>"}`

## 與上層的關係

由 `internal/server` 掛在 `/api` 下；依賴 `internal/user` 的模型與密碼函式（反向不依賴，避免循環 import）。

- S195：`PUT /me/age-gate`（`changeAgeGate`，sessionOnly）：`age_gate` 只收 `adult`／`minor`／null，沒送欄位 400。
- S197：`POST /me/titan-slain`（`titanSlain`，sessionOnly）：城市裡砍倒巨人的獎勵，設 `titan_slayer`（城市戰鬥在各自電腦算，後端無法驗，同其他城市玩法信任登入的人）；`changeAvatar` 多收 `user.ScoutAvatar`（"scout"），沒 `TitanSlayer` 回 403。檢視者白名單（`viewer_test.go`）多這條。
- S237：`PUT /me/scout-uniform`（`changeScoutUniform`，sessionOnly）：`{scout_uniform: bool}` 調查兵團制服開關；沒送欄位 400、沒砍過巨人（`TitanSlayer`）打開回 403、關掉不用解鎖；`viewer_test.go` 的個人設定清單也列它。只控制外觀，立體機動裝置與馬照舊看角色是不是調查兵團（前端判斷）。
- S239：`viewer_test.go` 白名單多 `PUT /api/lab/progress/:lesson`（實驗室學習紀錄，檢視者也記自己的；路由在 `internal/labprogress`）。
- S240：`RequireWritableToken` 只擋唯讀 token 的修改、不擋檢視者（`/api/me/mentions`）；`viewer_test.go` 白名單多 `POST /api/me/mentions/read`。

- S250 POST /me/repulse-cast 可重送。PUT /me/cloud-cloak 要求 cloud_cloak 布林值，未解鎖開啟回 403。兩者限 session，允許個人設定。
