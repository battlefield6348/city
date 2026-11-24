# IINI Kitchen v1.7 — Kenney Food Kit 2.0 CC0 正式模型已內建

**本 ZIP 已直接包含 14 個料理狀態所需 GLB（來自 12 種 Kenney 原始模型）；不需執行安裝腳本，也不依賴第三方鏡像。**

原始壓縮包：使用者提供 `kenney_food-kit.zip`。授權檔 `License.txt` 逐字保留，原檔標示 Kenney Food Kit (2.0)、2024-06-26、**Creative Commons Zero (CC0)**。官方來源 https://kenney.nl/assets/food-kit ，CC0 條款 https://creativecommons.org/publicdomain/zero/1.0/ 。

> **狀態差異與限制**：以下有幾種是「視覺近似」而非真正的指定食材或加工狀態；不能宣稱已找到各狀態專用的官方模型。

| 遊戲狀態 | 內建來源 GLB | 真實對應說明 |
|---|---|---|
| `tomato_raw` | `tomato.glb` | Kenney 正式模型 |
| `tomato_chopped` | `tomato-slice.glb` | Kenney 正式模型 |
| `lettuce_raw` | `cabbage.glb` | 使用高麗菜 cabbage 代替生菜，種類非完全相同 |
| `lettuce_chopped` | CC0 衍生：`cabbage.glb` | 由 `lettuce_raw`（Kenney 高麗菜模型）縮放、切塊式分組後組合；不再以整碗 `salad.glb` 充當切好的生菜，也非 Kenney 原生切碎生菜模型 |
| `onion_raw` | `onion.glb` | Kenney 正式模型 |
| `onion_chopped` | `onion-half.glb` | 對應半顆洋蔥，不是洋蔥丁 |
| `onion_cooked` | `onion-half.glb` | 使用 onion-half，執行時加暖褐色材質呈現熟態；並非官方獨立熟洋蔥 |
| `egg_raw` | `egg.glb` | Kenney 正式模型 |
| `egg_cooked` | `egg-cooked.glb` | Kenney 正式模型 |
| `mushroom_raw` | `mushroom.glb` | Kenney 正式模型 |
| `mushroom_chopped` | `mushroom-half.glb` | 對應半顆蘑菇，不是碎丁 |
| `mushroom_cooked` | `mushroom-half.glb` | 使用 mushroom-half，執行時加深色材質呈現熟態；並非官方獨立熟蘑菇 |
| `patty_raw` | `meat-raw.glb` | Kenney 生肉模型，不完全等同漢堡排 |
| `patty_cooked` | `meat-cooked.glb` | Kenney 熟肉模型，不完全等同漢堡排 |

## 載入與材質

`src/scene/KitchenSandbox.ts` 先載入 `/models/official-food/<state>.glb`。本版全部 14 個檔案均已實際寫入；僅在個別檔案載入失敗時才會回退 `/models/kitchen-food/`。

Kenney 原始 GLB 使用外部 `Textures/colormap.png`；v1.9 已將它嵌入每一個食材 GLB，`prepareFoodVisual` 會保留 StandardMaterial 的 map，因此無須額外下載貼圖。熟蘑菇／熟洋蔥採用 **Kenney CC0 模型的 runtime tint 衍生顯示**，避免同一模型生熟難區分。

### 驗證
- 14/14 個正式狀態檔存在，均驗證 GLB magic、宣告長度與 mesh 清單。
- 14 個 GLB 原始幾何皆取自使用者提供的 Kenney Food Kit 2.0 ZIP（其中 `lettuce_chopped` 為本專案衍生形狀），SHA256 見 `ASSET_CHECKSUMS.tsv`。
- 沒有聲稱 KayKit 已經整合；本版全部使用 Kenney 提供的 CC0 素材。
- 尚未實際完成瀏覽器中的美術比例、燈光與完整 npm build 驗收（本環境沒有預先安裝的 npm 依賴）。

## v2.6 擴充：可辨識的漢堡食材與成品（CC0）

本段以使用者上傳的 `kenney_food-kit.zip`（Kenney Food Kit 2.0，原始 `License.txt` 內記載 CC0）為唯一外部食材來源。實際 GLB 已隨本專案提供，無須執行下載器。

| v2.6 檔案 | 來源及處理 | 用途 |
|---|---|---|
| `bun_raw.glb` | 從 Kenney `burger.glb` 保留上下麵包子網格，調整麵包蓋高度 | 真正漢堡麵包（不是用吐司假裝） |
| `cheese_raw.glb` | 從 Kenney `burger.glb` 取得起司片子網格 | 組裝用起司片 |
| `burger-basic.glb` | Kenney `burger.glb` 的麵包＋肉排子網格衍生組合 | 經典漢堡成品 |
| `burger-cheese.glb` | Kenney 官方同名完整模型 | 起司漢堡成品 |
| `burger-veggie.glb` | Kenney `burger.glb` 的麵包＋肉排＋生菜＋番茄子網格衍生組合 | 蔬菜漢堡成品 |
| `salad.glb` | Kenney 官方同名模型 | 沙拉成品 |

`src/scene/KitchenSandbox.ts` 將 GLB 視為共用範本，複製實例時會建立獨立材質，以免清理已上桌的食物後影響其他玩家或展示格。舊的 14 項原料／加工狀態仍保留 v1.7 的 Kenney 對應，其中「高麗菜近似生菜」「半切近似切碎」和熟態 tint 屬美術限制，**不應宣稱已取得全新精細模型**。

### 使用限制與授權

Kenney Food Kit 2.0 為免費 **CC0**；改造既有 CC0 子網格可以隨本 ZIP 重製、發布。本專案保留官方來源、授權及衍生模型紀錄。這不是複製《煮過頭》的受著作權保護之角色、場景、音樂或素材。


## v2.7：新增料理視覺與授權紀錄

新增的完整成品 GLB：`salad-garden`、`salad-mushroom`、`burger-onion`、`burger-mushroom`、`burger-egg`、`burger-deluxe`、`breakfast`、`steak`、`breakfast-cheesy`、`steak-mushroom`。

以上十個是 **Kenney Food Kit 2.0（CC0 1.0）網格的衍生組合**，並不是 Kenney 官方針對 IINI 新發表的十個獨立菜色。也未使用來源不明的第三方模型。組合時使用包內的漢堡、生菜、蘑菇、洋蔥、蛋、起司、肉類與 `plate-dinner.glb`。

對應訂單 PNG 與 16 張食材加工狀態 PNG 均從專案內建的相應 Kenney GLB 幾何及顏色資料重新投影而來；它們是**本專案衍生縮圖**，不是獨立取得的另一包圖示素材。

本版另內建官方來源的 `plate-dinner.glb`、`tomato-slice.glb`、`cheese-cut.glb`（從使用者提供的 Kenney 原始 ZIP 提取）。上游來源： https://kenney.nl/assets/food-kit ，授權：CC0 1.0（原始 `License.txt` 保留）。

衍生素材維持可隨專案重新散布，相關 SHA256 見 `V2_7_ASSET_CHECKSUMS.tsv`。如果未來換用其他來源，必須另行核對許可，不能沿用此紀錄當作其他來源的授權證明。

## v2.13：切好生菜的圖示與模型修正

先前 `lettuce_chopped.glb` 沿用 Kenney `salad.glb`，使食材階段和完成的沙拉外觀混淆。現由 `lettuce_raw.glb` 所取自的 Kenney CC0 `cabbage.glb` 網格，經縮放、旋轉、分成六組葉菜塊而形成衍生 `lettuce_chopped.glb`；對應縮圖 `public/ui/food-icons/lettuce_chopped.png` 由同一 GLB 重新渲染。

**授權來源不變：Kenney Food Kit 2.0 CC0。** 衍生 GLB 由 IINI 製作，不是 Kenney 官方獨立推出的 chopped-lettuce 模型。`salad.glb` 繼續專供成品使用，其他模型不變。
