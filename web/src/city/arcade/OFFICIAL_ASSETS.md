# 街機（S204）素材授權紀錄

兩台住家街機實際使用的素材。只記有進 repo 的；下載了但沒用到的在最後一節，沒有複製進專案。
所有素材都從作者官方頁面取得（OpenGameArt 直接下載、itch.io 走官方「No thanks, just take me to the downloads」免費流程），沒有繞過付費。
匯入方式：`python3 web/scripts/arcade-assets.py [原始素材資料夾]`，授權原文在 `web/public/arcade/licenses/`。

下載日期：2026-11-27。

## 使用中

| 素材 | 作者 | 來源頁面 | 版本 | 授權 | 授權檔 | 商用／修改／再散布 |
|---|---|---|---|---|---|---|
| Tasen Defender for Fighting games | Puffolotti | https://opengameart.org/content/tasen-defender-for-fighting-games | OGA 現行檔（`Spritesheet32bits_0.png`） | CC0 1.0 | 頁面標示 CC0（OGA 無獨立授權檔） | 可／可／可 |
| Male Tasen Defender for fighting games (byproduct) | Puffolotti | https://opengameart.org/content/male-tasen-defender-for-fighting-games-byproduct | OGA 現行檔（`32bits-spritesheet.png`） | CC0 1.0 | 頁面標示 CC0 | 可／可／可 |
| Streets of Fight | ansimuz（Luis Zuno） | https://opengameart.org/content/streets-of-fight | `streets_of_fight_files.zip` | 作者授權檔：個人或商用皆可、可修改、可再散布，不要求署名 | `licenses/streets-of-fight.txt` | 可／可／可 |
| Forest Background | ansimuz（Luis Zuno） | https://opengameart.org/content/forest-background | `parallax_forest_pack.zip` | CC0 | `licenses/forest-background.txt` | 可／可／可 |
| Mountain at Dusk Background | ansimuz（Luis Zuno） | https://opengameart.org/content/mountain-at-dusk-background | `parallax_mountain_pack.zip` | CC0 | `licenses/mountain-at-dusk.txt` | 可／可／可 |
| Fort of Illusion | ansimuz（Luis Zuno） | https://opengameart.org/content/fort-of-illusion | `fort_of_illusion_files.zip` | 作者授權檔：個人或商用皆可、可修改、可再散布，不要求署名（OGA 頁面標示 CC0） | `licenses/fort-of-illusion.txt` | 可／可／可 |
| Martial Hero | LuizMelo | https://luizmelo.itch.io/martial-hero | itch.io 現行檔 `Martial Hero.zip` | CC0 | `licenses/martial-hero-1.txt` | 可／可／可 |
| Martial Hero 2 | LuizMelo | https://luizmelo.itch.io/martial-hero-2 | `Martial Hero 2.zip` | CC0 | `licenses/martial-hero-2.txt` | 可／可／可 |
| Martial Hero 3 | LuizMelo | https://luizmelo.itch.io/martial-hero-3 | `Martial Hero 3.zip` | CC0 | `licenses/martial-hero-3.txt` | 可／可／可 |
| PVFX Foundry | Pixel VFX Studio（nerijs） | https://nerijs.itch.io/pvfx-foundry | 1.2.0 | 素材檔 CC0 1.0；內含的 pixelfx 工具以 MIT 授權列為致謝（不含工具原始碼） | `licenses/pvfx-foundry.txt`、`licenses/pvfx-foundry-third-party.txt`（MIT 聲明保留） | 可／可／可（CC0 範圍僅限包內 sprite 與 manifest，不含 Pixel VFX Studio 軟體與品牌） |

## 原檔與實際使用檔

- **Tasen Defender／Male Tasen Defender**：原檔是無標註的 MUGEN 格子圖（約 1200 格，各 4865×4114／5530×4384）。只取 18 個動作（待機、走、蹲、跳、拳、腳、蹲拳、蹲腳、跳拳、跳腳、升龍、旋風腿、施放、受擊、防禦、倒地、起身、勝利），重新排成 `public/arcade/duel/tasen.png`、`male-tasen.png`。格號對照在 `web/scripts/arcade_tasen.py`，格數與錨點在 `duel/atlas.json`。男版後段動作位置與女版略有位移，格號各自列。P2 只做色相旋轉。
- **Streets of Fight**：用 Brawler Girl（idle、walk、jab、punch、kick、jump、jump_kick、dive_kick、hurt）與 Enemy Punk（idle、walk、punch、hurt）的 `Spritesheets/` 精靈條、以及 `Previews/Stage/preview_stage.png`（官方預覽街景，直接當格鬥機背景）。其餘（Stage Layers、tileset、props、Ethereum、Sushi、Previews 的 gif、各單格 PNG）未使用。
- **Forest Background**：四層 PNG（back-trees、middle-trees、front-trees、lights）。未用 `.psd`。
- **Mountain at Dusk**：五層 PNG（bg、montain-far、mountains、trees、foreground-trees）。未用 `.psd`、動畫 gif、promo。
- **Fort of Illusion**：`Layers/back.png`、`mountains.png`、`front.png`。未用 tileset、props、`.ase`。
- **Martial Hero 1／2／3**：每個動作精靈條（Idle、Run、Attack1、Attack2、Take Hit、Death、Jump、Fall；3 另有 Attack3、Going Up、Going Down）。Martial Hero 1 的「Take Hit - white silhouette」與 3 的 Preview 未用。
- **PVFX Foundry**：13 個 `lit/grid` 特效，各複製 `sprite-sheet.png` 並把 manifest 瘦身成 `size`／`pivot`／`frames`（x、y、w、h、ms）：impacts（punch-hit、block-guard、hit-spark）、projectiles（fireball-flight、fireball-impact）、fire（phoenix-burst）、ice（ice-cast、frost-nova、frost-armor）、status（power-up-aura、frozen-chill）、melee（uppercut、spin-slash）。其餘特效未匯入；`strict`、`packed`、`variants`、`legacy` 都未使用。

## 修改紀錄（CC0／作者授權都允許）

- 隱藏人物「霧影」是 Martial Hero 2 在載入時做的色相旋轉；敵人「壯漢」是 Enemy Punk 放大加色相旋轉；格鬥機 P2 是 Male Tasen Defender 色相旋轉。皆在 `sprites.ts` 的執行期處理，原圖不動。
- 受擊白閃是繪製時在精靈上疊白，不是另一組素材。

## 下載了但沒有使用（未進 repo）

- **Ninja Adventure Asset Pack**（Pixel-boy，https://pixel-boy.itch.io/ninja-adventure-asset-pack，CC0）：俯視角 16×16 風格，和側視格鬥精靈搭不起來，目前沒有用到。若之後要用再從匯入腳本加入。
- **Fantasy Martial Characters 1、2、3**（LuizMelo，各 US$5.00，itch.io 付費）：規格列為 Ikemen 路線備案角色，沒有購買也沒有使用。若要採用，請自行購買後解壓到 `~/.cache/iini-arcade-assets/fmc1/`、`fmc2/`、`fmc3/`。
- **Ikemen GO、OpenLF2**（MIT）：規格中的引擎評估項目。目前兩台機台都是自己的 TypeScript 執行層（`mount(canvas, demo)` 加純模擬），沒有嵌入這兩個引擎，也就沒有複製它們的程式或授權。

## 已知問題

- Tasen／Male Tasen 沒有動作標註，格號是人工比對挑出來的。個別動作（例如跳躍、蹲姿）可能不是最貼切的格子，要換就改 `arcade_tasen.py` 的格號後重跑匯入。
- 隱藏人物與敵人沒有各自的專屬素材，是既有素材換色。
