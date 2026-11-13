# 工作指南與近期功能核對

日期：2026-11-13。比對遠端 `origin/main`（408ef25）、相關提交及現行操作程式；不包含正式站部署查核。最近一次指南內容更新為 2026-11-10 的 `cd7e471`。

## 結論

需要小幅更新，主要是部署紀錄時間／環境標籤，以及 Backlog 完成進度條。這次先完成核對與待辦，尚未修改指南文章、導覽或示範。

| 範圍 | 近期實際調整 | 指南覆蓋與處置 |
|---|---|---|
| 工單 | 11/12 詳情的部署環境沿用共用選單：可編輯狀態顯示最多 5 個標籤、其餘 +N，提示加入時間；唯讀模式保留全部標籤 | 部署文章補充即可，建立／描述／留言等教學不需整套重做 |
| 看板 | 未發現指南最後整理後新增主要操作；近期仍是拖曳狀態、Review 會議後由負責人設 Done 的既有流程 | 保留既有教學；此結論依提交與程式比對，未重新登入實走 |
| Backlog | 11/10 `b4ae2c6`：Sprint 標題新增完成進度條，依已完成點數／總點數計算，無總點數不顯示 | 文章／Sprint 示範需補說明與顯示；不是依工單張數計算 |
| 部署追蹤 | 11/10 `41f2a57` 批次改環境、`fcc4244` 固定管理入口；11/12 `4e2b212` 標籤折疊與加入時間、`4b7f829` 對照表顯示時間 | 環境管理與批次修改於 `cd7e471` 已有文章及示範；11/12 的時間／標籤尚未同步 |

## 待更新編號

| 編號 | 優先 | 需要更新 | 位置 |
|---|---|---|---|
| GUIDE-01 | P1 | 對照表有時間時顯示加入時間；只有舊紀錄沒有時間才顯示勾號；未記錄是「—」，不需部署另列文字。避免寫成「沒有勾號就是沒有紀錄」 | `web/src/guide/articles.ts` deployment、`tours.ts` deployment-matrix／deployment-read-only |
| GUIDE-02 | P1 | 部署示範畫面與 caption 一起更新：加入時間、舊紀錄勾號與「—」均有例子 | `web/src/guide/GuideOperationDemo.vue`、`operationDemos.ts` deployment |
| GUIDE-03 | P2 | 說明環境可編輯選單的標籤先顯示 5 個，其餘 +N；滑過標籤可查看加入時間 | `articles.ts` deployment，必要時在部署示範補例子 |
| GUIDE-04 | P2 | Sprint 進度條＝已完成點數／總點數，無總點數不顯示；補在 Backlog／Sprint 示範與文章 | `articles.ts`、`GuideOperationDemo.vue` 的 Sprint 區塊 |

時間是「將環境加到工單紀錄」的時間，不是部署系統自動回報的真正上線時間。保留舊環境不應變更原加入時間；移除後重新加上才形成新紀錄。教學須繼續說明：記錄不會執行部署，沒有紀錄不等於功能未上線。

## 核對依據

- `web/src/issues/IssueMultiSelectMenu.vue`：selected.slice(0, 5)、+N、times 提示（可編輯分支；唯讀分支列出全部）；`deployments/IssueDeployments.vue` 使用同一選單。
- `web/src/views/DeploymentsView.vue`：`deployedTime`、時間／舊勾號／未記錄分支；`api/internal/issue/deployments.go` 的環境差異更新與 deployed_at。
- `web/src/views/BacklogView.vue`：`section-progress` 與點數百分比。
- `web/src/guide/articles.ts`：目前仍主要描述對照表勾號；`tours.ts` 檢視者與對照表用詞同樣過時。
- `web/src/guide/GuideOperationDemo.vue`：`matrix-check` 仍顯示 SVG 勾號；`operationDemos.ts` caption 仍描述打勾。

此為程式／提交與文件核對，不包含正式站版本、真實資料與實際操作驗收。
