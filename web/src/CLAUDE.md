# web/src/

前端原始碼根目錄。

## 關鍵檔案

- `main.ts`：建立 Vue app，掛 pinia 與 router，mount 到 `#app`
- `App.vue`：`n-config-provider` + `n-layout` 外框，頁首顯示「IINI City」，內容區放 `<router-view />`
- `router/`：路由表；`views/`：頁面元件

## 慣例與約束

- naive-ui 元件逐一 import（例如 `import { NTag } from 'naive-ui'`），沒有全域註冊
- `@/` 指向本目錄

## 與上層的關係

由 `web/index.html` 載入 `main.ts`；建置與 proxy 設定見 `web/vite.config.ts`。
