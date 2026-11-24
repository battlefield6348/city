# S187 電視直播播放器升級

規格來源：使用者提供的《IINI City｜電視系統與直播播放器升級規格 v1.0》。本文件先記 Phase 1 現況診斷（2026-11-24，Chromium 實測），實作排在 S186 廚房之後。

## 結論

1. 允許嵌入的 YouTube 直播用現有嵌入方式都播得出來：新聞、音樂電台、城市街景、自然、太空五類共 15 支已實測。
2. **正式站大量影片播不了，主因是用 IP 開網站**（`http://192.168.50.155:8090`）。同一個 http 測試頁、同一支影片，從主機名開（`localhost`、`iini.test`、`iini-city`、`iini.local`、`example.com`）都能播，從 `127.0.0.1` 或區網 IP 開就回錯誤 150。跟 http／https、網域存不存在都無關。加 `origin=`、`widget_referrer=`、`unsafe-url`、改用 nocookie 網域都沒用。解法是正式站改用主機名，不用改程式。
3. **程式問題：直播被當一般影片對進度。** 支援回放（DVR）的直播只要 iframe 帶 `start=N` 或播放中 `seekTo(N)` 就跳到回放開頭（實測落後約 12 小時）。晚進屋、出門再回屋、暫停後繼續都會觸發。不支援回放的台（TVBS、民視、公視）seek 被忽略，剛好不受影響。
4. **錯誤沒有處理**：`onTvMessage` 只讀歌單 `playlistIndex`，`onError`、`onStateChange` 都丟掉；iframe 設 `pointer-events:none`，玩家只看到 YouTube 錯誤畫面，手機也沒提示。
5. HLS（hls.js）與 MP4 實測可播，來源有 CORS 時可做 WebGL 貼圖。

## 現有程式盤點

- 播放器：沒有套件，原生 iframe 加手刻 postMessage（`CityScene.ts` 的 `tvCommand`、`loadTv`、`onTvMessage`）。
- 渲染：CSS3D 疊層放畫布後面，`tvHole` 依深度測試挖洞，牆與家具擋得住；疊層一直顯示只靠洞控制，聲音依距離各自算。
- 遊戲內頻道電視（I 鍵）：`costcoModel.ts` 的 `TV_FILES`（`deploy/assets` 經 `/tv-media/` 提供）把 `<video>` 畫進 canvas 當 3D 材質，只在本機、不同步。這是現成的「影片 → 3D 材質」管線，HLS／MP4 可以接上。
- Origin／Referer／CSP：nginx 沒有 CSP、Referrer-Policy；YouTube 收到的 Referer 是正式站 IP，就是 150 的來源。以後加 CSP 要放行 `frame-src` youtube、`media-src blob:`、串流網域的 `connect-src`。
- 網址解析（`homeTv.ts` `parseYouTube`）：`/@帳號/live`、`/channel/UC…/live` 不支援；`/embed/live_stream?channel=` 會被誤判成 id `live_stream`（剛好 11 字元）；`.m3u8`、`.mp4` 不支援。
- 多人同步：`HomeTvState` 沒有直播概念，進度一律 `(Date.now() − base)`。
- 建立與銷毀：延遲建立、離屋卸載（S173）、舊 iframe 延遲 load 有防護；沒發現殘留播放器或聲音。

## 實測網址

### 從 localhost，嵌入方式同電視

| 類型 | 影片 | videoId | 結果 |
|---|---|---|---|
| 一般 | Rick Astley | dQw4w9WgXcQ | 播放 |
| 一般 | Me at the zoo（start=10） | jNQXAC9IVRw | 播放，從第 10 秒 |
| 一般 | Despacito | kJQP7kiw5Fk | 播放 |
| 一般 | 顏社 KAO!INC 精選串燒 | GJ4m_tuhqoE | 播放 |
| 一般 | Soft Lipa 給我一點時間 | IwxkGdhkAGU | 播放 |
| 一般 | WORLDS 2026 決賽中文轉播 | lPg9kC-kNZY | 播放 |
| 不存在 | — | aaaaaaaaaaa | 150（不是 100） |
| 新聞直播 | 寰宇 | 6IquAgfvYmc | 播放 |
| 新聞直播 | 三立 | yeYC0mbSIOo | 播放 |
| 新聞直播 | TVBS | m_dhMSvUCIc | 播放（不能 seek） |
| 新聞直播 | 民視 | ylYJSBUgaMA | 播放（不能 seek） |
| 新聞直播 | 公視 | hg4nYb3jE9A | 播放（不能 seek） |
| 新聞直播 | 公視 13 台 | C6gYqSHLRw4 | 播放，seekTo 被忽略 |
| 新聞直播 | 台視 | 9iRAqBMakXY | 150（oEmbed 回 200 卻禁嵌，oEmbed 不可靠） |
| 音樂電台 | Lofi Girl | rFZHOHl-L8A | 播放 |
| 音樂電台 | Lofi jazz | E2vONfzoyRI | 播放 |
| 城市街景 | EarthCam Dublin | 3nyPER2kzqk | 播放 |
| 城市街景 | Tokyo Bay | _k-5U7IeK8g | 播放 |
| 城市街景 | Seoul | vk5BHoDxXf0 | 播放 |
| 自然 | Deer cam | 2b4RnPasgmw | 播放 |
| 自然 | Brooks Falls | J7ZrIDvqlic | 播放 |
| 太空 | ISS | tj4knR4r1UU | 播放 |
| 太空 | Starbase | mhJRzQsLZGg | 播放 |
| 直播禁嵌 | Cat TV | dJVVcv9-ndg | 150 |

### IP 與主機名

| 影片 | localhost | 127.0.0.1 | 區網 IP | 主機名（iini.test 等） |
|---|---|---|---|---|
| Rick Astley | 播放 | 150 | 150 | 播放 |
| Despacito | 播放 | 150 | 150 | 播放 |
| 顏社 GJ4m_tuhqoE | 播放 | 150 | 150 | 播放 |
| WORLDS lPg9kC-kNZY | 播放 | – | 150 | 播放 |
| 寰宇直播 | 播放 | 150 | 150 | 播放 |
| TVBS 直播 | 播放 | 150 | 150 | 播放 |
| Lofi 直播 | 播放 | 播放 | 播放 | 播放 |

在區網 IP 也能播：Me at the zoo、三立、EarthCam、Brooks Falls、ISS、Starbase、Soft Lipa、公視 13 台。

### HLS／MP4（從區網 IP 的 http 頁面，hls.js）

| 來源 | 結果 |
|---|---|
| DW 官方直播 HLS | 播放，可做 3D 貼圖 |
| Unified Streaming 測試直播 | 播放，可做 3D 貼圖 |
| Mux 測試 VOD、Apple bipbop | 播放，可做 3D 貼圖 |
| MDN flower.mp4 | 播放，可做 3D 貼圖 |
| 沒有 CORS 的 mp4 | 瀏覽器只回 MediaError 4 |
| NASA HLS | 403（防盜連） |

## 分類

- 已經可以播：允許嵌入的 YouTube 一般影片、歌單、直播（用主機名開網站時）；遊戲內頻道電視。
- 可修的技術問題：正式站改主機名（部署）；直播不要對進度；處理播放錯誤並提示；支援頻道直播網址、排除 `live_stream`／`videoseries` 誤判；支援 HLS／MP4；`web/src/city/CLAUDE.md` 的音量數字與程式不一致；postMessage targetOrigin 改成 youtube。
- 平台限制：作者禁嵌（台視、Cat TV）、影片不存在也回 150、YouTube iframe 不能做 3D 貼圖（現在的 CSS3D 疊層是對的）、HLS 防盜連與下線。
- 需要授權來源：禁嵌的台要找官方 HLS 或授權；不用非官方擷取 YouTube 串流。

## 保留與調整

- 保留：CSS3D 疊層加挖洞、疊層不隱藏、延遲建立與離屋卸載、狀態放城市狀態取最新、聲音依距離本機算、頻道電視的 canvas 貼圖管線。
- 調整：加入直播概念（直播只同步頻道與來源，各自追即時）、錯誤與狀態回報、播放器從 `CityScene.ts` 抽成 provider（`web/src/city/tv/`）、擴充來源解析。

## 決定與建議

- D1 正式站主機名（2026-11-24 使用者：寫進規格當建議，先讓其他人評估）。**建議**：給正式站一個主機名，取代 `http://192.168.50.155:8090`，三種做法擇一——
  1. 內網 DNS 加一筆 A 記錄指到 192.168.50.155（建議，大家改用新網址即可）；
  2. 每台電腦的 hosts 加一行；
  3. 改用 `http://192-168-50-155.nip.io:8090`（不用設定，但電腦要查得到外部 DNS）。
  nginx `server_name _` 已接受任何主機名，不用改程式；決定後更新 `docs/deploy.md`。在換主機名之前，正式站只能播「在 IP 也能播」的那批影片。
- D2 YouTube 控制項：待決定（使用者詢問風險，見下）。
- D3 HLS／MP4（2026-11-24 使用者：要）：引入 hls.js（用到才動態載入），自訂網址只收 https，避免指到公司內網。

### D2 風險說明

- `controls=0` 是 YouTube 官方支援的參數，只藏控制列本身不違規。
- 有疑慮的是另外兩點：
  - 疊層設 `pointer-events:none`，玩家點不到 YouTube 標誌、「到 YouTube 觀看」與廣告。開發者政策不允許阻擋播放器的功能或廣告互動。
  - 人走到後院平台時電視畫面被牆擋住、聲音照放（`8852f38`），接近政策禁止的「隱藏播放器只播聲音」。
- 目前是純嵌入、沒有用 API 金鑰，沒有可以被停權的 API 專案；實際後果多半是 YouTube 對這個網站拒絕播放或改規則時突然失效，機率低但無法預告。
- 選項：靠近電視按 E 進入專用觀看模式（一般 YouTube 播放器，可點）、電視直接顯示控制列並在靠近時可點、或接受現狀。
