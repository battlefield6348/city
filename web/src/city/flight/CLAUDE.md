# web/src/city/flight/

機場景點航線（S205）：乘客坐右側靠窗位，像第一人稱遊戲一樣鎖定滑鼠直接轉頭（使用者不要拖曳）、滾輪縮放；飛機照時間軸自己飛，約 5 分鐘降落回機場、停妥後自動下飛機。由 `../CityFlight.vue` 掛載，入口在航廈（`../airport.ts` 的 `gate`）。

- `route.ts`（純函式，`route.test.ts`）：`ROUTES` 航線清單（目前只有富士山，加航線從這裡加）、時間軸 `phaseAt`／`poseAt`：A 出發跑道起飛爬進雲 → `T_SWITCH` 雲裡全白時換到 B（富士山南方，破雲爬到巡航、沿 `PASS_X` 直直往北飛過山西側，山在右手邊，正橫約 127 秒，使用者不要繞山）→ `T_SWITCH2` 下降進雲全白時換到 C（回到機場進場、`T_TOUCH` 接地、滑行停住、`T_END` 結束）。`cloudiness` 換段前後強制全白讓畫面不跳；`atAirport` 這段畫機場還是富士山；`SKIP_TO`「直接看富士山」跳到山已經在窗裡（窗只看得到正橫前後約 20 度，太早跳山還在窗框外）。單位公尺，heading 同 three 的 `rotation.y`，富士山頂在原點。
- `terrain.ts`：`fujiTerrain()` 讀 `public/flight/fuji/`（國土地理院標高與航空照片，`tools/fetch-fuji-terrain.cjs` 產生；出典要標示，`CityFlight.vue` 右下角）——最高點放原點、邊緣 `FADE` 內收到 `GROUND_Y`；頂點 `aSnow` 在著色器把冬天的雪線往下補（照片本身是夏末，只有山頂一點雪）。`groundMesh` 真實地形外面的丘陵（富士山一帶壓到 `GROUND_Y` 給真實地形蓋住）＋田地紋理；`airportMeshes` 跑道、右側航廈；雲是 Sprite，**用 `alphaMap`（黑底白團）不用帶透明的彩色貼圖**：canvas 透明處存黑色，遠處縮小取樣混進黑色，有顯示卡的機器上閃黑塊（使用者回報）。
- `cabin.ts`：機艙（機身本地座標，-z 往前）：側牆用 `ShapeGeometry` 真的挖窗洞（`RIGHT`／`LEFT` 是正交旋轉，不能用鏡射），窗框、遮光板、3-3-3 座椅（InstancedMesh）、行李櫃、燈條、乘客 `seatPassengers`（Kenney Mini Characters：`posedTemplate` 播一格 `sit` 後把兩手往內轉到最窄、量寬度／髖關節／背與膝蓋，照量到的縮到身寬 0.42 內、屁股放椅墊、背貼椅背，靜態不跑動畫；**這套 Q 版角色坐著兩手外張、寬度約等於身高**，照身高縮放會穿過扶手與隔壁，使用者截圖兩次；模型正面 +z 要轉 π）。材質都 `fog: false`（雲裡時機艙不會被洗白）。
- `screen.ts`：前座椅背螢幕 `seatScreen`（canvas 1024×640，場景 0.5 秒重畫一次）：動態航線地圖（真實航照底圖、北朝上跟著飛機平移、預定航線虛線 `PLAN`、飛過航跡實線換段處斷開、富士山與機場標示、指北針、比例尺）、標題列（航空公司、航班號、當地時間）、資訊列（高度、地速、外部溫度、飛行時間、剩餘時間、進度條）、玻璃反光；邊框盒子前面在 +0.006，玻璃要放在它前面。`canvas` 也給子母畫面直接放進 DOM。富士山在航照上的位置 `PEAK_UV` 是 height.bin 最高點。湖名沒核對位置，先不標。
- `wing.ts`：照左翼畫再 `scale.x = -1` 鏡射成右翼；鏡射後上反角是 `rotation.z` 正的。細節照使用者照片（深藍小翼、紅尖整流罩、襟翼縫線、發動機、綠色航行燈與閃光燈）。
- `cabinNoise.ts`：Web Audio 合成的機艙噪音（棕噪音＋發動機嗡聲＋風扇聲），`noiseLevel(t)` 照航程（`cabinNoise.test.ts` 驗不跳）；跟城市靜音 `isSoundMuted`。
- 座位：`MY_SEAT` 在翼根後緣稍後（翼根正上方時整個窗只看到機翼）、窗距 0.75、窗寬 0.36（0.53 時窗框外圈比窗距寬、疊成一整排，使用者嫌太密）；預設視線右前方約 15 度、往下 28 度，看窗外時臉往窗貼 0.28（窗看出去的角度才夠寬）。引擎要往前轉頭從前一扇窗看。
- `flightScene.ts`：`FlightView(容器, onPhase, onDone)`、`muted`（自己的靜音，跟城市靜音取聯集）、`pipStream()`（子母畫面：錄畫布，`CityFlight.vue` 塞進隱藏影片開瀏覽器子母畫面，同城市 S185；下飛機一起收） 自己的 `WebGLRenderer`（`logarithmicDepthBuffer`、near 0.03 給機艙、far 16 萬公尺）與迴圈；點畫面 `requestPointerLock`（建好時也試一次，接住被拒的 promise）；天空球半徑 5 萬、`depthTest: false`、`renderOrder -1`（**半徑不能貼近 far**：15 萬時被遠裁切面切掉一塊塊、窗外閃黑塊，使用者回報；查法是對黑點打射線看背後是誰）；`lookOut()` 轉回窗外；`dispose()` 放掉幾何材質貼圖、音訊、context（Sprite 共用幾何不放）。
- 驗證畫面：不用登入，開 dev server 後在任一頁 `page.evaluate(import('/src/city/flight/flightScene.ts'))` 掛到一個 div，直接改 `fv.t`、`fv.yaw`／`fv.pitch` 截圖；headless 下點畫面鎖得到滑鼠、`mouse.move` 會轉頭。
