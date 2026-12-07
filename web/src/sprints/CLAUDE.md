# web/src/sprints/

Sprint 功能專用的元件。

## 關鍵檔案

- `backlogBatch.ts` 獨立篩出可見、未儲存中且有變更的工單。逐張沿用 Done 確認與 PATCH，回傳更新數及單筆錯誤；頁面仍擁有選取、儲存鎖、重新抓取與提示。

- Sprint 紀錄（S220）：`views/SprintHistoryView.vue` 負責畫面，`useSprintHistory.ts` 管理月份、載入、重試、我的工單與過期回應，`historyApi.ts` 負責讀 Sprint、Epic、父單和分批讀子單。日期、Sprint 名稱、分組與點數用 `history.ts` 和 `assigneeWork.ts`。

- `assigneeWork.ts`（S89）：`assigneeWork(parents, children)` 回 `{ items, mismatches }`。有未刪除子任務就只取子任務作個人工作量，沒有才取父單；子任務以父單所屬 Sprint 納入。父單未估、任一子任務未估、合計不同都列入 mismatches，差額不自動歸給任何人。Sprint 總點數仍另以父單 `sumPoints` 計算。Backlog 分組及看板管理員統計共用，有測試。
- `withParents(rows, parents, owned?, children?)`（S95，S100 擴充）：把某人的工作項（`assigneeWork(...).items` 篩過、同父單相鄰）轉成要畫的列 `PersonRow[]`：子任務收進所屬父單 `{ issue: 父單, kids, count, points }`（count、points 是這個人的子任務張數與點數小計），其餘 `{ issue }`（沒有子任務的工作項，parent_key 是不在清單裡的 Epic）。`owned` 是 `ownedWithoutWork(parents, children)` 找出的「有負責人、子任務卻沒一張是他的」父單，畫成 count 0、points 0、`kids` 是全部子任務的標頭（使用者決定）。整份依 `parents` 順序，`kids` 依單號舊到新（`subtaskExpand.numberOf`，跟展開子任務同序）。父單只是顯示，不算進區塊統計。有測試。
- `workload.ts`（S89）：`workloadByAssignee(items)` 依直接負責人回傳工單數、已估點數、未估張數；null 負責人獨立一組，null 點數算未估、0 是已估，小數加總四捨五入到一位。先傳入 `assigneeWork(...).items` 才是子任務分配後的個人統計；不要直接拿父單清單算個人工作量。有測試。

- `CompleteSprintModal.vue`：結束 Sprint 對話框；props `sprint`、`sprints`（候選，只列 `future`）、`unfinished`（未 Done 張數）；未完成的單選擇移到 Backlog 或某個未開始的 Sprint（使用者決定），打 `POST /api/sprints/:id/complete`（限管理員，打開它的「結束 Sprint」按鈕只給 `auth.isAdmin`）；emit `completed`
- `StartSprintModal.vue`：開始 Sprint 對話框；prop `sprint`；`n-date-picker`（`daterange`，`value-format="yyyy-MM-dd"`，`data-testid="start-range"`）選期間，每次打開重設成 `defaultStartRange`；打 `POST /api/sprints/:id/start` 帶 `start_date`、`end_date`（限管理員）；emit `started`
- `dates.ts`：`ymd(date)`（本地時區的 `YYYY-MM-DD`，不用 `toISOString`）；`defaultStartRange(sprint, today?)`：今天起、長度沿用原計畫（end − start），沒有或不合理就 14 天，跟後端 `start` 沒給日期時一致
- `dates.test.ts`：本地日期、預設區間（`npm test`）
- `points.ts`：`sumPoints(issues)` 回傳 `{ total, done }`；沒填點數的單不計入，「已完成」只算 Done（使用者決定）；加總後四捨五入到一位小數（避免浮點誤差）
- `points.ts` 的 `childPointsCheck(parentPoints, children)`：Story 詳細面板比對子任務點數合計；子任務都沒填回 null（不比對），否則回 `{ total, matches }`，Story 未估算不一致（使用者決定只提示、不擋存檔）
- `filter.ts`：`NEEDS_CONFIRM`（待確認）與 `MAX_LABEL_LEN`（每個標籤最多 50 個字，跟後端一致，前端的標籤輸入與還原篩選都用它）；`matchesAssignee(id, selected, me)`（看板與 Backlog 共用負責人 OR 篩選）、`matchesFilter(issue, filter, me)`、`BacklogFilter`（`types`、`statuses`、`labels` 多選，空陣列＝不限，`labels` 是單有任一個選中的就符合；`assignee`：某人 id、`'me'`、`'none'`〔未指派〕的多選陣列，空陣列＝不限、任一選項符合即符合（S51-4））；`NEEDS_CONFIRM`（`'待確認'`，`iini-story` 開單時標註需求未確認的標籤）與 `needsConfirm(labels)`（有沒有這個標籤，Backlog 用來標醒目列）；`me` 是 null 時「我的」不對到任何單（不然會對到未指派的）；`filter.test.ts` 測這些；S76 起 `BacklogFilter` 多了 `epics`（專案＝大型工作的篩選，單號或 `none`，比對交給 `issues/epicFilter` 的 `matchesEpic`，所以傳給 `matchesFilter` 的單要帶 `epic_key`）；S61 起有 `q`（`matchesFilter` 比對 `key` 與 `summary`），`emptyBacklogFilter()`、`parseBacklogFilter(raw)`（還原 localStorage 的值，型別不對或選項已不存在的丟掉，有測試），`pruneAssignee(selected, canEdit, validIds)`（還原後的負責人再過濾：沒有編輯權限丟掉「我的」，不在成員清單的帳號丟掉；Backlog 在 `load()` 載入成員後呼叫）
- 負責人篩選含子任務（S78，在 `filter.ts`）：`matchesAssigneeDeep(i, selected, me, withChildren = true)`——單本身的負責人符合、或任一子任務（清單回應的 `child_assignee_ids`）的負責人符合都算；「未指派」只看單本身；`matchedByChildren` 是「單本身不符合、靠子任務才命中」，Backlog 與看板會把這樣的單**自動展開、只列符合的子任務**（`subtaskExpand.ts`，S79；S78 原本是在列上標文字，S79 換成展開）；`withChildren` 是個人偏好 `assigneePrefs.includeSubtasks`（S79 的「子任務負責人也算」開關），關掉就只比對單本身、也不會自動展開；`matchesFilter` 已改用它。有測試
- `subtaskExpand.ts`（S79）：Backlog 與看板「展開子任務」的規則，純函式。`expansionMode(issue, { override, expandAll, autoMatch })` → `closed`（收起）／`matches`（負責人篩選靠子任務才命中的單，自動展開、只列符合的子任務）／`all`（全部）；沒有子任務永遠 `closed`；手動點的結果（`override`）贏過自動規則。`visibleChildren(all, mode, selected, me)`：`matches` 只留負責人符合篩選的，「未指派」不算（只剩未指派時 named 是空陣列，而 `matchesAssignee` 把空陣列當全部，所以要先擋）；`groupByParent(list, parents)`：一次取回多張 Story 的子任務後依 `parent_key` 分回各張（每個要求的單號都有一筆、子任務依單號舊到新）。有測試
- `assigneePrefs.ts`（S79）：`parseAssigneePrefs`——負責人篩選的個人偏好 `{ includeSubtasks }`，預設開、只有明確存 false 才關；Backlog 與看板共用（`useFilterPrefs('assignee', …)`，依帳號記住），**不是篩選條件，「清除篩選」不會重設它**。有測試
- `SubtaskAssigneeSwitch.vue`（S86）：「子任務負責人也算」開關，看板與 Backlog 共用（放在 `ViewOptions` 最後）；`v-model:value` 是 `assigneePrefs.includeSubtasks`，`selected` 是目前的負責人篩選：沒選人或只選「未指派」時停用、**畫成關**（保留原值會是淡綠色像開著，使用者看不懂），滑過去說明原因；偏好本身不動，選了人就恢復
- `sprintField.ts`：詳情的 Sprint 欄位用（S77）：`SPRINT_STATE_LABELS`、`sprintFieldOptions(sprints)`（Backlog 加進行中、未開始的 Sprint，進行中排前面，標籤帶狀態，已結束不能選）、`sprintFieldValue(sprintId, sprints)`（不在進行中或未開始的 Sprint 就是 Backlog）；有測試 `sprintField.test.ts`
- `order.ts`：`byPriority`（優先度高到低、同優先度單號舊到新）與 `byDoneLast`（S69，已完成的沉到最下面，各自再照 `byPriority`），Backlog 區塊內排序用；有測試 `order.test.ts`
- `selection.ts`：`visibleSelection(selected, sections, collapsed)`（S58 審查）回傳「現在看得到的勾選」＝區塊沒收合、而且在該區 `shown`（符合篩選）裡；Backlog 的「已勾選 N 張」與拖曳整批搬移只算這些，隱藏的勾選仍留在 `selected`（有測試 `selection.test.ts`）
- `points.test.ts`：加總、未估不計入、小數誤差、子任務合計比對（`npm test`）

- `history.ts`（S220 Sprint 紀錄）：`sprintRange(sprint, today?)`（結束照計畫結束日 `end_date`——使用者 2026-12-01 決定，晚按結束不把工單拉進下個月；沒有 `end_date` 才用 `completed_at` 那天，進行中的算到今天；未開始回 null）、`sprintsInMonth(sprints, "YYYY-MM")`（跟月份重疊的，照開始日排）、`crossesMonth`、`groupByProject(rows, epics)`（照 `epic_key` 分組、點數加總四捨五入一位，名稱照中文排，「沒有專案」最後）；`history.test.ts`

- `backlogApi.ts` 載入 Backlog，與 `historyApi.ts` 共用 `sprintIssuesApi.ts` 的 Sprint 工單和子任務查詢。
- `useBacklogReload.ts` 管理載入版本、卸載和即時更新排程。編輯或儲存期間延後背景重載，過期結果不套用到畫面。

## 慣例與約束

- naive-ui 下拉的 value 不能是 `null`：Backlog 用 `@/api/sprints` 的 `BACKLOG`（字串 `'backlog'`）代表，送後端前用 `toSprintId` 轉回 `null`

## 與上層的關係

由 `views/BoardView.vue`、`views/BacklogView.vue`、`views/SprintHistoryView.vue`（`history.ts`、`assigneeWork`）使用（`filter.ts` 看板與 Backlog 共用）；`childPointsCheck` 由 `issues/IssueDetail.vue` 使用。
