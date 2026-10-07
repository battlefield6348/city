# web/src/

前端原始碼根目錄。

## 關鍵檔案

- `main.ts`：建立 Vue app，掛 pinia 與 router，mount 到 `#app`
- `App.vue`：`n-config-provider`（繁中語系 `zhTW` / `dateZhTW`）+ `n-message-provider` + `n-layout`；頁首左邊是回首頁的「IINI City」與登入後才顯示的導覽（城市、看板、Backlog、單），右邊是 `UserMenu`；watch `auth.token`，被清掉時若在需登入頁面就導回登入頁
- `api/`：呼叫後端；`stores/`：pinia；`router/`：路由與守衛；`views/`：頁面；`components/`：跨功能共用元件；`issues/`：單功能專用元件；`sprints/`：Sprint 功能專用元件；`city/`：3D 城市

## 慣例與約束

- naive-ui 元件逐一 import（例如 `import { NTag } from 'naive-ui'`），沒有全域註冊
- `@/` 指向本目錄
- naive-ui 的 `n-form-item` 標籤沒有用 `<label for>` 綁輸入框，playwright 的 `getByLabel` 找不到；要用 `.n-form-item` 搭配 `.n-form-item-label` 文字定位
- naive-ui 繁中語系的 `n-popconfirm` 按鈕文字是「確定 / 取消」；選下拉選項要完全比對（「High」會先對到「Highest」）；`innerText` 讀不到 input 的值（日期、標題），要用 `inputValue()`；頁面上有多個下拉時，選項要用 `.n-base-select-option:visible` 找，收起來的選單裡也有同名選項
- Vue template 裡的箭頭函式型別標註不能用 `typeof X`（會被當成 JS 的 typeof），要寫字面型別，例如 `(v: number | 'backlog') => ...`

## 與上層的關係

由 `web/index.html` 載入 `main.ts`；建置與 proxy 設定見 `web/vite.config.ts`。
