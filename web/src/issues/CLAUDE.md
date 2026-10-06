# web/src/issues/

「單」功能專用的元件（清單頁、之後的看板與城市都會用到）。

## 關鍵檔案

- `IssueDetail.vue`：詳細面板，prop `issueKey`；emit `updated`（存檔後回傳最新資料）、`deleted`、`open`（點子項目或關聯對象）
  - 下拉與日期欄位改了就 PATCH；標題在 blur / Enter 時存；描述按「編輯」→「儲存」才存。PATCH 失敗時重新載入，畫面回到伺服器上的值；描述存檔失敗時留在編輯狀態、草稿保留（`patch()` 回傳是否成功）
  - 回應回來時若面板已換到別張單（`props.issueKey` 對不上）就丟掉，避免蓋掉新的單
  - `summaryDraft`、`editingDescription`、`descriptionDraft` 必須宣告在 `watch(..., { immediate: true })` 之前：immediate watch 在 setup 當下就執行，存取後面才宣告的 ref 會丟 TDZ 錯誤、整個面板空白（實際發生過）
  - 描述用 `markdown-it`（`html: false`）渲染後 `v-html`；原始 HTML 會被跳脫、`javascript:` 不會變連結
  - 父層下拉打開時才依 `parentTypesFor` 載入候選
  - 刪除按鈕只給 admin，`n-popconfirm` 確認
- `IssueCreateModal.vue`：新增單（類型、標題、父層）；父層候選在打開與換類型時向 `/api/issues?type=...` 查（不受清單篩選影響）；emit `created`

## 慣例與約束

- 欄位顯示名稱、狀態顏色、父層規則一律從 `@/api/issues` 取，不在元件裡寫死
- 送 `null` 代表清空（`assignee_id`、`parent_key`、`due_date`），跟後端 PATCH 的約定一致
- 負責人名字用 `stores/people` 的 `nameOf`，下拉只列啟用中的帳號
- 目前無法在面板把 Story 改成子任務（類型與父層要同一次 PATCH 送，UI 是分開送的）；API 本身支援

## 與上層的關係

由 `views/IssueListView.vue` 使用；`IssueDetail` 放在 `n-drawer` 裡，開關跟著路由 `/issues/:key`。
