# splat-opening — 會場掃描開場 demo

- Owner: rex
- Status: IN_PROGRESS（demo 完成，等待 owner 觀看及提供 Scaniverse 掃描）
- Branch: claude/project-thread-6f42bl（不合併 main，直至 owner 決定接入正式流程）
- Base commit: 4c8158be（origin/main，2026-11-30）
- Last verified commit: 本分支首個提交（見 git log）
- Remote availability: origin/claude/project-thread-6f42bl

## Session Git state

- 起始：主 checkout 位於 feat/q05b-breathing-leaf（乾淨），本任務於 worktree `../city2127-splat-opening` 由 origin/main 開出。
- 2026-11-30 fetch 成功；無衝突。

## Goal and acceptance criteria

每次投票前約 10 秒的開場：在會場掃描房間內轉向窗口，窗外由真實景物淡入 2127 年城市，最後穿窗落在 hero 鏡頭。需有後備（掃描缺失／損壞即略過）及現場對位控制（掃描位置／旋轉／縮放、窗口錨點）。交付：可在瀏覽器開啟的獨立頁及示範影片。

## In-scope files and dependencies

- `opening/`（新增，獨立頁）：`index.html`、`opening.js`、`record.mjs`、`README.md`、`vendor/spark.module.js`（Spark 2.4.0，MIT）。
- 讀取 `src/heroCamera.ts` 的 hero 姿態；依賴城市頁 DEV 的 `window.cityPose`。不修改 `src/`。
- 範例掃描放 `opening/samples/`（git-ignored）。

## Completed work

- 2026-11-30 owner 修正：房間位於富士大樓內，窗口為大樓西面外牆（高 140 m）的一扇窗；城市鏡頭在房間階段停於玻璃外 1.5 m，飛出後轉身回望大樓再落 hero。影片：`~/city2127-evidence/splat-opening/opening-demo-fuji-window.mp4`。
- 2026-11-30 打磨：圓形窗以 CYLINDER 挖空（`hole.shape`）；房間階段隱藏城市 UI，落地前 1.4 秒淡入；穿窗時房間於 7.1–7.65 秒淡出；窗口移至西面高 150 m、橫移 30 m，以避開窗前白柱；飛出弧線 out 220 m、rise 60 m，7.5 秒起轉身回望大樓。影片：`~/city2127-evidence/splat-opening/opening-demo-polished.mp4`。
- 2026-11-30 owner 要求無縫出窗：房間不再淡出；第二個 SplatEdit 刪除牆外（`hole.wall` 之後）所有 splat，鏡頭直接穿過窗框，窗框滑出畫面後（窗外 0.5–1.2 m）才隱藏房間畫布。影片：`~/city2127-evidence/splat-opening/opening-demo-seamless.mp4`。
- 兩層合成：城市 iframe 在下，Spark 房間畫布（透明）在上；同一鏡頭姿態驅動兩層。房間以窗口局部座標（窗心為原點、窗外為 -Z）編寫，窗口錨定於富士大樓外牆（找不到大樓時退回 hero 鏡頭後 55 m、高 12 m）。
- 窗外淡出：SplatEdit BOX（MULTIPLY，不透明度 → 0）刪去窗後的 splat，城市以正確視差透出。
- 對位面板（A 鍵，日文 UI）、檔案選擇／拖放、`alignment.json` 匯出、時間軸逐格預覽。
- 後備：掃描讀取失敗、逾時、無 cityPose、context 遺失時略過。

## Actual validation results

- Verification status: PARTIAL
- 2026-11-30，worktree 未提交狀態（即本提交內容），headless Chrome 1600×900：
  - 逐格錄影 301 幀，畫面正常：`~/city2127-evidence/splat-opening/opening-demo-sample.mp4`。
  - 後備：不存在的檔案及截斷的 .spz 均略過開場，顯示 hero 城市。
  - `git diff --check` 通過（vendor 檔以 `.gitattributes` 豁免）。
- 實時播放 FPS：本機（開發用 Mac，headless Chrome，1920×1080）全程 60 fps，最差單幀 17 ms；Mac mini 仍未實測。
- NOT RUN：、`npm test`／`npm run build`（未改動 `src/`，任務限制不 build）。

## Unresolved issues / next step

1. 收到 rex 的 Scaniverse `.spz` 後，以面板對位並匯出 `alignment.json`。
2. 在 Mac mini 實測兩個 WebGL context 同時運行的 FPS；必要時 `?dpr=1`。
3. 正式接入（投票前觸發、生產環境不依賴 DEV `cityPose`）須另立任務。
