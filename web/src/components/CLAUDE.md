# web/src/components/

跨頁共用的元件。

## 關鍵檔案

- `UserMenu.vue`：頁首右側的使用者選單（顯示名稱 → 成員管理〔僅 admin〕、API Token、修改密碼、登出）；`onSelect` 用 switch 依 key 分派，登出是 `auth.logout()` 後 `router.replace` 到登入頁（不留在瀏覽紀錄）
- `ChangePasswordModal.vue`：修改密碼對話框，`v-model:show` 控制開關；新密碼要輸入兩次，打 `PUT /api/me/password`

## 慣例與約束

- 用到 `useMessage()` 的元件必須在 `App.vue` 的 `n-message-provider` 之內

## 與上層的關係

由 `App.vue` 使用（`UserMenu`），`UserMenu` 再內嵌 `ChangePasswordModal`。
