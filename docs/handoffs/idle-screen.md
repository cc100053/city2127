# idle-screen — 大屏幕待機畫面（A 案，闊弧）

- Owner: rex (cc100053)（實作：Claude Code）
- Status: DONE — rex 2026-12-06 視覺驗收通過，已併入 `pivot/2027-2127`
- Branch: `claude/project-thread-6arnut`（由 `origin/pivot/2027-2127` 37921a43 開出；worktree `../city2127-idle`，rex 2026-12-06 批准）
- Base commit: `37921a43`
- Last verified commit: 見下面 validation
- Remote availability: `origin/claude/project-thread-6arnut`

## Goal and acceptance criteria

時空跳躍大屏幕（`/opening/?screen&timejump`，`tjlive` 模式）冇客人時唔好死寂。rex 2026-12-06 揀 A 案，細節交 Claude 決定，之後揀「闊弧」而唔係轉一整圈。

- 伺服器舞台返到 `city`（結尾完、或客人中途離開飛返之後）靜止 2027 主鏡 8 秒，然後開始。
- 鏡頭以主鏡目標（富士電視台）為軸左右擺 ±60°，一個來回 180 秒（峰值約 2.1°/s），距離收近最多 8 %、升高最多 30 米，週期錯開。
- **2026-12-09 實機測試後（rex）：** ±60° 擺幅過大，預設改為 ±30°（峰值約 1°/s）。職員手機「調整 → 待機画面」的「待機中の振れ幅」可調 0–60°（`idle.arc`，`survey/src/shared/showTuning.ts`）；大屏約 1.5 秒內緩和過渡，不會跳鏡。手機設定的值存於資料庫旁的 `console.json`，換資料庫時須重新設定；rex 定案後應把該值寫入預設。
- 光線：只喺弧嘅 + 側由正午暖到 16.5 時，返到 0° 時已回正午。− 側下晝會望正太陽喺海面嘅反光（2026-12-06 定格，13.5 時起明顯），所以嗰邊保持正午。
- 底部呼籲字：「手のひらを、かざしてください。」／「2127年の台場の暮らしを、あなたが選ぶ。」（跟 iPad 住民登録用字），明朝體，底部有淡暗漸層以便喺白色城市上閱讀。
- 客人開始（`fly-in`）：呼籲字即刻淡出；鏡頭偏移喺飛入頭 1.9 秒內解開（穿玻璃 2.75 秒、房間 2.45 秒開始溶入之前），光線用 6 秒返正午（大部分喺會場內）。冇硬切。
- 唔可以降低 FPS。

## In-scope files

- `opening/idleOrbit.js`（新）：純函數 `idleOffset`、`takeoverOffset`、`applyOffset`、`ctaOpacity` 及常數。
- `opening/opening.js`：`tjlive` 嘅 `idle` 狀態、`#idleCta`、`arrivalFrame` 套用偏移、`cityHour` 呼叫；DEV／錄影用 `&idleAt=秒`、`openingLiveAt(ms)`、`openingLiveStage(stage)`。
- `opening/index.html`：`#idleCta` 樣式。
- `src/main.ts`：`cityHour(h|null)` 宿主 hook（`hold` 改為 `let`）。
- `tests/idleOrbit.test.ts`（已加入 `npm test`）。
- 舊 `src/attractLoop.ts`（声の灯）喺時空跳躍 iframe 本身已關，冇郁。

## Actual validation results

- Verification status: PASS（2026-12-06，本機 macOS headless Chrome；冇實體大屏幕）
- `npm test`、`npm run build`、`git diff --check` 全過（`tests/idleOrbit.test.ts` 已入 `npm test`）。
- 視覺：喺本分支同效能分支 `3be93e73` 嘅本機臨時合併（冇衝突，冇 push）上錄，伺服器唔使開：`openingLiveAt` 固定時鐘、`openingLiveStage` 模擬 `fly-back`→`city`→`fly-in`→`venue`。
  - 定格 `~/city2127-evidence/idle-screen/stills2/sheet.jpg`（主鏡、+30°、+60°、−60°、−52°）；改前 `stills/`、太陽測試 `sun/sheet.jpg`（± 兩端 × 12／13.5／15／16.5 時）。
  - 影片 `video/idle-loop-4x.mp4`（8 秒靜止＋一個 180 秒來回，4 倍速）、`video/takeover-plus60.mp4`、`video/takeover-minus60.mp4`（喺弧兩端開始，實速 8 秒），各有 `-small` 版同 `-sheet.jpg`。
- FPS（3840×2160、dpr 1、headless Chrome 無 vsync、同一 commit 交替兩輪、每狀態 4×120 幀）：靜止主鏡 51.3、+60° 51.9、0° 51.9、−60° 51.4（最低 50.9）。待機冇令 FPS 下降。陰影按 `quality.shadowHz` 固定頻率更新，轉時間唔加成本。

## Known issues

- −60° 正午仍有少少海面反光喺右下角，可接受；如 rex 覺得刺眼可把 − 側收窄。
- 冇伺服器時 `connectScreen` 每 2 秒重連並送 `city`；正式運行有伺服器，錄影時固定時鐘會略過。

- 只喺本機 macOS headless Chrome 驗過；冇實體大屏幕。
- `src/main.ts` 同效能分支（`claude/project-thread-rxpihb`）都有改動；本機合併測試冇衝突。

## Next expected step

rex 在展場以手機調好擺幅後，把該值寫入 `idle.arc` 預設。其餘（速度、光線、文案）改 `opening/idleOrbit.js` 常數。
