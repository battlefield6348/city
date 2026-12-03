# 素材評估

下載與版本證據見[候選素材查核](ASSET-CANDIDATES.md)。每個候選的原始檔、授權、加工方式、面數、材質數、貼圖依賴和匯入結果均需核對。模型進入實際遊戲後再查輪廓、比例、原點、碰撞及效能。正式採用清單見 [OFFICIAL_ASSETS.md](OFFICIAL_ASSETS.md)。

## Downtown City MegaKit 樣本

從 [Quaternius 作者頁](https://quaternius.itch.io/downtown-city-megakit)實際下載 Standard ZIP，SHA-256 為 `5b1a945576d54cdbb4ccc9c3d52711e6d530da74c74c586407ecc28b165335da`，暫存於 `/tmp/iini-downtown-standard.zip`。包內 `License_Standard.txt` 確認 Quaternius、CC0 1.0。選 `Building_Small_1`，原模型 18,344 三角形，13 種材質。使用 `tools/pack-future-downtown.py` 將基色貼圖縮至最長邊 512、移除目前場景材質用不到的貼圖後打包自含 GLB。保留磚牆、拱窗、飾帶及入口階梯，場景再校正原點、占地、方向與工單高度。
