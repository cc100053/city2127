# q01-station-siting — Q01 三站選址（灣東岸 DECKS 北角）

- Owner：cc100053
- 狀態：IN_PROGRESS（選址已定；R1 放置未開始）
- 分支：`claude/project-thread-y8e4zw`（worktree `../city2127-newmodels`）
- 基準：`26e0fb8211e857915a494985ecf87f60b2d8f54a`（`origin/main`，2026-12-03 fetch）
- 最後驗證：NONE（只有文件更改）
- 遠端：`origin/claude/project-thread-y8e4zw`

## Session Git state

- 開始時：主 checkout 位於 `codex/q01-shore-interchange`（`25501638`，乾淨，未改動）；本任務在新 worktree 從 `origin/main` `26e0fb82` 開出。
- 最後 fetch 的 origin/main：`26e0fb82`（2026-12-03）。
- 開始時本地改動：NONE。
- 上游整合：NOT INTEGRATED。
- 衝突或同步阻礙：NONE。

## 目標及完成準則

為 Q01「移動の時間の使い方」三款站體（`q12a-sky-port-tower-2127`、`q12b-water-station-2127`、`q12c-sea-ramp-station-2127`，見[模型交接](q12-stations.md)）選定城市地塊。本輪只記錄選址；放置、地面及海面切割、乘物運行、輪換接線、近鏡及結果字幕屬 R1 及之後各輪。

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

## 驗證結果

- 驗證狀態：PARTIAL（只有選址探測及截圖）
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

R1 放置（新 session）：按 `place-building` Rounds 流程，在 (40, −450) 放入三款 GLB，定朝向，拆除重疊背景樓，切護岸及海面，`lotRuntime` 接 Q01 三態、近鏡 `q01:*`、`ROTATION_VISITS` 及結果字幕（`featuredAnswer` 規則，`tests/rotationCaptions.test.ts`），題組 `modelId` 填上三款 ID；交 owner 審閱。
