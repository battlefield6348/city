# IINI City

- S191事故回饋：紅邊5秒並顯示在手機上方；普通受傷保留原效果。

- S194：城市玩法移出工作指南，入口改城市右上角「城市玩法」；詳見主設計文件。

- S191 乘客／天氣續修：事故後4秒坐地緩神，可移動接手；雪水表面改不規則細節、遠處尺寸上限與路緣分布，橋下不直接累積。保留待原速驗收。

- S191 事故續修：事故後App停在終止畫面、救援期間暫停該乘客新叫車；拖離4距離收路障，事故60秒清場上限包含紅燈。鏡頭依乘客截圖改肩後第三人稱拉遠、保留乘客前景，必要時局部剖開遮擋高架並在離開還原；回家評估附近合法停靠點。待原速遊玩驗收。

- S191 續修：接車貼近前車可安全退車／鋪面空檔挪出；直行路口保持車道，阿伯彎道甩尾。事故預設可退出的全景，拖離清場時救援車／路障／鏡頭一併清理，已加速場景驗證，待原速復測。

- S191 事故離場續修：原出發點不可達時另找合法拖離路線，快照側移接受 ±1.5，新增本機卡住位置診斷；3條實際城市路線加速驗證拖離與清車通過，接人偶發75秒失敗仍待定位。

- S191 後續待遊玩驗收：普通 taxi／尊爵跑車／阿伯 AE86；轉彎與速度修正、手機開著亦可 E 上下車。阿伯（App 名「阿伯出事了」）走最短路、郊區抄捷徑、警車閃燈跟追（畫面）；雨雪增加事故風險，事故扣血強制下車、車輛低速離場或拖走，7 秒暈車。細節與未完成驗證見主設計文件 S191 後續。

把 Jira 專案 IINI（深耕計畫）搬進自建的 3D 城市風專案管理工具，部署在公司內部給團隊共用。設計與決策見 `docs/designs/2026-10-06-iini-city-design.md`；給人看的入口是 `README.md`，部署手冊是 `docs/deploy.md`（改了環境變數、部署方式或匯入流程時要一起更新）；給 AI 用 API token 呼叫的說明是 `docs/api.md`（改了 API 的欄位、端點或 token 規則時要一起更新；網站的 `/api-docs` 在 build 時直接讀這份，不用另外改頁面）。

## 目前開發

- S221 進行中（待使用者雙人遊玩驗收）：郵輪撞冰山沉船改 2 倍速（約 86 秒）；別人開著的郵輪可上船當乘客最多 10 人（`boatride`），沉到最後或被打爆跟著陣亡，別人看得到沉船；細節見設計文件 S221、`web/src/city/CLAUDE.md`。

- S220 進行中（待使用者驗收）：導覽列「Sprint 紀錄」（`/sprint-history`）選月份查當月 Sprint 的工單、按專案加總點數，對照每月工時表；只有前端；細節見設計文件 S220、`web/src/sprints/CLAUDE.md`。

- S206 進行中（待使用者遊玩驗收）：子彈改成看得到、有飛行時間的曳光彈（命中照開槍當下判定、飛到才扣血噴碎屑），警察衛兵軍隊也是，同步給其他玩家；細節見設計文件 S206。

- S205 進行中（待使用者遊玩驗收）：機場航廈入口按 E 選景點航線（富士山、玉山），東京（羽田）往桃園、可換任一靠窗座位（鎖定滑鼠轉頭看機艙），起飛、穿雲、國土地理院真實圖資的富士山從右窗經過，約 5 分鐘降落桃園後回到城市航廈；有機艙噪音；搭機時城市迴圈整個停掉；細節見設計文件 S205、`web/src/city/flight/CLAUDE.md`。

- S204 進行中（功能已完成，待使用者遊玩驗收）：住家一樓遊戲室兩台街機分別為單線格鬥《霓街擂台》與縱深合作混戰《霧嶺八門》，支援單人／雙人、機台旁手寫招式與秘技筆記；細節見設計文件 S204、`web/src/city/arcade/CLAUDE.md`。

- S203 進行中（待使用者遊玩檢查）：陽光照進住家（下午南面玻璃投出暖色光斑與光柱，跟著時間移動），小豬會去光斑裡趴著曬太陽；細節見設計文件 S203。

- S202 進行中（待使用者遊玩檢查）：寵物豬隨機跑到落地窗前說想出門，打開落地窗就跑到泳池西邊平台的泥巴池滾泥巴，玩家拿噴壺左鍵沖水、右鍵噴肥皂幫牠洗澡，洗完說謝謝；後院看得到屋內；細節見設計文件 S202。

- S199 進行中（待使用者遊玩驗收）：住家一樓粉紅寵物豬（Poly by Google 1.7 倍大可愛模型、無縫平滑四腳邁步、嚴格閃避室內家具與人、按 E 摸摸／倒飼料、按 F 拍打追打；一直煩牠會發動「豬突猛進」高速衝撞玩家並損失一半生命）＋住家聊天輸入 `/pig` 可變身比寵物豬更大的大豬（離開住家自動冒煙變回人類）＋左邊窗戶咖啡色地墊上固定坐著的貓（Dingus/Maxwell，連按兩次 E 觸發 OIIA CAT 迷因高速旋轉＋霓虹光環＋電音音效），細節見設計文件 S199、`web/src/city/CLAUDE.md`。

- S198 進行中（待使用者遊玩驗收）：住家二樓書房椅子按 E 坐下（支援 V 切第一／第三人稱、WASD 起身），坐下再按 E 展開獨立底部半透明控制列（`CityStudyDock.vue`，不遮擋中央 3D 電腦螢幕、與手機 T 一樓電視職責完全分離），且一樓與二樓同步支援 YouTube（修正純 HTTP 內網 IP Error 153）、Bilibili（B站）、SoundCloud 與直接音檔播放；細節見設計文件 S198、`web/src/city/CLAUDE.md`。

- S197 進行中（待使用者遊玩驗收）：巨人出現時不派軍隊、警力，改由玩家身邊冒出的鉤索兵 NPC 在巨人與周邊建築間飛（不攻擊、被巨人爆炸炸得死），玩家換上同一套披風；砍倒過巨人解鎖「調查兵團」角色（`POST /me/titan-slain`、avatar `scout`）；細節見設計文件 S197、`web/src/city/CLAUDE.md`。

- S200 進行中（待使用者手動檢查）：住家主浴淋浴、浴缸、馬桶真的進去並切浴室特寫鏡頭，水流重畫，修正東牆外推後浴室細節偏移；細節見設計文件 S200。S201 車庫兩倍大、留改裝區、車庫的車都能開、個人車外觀改裝（只存本機）排在下一段。

- S196 進行中（待使用者遊玩驗收）：積雪與雨天水坑改在室外材質著色器裡畫（屋頂、樹冠積雪，地面一塊塊、柏油灰色雪泥，雨天變深與暗水坑），細節見設計文件 S196、`web/src/city/CLAUDE.md`。

- S195 進行中（待使用者遊玩驗收）：夜店 OFFICE 門口兩名保鏢與 18+ 年齡確認彩蛋，選否被推倒、手機設定→隱私權與安全性可改，存在帳號（`PUT /me/age-gate`）；細節見設計文件 S195、`web/src/city/CLAUDE.md`。

- S193 進行中（待使用者驗收）：實驗室——導覽列「實驗室」（`/lab`）是參考 byte-sized-algorithms 的步驟式動畫課程（斜角方塊畫布、步驟卡、程式碼反白），第一批 Git 分支與 rebase、HTTP 請求、SQL 查詢；城市市郊蓋一棟高級實驗室，門口按 E 打開同一套課程；細節見設計文件 S193、`web/src/lab/CLAUDE.md`。
- S192 進行中（待使用者遊玩驗收）：公會勇者雕像園北端東側新增獨立 8-bit「🌀 異世界入口」（符文石柱拱門＋持續旋轉發光的奇幻漩渦＋飄升星塵，純探索、走進漩渦或按 E／點擊進入，不干擾 S190 地下城樓梯）；進入後為公會同源奇幻像素風 2.5D 第一人稱《毀滅戰士》無限爬層迷宮（DOOM 經典木框金邊 HUD 與玩家公會頭像、開局短劍／法杖靠探索寶箱解鎖散射弩／魔導書、停用與離開帳號化身青紫幽靈菁英怪）；細節見設計文件 S192、`web/src/guild/dungeon/CLAUDE.md`。
- S190 進行中（待使用者遊玩驗收）：公會北牆後門出去、雕像園小徑盡頭走上樓梯進地下城，開房最多 4 人（房主電腦當主機、離開換手；等開局有暖身區、道具無限補充），鏡頭各自跟著自己、被打冒扣血數字，2D 帶狀捲軸無限段數、每段升級三選一、掉落絕招卷軸、友軍傷害 30% 加台灣味碎嘴、倒地救人與同一段第三次變幽靈，紀錄碑排行（`/api/city/brawl/records`）；WebSocket 加地下城房間只轉同房；細節見設計文件 S190、`web/src/guild/brawl/CLAUDE.md`。

- S191 進行中（自動化整合完成、待原速遊玩驗收）：PeachOS 的獨立 Hop 叫車 App，現有道路接送、NPC 司機與 E 上下車，沿用車流主機同步；詳見設計文件 S191。

- S189 進行中（待使用者遊玩驗收）：準心對 Done 的大樓按 K 擺盪重蓋，吊鉤擺一層、空白鍵放下，太歪那層掉下去重丟，蓋完的歪房子存伺服器全城共用（`/api/city/rebuilds`）；完美度 ≥ 95% 加尖塔、探照燈、紅毯、立牌並放煙火；細節見設計文件 S189、`web/src/city/CLAUDE.md`。
- S188 進行中（待使用者遊玩驗收）：秘技上上下下上上下下變成人形巨人、反過來叫出電腦巨人（市民模型放大、肌肉模型外觀；有巨人時其他人的武器換成鉤索雙刀，砍後頸一刀斃命），變身落雷加以變身點為中心大爆炸，左鍵蓄力蒸氣爆發；細節見設計文件 S188、`web/src/city/CLAUDE.md`。
- S185 進行中（待使用者遊玩驗收）：OFFICE 搬到市政大樓後方獨立一棟夜店，舞台背面牆上超大銀幕，人在夜店裡手機「夜店點歌」貼 YouTube 全場同步播放；細節見設計文件 S185、`web/src/city/CLAUDE.md`。
- S184 已完成：客廳電視能播整套 YouTube 歌單（`playlist?list=`、`watch?v=…&list=…&index=N`），屋裡的人同一首同一個進度，歌單自己換下一首時同步給大家；細節見設計文件 S184、`web/src/city/CLAUDE.md`。

- S181 進行中。住家廚房接入 v2.18 料理流程，中島西側開單人局，手機廚房 App 開合作房，詳見主設計文件 S181。

- S180 進行中（待使用者遊玩驗收）：好市多 PS5 開賣搶購賽——每 10 分鐘一場（一進正門中間的開賣鈴按 E 可提早 20 秒開搶），賣場裡的玩家與 50 個 NPC 從起跑線衝向最深處唯一一台 PS5，搶到的人變持有者拿槍撐 60 秒（被打死換人，生存模式），NPC 互相撲打、紙箱牆 S 形路線、道具（衛生紙砲彈、沙拉油、購物車、熱狗、退貨單送回起點、店長廣播打第一名）、比賽中只能用拳頭、擺錘、旋轉掃桿，車流主機同步；細節見設計文件 S180、`web/src/city/CLAUDE.md`、`ps5Rush.ts`。
- S179 進行中（待使用者遊玩驗收）：通緝 3 星而且在開戰鬥機時派 2 架警方戰鬥機追擊（鎖定 1.5 秒發追蹤飛彈、沿用被鎖定警告、打得下來、30 秒補、下機或掉星飛走、別人看得到）；細節見設計文件 S179、`web/src/city/CLAUDE.md`、`policeJets.ts`。
- S178 進行中（待使用者驗收）：城市建築高度改看點數（1 點 1 層、小數進位、沒估點 1 層、不封頂），To Do 只有空地，Done 整棟蓋好、其他整棟藍圖樓層，每棟占地一樣；細節見設計文件 S178、`web/src/city/CLAUDE.md`。
- S177 進行中（待使用者遊玩確認）：二樓書房與主臥北面、主浴東面增設對齊室內外的全高落地窗，改善通透與採光；先不改房間平面尺寸。見主設計文件 S177。
- S176 進行中（待使用者遊玩確認）：廚房與主浴設備按 E 操作，包含龍頭、淋浴、泡澡／小鴨、馬桶沖水、煎台與吐司機；冰箱內裝可見、門往室內外推、取飲料會持在右手；客廳落地窗外推後可走到泳池。互動狀態目前在本機場景。見主設計文件 S176。

- S175 進行中（待使用者遊玩確認）：主浴台盆與淋浴轉正、淋浴隔屏留入口與可進入淋浴盤、馬桶改白色陶瓷並柔化石紋；細節見主設計文件 S175。

- S171 進行中（待使用者遊玩驗收）：住家一樓餐桌的筆記本（攤開的內頁，打字與滑鼠手寫並存，全城共用署名留言，`/api/city/notebook`）與不提示的死亡筆記彩蛋（手寫出在線玩家完整帳號，死神現身帶走；打字不算）；細節見設計文件 S171、`web/src/city/CLAUDE.md`。
- S161 已完成：績效整體評分從核心職能表拉出來獨立一區（自評、主管評分、主管意見、整體評價）；面談完成後成員看得到整體評價與面談中自己提出的問題或意見（線上已完成的也直接開放，沒改資料）；細節見 `docs/designs/2026-11-16-performance-review.md` S161、`api/internal/review/CLAUDE.md`。
- S160 進行中：好市多搶購玩法與住家；住家第一批先交付授權豪宅外殼／車庫及獨立 RGB 遊戲室，二樓與自動車庫門已續做於 S172（待遊玩驗收）；客廳電視與好市多玩法照常。細節見設計文件 S160、`web/src/city/CLAUDE.md`。
- S162～S163 進行中（待使用者測試與審查）：OFFICE 資訊業紓壓遊樂場——市區大樓側門與 OFFICE 招牌、地圖底下的室內（霓虹、舞台、休息區、飲料吧、沙發可坐）、辦公椅滑行甩尾撞牆打轉、大地圖隱密標示；後續 S164～S170 見 `docs/designs/2026-11-19-office-venue.md`。
- S159 已完成：自行車道散步的人；按一下鈴閃開、連按三下轉身看並冒驚嘆號（城裡居民轉頭）；車撞推開、腳踏車撞倒人跌倒再起來並加通緝；細節見設計文件 S159、`web/src/city/CLAUDE.md`。
- S158 已完成：海邊自行車道（沙灘內緣、淺灰鋪面）、租車站腳踏車與滑板車（踩踏板、踢腳、H 車鈴、哪裡都能下車）、三座觀海平台與長椅（E 坐下看海）；細節見設計文件 S158、`web/src/city/CLAUDE.md`。
- S155 已完成：部署追蹤只列 In Review、Done（To Do／In Progress／Idea 不列也不能勾，舊紀錄保留），狀態篩選只剩這兩個；推翻 S153 的「所有狀態」；細節見部署設計文件 S155。
- S154 已完成：部署追蹤工單總覽按住 Shift 點勾選框可連續勾選／取消一段；細節見 `web/src/deployments/CLAUDE.md`。
- S153 已完成：部署追蹤改列所有狀態的父工單（補登舊單用），加狀態欄與狀態篩選、未完成也能勾環境，預設依「還差幾個環境沒記錄」多的排前面；細節見 `docs/designs/2026-11-09-deployment-tracking.md` S153、`web/src/deployments/CLAUDE.md`。
- S152 已完成：管理員可建「績效評核專用」API token，AI 用它讀評核與附件、`PATCH /api/reviews/admin/:userId/:year/notes` 填主管準備、面談紀錄、目標、主管意見；評分等級與狀態轉換仍只能網頁；這種 token 只能用在 `/api/reviews/admin`（`auth.Middleware` 統一擋）；細節見 `docs/api.md`「績效」、`api/internal/review/CLAUDE.md`。
- S151 已完成：我的績效「等級定義」預設展開；「一、工作績效」與「三、困難、自評與發展方向」各一個附件區（圖片或檔案），本人與評核的管理員看得到、主管開始評核後鎖住；細節見 `docs/designs/2026-11-16-performance-review.md` S151、`api/internal/review/CLAUDE.md`。
- S150 已完成：績效改成考核表（工作績效條列、逐列自評與主管意見，退回時清掉逐列主管評核）。S148～S149 已完成（成員「我的績效」自評、管理員「績效評核」）：績效自評（成員寫年度自評與 OEMI 自評）與管理員評核（主管準備、面談紀錄、目標、OEMI 主管評分、確認）；設計、狀態規則與小任務見 `docs/designs/2026-11-16-performance-review.md`，進度登記在主設計文件進度表。
- S147 進行中（待雙人驗收）：軍艦會開出港，舵位開船、砲塔開火、船尾彈藥艙口裝填（只有軍艦砲塔存 1 發，郵輪／快艇不受此限制），G 發需要裝填／已裝填，海怪打會沉；細節見設計文件 S147。
- S146 進行中（待遊玩驗收）：軍事基地跟山寺對調、跟軍港合成一個基地（一圈圍牆、水泥碼頭、吊車、倉庫、海軍司令部），軍艦縮一半；細節見設計文件 S146。
- S144 進行中（待遊玩驗收）：按住 C 叫車輪盤（跑車、坦克、直升機、戰鬥機、飛機、隨機私家車，中間放開叫我的車）、坦克時速表；細節見設計文件 S144。
- S143 進行中（待遊玩驗收）：八卦山的載具物理——飛機撞山墜毀、砲彈被山擋下、坦克貼地形傾斜、草坡太陡爬不上；細節見設計文件 S143。
- S145 進行中（待雙人驗收）：海上怪獸（北海巨妖、利維坦）與依星數出動的海軍，車流主機計算；細節見設計文件 S145、`web/src/city/CLAUDE.md`。
- S138～S140 進行中（並行）：海邊延伸 §4.1 海面日落（太陽軌跡轉向海）、§4.3 碼頭與船、§4.5 軍港與航母；碼頭與軍港位置由 `web/src/city/seaLayout.ts` 統一算；細節見規格與設計文件 S138～S140。
- S137 進行中（待實際遊玩驗收）：海邊延伸第 1 段，海上煙火（每晚 20:00～23:30 外海 1～3 場，海邊聽得到、咖啡廳裡聽不到）；規格見 `docs/designs/2026-11-16-sea-extension.md`（海照 S132 在機場順時針那側，D1 已改），細節見設計文件 S137、`web/src/city/CLAUDE.md`。
- S141 進行中（待雙人驗收）：車流路口轉哪條改照車號、來的車道、20 秒時段雜湊，每台電腦算出一樣的路線；細節見設計文件 S141。
- S136 進行中（功能已提交，待實際遊玩驗收）：管理員在冒險者公會按「📣 召回所有人」，城市裡的人直接進公會、其他頁面跳通知；細節見設計文件 S136。
- S135 進行中：城市效能（照使用者提的 PUBG 做法分步做、每步量）；第 1 步陰影跟著人、只在需要時重算、會動的改貼地圓影已完成；細節見設計文件 S135、`web/src/city/CLAUDE.md`。
- S134 進行中（待實際遊玩驗收）：賽道只留媽祖廟旁那條，汽車、機車都能比賽與計時，機車越野賽道拿掉；細節見設計文件 S134。
- S133 進行中（功能已提交，待實際遊玩驗收）：八卦山頂往海那側的景觀咖啡廳（挑高落地玻璃、圓球吊燈、階梯座位按 E 坐下看海）、纜車山頂站走過去的步道；細節見設計文件 S133、`web/src/city/CLAUDE.md`。
- S132 進行中（功能已提交，待實際遊玩驗收）：機場順時針那一邊改成沙灘與海、山寺與教堂搬到基地兩旁、躺椅躺下看海；細節見 `docs/designs/2026-11-13-city-beach.md`、`web/src/city/CLAUDE.md`。
- S131 已完成：手機「我的車」挑一款車（不含警車，存在這台電腦），走路時按 C 叫到身旁、同時只留一台；細節見設計文件 S131、`web/src/city/CLAUDE.md`。

- S129 進行中：秘技反過來（右右左左下下上上）叫出一隻電腦控制的怪獸，無差別攻擊建築、行人、軍隊、玩家；細節見 `docs/designs/2026-11-11-city-kaiju.md`「S129」、`web/src/city/CLAUDE.md`。

- S128 進行中：郊區軍事基地（機場那一邊外環外側；坦克、飛彈車、直升機、戰鬥機平常停在裡面能開，變身怪獸時從這裡出動；衛兵開槍、打得死；坦克打砲彈、砲塔跟著準心轉）；細節見 `docs/designs/2026-11-12-city-military-base.md`、`web/src/city/CLAUDE.md`。

- S127 進行中：市中心市政廣場與施工中的市政大樓（圍籬圍起、進不去），之後接一間大家能進去討論的小會議室；細節見設計文件 S127、`web/src/city/CLAUDE.md`。

- S122 進行中（功能已提交並推送，實際遊玩／雙人驗收待完成）：八卦山、溫泉、纜車、傳聞板與手機唯讀八卦入口。最新實作 `755a6d9`、完整範圍 `e6e634e..755a6d9`（中間夾著 S121 的 `fcc4244`、`cd7e471`、`c6618d4`）；主進度表已登記，最新規則與待驗收項目見 `docs/designs/2026-11-10-city-leisure.md`「目前狀態」。S123／S124 仍在各自分支。

- S121 已完成：部署追蹤的工單總覽可勾選多張工單，批次加上／移除環境或設為／取消不需部署（`POST /api/issues/deployments/batch`，限同一個專案）；細節見 `docs/designs/2026-11-09-deployment-tracking.md` S121。
- S120 已完成：管理員統計頁（導覽列「統計」，專案進度／成員進度兩個頁籤，用途是進度追蹤）與 Backlog 的 Sprint 進度條；算法與資料限制見 `api/internal/stats/CLAUDE.md`、設計文件 S120。
- S114～S119 已完成：工作指南改寫給新人（流程全貌、怎麼接單、名詞解釋、疑難排解、目錄重排），用詞統一（Idea／In Review、Epic／Sub-task、工單），新增附件、接單、看板拖卡片、環境對照表示範；文案規則見 `web/src/guide/CLAUDE.md`，決策見設計文件 S114～S119。
- S113 已完成：工作指南的完整流程與排查文章、部署教學，以及九種照真實頁面畫的操作示意動畫（點了才有反應、逐字輸入）；細節見 `docs/designs/2026-11-09-guide-e2e-improvements.md`。
- S100 已完成：依負責人分區塊的子任務可在列上改狀態、點數、負責人；自己負責但子任務都不是自己的單顯示「本人 0」標頭；分區塊開關推版後重設一次；負責人選單依名字排。
- S96 手榴彈蓄力投擲已完成：短按近投、長按 1.2 秒滿力遠投，細節見設計文件。

- S91～S94 已完成：城市離線清理、神社竹林與庭園樹、可見日月星空與葉形落葉、附件列外觀；落葉翻轉與大小變化已驗收，細節見設計文件。

- 進行中：S88 郊區賽道與多人競賽（設計見設計文件 S88 段落）。S95 已完成：Backlog 依負責人分區塊改以 Story 為主體、子任務縮排掛在底下。
- 已完成：S90 夜間場景與按鈕辨識度、負責人分組預設（關閉）；S89 點數就地編輯、負責人工作量與完成提醒；最終操作、計算規則及驗證紀錄見設計文件 S89。詳情頁主點數欄位保留原本的無框數字輸入與 ＋／－。

## 技術棧

- 後端 `api/`：Go + gin，PostgreSQL 18
- 前端 `web/`：Vue 3 + Vite + TypeScript + naive-ui + pinia；3D 用 Three.js（`web/src/city/`）
- Jira 連線設定在 `~/.config/jira.env`（`JIRA_URL`、`JIRA_USERNAME`、`JIRA_API_TOKEN`），不可複製進 repo

## 開發

- 起 DB + API：`docker compose up -d --build`，檢查 `curl localhost:8080/healthz`
- API 在容器裡、不會熱重載：改了後端一定要 `docker compose up -d --build api` 才生效（S8 曾因此打到舊版、`/api/ws` 回 404）
- API 連哪個庫由 `IINI_DB` 決定（預設 `iini`，是測試用的少量資料）；要用 Jira 匯入的真實資料就在根目錄 `.env`（已 gitignore）寫 `IINI_DB=iini_jira`。兩個庫共用 compose 的 `attachments` volume；匯入到 `iini_jira` 時 `ATTACHMENTS_DIR` 要指到這個 volume（或匯入後用 `docker compose cp <目錄>/. api:/data/attachments/` 複製進去）
- 這台機器的 5432 可能被系統的 PostgreSQL 16 佔走（`docker compose up` 報 `ports are not available`）：不要停系統的（別的專案在用），在 repo 外寫一份 override 把 DB 對到別的 port，例如 `printf 'services:\n  postgres:\n    ports: !override\n      - "127.0.0.1:15433:5432"\n' > /tmp/override.yml`，之後一律 `docker compose -f docker-compose.yml -f /tmp/override.yml ...`；要寫 `!override`，不然 ports 是疊加不是取代、照樣撞埠；`cmd/admin`、匯入的 `DATABASE_URL` 也要換成 15433（API 在容器裡連 `postgres:5432`，不受影響）
- 前端：`cd web && npm install && npm run dev`，開 http://localhost:5173；城市預設只能俯瞰（S52 遊玩模式關閉），要測走進城市、開車、武器、多人、聖地就 `VITE_PLAY_MODE=on npm run dev`（或寫進 `web/.env.local`），兩種模式可以各開一個 dev server（`npx vite --port 5174 --strictPort`）同時比對
- 停自己開的 dev server 要照 port 找 pid：`kill $(ss -ltnp | grep ':5178' | grep -o 'pid=[0-9]*' | cut -d= -f2)`；不要用 `pkill -f "<含 port 的字串>"`（會比對到下指令的 shell 自己），也不要動使用者開著的 5173
- 匯入 Jira：`cd api && set -a && source ~/.config/jira.env && set +a && DATABASE_URL=... ATTACHMENTS_DIR=... go run ./cmd/import-jira -dry-run`（先試跑看報告，拿掉 `-dry-run` 才寫入）；開發 DB `iini` 有自己開的測試單，會被判定撞號，匯入的資料在另一個庫 `iini_jira`
- 開發環境連 `iini_jira` 時，不要跑會「新增單」的瀏覽器或 API 測試：新單號（861 以後）之後會跟 Jira 新開的單撞號，重新匯入會整批中止；要測新增請切回 `iini` 或用測試資料庫
- 要測新增單時用 `IINI_DB=iini docker compose up -d --build api`（shell 變數蓋過 `.env`），測完不帶變數再跑一次切回；`iini` 沒有已知密碼的帳號，用 `echo -n '<密碼>' | DATABASE_URL=postgres://iini:iini@localhost:5432/iini?sslmode=disable go run ./cmd/admin -username <帳號> -name <名稱>` 自建
- `iini_jira` 也沒有已知密碼的帳號；要用瀏覽器看真實資料（例如驗城市）時，先 `docker compose up -d --build api`（`cmd/admin` 會跑 migration，容器太舊會讓 schema 跑在程式前面），再用同一個 `cmd/admin` 指令把 `DATABASE_URL` 換成 `iini_jira` 建臨時管理員。測完要清掉：帳號不能停用、移除自己，所以由另一位 admin 在成員管理先停用再移除，或直接 `UPDATE users SET active = false, deleted_at = now() WHERE username = '<帳號>'`（每個請求都會檢查 `active`，已登入的也會立刻失效）
- 截圖存 `.screenshots/`（已 gitignore）。本機沒有系統版 Chrome，playwright MCP 不能用；Chromium 裝在 `~/.cache/ms-playwright`（`npx playwright install chromium`）。WSL 沒有中文字型，截圖中文會變方塊，已把 Windows 的微軟正黑體 symlink 到 `~/.local/share/fonts`
- 段落編號會跟別人撞：其他人也在同一張進度表開段落，開新段落、排進進度表之前先 `git fetch`，看 `git show origin/main:docs/designs/2026-10-06-iini-city-design.md` 的進度表和 `### S..` 段落標題，挑下一個兩邊都沒人用的編號——同事可能只寫了段落、沒加進度表那一列（S32、S33 都撞過，第二次已經做完四個小任務，只好連 commit 訊息一起改號；S36 原本開成 S35，Ryan 的城市攻擊只有段落沒有表列，合併時才改號）

## 開發流程（每個功能段落依序走）
<!-- dd-loop-version: 8step；dd-loop-rev: 4；供 /dd-init 判斷是否提議升級，勿刪 -->

段落開始前先記起點：`~/.claude/scripts/check-claude-md.sh --start-segment`，印出「段落起點：…」才算記好。
沒印出這行就是沒記好；若是舊版 gate（grep 不到 `--start-segment`），它會照常檢查 staged，印出「commit 已擋下」也不要照著補檔或 commit，
先到 claude-dd repo 跑 `git pull && ./install-dd-pipeline.sh --force`。
一段常有好幾個 commit，步驟 3、4、8 都看「起點到現在」的整段；`<起點>` = `~/.claude/scripts/check-claude-md.sh --segment-base` 的輸出
（exit 非 0 或輸出是空的 = 範圍沒算出來，不是範圍為空）。忘了記下一段的起點時，範圍會連上一段一起算——只會多審，不會漏；
但這只在起點檔已經存在時成立：從沒跑過 `--start-segment` 的專案要等第一個 `SKIP_DOC_CHECK=1` commit 才會自動補記，
起點就落在段落中間，它前面的 commit 步驟 3、4、8 全看不到，而 gate 印「記下段落起點 …」、`--segment-base` 也正常 exit 0，兩個訊號都看不出範圍縮水。
**有進度表時 `--segment-base` 不是最終答案**：專案有 `task-planner` 產的進度表（根目錄 CLAUDE.md 開頭的指路句會寫明檔名，通常在 `docs/designs/`）時，
`<起點>` 以**表上這段 commits 欄的起點**為準。回頭做 `BLOCKED` 過的段落時兩者會不一樣 —— 中間插做別段會把 `--segment-base` 往後推，
用它就漏掉這段先前已經寫好的部分；表上那個較舊、較寬，只會多審。
**拉了別人的 commit 後起點失效**：gate 印「段落起點 … 不在目前分支的歷史裡」時，它會改從很久以前的共同祖先算，把同事的改動都當成要補 CLAUDE.md 的欠帳（十幾個無關目錄），`--start-segment` 也會拒絕重記起點。這種欠帳不是這段的，不要照名單去補別人的目錄；請使用者自己跑 `rm .git/dd-segment-base` 再記起點（AI 刪這個檔會被權限擋下）。開段落前先跑 `--start-segment`，看到這個警告就先處理

1. **實作功能 + 首輪測試通過**（相關既有測試跑綠 + 基本手動驗證，不可帶紅燈進 commit）
2. **commit**（第一次 — 保留簡化前還原點）
3. 跑 **code-simplifier**（對該段新增/修改的程式碼：`git diff <起點>`，官方 agent）
4. 跑 **code-review**（該段 diff；每段全量跑；修掉 Critical/Important 才續行）
   - 範圍要明講給 reviewer：依序跑時 `git diff <起點>` 加上 `git ls-files --others --exclude-standard`（步驟 3 新增、還沒 commit 的檔案 `git diff` 看不到）
   - 與步驟 3 並行時用 `git diff <起點> HEAD`，並要求 reviewer 一律用 `git show HEAD:<路徑>` 取檔案、不讀工作目錄（simplifier 正在改，讀到一半會被換掉）
   - 發現若是「行為變了，但**無從判定哪個才是預期**」（程式碼、測試、文件都沒寫明語意），**用 AskUserQuestion 把選擇交回使用者**，
     不要自己選一邊也不要讓 reviewer 選。金額、權限、資料保留期這類決定選錯了不會報錯，只會靜靜地錯下去
5. **再測一次** — 確認步驟 3、4 沒破壞行為，不可只跑單元測試：
   - 重跑步驟 1 的相關測試：後端 `cd api && gofmt -l . && go vet ./... && go test ./...`（先 `docker compose up -d postgres`；動到 realtime 再加 `go test -race ./internal/realtime/...`）；前端 `cd web && npm test && npm run build`
   - curl 打真實 API 驗證後端邏輯（登入／CRUD／權限…）：**先 `docker compose up -d --build api`**（容器不會熱重載），登入 `POST localhost:8080/api/auth/login` 拿 token，再帶 `Authorization: Bearer <token>` 打要驗的端點；JSON body 用 `printf` 組，不要在 `"$(...)"` 裡用 `\"`
   - playwright 真的開瀏覽器登入、操作 UI、截圖驗證前端可用（dev server `cd web && npm run dev`，http://localhost:5173）
     - 截圖一律存 `.screenshots/`（已 gitignore）；勿丟專案根目錄
     - 本機沒有系統版 Chrome，playwright MCP 不能用；用 node + `playwright` 套件跑 `~/.cache/ms-playwright` 的 Chromium（repo 沒裝這個套件，在 scratchpad 跑 `npm install playwright`；套件版本跟快取的 Chromium 對不上時，`launch` 要指定 `executablePath`，例如 `~/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome`）。3D 城市要 WebGL，啟動參數加 `--use-angle=swiftshader --enable-unsafe-swiftshader`
     - naive-ui 元件的定位寫法（`getByLabel` 找不到表單欄位、下拉選項要用 `:visible`、popconfirm 按鈕是「確定」）見 `web/src/CLAUDE.md`
     - **判斷有沒有真的送出，看後端有沒有收到請求，不是看畫面**：`docker compose logs api` 看得到每個請求
     - 測試改過的開發資料（`iini_jira`）測完要改回原狀
6. **再 commit**（最終版本）
7. **沉澱本輪所學**（有才做）— 本輪若留下踩雷、指令或慣例，用
   claude-md-management plugin 的 /revise-claude-md 寫進 CLAUDE.md；
   它會先列出建議、等你同意才寫檔。沒有值得留的就跳過
8. **評分 & 修正本輪動過的 CLAUDE.md** — 第一個動作是算範圍，不是開始審。
   下面這行是**沒有進度表**時的寫法；有進度表時 `base` 改填表上這段 commits 欄的起點
   （步驟 3、4 寫 `<起點>` 會自動套用上面那條例外，只有這裡把指令寫死）：
   `base=$(~/.claude/scripts/check-claude-md.sh --segment-base) && [ -n "$base" ] && { git -c core.quotePath=false diff --name-only "$base" HEAD; git -c core.quotePath=false diff --name-only HEAD; git -c core.quotePath=false ls-files --others --exclude-standard; } | grep 'CLAUDE\.md$' | sort -u`
   算出幾份就只審那幾份（用 claude-md-improver）。該 skill 預設會 find 全部，
   不先算範圍會全 repo 掃。範圍是空的才跳過（指令 exit 非 0 是範圍沒算出來，不算空）。
   後兩條抓「還沒 commit 的」；**不要改用 `status --porcelain -uall | awk '{print $NF}'`** —— 含空白的路徑
   git 會加引號，`$NF` 切開後比對不到，少列一份卻照樣 exit 0 不報錯

驗證不過 → 修完重跑步驟 5，不可帶著紅燈進步驟 6。

## 共用元件（S66 起）

- 改任何「顯示某個概念」的地方（狀態、優先度、類型、點數、標籤、人員…）：**先查 `web/src/issues/CLAUDE.md` 最前面的元件目錄，再 grep 它在全站出現的所有地方，一次改完**；使用者不該需要逐頁指名要改哪些頁面。刻意不改的地方要明說原因。
- 新增一種「要在多處顯示」的概念時，先做共用元件（吃語意 props，不吃樣式），並在 `web/src/architecture.test.ts` 加一條規則；不要先在各頁各畫一份再說。
- 整理共用元件時外觀要不變：改前先用 Chromium 截基準畫面（淺色、深色），改後逐張比對，要換外觀另外做。城市的 3D 疊層（手機、地圖、聖地面板、提示框等）不強制納入，但可以使用共用元件。

## CLAUDE.md 維護

- 每個有程式碼的資料夾都要有 CLAUDE.md（說明該層職責與慣例）
- 功能落地後，受影響目錄的 CLAUDE.md 逐層堆疊更新（程式碼改了 → 文件跟著改）。
  **gate 只擋改碼的那一層**（缺 CLAUDE.md 或沒同批更新）；往上逐層堆疊是這裡的工作流規則，
  gate 不檢查，上層過期不會有任何訊號
- 步驟 7 處理的是「本輪學到什麼」，與上一條的「程式碼改了所以文件要同步」是兩件事
- **步驟 7 跳過不代表步驟 8 跳過**：步驟 2、6 被 gate 逼著更新的 CLAUDE.md
  也要進步驟 8 的範圍 — gate 只確認「有寫」、不確認「寫得對」

- S101 已完成：單清單共用 Backlog 子任務列，預設展開、上方分頁、完整表頭與子負責人篩選；已完成不淡化，到期日僅逾期標紅。本次未改動顯示設定收納或其他頁選項。

- 海邊延伸 S138～S140 整合修正（2026-11-16）：2D 隱藏原本 3D 海岸、像素海面涵蓋航行範圍；船擋停泊軍艦與舷梯，倒船保留同步速度方向。燃料尚未開始，使用者改為優先海戰呈現。

- S142 海戰第一版（2026-11-16）：五艘獨立船隻（2 郵輪／3 快艇）、提速、V 駕駛／追蹤視角；後甲板 F 操作艦砲與 Z/X 蓄力舷砲；海陸共用星數，軍港闖入時白光轉紅。燃料依使用者要求不限制。海軍、海怪與砲彈飛行多人同步仍未完成。

## 非城市功能的新手指南反查（S157）

修改城市以外的使用者功能時，必須照根目錄 `AGENTS.md` 的「非城市功能必須反查新手指南」完成檢查。使用者特別要求：管理員功能的教學只能給管理員，目錄、搜尋、直連與導覽都要過濾；文章、互動示範和影片不能混稱。開始和交付前執行 `node tools/check-guide-impact.mjs --base <本段起點>`，並在段落紀錄和交付說明寫出指南已更新的範圍，或無需更新的理由。最新內容與段落編號以遠端和進度表為準，不沿用舊編號。

- S172 住家二樓與自動車庫門已實作、待遊玩驗收：書房、主臥、更衣室與主浴開放，車庫門靠近升起、離開延時關閉並防夾；規格與驗證見主設計文件 S172、`web/src/city/CLAUDE.md`。

- S173 客廳影片按觀看位置載入：屋外只同步狀態、進屋建立 YouTube、離開或切 2D 卸載，回屋對齊共用進度；兩分頁生命週期驗證通過，真實串流與雙人遊玩待驗收。

- S174 快逃電腦已實作：經典 Windows 重複視窗效果，最多 36 窗，E／Esc 離開；瀏覽器九項操作驗證與建置通過，待使用者遊玩確認。見主設計文件 S174 與城市交接文件。

- S183 手機三款 App 整合（2026-11-25，本輪起點 `669555b`）：Messages 完整虛構聊天紀錄、Match 生活照與個人問答、Moment Trends 與投票；使用者檢視中，未驗收。保留素材正式發布開關；來源、授權與已知待修見設計文件 S183。Hop 叫車需求另段處理，不混入本次提交。

- S198／S199 住家二樓書房電腦底部工作列、多平台播放與一樓寵物豬／OIIA 貓咪（2026-11-26～27）：二樓書房椅子可坐下、獨立底部工作列控制 3D 電腦螢幕，並與一樓電視共同支援 YouTube（純 HTTP 修正）、Bilibili、SoundCloud 與直接音檔；一樓新增 2 倍體型四腿自然邁步粉紅寵物豬（閃避家具與人、`E` 摸摸／倒飼料、`F` 拍打追打）及沙發旁固定坐著的貓（連點兩次觸發 OIIA CAT 迷因旋轉）。細節見設計文件 S198／S199 與 `web/src/city/CLAUDE.md`。
