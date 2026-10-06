# web/src/issues/

「單」功能專用的元件（清單頁、之後的看板與城市都會用到）。

## 關鍵檔案

- `IssueDetail.vue`：詳細面板，prop `issueKey`；emit `updated`（存檔後回傳最新資料）、`deleted`、`open`（點子項目或關聯對象）
  - 下拉與日期欄位改了就 PATCH；標題在 blur / Enter 時存；描述按「編輯」→「儲存」才存。PATCH 失敗時重新載入，畫面回到伺服器上的值
  - 描述用 `markdown-it`（`html: false`）渲染後 `v-html`；原始 HTML 會被跳脫、`javascript:` 不會變連結
  - 父層下拉打開時才依 `parentTypesFor` 載入候選
  - 刪除按鈕只給 admin，`n-popconfirm` 確認
- `IssueCreateModal.vue`：新增單（類型、標題、父層），prop `issues` 當父層候選；emit `created`

## 慣例與約束

- 欄位顯示名稱、狀態顏色、父層規則一律從 `@/api/issues` 取，不在元件裡寫死
- 送 `null` 代表清空（`assignee_id`、`parent_key`、`due_date`），跟後端 PATCH 的約定一致
- 負責人名字用 `stores/people` 的 `nameOf`，下拉只列啟用中的帳號

## 與上層的關係

由 `views/IssueListView.vue` 使用；`IssueDetail` 放在 `n-drawer` 裡，開關跟著路由 `/issues/:key`。
