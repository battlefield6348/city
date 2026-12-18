# web/src/api/

呼叫後端的共用函式與型別。

## 關鍵檔案

- `client.ts`：底層 `request()` 打 `/api${path}`，自動帶 `Authorization: Bearer` 與 `X-Client-Id`（即時同步用）；非 2xx 丟 `ApiError(status, 後端 error 訊息)`；收到 401 且原本有 token 時呼叫 `auth.clear()`。對外三個：`api<T>(method, path, body?)`（JSON，204 回 `undefined`）、`apiUpload<T>(path, file, fields?)`（multipart 欄位 `file`，`fields` 是一起送的其他欄位，S151 績效附件的 `section`）、`apiBlob(path)`（帶 token 下載成 Blob）
- `types.ts`：對應後端 JSON 的型別（`User`〔`avatar` 是城市角色、`color` 是自己的顏色（S35，城市屋頂用），null＝沒選過〕、`Role`＝`admin` / `member` / `viewer`、`ApiToken`〔S152 多 `reviews`：績效評核 token〕），欄位名稱與後端一致用 snake_case
- `sprints.ts`：`Sprint` 型別、`BOARD_COLUMNS`（看板欄位順序，照 Jira 看板 34）、`SPRINT_TYPES`（能排進 Sprint 的類型，跟後端 `checkSprint` 一致）、`BACKLOG` / `toSprintId`（下拉用的 Backlog 代號）、`daysLeft` / `daysLeftLabel`（過了結束日顯示「已到期」）
- `reviews.ts`（S148）：績效型別（`ReviewStatus`、`OemiGrade`、`Ratings`〔S150：核心職能三項＋`overall`，主管用 `items` 逐項對應〕、`WorkItem`、`ReviewSelf`〔S150 條列格式〕、`MyReview`〔S161：面談完成後多 `overall_comment` 整體評價、`member_questions` 成員提出的問題或意見〕）與成員 API（`listMyReviews`、`getMyReview`、`saveMyReview`、`submitMyReview`、`confirmMyReview`）；S149 主管欄位型別（`Prep`、`Interview`、`Goals`、`Confirm`、`ManagerInput`）（`AdminReview.reviewer_id` 給前端判斷是不是開始評核的主管）與管理員 API（`listAdminReviews`、`getAdminReview`、`saveManager`、`reviewAction`）；S151 附件：`ReviewAttachment`、`AttachmentSection`（`work`／`notes`）、`myReviewBase(year)`／`adminReviewBase(userId, year)`（API 前綴，成員與管理員共用同一組附件函式）、`listReviewAttachments`、`reviewAttachmentPath`、`uploadReviewAttachment`、`deleteReviewAttachment`
- `issues.ts`：單的型別（`IssueSummary`〔清單才有 `children_total`、`children_done`、`epic_key`、`child_assignee_ids`（S78：子項目的負責人 id，負責人篩選把子任務也算進去用）〕、`IssueDetail`〔多 `parent_summary?`〕、`IssueLink`）、中文／Jira 顯示名稱（`TYPE_LABELS`、`STATUS_LABELS`、`PRIORITY_LABELS`、`LINK_LABELS`）（`STATUS_LABELS`、`PRIORITY_LABELS` 是從 `issues/issueMeta.ts` re-export，顏色與名稱的單一事實來源在那裡；已沒有 `STATUS_TAG`，要畫標籤用 `StatusTag`）、`toOptions`（轉成下拉選項）、`parentTypesFor`（跟後端 `issue.CheckParent` 一致，改規則要兩邊一起改）、`hasStoryPoints`（能填點數的類型：大型工作以外，跟後端 `Type.HasPoints` 一致；`IssueSummary.story_points` 是 `number | null`，null＝未估）

## 慣例與約束

- 頁面不直接用 `fetch` 打 `/api`，一律走 `api()` / `apiUpload()` / `apiBlob()`（`views/HomeView.vue` 打的是 `/healthz`，不在此限）
- 錯誤顯示直接用 `(e as Error).message`，後端訊息已是中文

## 與上層的關係

`client.ts` 依賴 `stores/auth` 取 token；401 清掉登入狀態後，由 `App.vue` 的 watch 導回登入頁。

- S195：`User.age_gate?`（adult／minor，沒帶＝尚未確認，只有 /me 會帶）。
- S225：`User.team_id`、`TeamTheme`（`default`／`cyberpunk`／`magic`（S229 魔法學院城）／`titan`〔S231 巨人城〕，跟後端 `user.Themes` 同一批）、`Team`（`GET /teams`）。
- S237：`User.scout_uniform`（選了要穿調查兵團制服；只有 `titan_slayer` 的人能開）。

- S239：`lab.ts` 實驗室學習紀錄（`LabLessonRecord`、`LabMemberRecord`、`getMyLabProgress`、`getAllLabProgress`〔管理員〕、`putLabProgress`）。
- S247：`lab.ts` 多 `getMyTraining`（`GET /me/training`：`Training`＝職類、是不是新人、結業了沒、各必修課 `TrainingLesson`〔看完、練習答對幾題／要幾題、完成〕；新人全部完成時後端這支順便結業）。

- S246：`types.ts` 的 `Role` 多 `newcomer`（新人）、`Track`（六種職類）、`User.track`／`User.graduated_at`。

- S250 User.repulse_cast 是曉之披風解鎖狀態，cloud_cloak 是穿戴狀態。
- GitHub Pages 展示版：`demo.ts`（`STATIC`＝`VITE_STATIC=on`）時 `client.ts` 的 `api()` 不打後端，改由 `demoApi()` 回隨機工單／成員／Sprint，不支援的端點丟 `ApiError(501)`；`teams` 列出每種城市主題、`DEMO_CITIES` 給 CityView 的「城市風格」選單，`/people`、`/users` 的 `team_id` 一律是網址 `?team=` 那座城（全部工單都蓋在目前這座）；`request()`（上傳、下載）直接丟 501。`stores/auth` 預設 token、`realtime.start` 不連線。部署見 `docs/deploy.md`。
