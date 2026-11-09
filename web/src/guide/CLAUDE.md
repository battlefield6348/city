# 工作指南與導覽（S110）

- 所有文字使用繁體中文，先說用途再給短例子；讓第一次用工作管理工具的人也看得懂。團隊用大型工作區分專案，不用職務決定票種。
- `articles.ts` 是八篇文章與分類的單一來源，正文為 Markdown；`issueTypes.ts` 是六種票種短說明、問題與範例的單一來源。`search.ts` 也搜尋共用票種內容。Feature 的團隊分界尚未定案，不自創限制。
- `IssueTypeHelp.vue`：新增視窗用 choice 模式，只顯示一句用途；描述編輯用 writing 模式，展開才有問題、範例與另開指南。不覆寫草稿、不加必填。
- `tours.ts` 放步驟、路由與角色條件；`GuidedTour.vue` 通用引擎；`GuideTourHost.vue` 是 App 內的完整導覽入口。完整導覽主動開始，`tourState.ts` 協調所有導覽不重疊。
- `GuidePracticePanel.vue` 僅改本機狀態，禁止引入 API 或業務資料寫入。檢視者沒有建立／修改練習。
- `useGuidePrefs.ts` 使用 safeStorage、保存狀態與步驟並相容 S109 的 `1`；GuideTourHost 的排序教學保留 S109 舊 key；所有教學入口集中 GuideView 的新手教學區，頁面不再使用排序選單，有變動才直接顯示恢復預設按鈕。詳細行為與儲存範圍見 `docs/designs/2026-11-09-guide-center.md`。

- `GuideAnnouncement.vue`／`useGuideAnnouncement.ts`：已上線團隊的一次性提示，查看指南／知道了／直接進指南會關閉書本圓點與卡片；按帳號存在目前瀏覽器，不跨裝置。

- `workExamples.ts` 集中八種工作面向的具體案例（含 PM／QA）；每例都有標題、工作與完成條件，子任務有父工單，Epic 共用專案範例。`WorkExamples.vue` 供指南／描述提示／導覽共用；搜尋包含全部案例。
