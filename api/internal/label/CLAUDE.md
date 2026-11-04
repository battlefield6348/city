# api/internal/label/

標籤顏色（S59）：同名標籤全站同色；沒設過顏色的標籤由前端用預設灰色。

## 關鍵檔案

- `label.go`：`Colors`（可選色票 id：blue、sky、teal、green、lime、purple、indigo、pink、brown、gray；**不含橘與紅**，醒目只給「待確認」一個標籤，一般標籤才不會看起來像它）；`Register(g, db)` 掛
  - `GET /colors`：`{名稱: 色票 id}`，只有設過的
  - `PUT /colors`：body `{"name", "color"}`；名稱去前後空白、1 到 50 個字（跟工單標籤的上限一致）；`color` 為 `null` 刪掉那一列（回到預設灰色，清沒設過的也回 200）；不在 `Colors` 裡回 400；同名再設是覆蓋（`ON CONFLICT`）
  - `POST /rename`（S60）：body `{"from","to"}`；一次改掉**所有**工單（含已刪除的，救回時才不會冒出舊名稱）上的標籤，順序不變、同一張單上改完重複的只留一個（單一 `UPDATE` 用 `jsonb_array_elements_text … WITH ORDINALITY`），`updated_at` 不動；`label_colors` 的顏色列跟著搬到新名稱（用 GORM 的 `Delete`／`UpdateColumns`，同一個 transaction；`to` 殘留的舊顏色列先清掉，標籤沒人用時顏色列不會刪，不然沒設過顏色的標籤改名後會憑空繼承；`from` 沒設顏色時 `to` 就是沒顏色）；回 `{from,to,updated}`。`to` 在未刪除的單上已存在回 409（使用者決定擋下、不自動合併）；`from` 或 `to` 是「待確認」（改成它等於把這些單全標成待確認，UI 之後回不去）、新舊相同、名稱空白或超過 50 個字回 400；沒有單在用 `from` 回 404。`reserved` 常數 = 「待確認」要跟前端 `sprints/filter.ts` 的 `NEEDS_CONFIRM` 一致
- `label_test.go`：設定／覆蓋／清除、名稱與色票驗證、檢視者唯讀（403）與沒登入（401）、改名（跨單、順序與顏色保留、409／400／404／403、已刪除的單一起改且去重）（測試 DB `iini_test_label`）

## 慣例與約束

- 掛在 `authed`（登入 + `RequireWriter`）底下：檢視者與唯讀 token 只能 GET；一般成員都能改（使用者決定「有編輯權限的人」），因為是全域顏色，改了所有人都看到
- 不驗證名稱是否真的有工單在用：顏色表與 `issues.labels` 沒有外鍵，標籤沒人用了顏色那一列也留著（再用到時顏色還在）
- 不處理「待確認」：S42 起它是唯一醒目的標籤（warning 加粗，Backlog 列另有左邊警示邊線、排最前面），使用者決定沿用；顏色由前端固定，後端不擋但前端不會讀它的設定
- 修改成功會由 realtime 以資源 `labels` 通知其他人（`resourceOf`，`/api/labels` 開頭）；改名（`/api/labels/rename`）例外：改的是所有單，所以主要資源是 `issues`（不帶單號），Middleware 再另發一則 `labels`（顏色列也搬了）。別人正開著含該標籤的詳情不會跳「有人更新了」（通知沒有單號），要重新載入才看到新名稱
- **Jira 重新匯入會還原改名**：匯入「Jira 為準」，標籤會被覆蓋成 Jira 的值；改名只對 IINI City 自己的單長久有效（文件與前端確認文字都有寫）

## 與上層的關係

由 `internal/server/server.go` 以 `label.Register(authed.Group("/labels"), db)` 掛上；前端 `stores/labelColors.ts` 呼叫。
