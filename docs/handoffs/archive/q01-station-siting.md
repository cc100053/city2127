# q01-station-siting — Q01 三站選址（灣東岸 DECKS 北角）

- Owner：cc100053
- 狀態：R1 DONE（owner 2026-12-03「Q01 ok」接受 R1 並合併 main）；R2（乘物動畫、B 運河水位）見 [q01-station-motion](q01-station-motion.md)
- 分支：`claude/project-thread-y8e4zw`（worktree `../city2127-newmodels`）
- 基準：`26e0fb8211e857915a494985ecf87f60b2d8f54a`（`origin/main`，2026-12-03 fetch）
- 最後驗證：R1（見下文 `## R1`）
- 遠端：`origin/claude/project-thread-y8e4zw`

## Session Git state

- 開始時：主 checkout 位於 `codex/q01-shore-interchange`（`25501638`，乾淨，未改動）；本任務在新 worktree 從 `origin/main` `26e0fb82` 開出。
- 最後 fetch 的 origin/main：`26e0fb82`（2026-12-03）。
- 開始時本地改動：NONE。
- 上游整合：NOT INTEGRATED。
- 衝突或同步阻礙：NONE。

## 目標及完成準則

為 Q01「移動の時間の使い方」三款站體（`q12a-sky-port-tower-2127`、`q12b-water-station-2127`、`q12c-sea-ramp-station-2127`，見[模型交接](../q12-stations.md)）選定城市地塊。本輪只記錄選址；放置、地面及海面切割、乘物運行、輪換接線、近鏡及結果字幕屬 R1 及之後各輪。

## 涉及檔案

- `docs/QUESTION_ROTATION_PLAN.md` Q01 一行（地塊欄）
- `docs/handoffs/README.md` 索引
- 本交接

## 已完成

- 三款模型尺寸（GLB 重新載入量度，未計輪換旋轉）：A 64.8 × 35.9 m、高 80 m，陸上塔；B 52 × 132 m（含出海船道），運河伸入站內，須接海；C 33 × 107 m，斜坡落海約 20 m，須接海。因此三站共用的地塊必須跨岸。
- 嚴格掃描（`SCAN_LOT=66,40`）全區只得一個淨空中心，市中心已無空地。
- owner 2026-12-03 准許拆除 27 款輪換模型以外的背景建築及花園。按此重掃（臨時腳本，未入 Git）：保留 27 款的地塊、主要道路、地標（`fixed-kit`、富士電視台）、百合海鷗線及巨構／空之環柱位，要求地塊向陸一側為陸地或可拆背景、向海一端為水面。150 × 75 m 跨岸地塊只在海濱成立；市中心內陸只容得下 A 塔（例如舊 SE TOWER 背景塔位約 (190, −60)）。
- 向 owner 提交三組候選連標記截圖：灣東岸 DECKS 北角、西岸北角 (−550, 33)、Aqua City 碼頭（`codex/q01-shore-interchange` 的 R1）、北海堤 (60, −535)，以及「A 入市中心、B／C 在海濱」的分拆方案。
- **owner 2026-12-03 選定：三站同地輪換，灣東岸 DECKS 北角。**

## 選定地塊

- 中心約 (40, −450)，長軸沿 −X（向西出灣），150 × 75 m；站體在岸上，B 的船道及 C 的斜坡向西伸入 Aqua City 灣東北角，對向東京方向。
- 檢查結果（場景射線及路線取樣）：無道路、水上的士線、渡輪線、空中航線；不與 `LOTS`、`changeSites` ne／sw 或巨構足印重疊。
- 須拆除兩至三棟背景樓（`bay-context` 類）。北面為空之環巨柱，A 塔（80 m）立於其旁；空之環橋面高 250 m，不受影響，但須在 R1 以實景核對柱身淨空。
- 不在主畫面鏡頭內；結果近鏡飛往地塊（owner 已撤銷地點可見性要求）。

## R1（2026-12-03）放置及接入

### R1 brief

由選址決定直接轉成量度：三款 GLB 同一共用碼頭、海一端向西（−X）、B 的運河口及 C 的斜坡接海；清走地塊上的背景樓；接入輪換三態、近鏡、字幕及題組 `modelId`。

### 做了甚麼

- **位置：** 三款 GLB 原點（岸線中心、鋪面高）放在 `Q01_QUAY` (10, 1.8, −476)，lot yaw π/2（GLB 海向 −Z → 世界 −X）。原點 x 10 正是畫面上岸邊；z 由選址的 −450 北移至 −476，令碼頭避開凍結的共享光環（`sharing-open-halos`，中心 (77, −423)，半徑約 19 m）。三站仍在 owner 所選的 DECKS 北角，框向北移約 26 m。
- **高度：** 模型水面在原點下 2.6 m，灣面 −0.8 m，所以 `y` = 1.8；站體及碼頭比岸地（約 0 m）高 1.8 m，碼頭陸側以闊石級落地。
- **共用車站碼頭（`src/q01Station.ts`）：** 鋪面 1.8 m，石海堤落至 −3 m，向內陸 94 m、沿岸 60 m，B／C 自帶鋪面的範圍開洞。按 ART.md「功能及地方主導」：交通碼頭＝利落海堤欄杆及燈柱，陸側一端為三站共用的站前廣場（接駁巴士亭「湾東岸駅」、指示牌、兩個小賣亭、單車架、充電柱、長椅、車擋、兩行街樹、約 20 名旅客）。三站同由陸側進入，所以廣場不隨選項改變；海堤欄杆在站體接海處開口（A 全段有欄）。
- **模型部件：** B 移除 `q12b_water_mouth`（灣面重疊），運河水 `q12b_water` 上移 1 m 蓋過岸地，`q12b_wake` 上移 5 cm；C 移除 `q12c_drip_stream` 及 `q12c_water_channel`，`q12c_foam` 上移 5 cm。移除而非隱藏，因為 lot loader 會 bake 所有不透明 mesh。
- **背景：** `backdropFabric` 及背景樹林避開 `inQ01Quay`（碼頭及 C 楔形尖端外 65 m），地塊上原有約十棟背景樓已消失。
- **接入：** `NEW_LOT_QUESTIONS` 加入 Q01（lot `east-bay-station`，中心 (30, −476)，150 m），`lotRuntime` 三態、`ROTATION_VISITS`、軌跡球落點（`automation` 軸，暫定）、devRotation 面板自動跟上；近鏡 `q01:pods`／`q01:canal`／`q01:ramp`；題組 Q01 三個 `modelId` 及 `lotId`。
- **字幕（暫定，plan 5.2）：** 地點「湾東岸の空の港の塔／水の駅／海へ下る駅」，偏好句及一句效果句；`featuredAnswer` 照舊顯示訪客原文（`tests/rotationCaptions.test.ts` 通過）。
- **測試更新：** Q01 不再是「無模型」題；`rotationLayout`、`survey/tests/rotation.test.ts` 的無模型個案改用把 Q01 模型清空的 fixture 或 Q03／Q09 空置選項；`lotRuntime`、`headlineCamera`（48 個鏡頭）、`rotationFullFlow.browser.mjs` 加入 Q01。

### 發現：東灣「陸地」其實是渲染殘留

`seaward()`（layout.ts）把 DECKS 碼頭以東的 backdrop 地面定為開放海灣，`openBay` 亦在地面 shader 加了 discard，但 `TERRAIN_LOW_DENSITY` 的 program 在包裝前已編譯，之後從未 `needsUpdate`，所以畫面仍畫出淺黃地面，背景樓亦建在上面（在頁面把該材質 `needsUpdate = true`，地面即消失，背景樓立於水中）。owner 選址時看到的岸地正是這塊。R1 不修這個 bug（R3 已修，成因及影響範圍見 [q01-r3](q01-r3.md)）：車站碼頭自帶海堤及地台，修正後仍然成立；修正會改變整個東北海岸的外觀，須另開任務並由 owner 決定。

### 驗證

見下方「驗證結果」R1 項。

### 未完成／短處

- 交通工具全部靜止：A 空中艙、B 船、C 列車（`train-2127` 沿 `q12c_train_path.json`）、C 閘燈及月台門均未接動畫；C 目前無列車。
- B 運河水比灣面高 1 m（避開岸地 shader 殘留），在站門口形成水位差，近看可見。
- 站前廣場未接城市道路（附近無道路）；碼頭陸側落地處為淺黃殘留地面。
- 結果字幕、軌跡球顏色軸及鏡頭均為暫定，待 owner 審閱。

## 驗證結果

- R1（2026-12-03，開發 Mac，未提交工作樹，基於 `25501638` 之後的 `claude/project-thread-y8e4zw`）：
  - root `npm test`：PASS；`survey` `npm test`：PASS；`npx tsc --noEmit`：PASS；`git diff --check`：PASS。`npm run build`：NOT RUN（owner 指示本輪不跑 build）。
  - 瀏覽器：Vite 開發伺服器 + Chrome headless。三站各拍日間／夜間結果特寫、遠景、前廣場及俯視（1920 × 1080），另錄 A→B、B→C、C→A 結果流程影片（1600 × 900，約 57 fps，CDP screencast）；Console 無錯誤。
  - 證據（Git 外）：`~/city2127-evidence/q01-station-siting/r1/`（`Q01-{A,B,C}-review.jpg`、`Q01-hero-B.jpg`、`Q01-result-*.mp4`，原圖在 `raw/`）。
  - 未量度 FPS；未在展場硬件測試。
- 選址（較早）：驗證狀態 PARTIAL（只有選址探測及截圖）
- 2026-12-03，`26e0fb82`，開發 Mac：Vite 開發伺服器 + 本機 Chrome headless 1600 × 900／1000。
- 證據（Git 外）：`~/city2127-evidence/newmodels-siting/q01/`，標記圖在 `report/`（`bayeast-top.jpg`、`bayeast-obl.jpg`、`setower-obl.jpg`、`west-*.jpg`、`bay-*.jpg`、`north-obl.jpg`）。
- `npm test`／`npm run build`：NOT RUN（只改文件）。

## 已知問題

- 地塊位於 `DISTRICT` 北界以外（minZ −360），與 Q04／Q06／Q08 新地塊相同，須按新地塊方式在背景地面上放置。
- 三站各自朝向、站體在框內的確實位置、護岸切口、海面及地面切割尚未決定。
- 舊 `codex/q01-shore-interchange` 分支（Aqua City 碼頭共用入口 R1）不再作為 Q01 地塊；分支保留，未刪除。

## 重要決定

- owner 2026-12-03：「先搵位比 Q1 ABC」，其後准許拆除 27 款以外的背景建築或花園，並以「ok」接納灣東岸共用地塊建議。
- 三站同地輪換（同 Q03、Q09 做法），不分拆。

## 下一步

R1 已由 owner 接受並合併 main。R2 見 [q01-station-motion](q01-station-motion.md)；之後的輪次：交通工具動畫（A 艙升降、B 船進出、C 列車上落斜坡及閘燈、月台門）、是否修正東灣地面殘留，以及站前廣場接路。

（R1 前原定步驟，已完成）R1 放置（新 session）：按 `place-building` Rounds 流程，在 (40, −450) 放入三款 GLB，定朝向，拆除重疊背景樓，切護岸及海面，`lotRuntime` 接 Q01 三態、近鏡 `q01:*`、`ROTATION_VISITS` 及結果字幕（`featuredAnswer` 規則，`tests/rotationCaptions.test.ts`），題組 `modelId` 填上三款 ID；交 owner 審閱。
