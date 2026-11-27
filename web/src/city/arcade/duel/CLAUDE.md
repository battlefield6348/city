# web/src/city/arcade/duel/

《霓街擂台》：640×480 單線格鬥。

- `moves.ts` 用面向相對的 numpad notation（6 前、4 後、2 下、8 上）辨識霓光彈、升龍閃、旋風腿；換邊時方向自然對調。輸入只看最近 `MOTION_WINDOW` 格，最後方向也必須夠新。
- `sim.ts` 是固定 60 Hz 純模擬：移動、跳蹲、站／蹲防、攻擊啟動／有效／收招、受擊、擊倒、飛行物、回合與 CPU。畫面不能反向修改模擬狀態。
- `index.ts` 才讀鍵盤與 Canvas；P1 是 WASD／J／K，P2 是方向鍵／逗號／句號。標題預設單人對 CPU，P2 在對戰中輸入會接手 CPU。
- `duel.test.ts` 至少保護換邊輸入、三組招式、防禦、飛行物、CPU 整場與換回合。
- `look.ts` 把狀態對到 Tasen Defender（P1）與 Male Tasen Defender（P2）的圖集動畫；`atlas.json` 由匯入腳本產生，不要手改。P2 只做色相旋轉，因為兩張原圖配色相同。
- 背景是 Streets of Fight 官方預覽街景，隨兩人位置平移；特效用 PVFX（火球、升龍斬、旋風斬、命中、格擋）。
- 素材載入完成前顯示 LOADING，模擬不推進。載入失敗的圖只是畫不出來，不會卡死。
