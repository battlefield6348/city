# web/src/

前端原始碼根目錄。

## 關鍵檔案

- `main.ts`：建立 Vue app，掛 pinia 與 router，mount 到 `#app`
- `App.vue`：`n-config-provider`（繁中語系 `zhTW` / `dateZhTW`）+ `n-message-provider` + `n-layout`；頁首左邊是回首頁的「IINI City」，登入後右邊顯示 `UserMenu`；watch `auth.token`，被清掉時若在需登入頁面就導回登入頁
- `api/`：呼叫後端；`stores/`：pinia；`router/`：路由與守衛；`views/`：頁面；`components/`：共用元件

## 慣例與約束

- naive-ui 元件逐一 import（例如 `import { NTag } from 'naive-ui'`），沒有全域註冊
- `@/` 指向本目錄
- naive-ui 的 `n-form-item` 標籤沒有用 `<label for>` 綁輸入框，playwright 的 `getByLabel` 找不到；要用 `.n-form-item` 搭配 `.n-form-item-label` 文字定位

## 與上層的關係

由 `web/index.html` 載入 `main.ts`；建置與 proxy 設定見 `web/vite.config.ts`。
