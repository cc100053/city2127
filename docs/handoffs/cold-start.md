# cold-start — 大屏幕冷啟動提速（地面射線改用 BVH）

- Owner: rex
- Status: DONE（rex 2026-12-13 指示合入 pivot）
- Branch: `claude/project-thread-6tl81i`
- Base commit: `f16c90ad4c446ac0fb6b7d62a3ac0431e01740e8`（`pivot/2027-2127`）
- Last verified commit: 本分支的 BVH commit（見 `git log`）；驗證時的工作樹即該 commit 的內容
- Remote availability: `origin/claude/project-thread-6tl81i`

## Session Git state

- Session starting branch and HEAD: `pivot/2027-2127` @ `f16c90ad`，工作樹乾淨
- Last fetched origin：2026-12-12 已 fetch；`pivot/2027-2127` 與 origin 一致
- Local changes present at session start: NONE
- Upstream integration status: 2026-12-13 以 fast-forward 合入 `pivot/2027-2127`
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

大屏幕（`/opening/?screen&timejump`）由開啟至 2027 待機的時間縮短，城市內容完全不變。驗收條件：4K 開機時間明顯下降；每一條射線的結果與 three.js 原本的計法相同；前後截圖的建築及擺位一致；一次完整旅程的 ride、tour 卡頓不多於原本。

## 量度結果（M6，headless Chrome 3840×2160 Metal，Vite dev，與展場相同）

原本約 72 秒（三次為 71.6、71.9、72.7 秒），組成如下：

- 約 36 秒：建 2127 城時以 `Raycaster` 逐個三角形測試地面網格，例如 `urbanFill` 的 `planUrbanFill`、`siteSurrounds` 的 `q04Court`、`mobility` 的 `publishEntrances`、`walkLife` 及 `coastalCanopy`。主線程期間有兩次長任務，分別約 15.7 秒及 18.8 秒。
- 約 21 秒：`warmJourney`，其中旅程 69 個時刻約 7.6 秒，27 個模型約 14 秒。在 1080p 下只快 5 秒，因此屬 CPU 限制。
- 網絡、GLB 解碼、貼圖上傳及 shader 編譯並非瓶頸：同一個 Chrome profile 連續開兩次，時間相同。

工具位於 `~/city2127-evidence/cold-start/`：`profile.mjs`（記錄各階段、resource timing、長任務及 WebGL 阻塞時間，可加 `--cpu` 及 `--check`）、`analyze.mjs`、`cpu.mjs`、`cmp.mjs`。

## 改動

- `src/fastRaycast.ts`：`accelerate(...roots)` 令指定網格改用 three-mesh-bvh 的 `acceleratedRaycast`。樹在網格接到第一條射線時才建立；geometry 的 position 或 index 版本改變時重建。skinned、morph、局部 drawRange 及少於 600 個頂點的網格仍用 three.js 原本的測試。若 localStorage 設有 `city2127.raycastCheck`，每條射線會兩種計法都做，採用原本的結果，並把不一致的次數記入 `window.cityRaycastTrees.mismatches`。
- 呼叫位置只限上述幾處慢的擺位：`urbanFill.ts`（2 處）、`siteSurrounds.ts` 的 `dropper`、`coastalCanopy.ts`（3 處）、`occupants.ts` 的 `publishRoofWalks`、`mobility.ts` 的 `publishDoorways` 及 `publishEntrances`、`walkLife.ts` 的 `walkGraph`。three.js 的全域原型不作修改。
- `three-mesh-bvh` 由 devDependencies 移至 dependencies（版本不變，0.9.15），因為城市執行時要用到。
- `tests/fastRaycast.test.ts`：400 條射線（包括材質群組、DoubleSide 及 `far`）與 three.js 原本的結果相同；geometry 修改後重建；小網格保持原本測試。

樹在開機後保留，沒有釋放：921 棵樹的建立共需約 4 秒，若釋放後在展演期間有射線再觸發重建，會造成卡頓。

## 驗證（2026-12-12）

- `npm test`、`npm run build`、`git diff --check`：通過。
- 4K 開機：41.3、40.4 秒（原本 72 秒；同場對照的原本版本為 78.2 秒）。
- 射線核對（`--check`）：整個開機及 27 模型預熱共 1,398,359 條射線，不一致 0 條。
- 截圖：`~/city2127-evidence/cold-start/{before,after}/{hero,q04,q08}.png`（3840×2160，`reviewTime=20`）。差異只見於行人、車輛、粒子及輪播說明文字，建築及擺位相同。
- 完整旅程（`~/city2127-evidence/warm-test/drive.mjs`，自動客人，4K）：BVH 版本 `bvh-send2` 與原本版本 `base-send` 比較，ride 最長一格分別為 104.6 及 103.3 ms，超過 100 ms 的各 1 格；tour 最長一格分別為 87 及 65 ms，超過 100 ms 的皆為 0。兩次客人所選的答案不同，因此 tour 的模型亦不同。

## 已知問題及下一步

- 場景本身並非每次相同（此問題早已存在，與本改動無關）：有一次頁面載入較慢，west bay 前庭多了兩個 pad garden，urban fill 亦多了一格，相信是載入次序的 race。應另立任務處理。
- 剩餘時間主要為 `warmJourney`（約 21 秒）。PR 18 已證明預熱減少後 ride 會再出現卡頓；如要再減，須以 ride 的逐格時間驗收。
- 2127 延遲載入及隱藏分頁熱後備均須先試驗可行性：BVH 之後最長的單一任務仍約 5.6 秒；隱藏分頁可能不會執行 rAF，而預熱依賴 rAF。
- 尚未在展場的 Mac mini 以 `start-mac.command` 實機量度。
