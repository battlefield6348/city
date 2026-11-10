# web/src/stats/

管理員統計頁（S120，`views/StatsView.vue`）用到的純函式。

- `memberStats.ts`：`memberRows`（平均＝期間內完成 ÷ 參與 Sprint 數，沒參與是 `null` 不是 0，免得被當成最差）、`FEW_SPRINTS = 3`（參與少於 3 個 Sprint 標「資料較少」；不叫「新成員」：有些部門比較晚才開始用 Sprint，使用者 2026-11-10）、`sortMembers`（成員表排序；預設依名字〔英文開頭的在前，中文用 `Intl.Collator('zh-Hant')` 照筆畫在後〕，使用者 2026-11-10 為求公平決定；數字欄沒有值的排最後）、`percent`
- 不做名次與綜合分數（使用者 2026-11-10 決定：怎麼解讀由管理員判斷，數字只並列可排序）
- `memberStats.test.ts`：平均、資料較少、排序、比例
