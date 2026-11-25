# api/internal/rebuild/

城市大樓擺盪重蓋（S189）：Done 的大樓每層錯開量，全城共用；同一棟後蓋的蓋掉前一版。

- 表 `city_rebuilds`（`issue_number` 主鍵、`offsets` JSONB：每層相對下一層的 `[dx, dz]`，單位是占地寬的比例、`builder_id`、`updated_at`），migration `202611251200_create_city_rebuilds`。
- `GET /city/rebuilds` 回全部 `[{key, offsets, builder, updated_at}]`（`builder` 是蓋的人的 display_name，城市華麗版立牌用）；沒有分頁——棟數有限。
- `PUT /city/rebuilds/:issue`（**參數刻意不叫 `:key`**：即時同步中介層會把 `:key` 當單號帶進事件，開著那張單詳情的人會跳出「有人更新了」——code review 抓到）：單要存在、狀態 `done`；六層以上才能蓋（`minFloors`，2026-11-25 使用者：五層以下不給改建，不然探照燈太多；前端 `MIN_FLOORS` 同一個數）；`offsets` 長度要等於 `floorsOf(story_points)`（跟前端 `web/src/city/layout.ts` 同一條：1 點 1 層、小數進位、沒估點 1 層）；每層 ≤ `maxStep` 0.30、累積 ≤ `maxLean` 0.50（跟前端 `web/src/city/rebuild.ts` 同一組，改一邊要改另一邊）。viewer／唯讀 token 由 `auth.RequireWriter` 擋。
- `DELETE /city/rebuilds/:issue`：管理員（`Register` 收 `requireAdmin`）重置指定那棟，204；沒重蓋過 404（使用者 2026-11-25：要指定某棟，不是全部重置）。
- 即時同步：`realtime` 的 `resourceOf` 把 `/api/city/rebuilds` 算成資源 `rebuilds`（事件不帶單號），城市頁收到就重抓。
- 單後來改回沒完成、點數改了：資料留著，前端照層數對不上就不用它。
- 測試 `api_test.go` 用獨立 iini_test_rebuild 資料庫。
