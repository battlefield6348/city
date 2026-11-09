# 部署追蹤共用元件

- `DeploymentEnvironments.vue`：大型工作／追蹤頁共用環境清單，新增／編輯使用小型 Modal。名稱必填、網址選填；使用中的環境不可刪。只有大型工作的區塊提供追蹤頁入口。
- `IssueDeployments.vue`：只掛在 Story／Task／Bug／Feature 詳情，完成且歸屬專案後可多選；子任務不掛。背景更新不得蓋過儲存結果。
- `IssueMultiSelectMenu.vue` 共用 IssueMenuTrigger／NDropdown。再次點選可取消；`allowNotRequired` 開啟「不需部署」，以 UI 值 0 映射 API 的 not_required，0 不送為環境 ID。選擇環境與不需部署互斥。未選橘字、不需部署灰字。
- `DeploymentsView.vue`：總覽未選專案時分區，各專案獨立分頁／收合；選定專案可看總覽或唯讀矩陣。矩陣的單號、類型、標題、負責人分欄，再接各環境；單號固定左側。管理按鈕位於 PageHeading actions。
- `sort.ts`：單號／類型／標題／負責人排序與偏好驗證，環境不可排序。先篩選排序再分頁；資料減少時頁碼需限制在有效範圍。
- 版面沿用 PageHeading／FilterBar／ViewOptions／WorkTable；專案選單使用 EpicFilterSelect，篩選列寬度交由 FilterBar 控制。
- 規則及 migration：`docs/designs/2026-11-09-deployment-tracking.md`；API 型別在 `api/deployments.ts`。
