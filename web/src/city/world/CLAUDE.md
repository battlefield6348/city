# 城市世界查詢（S242）

- `CityWorld` 提供地面高度、道路選層、屋頂、航空器碰撞、區域和唯讀方框。只接收世界資料與倒塌查詢（第三個參數是被斬斷的樓剩多高，S250），玩家位置、跳躍、游泳、載具和渲染狀態由呼叫端管理。
- `WorldGeometry` 由 `CityScene.buildCity` 每次重建重新建立。靜態方框由場景組裝，暫時方框透過 `updateCollisionBoxes` 更新。新世界自行建立屋頂快取，倒塌建築即時計算。
- 查詢高度時保留現有優先順序與地面提示高度，地下道路口另以 `under` 表示所在層。步行、道路、掉落與飛行的高度契約分別由 `walkGround`、`roadY`、`landingFloor`、`heliFloor` 提供。
