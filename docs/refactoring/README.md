# IINI City 架構重構

重構沿用現有 Vue、Three.js、Go、Gin、GORM、PostgreSQL 與單一部署。每次改動選一條正在使用的流程，先固定外部契約、再改內部依賴，讓該流程可以獨立測試與回滾。

| 工作 | 先讀這裡 | 原有契約 |
| --- | --- | --- |
| 遊戲系統、場景、輸入、資源與城市主題 | [遊戲邊界](game.md)；拆 `CityScene.ts` 先讀 [CityScene 拆分計畫](city-scene.md) | [城市場景維護計畫](../designs/city-scene-maintenance.md)、[AI 城規格](../future-city/README.md) |
| 網站頁面、功能狀態、API 客戶端與指南 | [前端邊界](frontend.md) | [主設計進度](../designs/2026-10-06-iini-city-design.md)、[工單介面](../designs/2026-11-03-issue-ui.md) |
| REST、存取與交易、即時同步 | [後端邊界](backend.md) | [API 說明](../api.md)、[部署](../deploy.md) |
| 挑選下一切片、測試、效能、回滾 | [路線圖與驗收](roadmap.md) | [專案規則](../../AGENTS.md)、[開發流程](../../CLAUDE.md) |

## 接手方式

1. 在路線圖找到要接手的切片，再讀對應邊界章節、程式入口、鄰近測試及受影響的 `CLAUDE.md`。
2. 依賴或呼叫路徑用專案程式圖追查。索引無資料時用相關入口檔和實際測試核對。確認 HTTP、WebSocket、儲存及跨功能依賴，然後才移動程式碼。
3. 每次在路線圖更新公開入口、驗證證據、已知缺口和回滾範圍。詳細行為留在原有設計、API、部署及功能文件。

驗收以使用者行為與資料相容性為準。包含既有路由、權限、HTTP 狀態與欄位、WebSocket 協定、舊儲存資料、2D／3D 操作、進出城與斷線重連。新模組首先在內部替換現有實作，保留原入口供正常呼叫，避免大範圍同步遷移。
