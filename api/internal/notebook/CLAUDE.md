# api/internal/notebook/

城市住家餐桌筆記本的留言（S171）：全城共用、署名（跟匿名的 `gossip` 相反）。

- `handler.go` 註冊原有路由及處理 HTTP，`service.go` 處理發文與刪除所有權，`repository.go` 集中 GORM 操作，`domain.go` 定義留言與繪圖驗證。刪除將作者條件放在同一 SQL。

- 表 `city_notebook`（`id`、`author_id`、`body` 最多 300 字、`drawing` 手寫筆畫 JSON 文字或 NULL、`created_at`），migration `202611191200_create_city_notebook`。
- `drawing`：`[[x0,y0,x1,y1,…],…]`，座標 0～1000（前端長寬同比例尺），`validDrawing` 擋奇數長度、超出範圍、超過 300 筆或 6000 點；body 與 drawing 至少一個。
- GET 只回最新 50 則（join `users.display_name` 當 `author`），沒有分頁——筆記本只看近況。
- POST 署名是登入者；viewer／唯讀 token 由 `auth.RequireWriter` 擋。沒有節流。
- DELETE：本人或管理員；不是自己的一律 404（不透露存不存在）。
- 測試 `api_test.go` 用獨立 iini_test_notebook 資料庫。
