# web/src/city/arcade/brawl/

《霧嶺八門》：480×360 縱深合作混戰，支援三波合作與 2v2 隊伍戰。

- `heroes.ts` 是角色數值；外觀在 `look.ts`：赤燼＝Martial Hero、寒潮＝Martial Hero 2、雲掌＝Martial Hero 3、烈拳＝Streets of Fight 的 Brawler Girl、混混與壯漢＝Enemy Punk；隱藏人物霧影是 Martial Hero 2 的色相旋轉。`mist` 是輸入暗號後才加入 roster 的隱藏人物。
- `secrets.ts` 統一暗號、低血量門檻與 localStorage key；紙條由 `catalog.ts` 直接讀同一常數，避免提示與實作分歧。
- `sim.ts` 是固定 60 Hz 純模擬：八方向移動、奔跑、三段連擊、跑攻、跳攻、防禦、倒地、深度排序、三波出生與 CPU。
- 冰火合流只在赤燼與寒潮同隊、兩人都低於 `lowHealthRatio`、面對面奔跑且碰到時觸發。雲掌覺醒必須先處於 guard，低血量時仍按住防禦，再按上＋跳。
- `index.ts` 管標題、模式、選角、遊戲與結果畫面。P1 是 WASD／J／K／L；P2 是方向鍵／逗號／句號／斜線。
- 玩家標記及被遮擋時的半透明重畫在最上層，避免多人同場找不到自己的角色。
- `brawl.test.ts` 必須覆蓋暗號、連段、防禦、合流所有前置條件、覺醒所有前置條件、CPU 整場與角色分離。
- 戰鬥背景三關：森林（Forest Background）、黃昏山（Mountain at Dusk）、幻象堡壘（Fort of Illusion），合作依波數換關，隊伍戰用堡壘；`stages.ts` 管圖層與地平線。
- 命中、防禦、冰火、覺醒光環、冰火合流都用 PVFX 特效。攻擊動畫用 `t / 總格數` 對齊，不要另外計時，不然動畫和判定會脫節。
- 攻擊距離與角色分離距離是配合素材尺寸（劍會揮出去）調過的，改素材縮放要一起檢查。
