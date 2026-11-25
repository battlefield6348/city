# PeachOS 內容來源

- avatars.json：base 包的 60 個穩定頭像 ID，圖檔只有 public/peach/assets/base/messages/avatars 一份。
- relationships.json：base 原始 Threads 摘錄，original_text、game_text、來源、排除原因及 release_enabled 均原樣保留。外部 iini_match_threads_dialogues.json 尚未取得，不能宣稱已交叉核對。
- messageEpisodes.json：依本次使用者補充人設撰寫的虛構前後文，絕不是新取得的網友投稿。中間的 NPC 原句在執行時由 relationships.json 取出。每個 ID 自成已結束的對話；history 另存每位伴侶的兩段甜蜜過往，不取代現有語錄。來源授權與改編發布均需分別確認。
- friendEpisodes.json：損友原句參考使用者提供 UI 圖，其他群組前後文依使用者要求新增、標為虛構，絕非已核實投稿。
- matchDialogues.json：12 人各自的有限分支與後續聊天，不回跳已選過話題，不把文字邀約宣稱為城市實體見面已完成。
- matchProfiles.json：Match 交友探索檔案；部分文字沿用 UI 參考，新增虛構資料待確認，與既有聊天節點分離以保留進度。不加入性別或真實玩家資訊。
- trends.json：只用 3.0 最終包 01–40，game_text／圖片／poll_options／seed_comments／權利及待修欄位保留。不要把舊版索引再匯入一次，也不要改寫 31 來消除與規格的衝突。
