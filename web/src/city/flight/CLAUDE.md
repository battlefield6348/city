# web/src/city/flight/

機場景點航線（S205）：乘客坐右側靠窗位、視角固定，只有窗外動。由 `../CityFlight.vue` 掛載，入口在航廈（`../airport.ts` 的 `gate`）。

- `route.ts`（純函式，`route.test.ts`）：`ROUTES` 航線清單（目前只有富士山，加航線從這裡加）、時間軸 `phaseAt`／`poseAt`（A 段出發跑道起飛爬進雲、`T_SWITCH` 雲裡全白時換到 B 段繞山爬升）、`cloudiness`（霧多濃，換段前後強制全白讓畫面不跳）、`fujiHeight`。單位公尺，heading 同 three 的 `rotation.y`，`bank` 負的是右翼往下。
- `flightScene.ts`：`FlightView(容器, onPhase)` 自己的 `WebGLRenderer`（`logarithmicDepthBuffer`，遠到 16 萬公尺）、自己的 `requestAnimationFrame`；`skip()` 跳到富士山；`dispose()` 放掉幾何材質貼圖與 context。機翼照左翼畫再 `scale.x = -1` 鏡射成右翼。相機在機翼後緣後面往外下看約 28 度，跟繞山時山頂的俯角一樣，山才會落在窗中間。
- 雲是 Sprite（canvas 柔邊貼圖）；B 段的雲只放在山腰以外（`r ≥ 7000`），插進山坡會切出硬邊。
- 驗證畫面：不用登入，開 dev server 後在任一頁 `page.evaluate(import('/src/city/flight/flightScene.ts'))` 掛到一個 div，直接改 `fv.t` 跳時間截圖。
