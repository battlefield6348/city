# S209 Retro 2.5D 效能基準

日期：2026-11-30。主規格見 [2026-11-30-city-retro-25d.md](2026-11-30-city-retro-25d.md)「效能」。

這份記錄量測工具怎麼用、量了什麼、量不到什麼，以及 Classic 3D 和現有 2D 的基準數字。之後方案 A、方案 B 的樣板與最終 Retro 都用同一套工具、同樣條件量，結果接在下面的表格。

## 工具

| 檔案 | 做什麼 |
|---|---|
| `web/src/city/bench.ts` | 量測器 `BenchProbe`（掛在 `CityScene` 畫面迴圈的三個點：每格開頭、開始畫之前、畫完）、固定情境、統計、整套流程 `runBench` |
| `web/src/city/CityBench.vue` | 網址帶 `?bench` 時跑整套、結果列在城市左上角，可以下載或複製 JSON；結果也放在 `window.__cityBench` |
| `tools/bench-city.mjs` | 用 Playwright 開頁、登入、等結果、存 JSON 與截圖（開發環境自動跑用） |

只在開發環境（`npm run dev`）或建置時 `VITE_BENCH=on` 才有；一般正式版網址帶 `?bench` 沒有作用（程式仍在 bundle 裡，只是不執行）。

量完會還原：2D／3D、網址設的時間與季節、本來在俯瞰就回俯瞰（本來在走路就停在最後一個情境的地點）。量測期間是量測器直接切 2D／3D，右上角「畫面」按鈕與操作提示不會跟著換，截圖裡的提示文字可能對不上畫面。量測中離開城市頁會中止，放開按住的鍵、不再動場景。搭 Hop 時情境會被略過。

### 網址參數

| 參數 | 預設 | 說明 |
|---|---|---|
| `bench` | （必填） | `all` 是全部 6 個情境；或逗號分開的「模式-地點」，例如 `3d-center,2d-center`。模式 `3d`／`2d`，地點 `orbit`（俯瞰）、`center`（城中心走路）、`home`（住家門口走路） |
| `season` | `summer` | 季節（`spring`／`summer`／`autumn`／`winter`） |
| `time` | `12:00` | 遊戲時間 |
| `weather` | 不指定 | `clear`／`rain`／`snow`：從 `time` 往後找第一個符合的分鐘。天氣照共用的 `weatherAt` 公式，只是挑時間，不另做天氣 |
| `warmup` | 3 | 每個情境換好之後等幾秒才開始量 |
| `sample` | 10 | 每個情境量幾秒。走路情境前一半按住 W 往前、後一半按住 S 退回來 |
| `soak` | 0 | 長時間運行：最後在第一個情境多待幾秒，每 10 秒記一次幾何、貼圖、著色器程式數與 JS 記憶體 |

### 量什麼

| 欄位 | 意思 |
|---|---|
| `fps`、`frameMs` | 每格間隔（從這格開頭到下一格開頭），含 P50、P95、最大。**這才是真正的效能數字** |
| `simMs` | 這格從開頭到開始畫之前的 JS 時間（模擬：車流、居民、物理、同步） |
| `renderMs` | 開始畫到這格結束的 JS 時間：CPU 送繪圖指令，加上 CSS2D 標籤（名牌、招牌）的 DOM 更新與每格收尾。GPU 實際畫圖是非同步的，不在這裡面 |
| `calls`、`triangles` | 這格所有 `render` 加起來的繪製呼叫與三角形數（量測時關掉 `renderer.info.autoReset`、每格自己歸零；2D 一格畫好幾次，用預設值只會量到最後一次） |
| `geometries`、`textures`、`programs` | 量完時 GPU 上的幾何、貼圖、著色器程式數 |
| `heapMB` | JS 記憶體（`performance.memory`，只有 Chromium 有，其他瀏覽器是 null） |
| `switchMs` | 換到這個情境（切模式、進城或移動）到畫出第二格的時間 |
| `walked` | 量測期間離起點最遠多遠，用來確認路線真的有走 |
| `loadMs` | 開頁到城市模型全部載完、城市建好（從整頁載入算起，每 0.25 秒檢查一次；要直接開 `/city?bench=…` 或重新整理，從別頁點進城市的話會把之前停留的時間算進去） |
| `env` | 瀏覽器、顯示卡名稱（`WEBGL_debug_renderer_info`，有些瀏覽器拿不到）、畫面大小、像素比 |

### 量不到的（不填）

- **GPU 負載、顯示卡記憶體**：瀏覽器不提供。要看的話用作業系統的工具（Windows 工作管理員的「GPU」、Chrome 的 `chrome://gpu`）另外記，不寫進結果檔。
- **GPU 實際畫圖時間**：`renderMs` 只是 CPU 送指令的時間。`frameMs` 減掉 `simMs + renderMs` 大致是等 GPU（與瀏覽器排程）的時間。

## 怎麼量

### 開發環境參考值（無頭 Chromium＋SwiftShader）

只當同一台機器、同樣條件下的前後比較，**不代表任何真實裝置**。SwiftShader 是軟體繪圖，3D 每格要畫好幾百毫秒。

```bash
# 1. API 與資料庫（用 iini 測試庫，量測不會新增資料）
docker compose up -d
# 2. 開遊玩模式的 dev server（不要動 5173）
cd web && VITE_PLAY_MODE=on npx vite --port 5179 --strictPort
# 3. 另一個終端機（repo 沒裝 playwright，裝在 repo 外）
BENCH_USER=帳號 BENCH_PASSWORD=密碼 \
BENCH_PLAYWRIGHT_MODULE=<playwright 套件>/index.mjs \
BENCH_CHROMIUM_PATH=~/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome \
node tools/bench-city.mjs
```

結果存在 `.screenshots/bench-<時間>.json`，旁邊有一張量完的截圖。`BENCH_QUERY` 換網址參數，例如 `BENCH_QUERY='bench=3d-center,2d-center&season=spring&weather=rain&time=20:00'`。

### 真機（使用者自己的電腦）

數字以這裡為準。用正式建置量，開發模式沒有壓縮、還有熱更新，會比較慢。

```bash
cd web
VITE_PLAY_MODE=on VITE_BENCH=on npx vite build --outDir /tmp/dist-bench --emptyOutDir
npx vite preview --outDir /tmp/dist-bench --port 5180 --strictPort
```

1. 在 Windows 的 Chrome 開 `http://localhost:5180`，用自己的帳號登入（WSL2 的 localhost 會自動轉過去）。
2. 開 `http://localhost:5180/city?bench=all`。量的時候不要動滑鼠鍵盤、不要切分頁、視窗保持前景（背景分頁瀏覽器會降速）。
3. 量完按「下載 JSON」。
4. 把下面「測試裝置」那張表填好一列，連同 JSON 給我；JSON 檔名照「裝置-日期」改好比較好對。

條件要固定：同一個資料庫（`iini` 測試庫 858 張單，或正式資料要寫明）、瀏覽器視窗大小、螢幕縮放比例、電源模式（筆電接電源、高效能）、關掉其他吃顯示卡的程式。

## 測試裝置

| 代號 | 機型 | CPU | 顯示卡 | 記憶體 | 瀏覽器版本 | 視窗大小／縮放 | 螢幕更新率 | 分級 |
|---|---|---|---|---|---|---|---|---|
| headless | WSL2 開發機 | — | SwiftShader（軟體繪圖） | — | HeadlessChrome 149 | 1280×748／1x | — | 參考值 |
| （待填） | | | | | | | | 低階／中階 |

候選目標：低階裝置穩定 30 FPS、中階接近 60 FPS。正式門檻要等有真機數字、選定 A/B 方案後才定。

## 基準結果

### headless（2026-11-30，`iini` 測試庫 858 張單，`@505eb96` 起的開發版）

條件：夏天 12:00、晴天、暖機 3 秒、量 10 秒、1280×748。結果檔 `.screenshots/bench-s209-noon.json`（不進 repo）。

| 情境 | FPS | 每格 P50／P95 ms | 模擬 ms | 繪製 ms | 繪製呼叫 | 三角形 | 走了 |
|---|---|---|---|---|---|---|---|
| 3D 俯瞰 | 2.8 | 322.5／546.9 | 4.2 | 318.9 | 1784 | 156.6 萬 | — |
| 2D 俯瞰 | 24.4 | 35.9／49.2 | 3.1 | 30.5 | 787 | 5.0 萬 | — |
| 3D 城中心走路 | 4.5 | 208.8／269.0 | 4.6 | 15.9 | 377 | 70.5 萬 | 0.78 |
| 2D 城中心走路 | 44.2 | 21.8／28.7 | 4.1 | 16.5 | 62 | 1.4 萬 | 1.86 |
| 3D 住家門口走路 | 4.2 | 233.2／284.4 | 3.9 | 14.7 | 278 | 20.3 萬 | 0.51 |
| 2D 住家門口走路 | 30.6 | 31.6／41.0 | 4.0 | 24.6 | 326 | 6.2 萬 | 0.51 |

**重複性**：同條件跑兩次，3D 走路與所有 2D 情境的 FPS 差不到 15%；**3D 俯瞰波動很大**——前一次 1.5 FPS、P95 2430 ms、繪製 29.9 ms，這一次 2.8 FPS、P95 547 ms、繪製 318.9 ms（CPU 送指令時被同步卡住，時間算進了 `renderMs`）。3D 俯瞰要多跑幾次取中位數，不能只看一次。

載入 8052 ms。量完時幾何約 3400、貼圖約 240、著色器程式 133～142、JS 記憶體約 300 MB。

雨夜（春天、`weather=rain`，挑到 21:40）：3D 城中心 4.0 FPS（233.2／344.5 ms、379 呼叫、70.8 萬三角形）、2D 城中心 43.4 FPS（22.3／28.1 ms、61 呼叫）。結果檔 `bench-s209-rain-night.json`。

正式建置（`VITE_BENCH=on` + `vite preview`）：3D 城中心 4.4 FPS、2D 城中心 45.9 FPS，跟開發伺服器差不多（SwiftShader 下瓶頸在畫圖，不在 JS）。結果檔 `bench-s209-preview.json`。

### 怎麼解讀

- **每格時間絕大部分在等畫圖**：3D 城中心 JS 只花約 21 ms（模擬 4.6＋繪製 15.9），每格卻要 210 ms；剩下的是 SwiftShader 軟體繪圖。真機有顯示卡時這段會小很多，所以 headless 的 FPS 只能看相對差距。
- **2D 便宜很多**：城中心繪製呼叫 62 對 377、三角形 1.4 萬對 70 萬。這跟 S125 的紀錄一致（2D 只在看得到城外時才畫底層 3D）。
- **3D 俯瞰最重**：整座城加郊區約 157 萬三角形、1784 次呼叫，P95 在 0.5～2.4 秒之間跳。Retro 的俯瞰縮放也要量這個情境。
- **模擬約 3～6 ms，兩種模式差不多**：換畫法省不掉這段（S125 也量到同樣結論）。
- **走路距離偏短是正常的**：每格的模擬時間最多算 0.1 秒（`loop` 的保護），每秒只有 4 格時實際模擬只有真實時間的四成，3D 走的距離就比 2D 短。真機每秒 30 格以上時兩邊會一樣。

### 長時間運行（待查）

`bench=2d-center&soak=60`（`bench-s209-soak.json`）：人站著不動 60 秒，幾何 2876 → 2893、貼圖 125 → 139，一直在加；著色器程式不變，JS 記憶體在 290～322 MB 之間跳動（有回收）。60 秒只能看出趨勢，不能斷定是洩漏（可能是 2D 城外地面分塊還在陸續烤、或是車流居民的模型）。登記在盤點文件的缺口清冊，S210 量更久、3D 也量一次再判斷。

## 已知限制

- 情境目前只有俯瞰、城中心、住家門口三個地點。主規格列的繁忙街區、捷運、高速公路、纜車、景觀咖啡廳、多人料理，要等對應階段再加地點（加在 `bench.ts` 的 `BenchPlace` 與 `CityScene.benchGo`）。
- 走路路線只有前進後退，不轉彎、不開車。
- 量測期間有別的玩家在線、或車流主機換人，數字會不一樣；量的時候最好只有自己在城裡。
- `geometries`、`textures` 是 three.js 自己記的數量，不是顯示卡記憶體大小。
