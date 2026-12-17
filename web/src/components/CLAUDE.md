# web/src/components/

跨頁共用的元件。

## 關鍵檔案

- `FilterBar.vue`：篩選列的共用版面（S70；S86 起看板、Backlog、單三頁共用）：`fields` slot 放搜尋框與下拉、`shortcuts` slot 放快捷按鈕（指派給我、未指派、清除篩選）、`view` slot 放開關（`ViewOptions`，固定在快捷列最右邊）；兩個都沒放就不畫這一列；跟下面內容的間距（`margin-bottom: 20px`）也由它決定，頁面不要再自己加（S86 使用者要求三頁上方間距一致；`divided` 分隔線拿掉了）；子元件用 class 決定寬度——搜尋框 `filter-search`（240～340px）、下拉 `filter-select`（165px，最小 145px）、負責人這種要寬一點的再加 `filter-select--wide`（220px）；手機版（700px 以下）搜尋框撐滿、下拉可放大。寬度用 `:slotted()` 控制，所以 class 名稱是約定，改名要連同三頁一起改。要新增有篩選列的頁面就用它，不要自己寫一份 CSS（架構測試會擋）
- `PageHeading.vue`（S86）：頁面標題，看板、Backlog、單共用：`title` 一行（22px）、預設 slot 是下一行的說明小字（12px，日期、張數、點數）、`actions` slot 是靠右的按鈕；`margin-bottom: 12px`。架構測試擋 `<h2>` 出現在它以外（成員管理、API Token 頁在 baseline，待整理）。放在 flex 有 `gap` 的容器裡時（單清單），頁面要把它和 `FilterBar` 的 margin 扣掉 gap，三頁的位置才會一樣
- `ViewOptions.vue`（S86）：篩選列右邊的一排開關（放 `FilterBar` 的 `view` slot），子項目是 `<label class="view-option"><n-switch/>文字</label>`；**攤開不收進選單**（使用者要常用的一眼看得到）；三頁順序固定：包含已完成 → 依大型工作分區塊 → 展開子任務 → 子任務負責人也算，各頁只放用得到的
- `UserMenu.vue`：頁首右側的使用者選單（顯示名稱 → 成員管理〔僅 admin〕、API Token、選擇角色〔檢視者不顯示：角色只有走進城市才看得到，檢視者進不了城市；遊玩模式關閉（S52，`PLAY`）時也不顯示〕、選擇顏色〔S35，同樣檢視者不顯示：檢視者不會被指派單〕、修改密碼、登出）；`onSelect` 用 switch 依 key 分派，登出是 `auth.logout()` 後 `router.replace` 到登入頁（不留在瀏覽紀錄）
- `AvatarModal.vue`：選城市角色對話框（S24），`v-model:show` 控制開關；12 格預覽圖（`@/city/avatars` 的 `AVATARS`、`avatarPreviewUrl`），目前用的那格有框線（`aria-pressed`，沒選過時是依 id 輪到的那個），點了就呼叫 `auth.setAvatar` 存；選過才顯示「恢復預設（依帳號分配）」（送 null）；playwright 用 `data-testid="avatar-<名稱>"` 定位
- `ColorModal.vue`：選自己的顏色對話框（S35，使用者要求自由選色）：`NColorPicker`（只有 hex、不能調透明度，`data-testid="color-picker"`），打開時帶入目前的顏色（沒選過是 `colorOf` 依 id 分配的），「儲存」（`color-save`）呼叫 `auth.setColor` 後 `people.refresh()`（自己造成的即時通知會被忽略，不重抓的話自己的城市不會馬上變色），選過的人多一個「恢復預設（依帳號分配）」送 null
- `ChangePasswordModal.vue`：修改密碼對話框，`v-model:show` 控制開關；新密碼要輸入兩次，打 `PUT /api/me/password`

## 慣例與約束

- 用到 `useMessage()` 的元件必須在 `App.vue` 的 `n-message-provider` 之內

## 與上層的關係

由 `App.vue` 使用（`UserMenu`），`UserMenu` 再內嵌 `ChangePasswordModal`、`AvatarModal`、`ColorModal`。

- `SummonPrompt.vue`（S136）：管理員在冒險者公會召回所有人時，不在城市頁的人跳一則通知（naive-ui `message`，15 秒、可關）加「前往」按鈕（`router.push({ name: 'city', query: { guild: '1' } })`，CityView 載好就打開公會）；在城市頁、檢視者、自己召回的不跳；`App.vue` 掛在 `n-message-provider` 裡面（同 `CompletionPrompt`）

- `CityLoadingTips.vue`（城市 loading 的探索提示，`CityView` 在遊玩模式的載入畫面用）：文案在 `city/loadingTips.ts` 的 `LOADING_TIPS`；每次載入照 `tipOrder` 洗牌、避開上次開頭（localStorage `iini.city.tip`，讀寫包 try/catch），5 秒輪播、「下一則」手動切換後重新計時。文案原則見 `docs/designs/2026-11-13-city-loading-tips.md`
- S197：`AvatarModal` 多一格「調查兵團」（`data-testid="avatar-scout"`，送 `scout`），`auth.user.titan_slayer` 是 false 時鎖住並寫怎麼解鎖。
- S237：`AvatarModal` 解鎖調查兵團（`titan_slayer`）的人多一個「穿調查兵團制服」開關（`data-testid="avatar-uniform"`，`toggleUniform` → `auth.setScoutUniform`）：任何角色都套上制服與披風；目前角色就是調查兵團時一定穿、開關停用（`scoutChosen`）。開關只換外觀，不給立體機動裝置與馬。

- `MentionBell.vue`（S240）：導覽列標記鈴鐺，`GET /me/mentions` 未讀數徽章、彈出清單（`data-testid` `mention-bell`／`mention-item`），點一則標已讀並開 `{ name: 'issue' }`、「全部已讀」；`onMention` 事件重抓，比對上次看過的 id 對新的未讀跳 `message`（`mention-toast`，10 秒、「查看」），第一次載入不跳；`seq` 只採用最後一次重抓（標已讀後的重抓和推回的事件會同時跑）。

- S250 AvatarModal 的曉之披風開關在首次施放神羅天征後可用。穿上時暫時覆蓋調查兵團外觀，保留原選擇。
