# 城市 loading 探索提示

狀態：已實作，未發布。2026-11-13 使用者確認語氣與內容原則。

## 行為

首次進城的 loading 進度條下方顯示一則提示，隨機起始、每 **5 秒**輪播；可按「下一則」，手動切換後重新計時。loading 結束時銷毀計時器。不延長原本載入時間。僅遊玩模式顯示。

## 文案原則

- 只提示已接上入口、玩家能觸發的功能；文件裡的規劃、純裝飾不列入。
- 不重複 HUD 上的 Q、走路、上下車、聊天與視角切換說明。
- 使用台灣玩家自然的語氣，含蓄、有職場共鳴；不把每句都塞滿流行語。
- 每則都保留可執行的線索：去哪裡、找什麼、可以做什麼，不能只剩氣氛。
- 八卦山的「鬼」涵蓋職場八卦、工作上的怪事與各種「鬼」，不能寫成單純恐怖故事。
- 使用者確認的樣板：**有些事，會議紀錄不會寫**／「白天那些不好說的奇人奇事，到八卦山傳聞板留一則。懂的人，自然會懂。」

## 互動核對

| 提示主題 | 已存在的入口與效果 |
|---|---|
| 揪朋友賽車 | `CityRaceApp`、`useCityRace` 發起、加入及開賽 |
| 秘技 | `CityScene.onKeyDown` → `konami` → `startKaiju`，走路時觸發 |
| 溫泉告示牌 | 走近按 E → `scanSpringBoard` → `CitySpringScan` → `soakFromBoard` 入池 |
| 八卦山留言 | `interactLeisure` → `CityGossip` 留言；手機閱讀不能發文 |
| 花叢落地 | `parachute.landing` → cushion → `burstLeaves`、安全落地與 `dropSnackAt` |
| 敲販賣機 | 拳頭互動 → 主機判斷機率／冷卻 → 掉出可拾取零食 |
| 參拜補血 | 各聖地完成動作 → `bless` → `blessed`；受冷卻限制 |
| 御神籤綁籤 | `CityShrine.tie` → `shrineRite('tie')` |
| 繪馬 | `CityShrine` 選工單、寫目標 → 瀏覽器保存並更新場景繪馬 |
| 念珠 | `CitySansa` 撥珠、顯示待回顧老工單、可打開工單 |
| 教堂借火 | 其他玩家已有蠟燭、燭台未滿時可借火 → `lightCandle` |
| 金字塔墓室 | `CityPyramid` 推開石棺 → `openTomb`、顯示老工單 |
| 山腳車款 | 八卦山腳車位的汽車／機車使用既有上下車與駕駛流程 |

正式文案集中在 `web/src/city/loadingTips.ts`，輪播在 `web/src/components/CityLoadingTips.vue`。新增提示需一起核對互動接線，不以文件中「預計」的內容作為依據。

驗證：瀏覽器原生元件預覽確認手動換則、5 秒自動輪播與手機排版；完整場景的 loading 生命週期與原本進度條共用。
