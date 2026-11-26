# web/src/guild/brawl/

公會地下城橫向闖關（S190）：雕像園小徑盡頭的樓梯（`world.ts` 站點 `dungeon`）按 E 進來，開房或加入（最多 4 人；等開局時在第 0 段暖身區活動），2D 帶狀捲軸往右一段一段打下去。規格見主設計文件 S190。

## 關鍵檔案

- `rules.ts`（`rules.test.ts`，純函式）：數值與規則。升級三選一（`rollUpgrades`、`applyUpgrade`：Boss 段加倍、移速與絕招強化有 `CAP`）、掉落（`rollDrop`：小兵 10%、木桶 15%、Boss 必掉）、傷害（`hit`：友軍 `FRIENDLY` 30%、最少 1）、絕招（`specialPower(k, bonus, v)`：強化加範圍與傷害，護盾加持續時間；分支 `VARIANT_LABEL`／`VARIANT_SHAPE`，每種卷軸兩招：豪火球／爆炎、雷閃／落雷、旋風／狂風、護盾／治癒；打法 ball〔火球是 `Shot` 的 `fireball`，`left` 飛完或碰到人 `stepShots` 回報，target null＝飛到最遠，原地 `aroundBox(area)` 爆〕、around、dash〔人一閃到停止點，`sim.lineBox` 打中間一排〕、guard、heal、push〔畫面裡的敵人照在我哪邊推到畫面那邊邊緣，靠 `hits` 的擊退量，線上上限 ±400〕）、倒地（`zeroHp`：同一段第三次直接幽靈；`wiped`：沒人站著就結算）、每段敵人（`stageSpawns`：照段數與人數）、碎嘴 `CHATTER`、固定種子亂數 `rng`
- `sim.ts`（`sim.test.ts`，純函式）：座標 x 往右、y 地面深度 0～`DEPTH`、z 離地高度；第 n 段戰場從 `n*SEG` 起寬 `ARENA`（兩個畫面）。`stepFighter`（走、跳、三段連擊 `COMBO_WINDOW`、跑步 `run`〔使用者：連按兩下持續跑、放開也繼續、按反方向才停；被打、地面出手也停；按下放開可能落在同一格，所以看 `Input.tap` 不只看 `dx`〕、A 丟飛鏢〔`STAR_DAMAGE` 比近戰弱、`STAR_COOLDOWN` 冷卻、無限；手上拿著東西時 A／Z 都是丟那個〕、丟、放絕招；回傳這格的出手事件，判定只在 `HIT_AT` 那格一次）、`frontBox`／`aroundBox`／`inBox`、`stepEnemies`（近戰走向最近站著的人、前搖 `windT` 後判定；遠程保持距離丟石頭；只理 `life: 'up'`）、`stepShots`、`viewX`（鏡頭各自跟著自己、夾在能走的範圍裡；使用者：不要把所有人鎖在同一個畫面，隊友可以走出我的視窗）
- `wire.ts`（`wire.test.ts`）：線上格式，**別人送的不可信**：數字要有限、陣列有上限、枚舉不認得整則丟（`parseMsg`），角色不認得換 null。兩條管道：城市廣播的 `{brawlLobby: {room, host, open, n}}`（房主每秒一則，樓梯前的房間清單；**`room` 是伺服器上的房號，換主機後跟 `host` 不同，加入要用 `room`**）、同房的 `sendBrawl`（伺服器只轉同房，見 `api/internal/realtime`）
- `session.ts`：一局的狀態 `s` 與流程。房號＝開房的人當時的連線編號；房主電腦當主機（算敵人、投射物、掉落、段數流程 fight → pick → go，`WorldWire` 每 100 毫秒廣播）；主機斷線或 5 秒沒消息，剩下的人裡連線編號最小的接手（`migrate`，從最後一份世界 `hostFromWorld` 接著跑）。每個人算自己的角色：打中敵人送 `hits` 給主機扣、打中隊友送 `ff` 給對方自己扣（冒碎嘴，`CHATTER_GAP` 秒一句）；被敵人打到由主機放在 `WorldWire.hit`。掉落是各自的：主機替每個站著的人各擲一次，卷軸只有那個人看得到撿得到（食物 owner −1 誰都能吃）。倒地 15 秒內隊友按住 E 2 秒救起（`rv`，被救的人要把 `act` 改回 `idle`，不然躺著移動），新的一段開始時幽靈與倒地的人回一半血重生、倒地次數歸零。結算時各自送 `POST /city/brawl/records`
  - 審查修過的坑：`lv`（離開）每個人都要處理，不只主機（不然房主在等待中離開，其他人卡在「等房主按開始」）；收到別人的 `room` 而名單裡沒有自己的主機（分頁在背景太久被換掉）就退出、名單裡沒有我的主機就改跟他；連線編號換了（重連）直接結束這局；主機只收成員送的 `hits`／`take`／`grab`／`brk`／`pick`；`take`／`grab`／`brk` 是陣列（100 毫秒內可能好幾個），非主機自己撿走、打掉的 id 記在 `gone`，主機快照還沒反映前先藏起來（不然食物會重複吃）；隊友 `STALE` 秒沒消息算幽靈（不然這局永遠不結算）；換主機時在飛的石頭直接清掉
- `view.ts`：320×180 邏輯座標繪製；畫布本身是螢幕實際解析度（`main.ts` 的 `fit`／`scale` 用 `setTransform` 縮放、`imageSmoothingEnabled = false`），像素圖照樣方正、文字才清楚（使用者回報：先畫小畫布再放大，字糊到看不清楚）：地牢牆與火把、公會同一組石磚、角色只用 Ninja Adventure 的左右兩欄（列 0～3 走、4 出手、5 跳）、敵人用現有角色（`ENEMY_SPRITE`，Boss 放大 2 倍）、道具與掉落、HUD；每 5 段 `filter` 換色調。絕招特效（使用者回報原本的色塊、線條不符合風格）一律用素材包的像素特效圖（`FX_SHEET`：火花、樹葉、地面塵圈、煙、魔法光點、光圈，`strip` 逐格播）加對齊像素格的 2×2 方塊（`flame` 一團團往前竄的火、`bolt` 從上緣打下的鋸齒閃電），不畫平滑的線條與橢圓；隊友放的絕招照 `PlayerWire.k` 也畫。丟出去的東西（使用者回報原本是灰塊）：箱子、罐子用道具圖逐格轉 90 度加兩個殘影與地上影子（`thrown`），飛鏢是方塊拼的手裡劍（`star`），敵人的石頭是方塊小石頭（`pebble`），砸中冒煙加碎屑（`break` 特效）；`PlayerWire.pj` 第 4 欄是 `SHOT_KIND`、正負號是飛行方向
- 暖身區（使用者要求：開房等待時有空間活動、所有道具無限補充）：開房、加入後 `warmup()` 進 `ph: 'wait'`、`s: 0`、`cam: 0` 的世界，沒有敵人；一開房就擺好，之後主機每格 `refill` 照 `WARMUP_PROPS`／`WARMUP_DROPS` 的位置，空了 `REFILL_SECONDS`（1 秒，使用者要求；`emptySince` 記每個位置從何時空著）再補木桶、箱子、罐子、四種卷軸與食物（照「位置＋種類」比對，換主機不會重複補；卷軸 owner −1 誰都能撿），打破木桶不掉東西、血歸零直接補滿、不結算；房主按開始 `startPlay` 重設角色（暖身撿的卷軸不帶進正式局）。房間面板在暖身時移到畫面上方
- 絕招分支（使用者要求：雷電兩招、火焰第一招豪火球、旋風第二招狂風是使用者指定，爆炎、治癒是 AI 配的）：拿著卷軸按 S（`Input.swap`）切 `Fighter.variant`，換卷軸也記著；`FighterEvents.variant` 帶出去，`session.stepMe` 照 `VARIANT_SHAPE` 打；線上 `PlayerWire.k` = SPECIALS 第幾個＋第二招再加 `SPECIALS.length`；隊友的衝刺特效用他送來的位置（已是停止點）倒推起點、照基本距離畫；豪火球自己的位置走 `pj`（`SHOT_KIND.fireball` 4），爆炸走 `PlayerWire.bm`（位置、半徑，只帶一次），隊友不畫施放特效；`Fx.v` 分招畫（雷閃一道鋸齒電光、爆炎與豪火球爆炸一圈火團、狂風往兩邊掃的塵圈樹葉、治癒光點與綠色 +N）
- 打字說話（使用者要求）：開局或暖身時按 Enter 開 `[data-say]` 輸入框，Enter 送出、Esc 取消；打字時 `onKey` 對輸入框的按鍵一律 `stopImmediatePropagation`（公會的 Enter 也是聊天，不攔會順便打開公會聊天框）。`session.say` 自己冒泡泡並送 `Msg.say`（只轉同房，`SAY_MAX` 30 字、`wire` 去控制字元），收到放進那個人的 `bubble` 停 `SAY_SECONDS`，跟碎嘴共用泡泡
- 拋出舊卷軸（使用者要求）：手上有卷軸再撿新的，舊的往身後 `TOSS_BACK` 拋成誰都能撿的掉落；主機自己 `addToss`，其他人送 `Msg.toss`（種類、落點，`wire` 驗種類與深度）給主機放；掉落超過 36 個先丟最舊的（暖身區一直換會越堆越多，線上上限 40）
- 扣血數字（使用者要求）：`Fx` 的 `num`（`range` 是扣多少、`h` 頭頂高度、`color`），`dmgNum` 冒、往上飄 `NUM_SECONDS` 淡掉。都是看血量差，誰打的都看得到：敵人比 `enemyHp`（上一份世界的血與位置，自己記，因為主機的 `w` 跟 `s.world` 是同一份；不在了＝這下打死；`reset` 要清，不然新的一局 id 從 1 重來會冒假數字）白字、隊友比上一則 `PlayerWire.hp` 橘字、自己在 `hurtMe` 紅字
- 鏡頭：世界的 `cam` 只是這段戰場左緣（大家一樣），畫面用各自的 `s.view`；能走的範圍 `bounds`：戰鬥、選升級是這段戰場 `ARENA`，GO 一路到下一段戰場盡頭；過段仍看站著的人平均位置，落後的人被夾到新戰場左緣；雷電打我畫面裡的；隊友在畫面外時 `view.ts` 在邊緣標名字與方向（倒地紅字）
- `main.ts`：進出點 `open({ exit })`／`close()`／`isOpen()`。`#brawl-root` 掛在 `#guild-root` 裡（沿用公會字型、按鈕），開著時按鍵在 window capture 階段全部吃掉（公會收不到）；房間、升級、結算是 HTML 面板（`renderPanel` 只在內容變了才重畫；進房後 key 不含房間清單，不然清單每秒一變就重畫、按鈕點不到）；開發時 `window.__brawl` 給 playwright

## 慣例與約束

- 公會那邊：`guild/main.ts` 的 `station('dungeon')` 先 `game.setPaused(true)` 再 `open`，`exit` 時恢復；公會 `close` 時先關地下城；紀錄碑是 `ui.ts` 的 `BUILDERS.records`
- `CityView.vue` 收城市訊息時跳過 `brawlLobby`（不是城市狀態）
- shortcut：成績、打中判定都由前端送，防不了改封包；箱子、食物兩個人同時撿可能都拿到；自己丟出去的東西別人只看得到位置（`pj`），判定在丟的人那邊
- 測試：`npx vitest run src/guild/brawl/`；雙人實測用兩個 `browser.newContext()`，各自 `page.keyboard.press('9')` 走到樓梯
