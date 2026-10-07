# web/src/city/

3D 城市：佈局計算（純函式）與 Three.js 場景。

## 關鍵檔案

- `layout.ts`：`layoutCity(issues)` → `{ districts, buildings, width, depth }`；`STAGE_BY_STATUS`、`STAGE_LABELS`；尺寸常數 `CELL`、`BUILDING_SIZE`
- `layout.test.ts`：同資料排出同城市（跟輸入順序無關、不重疊、在街區內）、樓層數、狀態對應外觀（`npm test`）

## 慣例與約束

- 對應（設計文件「假設」）：大型工作＝街區；Story / Task / Bug / Feature＝建築（一格一棟）；子任務不是建築，是樓層；父層不是這批資料裡的大型工作的建築歸「未分類」（`districtKey: null`）
- 樓層：總樓層 = `children_total`（沒有子任務算 1 層）；蓋好的樓層 = `children_done`（沒有子任務時 Done 才算 1）。所以輸入要用清單 API 的回應（只有清單帶子項目數）
- 外觀：To Do→`lot` 空地、IDEA→`scaffold` 鷹架、In Progress→`construction` 施工中、IN REVIEW→`review` 驗收中、Done→`done` 完工
- 排列：街區依建築數由多到少（一樣多依單號，「未分類」排同數量最後），每個街區排成接近正方形的格子，街區之間留道路，用 shelf packing 一排一排擺、整座城市以原點為中心；建築依單號排。改排列規則時 `layout.test.ts` 的街區順序要跟著改
- 這裡只算座標，不碰 Three.js；畫面相關的東西放場景

## 與上層的關係

輸入是 `@/api/issues` 的 `IssueSummary[]`；由 `views/CityView.vue`（S7-2）使用。
