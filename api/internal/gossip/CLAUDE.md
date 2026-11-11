# api/internal/gossip/

城市八卦山的匿名留言。

- GET 分頁每批 30 則，以 id 遞減；回應只有 id/body，不含作者、精確時間或是否本人。
- POST 接受 body（1～300 字），不再要求 no_names 勾選值；既有前端多傳此值仍可相容。
- validate 以 NFKC、去分隔符與忽略大小寫，比對全體成員 username/display_name（至少 2 字元），另阻擋連結、@、5 位以上數字。不是通用中英文人名／職稱辨識。
- **資料庫不記作者**：`city_gossips` 只有 `id`、`body`（`202611111200_drop_city_gossip_author` 刪掉 author_id 與 created_at，時間也拿掉是因為能對上存取紀錄反查發文者）。不要再加回任何能追到人的欄位；`api_test.go` 會檢查表欄位只有這兩個。
- 每人每分鐘最多一則：`limiter` 只在程式記憶體記「誰上次何時發過」，不記是哪一則，過期就清；API 重啟節流歸零是可接受的代價。寫入失敗會 `undo` 撤回紀錄。viewer／唯讀 token 不可寫。DELETE 限 admin。
- 測試使用獨立 iini_test_gossip 資料庫。
