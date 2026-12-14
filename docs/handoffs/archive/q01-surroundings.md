# q01-surroundings — Q01 三站周邊環境

- Owner：cc100053
- 狀態：已合併 main（2026-12-04，按 owner「審查通過即合併並清理」的指示）；日夜標記相片已交 owner
- 分支：`claude/project-thread-oz015b`（worktree `../city2127-q01-surround`）
- 基準：`3da0865c`（R2 合併後的 `origin/main`，2026-12-03）
- 最後驗證：見「驗證結果」
- 遠端：`origin/claude/project-thread-oz015b`

## Session Git state

- 開始時：主 checkout 位於 `codex/q01-shore-interchange`（`25501638`，乾淨，未改動）；本任務在新 worktree 從 `origin/main` `3da0865c` 開出。
- 開始時本地改動：NONE。上游整合：NOT INTEGRATED（待 owner 批准）。衝突：NONE。

## 目標及完成準則

為 Q01 三站（A 空中艙塔、B 水翼船運河、C 海底列車斜坡）的共用車站碼頭加上周邊環境，依 [ART.md](../../ART.md#building-surroundings) 及 [周邊環境原則](../../../artifacts/surroundings-calibration/principles.md) S1–S9：按功能及地方佈置，不套用模組；換站時入口位置不同，所以周邊隨選項改變（S8）；地面不可浮起、下陷或穿插。

## owner 決定（2026-12-03）

- 交通站未經校準，直接採用「S2 生活密集為主，海堤一側混 S4 利落硬邊」，不出變體（rex：「1. ok」）。
- 步行及單車徑接駁同意（rex：「2. OK」）。

## 發現：碼頭及「圓形公園」其實位於海中

`seaward()`（layout.ts）把整個 DECKS 碼頭以東定為海灣；畫面上的淺黃地面是 `TERRAIN_LOW_DENSITY` 未重新編譯的渲染殘留（見 [R1 交接](q01-station-siting.md)）。在測試頁把該材質 `needsUpdate` 後（未提交），車站碼頭、南面的共享光環（`sharing-open-halos`，凍結的 Meter 背景，不是公園）及東面背景樓都立於水中，真正的岸線在南面約 z −368。因此本輪所有周邊都自帶地台，不依賴殘留地面；接駁徑改為一條棧橋跨水到南岸，並已告知 rex。殘留本身未改動。

## 做了甚麼（`src/q01Station.ts` `quayLife`）

- **共用：** 碼頭四邊（海一側、南北兩側、東端）全部設海堤欄杆，海一側在站體接海處開口，南側在棧橋口開口；欄杆內 3 m 石帶（S4），前庭鋪面接縫每 4.5 m，暖色鋪面只用於入口前及咖啡座；盲人引導線（`q01Tactile`）由棧橋口沿南邊到入口，所有擺設避開該線；兩側及東端燈柱。R1 東端落地石級已移除（該處是海），所以沒有原計劃中的石級座位或無障礙斜路，進出改由棧橋。R1 的接駁巴士亭只保留在 B（候船亭）。A 與 C 共用同一骨架（東南咖啡座、兩條座椅花槽、北側小賣亭），差別在入口處理及側翼。
- **棧橋（`Q01_BRIDGE`）：** x 33–39（光環西側，距其中心 38 m），由碼頭南邊 z −446、高 1.8 m 緩坡（約 2.3 %）落至南岸 z −368（78 m），自有橋墩、雙側欄杆、燈柱及 2.2 m 單車道；上岸後一段 25 m 有路緣的鋪面，先平過岸邊 `tidal-edge` 路緣（−0.05 m，至 z −357），再落到 `automation-hub-walk`（z −343，−0.27 m）。地面高度均為實測。
- **灣上巡航船：** `bayCruisers` 中 (100, −470) 一條航線原本橫穿車站碼頭（R1 已存在）及新棧橋，改到 (−120, −560)（C 楔形以北、碼頭以北的開放水面）；`tests/mobility.test.ts` 全周期船距檢查通過。
- **A 空中艙塔（候機式廣場）：** 入口候客隊伍、指示牌、兩條座椅花槽形成林蔭軸、東南角咖啡座樹林（望海）、北側小賣亭及攤位、東北服務角（貨箱、手推車、護柱）、塔身兩側觀海長椅、棧橋口單車架及充電柱。
- **B 水翼船運河（碼頭式落客區）：** 站體佔至 x 79.5，前庭只餘 24 m：排隊護柱、售票亭、候船亭、行李車、兩組咖啡座；站身兩側 4 m 窄步道通往棧橋及海邊欄杆。
- **C 海底列車（地鐵口式閘前廣場）：** 入口 10 × 22 m 閘口上蓋（新 KIT 件 `canopy`）、通勤單車架、座椅花槽、北側寬步道雙行樹蔭、南側海邊觀景欄杆（列車軌道在楔形南側，可看列車出水）。
- **新 KIT 件（`src/lotSurroundings.ts`）：** `seat-bed`（12 × 3 m 座椅花槽）、`canopy`（站口上蓋），其他地段可重用。

## 驗證結果

- 2026-12-03，開發 Mac，`3da0865c` 之上的工作樹（本分支提交）：
  - root `npm test`：PASS（含新 `tests/q01Surroundings.test.ts`：各件在碼頭範圍內、避開所屬站體足印及引導線，棧橋避開光環、上岸高度；`tests/mobility.test.ts` 船距）。`npx tsc --noEmit`：PASS。`git diff --check`：PASS。`npm run build`：NOT RUN（owner 指示不跑 build）。`survey`：未改。
  - 瀏覽器射線檢查（Vite + Chrome headless，`?review=street&rotation&jump=Q01:<款>`）：A／B／C 每件物件、樹、花槽及人群的足印四點向下取樣，首個命中均為碼頭面 1.74–1.86 m，無站體穿插；棧橋面上 6 m 內無遮擋；棧橋腳及上岸鋪面下的地面逐 3 m 取樣（見上）。航線取樣：沒有任何城市航線在 15 m 以下穿過棧橋。page error 0。
  - 近鏡 `q01:pods`／`q01:canal`／`q01:ramp`（`npm run capture`，1920 × 1080）：`~/city2127-evidence/q01-surround/closeup/`；`q01:ramp` 畫面右側可見棧橋一角，不遮擋閘口。
  - 標記相片（日／夜，每站三角度：東北斜視、前庭、棧橋）：`~/city2127-evidence/q01-surround/final/`；未標記原圖在 `final/raw/`。
  - 未量度 FPS；未在展場硬件測試。變化總覽（`artifacts/change-review`）未重新產生：本輪未改模型、字幕或近鏡鏡位，其近鏡圖片取自輪次證據，待 owner 接受後下次產生時更新。

## 已知問題

- 淺黃地面殘留下，碼頭側牆及棧橋看似立於地面上的高台及步道；殘留修正後兩者都在水上，成立。
- 棧橋燈柱夜間燈頭較暗（沿用 `streetLamp`）。
- 人群為靜態站立／步行姿勢，不沿路線移動（R3 已改為沿路線行走，見 [q01-r3](q01-r3.md)）。

## 下一步

交通站取向已記入 `artifacts/surroundings-calibration/principles.md`，分支已合併 main。若 rex 對標記相片有修改意見，從新的 `origin/main` 開新任務處理。
