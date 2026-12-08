# web/src/lab/gesture/

S229 鏡頭手勢測試頁（`/gesture-lab`，不在導覽列、只用網址進，登入即可）：確認網路攝影機即時辨識「食指在空中畫圖形」準不準、延遲能不能接受，之後才接進 3D 城市的畫符施法。設計見主設計文件 S229。

## 關鍵檔案

- `handTrail.ts`（純函式，`handTrail.test.ts` 用手造關節資料測）：吃 MediaPipe HandLandmarker 每幀第一隻手的 21 點。`classifyPose` 判手勢——每根手指比「指尖離手腕」÷「PIP 離手腕」，> 1.15 伸直、< 1.0 彎起，中間不確定；只有食指伸直（大拇指不看）＝`point`、四指都彎＝`fist`、其他＝`other`、沒手＝`none`。`stepTrail(state, landmarks, t, opts)` 是 reducer：手勢連續 `confirmFrames`（2）幀才確認；確認 `point` 開始一筆並落筆；`other` 或握拳過渡中筆暫時抬起、不記點（再落筆不從舊位置拉線）；確認 `fist` 結束；連續 `lostFrames`（8）幀沒手也結束；點少於 `minPoints` 丟掉（`discard`）。食指尖做指數平滑（`smoothing`）、相鄰點小於 `minStep` 不記。**輸出座標是使用者視角**：左右翻轉（照鏡子）、x 乘鏡頭寬高比，單位是畫面高度，圓畫起來才是圓
- `GestureLab.vue`：頁面下方有滑鼠畫板（使用者 2026-12-08 不能測鏡頭時先用滑鼠測，按住左鍵畫、放開辨識，座標同樣換成畫面高度＝1 再乘 `RECOGNIZE_SCALE`）；開鏡頭（640×480、前鏡頭）、動態 import `@mediapipe/tasks-vision`、VIDEO 模式每個新影格 `detectForVideo`；畫布畫翻轉後的鏡頭畫面＋關節點（食指尖黃色）＋光痕；側欄顯示手勢、畫筆、每幀推論毫秒（近 30 幀平均）與 FPS；一筆結束後呼叫 `city/spells/recognizer.ts` 的 `isTap`／`recognize`（軌跡乘 `RECOGNIZE_SCALE` 600 換成像素，辨識器的點一下門檻是像素），顯示結果、分數與歷史紀錄（最近 30 筆、SVG 縮圖，不存檔）

## 慣例與約束

- wasm 與模型**自架**在 `web/public/mediapipe/`（公司內網部署不依賴外部 CDN）：`wasm/vision_wasm_internal.{js,wasm}` 從 `node_modules/@mediapipe/tasks-vision/wasm/` 複製（只放非 module 版，`FilesetResolver.forVisionTasks` 預設用這組）、`hand_landmarker.task` 從 Google 官方 `storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/` 下載、`LICENSE` 是套件的 Apache-2.0。**升級 `@mediapipe/tasks-vision` 版本時 wasm 要重新複製**，JS 與 wasm 版本不合會載入失敗
- 鏡頭只有 https 或 localhost（`window.isSecureContext`）能開：不安全網址直接顯示說明卡（換 https／localhost、Chrome flag），不丟錯誤；拒絕權限、找不到鏡頭、鏡頭被佔用、模型載入失敗各有說明
- `<video>` 不能 `display: none`（部分瀏覽器停止解碼影格），用 1px 透明藏起來
- 辨識器在 `city/spells/`（另一個小任務），這裡只呼叫、不另寫一份
- 自動測試只能用 Chromium 假鏡頭（`--use-fake-ui-for-media-stream --use-fake-device-for-media-stream`，畫面是測試圖、沒有手），真的手勢準度與延遲要人對著鏡頭驗
