# web/src/components/

跨頁共用的元件。

## 關鍵檔案

- `UserMenu.vue`：頁首右側的使用者選單（顯示名稱 → 成員管理〔僅 admin〕、API Token、選擇角色〔檢視者不顯示：角色只有走進城市才看得到，檢視者不能走進城市；遊玩模式關閉（S52，`PLAY`）時也不顯示〕、選擇顏色〔S35，同樣檢視者不顯示：檢視者不會被指派單〕、修改密碼、登出）；`onSelect` 用 switch 依 key 分派，登出是 `auth.logout()` 後 `router.replace` 到登入頁（不留在瀏覽紀錄）
- `AvatarModal.vue`：選城市角色對話框（S24），`v-model:show` 控制開關；12 格預覽圖（`@/city/avatars` 的 `AVATARS`、`avatarPreviewUrl`），目前用的那格有框線（`aria-pressed`，沒選過時是依 id 輪到的那個），點了就呼叫 `auth.setAvatar` 存；選過才顯示「恢復預設（依帳號分配）」（送 null）；playwright 用 `data-testid="avatar-<名稱>"` 定位
- `ColorModal.vue`：選自己的顏色對話框（S35，使用者要求自由選色）：`NColorPicker`（只有 hex、不能調透明度，`data-testid="color-picker"`），打開時帶入目前的顏色（沒選過是 `colorOf` 依 id 分配的），「儲存」（`color-save`）呼叫 `auth.setColor` 後 `people.refresh()`（自己造成的即時通知會被忽略，不重抓的話自己的城市不會馬上變色），選過的人多一個「恢復預設（依帳號分配）」送 null
- `ChangePasswordModal.vue`：修改密碼對話框，`v-model:show` 控制開關；新密碼要輸入兩次，打 `PUT /api/me/password`

## 慣例與約束

- 用到 `useMessage()` 的元件必須在 `App.vue` 的 `n-message-provider` 之內

## 與上層的關係

由 `App.vue` 使用（`UserMenu`），`UserMenu` 再內嵌 `ChangePasswordModal`、`AvatarModal`、`ColorModal`。
