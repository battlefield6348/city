# web/src/city/spells/

S229 畫符施法的純函式核心（不碰 Three.js 物件、不碰 DOM），需求見主設計文件 `### S229`。滑鼠（按住右鍵畫）與鏡頭手勢（食指軌跡）都先變成一串螢幕座標點（y 往下），再進同一套辨識與形狀處理。

## 檔案

- `recognizer.ts`：$1 單筆畫辨識（重取樣 64 點、旋轉到指示角、縮放到 250 正方形、平移到原點、±45° 黃金分割搜尋）。**對外合約，其他模組照這個寫，簽名不要改**：
  - `recognize(points): { shape, score }`，`shape` 是 `SpellShape`（直線、圓、閃電、三角、菱形、∞、螺旋、盾牌、愛心、星）或 `null`，`score` 0～1；低於門檻回 `null`（甲案：照樣飛、只有基本傷害）。
  - `isTap(points)`：點一下（放基本光彈，不進辨識）。`recognize` 碰到點一下也回 `null`、分數 0。
  - 直線不走 $1（被拉成正方形會變形）：先重取樣 16 點，頭尾連線夠直、最遠偏移夠小就是 `line`，方向不拘。
  - 範本：圓（順／逆時針 × 4 個起點）、三角形（3 頂點 × 2 方向）、五角星一筆畫（5 起點 × 2 方向）、閃電（橫 Z 與直立 ⚡ 各 × 左右翻 × 反著畫）。盾牌是五邊形但多列一個「上緣中間」當起點（6 起點 × 2 方向）：從上緣中間起筆的五邊形原本 95% 被認成圓（2026-12-09 使用者畫不出來）。新圖形若常有人從邊的中間起筆，範本也要列那一點。範本產生器（`circleStroke` 等）有 export，測試也拿來產生假軌跡。
- `strokeShape.ts`：「畫什麼飛什麼」，照原樣保留歪的形狀。
  - `normalizeStroke`：以重心為中心、外框最大邊長 1，Douglas-Peucker 減到 ≤ 64 點（保留頭尾與轉角），座標仍是螢幕方向。
  - `toLinePositions(points, size)` 給 `THREE.Line`（連續折線）；`toSegmentPositions` 給 `THREE.LineSegments`。都是 z=0、y 翻成往上，呼叫端再把這個平面轉到朝準心。
  - 同步：`encodeStroke` 把**正規化後**的點 ×1000 取整數攤平成 `[x0, y0, x1, y1, …]`（誤差 ≤ 0.0005）；`decodeStroke` 丟掉非數字、奇數尾巴，最多收 256 點（別人的封包不可信）。
- `testStrokes.ts`：只給測試用的假軌跡產生器（頂點抖動、逐點雜訊、旋轉、0.5～2 倍縮放、平移、亂畫）；`shapeMakers` 每種圖形一個產生器，`recognizer.test.ts` 直接用它。
- `wandSpell.ts`：九格招式表 `SPELLS`（2026-12-08 使用者圖）、`isSelfSpell`（傳送、護盾、治癒、召喚：不發射、在自己身上生效）、冷卻 `COOLDOWN`、範圍 `RADIUS`、同步 `packSpell`／`parseSpells`（`SPELL_KINDS` 是線上索引，只往後加）。場景目前只接了推飛、冰霜、雷電、火焰爆炸、治癒、護盾，其他先只有光效（見主設計文件 S229 第 4 項收尾）。護盾（絕對防禦）：一直開著到魔力歸零（見下面魔力）、`SHIELD_CENTER_Y` 泡泡中心離腳多高、`shieldEntry(from, to, center, r)` 一發攻擊第一次碰到泡泡的點（起點已在泡泡裡回 null），場景照它把每一發截在泡泡上。

## 門檻怎麼調（都在 `recognizer.ts` 開頭）

- `SCORE_THRESHOLD = 0.8`：$1 分數 = 1 − 平均點距 ÷ 半對角線。調高 → 亂畫更少被誤認、但手抖的圖形更常變 `null`；調低反之。手勢（鏡頭）雜訊比滑鼠大，若實測太常 `null` 先降到 0.75。
- `LINE_MAX_DEVIATION = 0.12`：直線最遠偏移 ÷ 頭尾距離。弧線被當直線就調低。
- `LINE_MIN_STRAIGHTNESS = 0.8`（未 export）：排除來回畫同一條線。
- `TAP_MAX_LENGTH = 24`（像素）、`TAP_MIN_POINTS = 3`：點一下的判定，跟螢幕像素有關；手勢軌跡若是 0～1 正規化座標，呼叫端要先乘上畫面尺寸再進來。
- 調完跑 `npx vitest run src/city/spells`：每種圖形 60 筆加雜訊辨識率要 ≥ 90%、亂畫 200 筆回 `null` 要 ≥ 80%。新增圖形就加範本產生器、`TEMPLATES` 與 `testStrokes.ts` 的 `shapeMakers`。

## 目前實測（2026-12-08，每種 1000 筆）

一般雜訊：直線、圓、三角 100%，星 99.7%，閃電 99.5%（失敗都是 `null`、沒有互相認錯）。重雜訊（頂點抖 10%、旋轉 ±45°）：星 95.2%、閃電 96.1%，其他 100%。亂畫 96.4% 回 `null`（誤認多是閃電 2.1%）。

- 所有法術先右鍵畫符，光彈點一下。castOf 只決定種類與筆畫。chargePower 只看左鍵按住的時間，4 秒滿，放開時套用威力。直擊與爆炸的 spellDamage 為 20～100，斬擊 45～90，星光轟炸每三發 2～6。刀面方向取自筆畫，寬度與距離依蓄力計算。

- 施放扣魔力（2026-12-17 使用者：範圍越大扣越多）：`spellCost(招式, power)`，攻擊招式與斬擊 30～500 格（3%～50%，蓄滿整座城）、治癒最多 150、光痕與變身固定 30；光彈、變回、傳送（還沒有效果）不扣，護盾擋下時扣，轟炸施放扣 30 格。場景 `payMana` 在 `endSpellCharge`、`castSelf` 扣：不夠就不放、畫好的留著、提示需要幾 %。新招式有範圍的要進 `CITY_WIDE`，不然只扣最少。

- S251 星光轟炸保留星形筆畫，命中後身旁五陣輪射五秒，每 0.1 秒射一發，撞點半徑 2～5 內受爆炸傷害，每 0.7 秒合併傷害。魔力上限 1000，護盾按傷害扣魔力，沒在轟炸且閒置兩秒後開始回魔，30 秒回滿。

- 變身（2026-12-09 使用者）：`recognizer.ts` 多 `cee`（C，開口朝右）、`uncee`（反向 C），範本 `arcStroke(開口, 起筆端, 弧度)`，上下兩端起筆 × 240／290 度；`uncee` 是 `isSelfSpell`。

- 命中像素特效（2026-12-16 使用者：融合 pixelfx）：`pixelFx.json` 是 `web/scripts/pixelfx.mjs` 從 pixelfx（MIT）烤出來的連續圖表（圖在 `public/textures/pixelfx/`），**不要手改**，要換特效、剪輯起點、大小改腳本的 `TABLE` 再跑。`spellView.ts` 的 `SpellFx.pixel(name, at, r)` 播一輪（面向鏡頭、15 fps、材質共用只換 UV），大小照招式範圍 `spellRadius`；哪一招用哪個在場景 `spellVisual`（自己與別人放的都走這裡，不用另外同步）。雷電原本的 3D 閃電線、光明與冰霜命中時的金色光環由它取代；被定身的人身上那圈照舊。治癒、護盾、傳送不是攻擊，沒換。

- 破壞與斬擊（S250，2026-12-16 使用者）：規則在 `ruin.ts`（純函式）、畫面在 `../ruinModel.ts`。`nextRuin(招式, 目前樣子)` 決定變成什麼、`ruinShape(樣子, 秒)` 是每一刻的變形；`RUIN_STYLES`、`MARK_KINDS` 是同步用索引，**只往後加**。`standing` 的（推歪、冰封、還在燒）還擋子彈、有屋頂，場景放 `leans`，倒了的放 `collapses`（帶 `style`，動完 `settled` 就不再每格算）。
  - 場景入口：`spellEffect` → `ruinAt`（自己的招式）、`castSlash`（斬擊，不走準心 `shoot`）、`setRuin`（自己與別人的都走這裡）、`updateRuins`、`placeRuins`（有變動或城市重建才擺一次）、`restoreCity`。`ghostSpell` **不算破壞**：別人的招式結果由他自己送 `{ru}`，重算會兩邊不一樣。
  - 打得壞的目標一律走 `ruinTargets()`／`ruinTarget(key)`（工單建築＋城堡的塔），不要直接找 `layout.buildings`；城堡由 `splitCastle` 照 `makeMagicCastle` 的子群組（`civic:*`）拆成一座塔一個 InstancedMesh，記在 `castle`，不進 `layout`。
  - 已經壞掉的再被打，動畫要從**現在的樣子**開始（`topple` 從歪的角度、`crumble` 從半截），不要接到從整棟開始的樣子，不然看起來像先長回來。
  - 攻擊範圍：破壞建築、畫面用 `reachOf(招式, power, 打中點)`（`spellRadius` 加 `cityReach`，蓄滿到整座城），自己與別人算出來要一樣（`chargePower` 的 power 先向下取整到同步的兩位小數）。**打人**（扣血、推飛、定身、捲人）用 `hurtOf`：只有神羅天征照 `reachOf`，其他招照 `hurtRadius`（`HURT_RADIUS` 列的照它，目前風（旋風）、雷、火、水、光都是 0.1～0.8，場景 `explode` 對魔法再加 `SPELL_BODY` 0.15 量到身體邊緣（不然 0.1 正中身上也不算）；沒列的照 `RADIUS`）（2026-12-18 使用者：不然每招都能全圖殺、水球太廣）；斬擊砍人只到 `slashRange(power, 0)`（8），樓照全城切。新的範圍招式打人也走 `hurtOf`。大範圍的破壞排進 `ruinQueue` 照 `waveSpeed` 分批做；特效數量都有上限，加新特效時也要有。
  - `{ru}` 要在 CityView 的 `parsePeer` 之前攔下，不然會被當成壞的狀態。
  - 斬擊：`castOf` 直線一律是 `slash`，向右尖角 > 是推飛（封包沿用 line）。畫好後刀痕中點移到準心（`endInk`，2026-12-16 使用者：偏在右邊不直覺），從準心砍出去。切開的樓是把那一棟複製成兩份、各用一個裁切面；材質 `clone()` 不會帶 `onBeforeCompile`，要自己搬。

- S250 repulse 神羅天征：右鍵畫 W，放開右鍵後按住左鍵蓄力，放開左鍵施放，同步封包省略筆畫，4 秒滿蓄力，半徑從 2 到最遠城角，耗魔 3%～50%。pushVector 傳入零方向以中心向外推。地面痕跡按半徑區分。2026-12-18 使用者：不該把建築壓成平面——站著的（含還在燒的，`nextRuin` 第三個參數 `up`）變 `blast`：往外倒並滑出 `BLAST_SLIDE`，不壓扁；已經倒的殘骸變 `scatter`：瓦礫往外推；`blast`／`scatter`／`implode`／`sink` 不再動。`scatter` 的 `rank` 最高（3），`burn` 1.5 讓 `blast` 蓋得過。

- 旋風破壞（2026-12-18 使用者：風不能把整棟連根拔起捲著轉，只有風颳到的地方壞）：`CityScene.tornadoRuin` 沿準心往前 `TORNADO_RANGE`、`TORNADO_SECONDS`（跟 pixelFx 的 tornado 一輪一樣長）走，離路線漏斗半徑（`min(r, 12) × 0.5`）內的建築在風到的那一刻變 `shred`（上半截颳碎、剩 `SHRED_LEFT`、地基不動），地面痕跡沿路一段一段加（最多 9 個）；樹被吹倒（`treeMatrix` 不再縮成 0）。舊的 `lift` 留在 `RUIN_STYLES` 只為同步索引。

- S250 黑洞與旋風：魔杖 castOf 只將向內螺旋映射為 blackHole，向外為 none，往下畫 S 才放旋風（沿用封包代號 spiral）。手勢實驗室的 recognize 仍辨識兩個方向的螺旋。黑洞使用 pixelfx 的 shadow/black-hole，15 FPS、60 格。

- S250 黑洞：implode 封包尾端為中心三座標，blackHole 地面痕跡附本輪開始後的秒數。ruinModel.suctionMatrix 讓建築、樹木、燈籠、蠟燭及貓頭鷹繞中心移動並縮小。

- S250 三角形沿用 triangle 代號，發射火球。橫向波浪辨識為 water，與往下畫 S 的旋風分開。兩招速度 9，蓄力影響範圍、傷害與碰撞容許距離，對波勝負只看 3 秒內有效點擊數。

- S251 blackHole.test.ts 的 CityScene 測試資料需提供街景、建築、塔和倒塌狀態，驗證碎片來源及牽引範圍。

- S251 星形 sp 新尾碼為 [護盾判定, RGB 整數, -4]，保留舊封包解析。個人色只供繪圖。

- S251 星光轟炸衝擊環與傷害共用 spellRadius，蓄力 0～4 秒對應半徑 2～5。
