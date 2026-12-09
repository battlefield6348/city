# 後端架構

## 現況

後端已是單一 Go 程式，`api/internal/server.NewRouter` 組裝路由及 middleware，`api/internal/` 有工單、Sprint、成員、授權、部署、績效、城市、即時同步等領域。問題主要在領域內層的責任混合。`issue/handlers.go` 約 933 行、`issue/deployments.go` 約 646 行，HTTP、GORM、角色和交易常一起變動。`notebook/notebook.go` 在同一組 Gin closure 處理 JSON、驗證、署名、查詢與刪除授權，適合作為低相依的完整切片。`realtime/hub.go` 同時處理連線生命週期、HTTP 修改通知、城市與公會房間。

## 目標邊界

| 層 | 責任 | 依賴 |
| --- | --- | --- |
| Handler | 解析路由、參數和 JSON，套用身分、封包及狀態碼契約 | 呼叫應用服務 |
| Service | 用例、領域授權、交易範圍、交易成功後的事件 | 呼叫 Domain 與持久化操作 |
| Repository | 資料表映射、查詢、鎖及保存，沿用 GORM、PostgreSQL | 接收 context 與操作需要的交易 |
| Domain | 有業務意義的資料及規則 | 只依賴必要的 Go 型別或同領域純規則 |

先在既有領域套件內按責任分檔。只有呼叫端確實要換實作、跨領域或需要獨立測試時才引入介面與子套件。單一 Router 繼續負責合成驗證、WebSocket 和各領域的註冊。身份驗證與路由層授權仍由 auth middleware 負責，資源所有者、可編輯時機等由領域用例判斷。會改資料的操作在既有資料庫交易內完成，核對廣播發送時點、失敗回滾、重試與原有 HTTP 行為。

## 優先切片

1. 住家筆記本先拆 Handler、Service、Repository 和畫筆規則，沿用三個既有 HTTP 路由、PostgreSQL 表、繪圖格式、擁有者判斷及狀態碼。
2. 遷移工單與部署單一寫入流程，再覆蓋 Sprint 的跨表交易。以存在的 API 和測試固定狀態、欄位、舊資料、批次寫入與錯誤語意。
3. 把即時傳輸和房間分派按現有協定拆開。先刻畫房間隔離、驗證關閉碼、排隊與離線語意，跑真實連線和 race 測試後再遷移。保持既有登入與 API Token 合約。
4. 程式碼重構優先維持 schema。需要遷移時另列資料相容性，先確定上一版可讀寫新舊資料，再分段加欄位、補資料或停用舊欄位；不用破壞性 migration 作為回滾手段。
