# 工作指南與近期功能核對

日期：2026-11-13。核對起點為遠端 `origin/main`（408ef25）與相關操作程式；核對前最後一次指南內容更新為 2026-11-10 的 `cd7e471`。本次 2026-11-13 更新列於下方，不包含正式站部署查核。

## 結論

需要小幅更新，主要是部署紀錄時間／環境標籤，以及 Backlog 完成進度條。使用者後續要求改寫指南與教學動畫；GUIDE-01～04 已完成實作、review 與本機驗證，隨本次提交交付；不代表已部署正式站。

| 範圍 | 近期實際調整 | 指南覆蓋與處置 |
|---|---|---|
| 工單 | 11/12 詳情的部署環境沿用共用選單：可編輯狀態顯示最多 5 個標籤、其餘 +N，提示加入時間；唯讀模式保留全部標籤 | 部署文章補充即可，建立／描述／留言等教學不需整套重做 |
| 看板 | 未發現指南最後整理後新增主要操作；近期仍是拖曳狀態、Review 會議後由負責人設 Done 的既有流程 | 保留既有教學；此結論依提交與程式比對，未重新登入實走 |
| Backlog | 11/10 `b4ae2c6`：Sprint 標題新增完成進度條，依已完成點數／總點數計算，無總點數不顯示 | 已補文章與 Sprint 示範；不是依工單張數計算 |
| 部署追蹤 | 11/10 `41f2a57` 批次改環境、`fcc4244` 固定管理入口；11/12 `4e2b212` 標籤折疊與加入時間、`4b7f829` 對照表顯示時間 | 環境管理與批次修改於 `cd7e471` 已有文章及示範；11/12 的時間／標籤已於本次同步 |

## 已完成的更新編號

| 編號 | 狀態 | 優先 | 完成內容 | 位置 |
|---|---|---|---|---|
| GUIDE-01 | DONE | P1 | 對照表有時間時顯示加入時間；只有舊紀錄沒有時間才顯示勾號；未記錄是「—」，不需部署另列文字。避免寫成「沒有勾號就是沒有紀錄」 | `web/src/guide/articles.ts` deployment、`tours.ts` deployment-matrix／deployment-read-only |
| GUIDE-02 | DONE | P1 | 部署示範畫面與 caption 一起更新：加入時間、舊紀錄勾號與「—」均有例子 | `web/src/guide/GuideOperationDemo.vue`、`operationDemos.ts` deployment |
| GUIDE-03 | DONE | P2 | 說明環境可編輯選單的標籤先顯示 5 個，其餘 +N；滑過標籤可查看加入時間 | `articles.ts` deployment，必要時在部署示範補例子 |
| GUIDE-04 | DONE | P2 | Sprint 進度條＝已完成點數／總點數，無總點數不顯示；補在 Backlog／Sprint 示範與文章 | `articles.ts`、`GuideOperationDemo.vue` 的 Sprint 區塊 |

時間是「將環境加到工單紀錄」的時間，不是部署系統自動回報的真正上線時間。保留舊環境不應變更原加入時間；移除後重新加上才形成新紀錄。教學須繼續說明：記錄不會執行部署，沒有紀錄不等於功能未上線。

## 核對依據（更新前的缺口）

- `web/src/issues/IssueMultiSelectMenu.vue`：selected.slice(0, 5)、+N、times 提示（可編輯分支；唯讀分支列出全部）；`deployments/IssueDeployments.vue` 使用同一選單。
- `web/src/views/DeploymentsView.vue`：`deployedTime`、時間／舊勾號／未記錄分支；`api/internal/issue/deployments.go` 的環境差異更新與 deployed_at。
- `web/src/views/BacklogView.vue`：`section-progress` 與點數百分比。
- `web/src/guide/articles.ts`：更新前主要描述對照表勾號；`tours.ts` 檢視者與對照表用詞當時同樣過時。
- `web/src/guide/GuideOperationDemo.vue`：更新前的 `matrix-check` 顯示 SVG 勾號；`operationDemos.ts` caption 當時描述打勾。

此為程式／提交與文件核對，不包含正式站版本、真實資料與實際操作驗收。

## 實作與本機驗證

- `articles.ts` 更新部署時間／標籤／對照表，補充時間是補紀錄時間、舊勾號、未記錄、不需部署，以及保留／重新加選的時間規則。planning 增加點數進度與無總點數不顯示的說明。
- `tours.ts` 同步部署唯讀與對照表文字，增加標籤說明；Backlog 介紹點數進度。
- `operationDemos.ts` 增加「看懂 Sprint 完成進度」「看完整環境和加入時間」；部署示範新增時間、舊勾號與不需部署步驟。
- `GuideOperationDemo.vue` 更新真正可見的表格與圖格，不只改 caption：固定範例資料來自 `demoTracking.ts`，圖表顯示 2／5 點＝40% → 5／5 點＝100%；環境標籤先 5 個＋2，選單有全部 7 個已選項目，游標停留才顯示時間。
- 桌機示範不再固定 1100px；部署表格改為彈性欄寬，保留全部內容。窄螢幕才在示範內左右捲動，切步驟時讓游標目標進入可見區；播放／暫停／重播、減少動態效果、換頁卸載沿用既有規則。
- 單元測試：指南相關 17 項；同步遠端 S129 後，全體前端 110 個測試檔、828 項通過，型別檢查與正式建置通過。
- 本機 Chromium 實際掛載 GuideView，逐步確認上述結果、播放／暫停／重播及減少動態效果。桌機四支部署示範的 clientWidth／scrollWidth 均為 966px，沒有內容裁切；390px 手機頁面 scrollWidth=390，示範內可捲動且游標目標可見。
- 監看網路：業務寫入 0；pageerror 0。無登入正式站、無修改真實資料；依使用者要求沒有截圖。
