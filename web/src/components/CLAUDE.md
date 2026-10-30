# web/src/components/

跨頁共用的元件。

## 關鍵檔案

- `UserMenu.vue`：頁首右側的使用者選單（顯示名稱 → 成員管理〔僅 admin〕、API Token、選擇角色〔檢視者不顯示：角色只有走進城市才看得到，檢視者不能走進城市〕、修改密碼、登出）；`onSelect` 用 switch 依 key 分派，登出是 `auth.logout()` 後 `router.replace` 到登入頁（不留在瀏覽紀錄）
- `AvatarModal.vue`：選城市角色對話框（S24），`v-model:show` 控制開關；12 格預覽圖（`@/city/avatars` 的 `AVATARS`、`avatarPreviewUrl`），目前用的那格有框線（`aria-pressed`，沒選過時是依 id 輪到的那個），點了就呼叫 `auth.setAvatar` 存；選過才顯示「恢復預設（依帳號分配）」（送 null）；playwright 用 `data-testid="avatar-<名稱>"` 定位
- `ChangePasswordModal.vue`：修改密碼對話框，`v-model:show` 控制開關；新密碼要輸入兩次，打 `PUT /api/me/password`

## 慣例與約束

- 用到 `useMessage()` 的元件必須在 `App.vue` 的 `n-message-provider` 之內

## 與上層的關係

由 `App.vue` 使用（`UserMenu`），`UserMenu` 再內嵌 `ChangePasswordModal`、`AvatarModal`。
