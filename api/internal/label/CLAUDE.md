# api/internal/label/

標籤顏色（S59）：同名標籤全站同色；沒設過顏色的標籤由前端依名稱自動配色。

## 關鍵檔案

- `label.go`：`Colors`（可選色票 id：blue、sky、teal、green、lime、purple、indigo、pink、brown、gray；**不含橘與紅**，避免和錯誤、警示色混淆）；`Register(g, db)` 掛
  - `GET /colors`：`{名稱: 色票 id}`，只有設過的
  - `PUT /colors`：body `{"name", "color"}`；名稱去前後空白、1 到 50 個字（跟工單標籤的上限一致）；`color` 為 `null` 刪掉那一列（回到自動配色，清沒設過的也回 200）；不在 `Colors` 裡回 400；同名再設是覆蓋（`ON CONFLICT`）
- `label_test.go`：設定／覆蓋／清除、名稱與色票驗證、檢視者唯讀（403）與沒登入（401）（測試 DB `iini_test_label`）

## 慣例與約束

- 掛在 `authed`（登入 + `RequireWriter`）底下：檢視者與唯讀 token 只能 GET；一般成員都能改（使用者決定「有編輯權限的人」），因為是全域顏色，改了所有人都看到
- 不驗證名稱是否真的有工單在用：顏色表與 `issues.labels` 沒有外鍵，標籤沒人用了顏色那一列也留著（再用到時顏色還在）
- 「待確認」跟其他標籤一樣可以設顏色，沒有特例（2026-11-03 使用者決定；Backlog 列的左邊警示邊線與排最前面是 S42 的列醒目標示，不是標籤顏色，沒動）
- 修改成功會由 realtime 以資源 `labels` 通知其他人（`resourceOf`，`/api/labels` 開頭）

## 與上層的關係

由 `internal/server/server.go` 以 `label.Register(authed.Group("/labels"), db)` 掛上；前端 `stores/labelColors.ts` 呼叫。
