# 部署追蹤共用元件

- `DeploymentEnvironments.vue`：大型工作／追蹤頁共用環境清單，新增／編輯使用小型 Modal。名稱必填、網址選填；使用中的環境不可刪。只有大型工作的區塊提供追蹤頁入口。
- `IssueDeployments.vue`：只掛在 Story／Task／Bug／Feature 詳情，In Review／Done 且歸屬專案後可多選（S155，`deployable` 跟後端一致）；子任務不掛。背景更新不得蓋過儲存結果。
- `IssueMultiSelectMenu.vue` 共用 IssueMenuTrigger／NDropdown。再次點選可取消；`allowNotRequired` 開啟「不需部署」，以 UI 值 0 映射 API 的 not_required，0 不送為環境 ID。選擇環境與不需部署互斥。未選橘字、不需部署灰字。 選中的 Tag 先顯示 5 個、第 6 個起收成 +N；`times`（環境 id → ISO 時間）有給時，Tag 的 title 顯示加上時間，沒記錄的寫「加上時間未記錄」。環境對照表的格子顯示加入時間（年月日時分），沒記錄時間的舊紀錄才顯示勾勾。
- `DeploymentsView.vue`（S155 起只列 In Review、Done，類型後面多「狀態」欄與只有這兩個選項的狀態篩選，`filters.statuses` 不存偏好）：總覽未選專案時分區，各專案獨立分頁／收合；選定專案可看總覽或唯讀矩陣。矩陣的單號、類型、標題、負責人分欄，再接各環境；單號固定左側。管理按鈕位於 PageHeading actions。
- S121 批次改環境（`DeploymentsView.vue`）：只在工單總覽、且有編輯權限時多一欄勾選（表頭勾目前這一頁）；各專案區塊各自出現工具列「已勾選 N 張 · 批次改環境 · 取消勾選」，下拉為加上環境／移除環境（子選單列該專案環境）／設為不需部署／取消不需部署，呼叫 `POST /issues/deployments/batch`，一次只送同一個專案的勾選。只算目前篩選看得到的勾選；資料重抓後不在清單裡的勾選拿掉、換專案清空。批次送出中暫停背景重抓與單列儲存，結束後再補抓。S154：按住 Shift 點勾選框，上一次點的那張（`anchor`）到這張之間全部設成這次的狀態（`pickRow` + `pickRange.ts`），範圍是同專案、目前篩選排序後的 `matches`，可跨頁；勾選框 `mousedown` 帶 Shift 時 `preventDefault`，不然會反白中間的文字。
- `sort.ts`：單號／類型／狀態（照 `STATUS_LABELS` 流程順序）／標題／負責人排序與偏好驗證，環境不可排序。沒選排序欄時用 `defaultDeploymentOrder`（S153）：`missingEnvironments`＝所屬專案環境數減已選數（不需部署算 0），多的排前面、同數單號新到舊；跨專案時環境數取該專案分區的。存檔後列會跟著移位，是預期行為。先篩選排序再分頁；資料減少時頁碼需限制在有效範圍。
- 版面沿用 PageHeading／FilterBar／ViewOptions／WorkTable；專案選單使用 EpicFilterSelect，篩選列寬度交由 FilterBar 控制。
- 規則及 migration：`docs/designs/2026-11-09-deployment-tracking.md`；API 型別在 `api/deployments.ts`。
