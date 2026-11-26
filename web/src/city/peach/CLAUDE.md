# PeachOS App 與本機狀態

- S190：`state.ts` 新增獨立 Hop App，圖示 `public/peach/hop.svg`、內容由 `hop/HopApp.vue` 插槽提供；Messages、Match、Moment 的素材與資料沒有再次匯入。

- `state.ts` 註冊 App 與手機偏好；`navigation.ts` 接手機返回，不自行重建路由或手機外殼。Messages 的入口和既有 Match／Moment 同樣限遊玩模式、可編輯角色。
- `assets.ts` 提供素材路徑、固定頭像及發布判斷。頭像按穩定身份雜湊，不依性別、優先級或排序重新分配。只匯入 base／trends 兩包，不再匯入獨立舊頭像包。
- `messages.ts` 使用 `data/relationships.json` 唯一來源（原 MATCH ID 不改名），排除 game_text 為 null 的條目。按帳號保留接收／已讀 ID，後續條目每 90 遊戲分鐘出現；媽的 01／02／03 問候圖僅在對應遊戲早午晚出現，其餘長輩圖保留但不排程。損友「幹不揪」依 UI 參考及使用者本輪確認納入。另依使用者授權增加家族／下班／吃飯群組的虛構聊天，不冒充投稿。
- 每位伴侶先預設兩段過去互動（共 34 段），原 ID 與現有語錄保留，按遊戲時間排序。使用者要求自然、有前因且已結束的對話，並明確指定玩家是腳踏多條船、很會哄人的時間管理大師。`data/messageEpisodes.json` 是另存的虛構前後文，`messageLines` 在中間放回未修改的原 game_text；不同來源不拼接為同一段。有些對話停在玩家最後一句，不保證雙方和好。來源與改編標記保留內部；依使用者要求不在聊天介面放來源、開發預覽或生成圖說明。
- `MessagesApp` 點進對話先呈現開場及對方第一句，接續在輸入列逐字打出玩家回話、自動送出，再播放對方打字與來訊。進度按帳號／訊息 ID 保存，切走停播、重開接續；減少動態偏好直接呈現全文。這是已排入遊戲時鐘內容的視覺播放，不用現實時間決定 NPC 發文。群組標發話者，來源與開發提示不放進聊天介面。
- `MatchApp` 保留既有 profile ID／storyKey 和分支聊天；`data/matchProfiles.json` 提供探索頁名字、簡介、興趣及三個個人問答，不再拿聊天選項冒充個人問答。第一人的座右銘／約會／狀態沿用參考圖，其餘新增虛構草稿仍待使用者確認。探索名單 12 人。12 張生活照按人物獨佔：棒球帽人物五張一組，其餘七張各自獨立；四位未有相符生活照的角色只用固定頭像，不借別人的照片。不顯示性別。新檔案及照片尚只在開發模式呈現。`matchDialogues.json` 是每人獨立開場、回應與兩段有限劇情；`availableChoices`／`visitedNodes` 記住已走節點，不能回跳舊問題，舊只有 log 的存檔也會回推已選項目。`nextMatchVariant` 使用帳號計數器改變重新配對的開場，不依現實日期或時間。
- `localMoment.ts` 沿用 `iini.peach.city.moment.2.<account>`，原 1–7 ID、收藏、隱藏、使用者留言保留。Trends 使用原 TREND ID 並固定數字 ID 1000+編號；每 30 遊戲分鐘一則，從首次進入的遊戲日開始，不用 Date.now、現實日期或天氣作為發文觸發。既有早安／午餐窗口保留，天氣只調推薦順序。
- 新貼文按讚／投票／留言從零開始；素材 seed_comments 依貼文後每 30 遊戲分鐘進場，作者是其他虛構市民，不宣稱是真實投稿。按帳號保存追蹤與單一投票。MomentMedia 支援原比例單圖、多圖橫滑與投票。
- 正式版過濾未核准 Threads／Trends／改編內容，連先前存在 localStorage 的預覽也會過濾；不得把 release_enabled／enabled_in_production 預設改 true。素材來源、授權及原 manifest 在 docs/peachos-assets，生成圖不宣稱是 CC0 或遊戲截圖。
- TREND-031 原文含真實地名，與主提示詞衝突；保留原文但暫不顯示，不自行改掉原句或去掉虛構標記。25–30 新構圖、28 雞排、29 3D、32 跑步機數據仍未完成。
- 驗證使用 `npm test -- src/city/peach` 和 `VITE_PLAY_MODE=on npm run build`。瀏覽器驗入口／返回、聊天、照片切換、問答、配對、投票、追蹤、留言、深色及小尺寸。不得以隔離手機掛載測試宣稱整座城市或雙人遊玩已驗收。
