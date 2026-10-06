# web/src/views/

路由對應的頁面元件。

## 關鍵檔案

- `HomeView.vue`：mount 時 `fetch('/healthz')`，用 `NTag` 顯示「檢查中 / 正常 / 無法連線」三種狀態（網路錯誤也算無法連線）

## 慣例與約束

- `<script setup lang="ts">`；檔名 `XxxView.vue`

## 與上層的關係

由 `src/router/index.ts` lazy 載入，顯示在 `App.vue` 的 `<router-view />`。
