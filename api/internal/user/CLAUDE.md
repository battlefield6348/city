# api/internal/user/

帳號模型、密碼雜湊、admin 管理帳號的 API。

## 關鍵檔案

- `user.go`：`User`（`PasswordHash` 標 `json:"-"`，永不輸出；`Avatar` 是城市行走的角色，nil＝沒選過、前端依 id 輪流；`Color`（S35）是自己的顏色 `#rrggbb` 小寫，城市屋頂用，nil＝沒選過、前端依 id 從色盤分配，`NormalizeColor(s)` 驗格式並轉小寫，S24；可選的名稱在 `Avatars`〔`male-a`～`f`、`female-a`～`f`，跟 `web/public/models/mini-characters/` 的檔案同一批，改一邊要改另一邊〕，`ValidAvatar(name)` 用 `slices.Contains` 檢查）、`Role`（`admin` / `member` / `viewer`〔只能看，開給團隊外的人；寫入由 `auth.RequireWriter` 擋〕／`newcomer`〔S246 新人，權限同 member：後端權限判斷都寫成「是不是 admin／viewer」，新增判斷時別寫成 `== RoleMember` 把新人漏掉〕，`valid()` 檢查合法值）、`HashPassword` / `CheckPassword`（bcrypt；`hash == nil` 一律不通過）、`SetCurrent` / `Current`（登入者存在 gin context）、`NormalizeUsername`（trim + 小寫 + 格式檢查）、`ValidatePassword`（至少 8 個字元〔算字數〕、最多 72 bytes〔bcrypt 上限，超過會讓 bcrypt 回錯〕）
- `handlers.go`：`Register(g, db, revoke)` 掛 `GET ""`（不含已移除）、`POST ""`、`PATCH "/:id"`、`DELETE "/:id"`（admin 限定）；`RegisterDirectory(g, db)` 掛 `GET /people`（所有登入者，只回 id、帳號、顯示名稱、啟用狀態、`assignable`〔啟用中且不是檢視者〕、`removed`〔已移除〕、`assigned_count`、`color`（S35，城市屋頂用）〔指派給他的未刪除單數，含子任務〕，含停用與已移除的帳號，舊單才顯示得出名字）
- 移除成員（`remove`，使用者決定）：transaction 裡先確認操作者仍是啟用中的 admin（FOR SHARE，跟 `update` 鎖 admins 排隊）；只是設 `deleted_at`，資料不刪，單、留言、附件仍指向這個帳號；只能移除停用中的帳號（啟用中回 400「要先停用才能移除」）、不能移除自己；移除時再撤銷一次登入與 API token；移除後 `GET ""` 不列、`PATCH` 與再次 `DELETE` 回 404（網頁上無法復原，要改 DB 的 `deleted_at`）；帳號名稱仍被占用，新建同名回 409；Jira 重新匯入用 `jira_account_id` 接回同一個帳號、不改 `deleted_at`，所以不會冒回來；名下還有單也能移除（前端確認框提示張數，使用者決定）
- `user_test.go`（打 `server.NewRouter`，附件目錄用 `t.TempDir()`）：同時互相降級／停用仍保留 admin、清空 Email；`export_test.go` 開放 `beforeUpdate` 讓測試讓兩個請求在寫 DB 前互等

## 慣例與約束

- 帳號、密碼的規則只寫在 `NormalizeUsername` / `ValidatePassword`，handler 與 `cmd/admin` 都呼叫它們
- Email 傳空字串存成 NULL（`emptyToNil`）；JSON 的 `null` 跟沒給這個欄位一樣，都是「不改」
- 帳號重複回 409（判斷 PostgreSQL 錯誤碼 23505）
- PATCH 只改有給的欄位；重設密碼或停用時在同一個 transaction 呼叫 `revoke` 讓該帳號全部登入與 API token 失效
- PATCH 的 transaction 先 `SELECT ... FOR UPDATE` 鎖住所有啟用中的 admin，再檢查：操作者仍是啟用中的 admin、改完後至少剩 1 位啟用中的 admin（兩個 admin 同時互相降級時，後到的會等前一個 commit 再判斷）
- 對自己：不能降成 member 或 viewer、不能停用、不能用 PATCH 重設密碼（要走 `PUT /me/password`），都回 400
- 不 import `internal/auth`；session 失效邏輯由呼叫端用 `RevokeFunc` 注入
- 建立 `User` 時 `Active` 要明確給值：欄位沒有 gorm `default` tag，零值 false 會照實寫進 DB

## 與上層的關係

由 `internal/server` 掛在 `/api/users`，前面先掛 `auth.Middleware` 與 `auth.RequireAdmin`。

- S130：`GET /people` 多帶 `avatar`（城市角色，null＝沒選過），冒險者公會畫不在線的人的 NPC、名人堂頭像用。

- S195：`User.AgeGate`（`age_gate,omitempty`，`AgeAdult`／`AgeMinor`，nil＝尚未確認），夜店年齡確認彩蛋；`GET ""` 成員清單清掉這欄。
- S197：`User.TitanSlayer`（`titan_slayer`，砍倒過巨人）、`ScoutAvatar` 常數（調查兵團角色，不在 `Avatars` 裡、`ValidAvatar` 不認，由 `changeAvatar` 另外照 `TitanSlayer` 放行）。
- S237：`User.ScoutUniform`（`scout_uniform`，調查兵團制服開關，`TitanSlayer` 才能打開；選任何角色都套上制服，`ScoutAvatar` 本來就穿），由 `auth` 的 `PUT /me/scout-uniform` 改。
- S225 團隊城市：`team.go` 的 `Team`（`teams` 表：名稱唯一、`theme` 照 `Themes`〔`default`／`cyberpunk`／`magic`（S229 魔法學院城）／`titan`（S231 巨人城），跟前端 `web/src/city/cityThemes.ts` 同一批，改一邊要改另一邊〕）、`RegisterTeams`（`GET /teams`，所有登入者）、`RegisterTeamAdmin`（`POST ""`、`PATCH /:id`、`DELETE /:id`，admin 限定；名稱重複 409、主題不認得 400）；`User.TeamID`（一人一隊，nil＝沒有團隊），`PATCH /users/:id` 收 `team_id`（0＝清掉，找不到團隊 400〔外鍵 23503，`isForeignKeyViolation`〕），`/people` 多帶 `team_id`；刪團隊時成員的 `team_id` 由外鍵 `ON DELETE SET NULL` 清掉。
- S246 新人：`training.go`＋`training.json`（`go:embed`）是職類必修表——`Tracks`（frontend／backend／app／ops／uiux／ai）、共同必修＋職類加修、有練習的課要全對的題號（對 `web/src/lab/lessons.ts` 的課 id 與 `practice.ts` 的題號，課或練習題改了要一起改 json）；`Training(track, progress)` 純函式回每門狀態與是否全完成。`User.Track`（`track`，nil＝沒設）、`User.GraduatedAt`（`graduated_at`）；`POST`／`PATCH /users` 收 `track`（空字串清掉、不認得 400）；`PATCH` 把角色改成新人清掉 `graduated_at`，新人改回 member 記結業時間（其他角色互換不記）。必修內容是使用者 2026-12-10 先定的概念版，之後跟團隊討論再改。

- S250 User.RepulseCast 記錄施放神羅天征，CloudCloak 獨立保存披風選擇。
