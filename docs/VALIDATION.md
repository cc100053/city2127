# Validation procedures and evidence index — Odaiba

> **2026-12-09 (docs updated; the inventory below was run 2026-12-06, rows added later say so): on `pivot/2027-2127` the exhibition is the 2027→2127 time jump ([SPEC](EXHIBITION_SPEC.md#time-jump)); launch modes and URL flags are inventoried in [啟動模式及 URL 參數盤點](#啟動模式及-url-參數盤點).** 2026-11-21: the version4 four-question / four-Meter exhibition is retired; the nine-question rotation was the only product before the pivot ([SPEC](EXHIBITION_SPEC.md#抽題輪換唯一現行版本)). Meter checks and evidence below are historical records of legacy code.

Current procedures, 2026-10-02. Product acceptance comes from [EXHIBITION_SPEC](EXHIBITION_SPEC.md); implementation from [PROJECT](PROJECT.md). Shibuya is closed history, with no future work or acceptance backlog. Earlier screenshots/FPS do not establish current Odaiba results.

Q02-C 核融合和 Q09-C 飛行船棚接入時，按[換版交接](handoffs/archive/exhibition-model-status.md#接入驗收)核對兩款新模型及其結果文案。下方農園、葵及地軌棚的照片是舊版驗證，適用於相應版本。

## Big-screen visual regression

Run `node scripts/reviewPrints.mjs` to capture all 27 prints under `~/city2127-evidence/print-review/`. The script sends synthetic picks to the live screen in an isolated browser. Inspect the ground ring and approach roads for holes, the bay for submerged rings and Q03 and Q07 for foreground obstructions. Confirm that the label stays below the print.

Review the idle arc at 0, 18, 36 and 54 seconds using `openingIdleAt` and start a fly-in at both pushes. Check the sphere stays visible and the approach returns to the approved flight. For the four lights, check the room, both sides of the glass, the train, the bright waterfront and the landings. Look for a continuous coloured ribbon and fading particles through speed changes.

## Automated checks for the current prototype

Use Node 24+. Run from the root (install only when absent/lockfile changes):

```sh
npm ci
npm ci --prefix survey
npm test
npm run build
git diff --check
```

Root pipeline tests start the real survey HTTP/WebSocket server, so survey dependencies are required. Root does not run the separate package suites. When survey changes:

```sh
cd survey
npm test
npm run build
```

When module-swap changes, from its package directory:

```sh
npm run install:app
npm test
npm run build
```

CI uses Node 24, installs/tests/builds all three packages and checks committed whitespace. Local checks gate integration; main CI must pass after integration (branch CI need not be awaited, 2026-10-06). Documentation-only pushes skip CI; a newer push cancels an in-progress run on the same branch. The Odaiba route/clearance test raycasts through `three-mesh-bvh` (test-only devDependency) with the same hits as three's brute-force raycast. CI headroom (2026-11-10, [handoff](handoffs/archive/ci-headroom.md)): the street-car clearance sweep in `odaiba.test.ts` spent ~207 of the file's ~245 s locally (and most of the 15 min CI budget on slow runners; main run 42613769184 hit the timeout) because three's `InstancedMesh.raycast` tested every one of the street kit's ~6,700 plant instances for each of ~240k probes. The sweep now raycasts per-instance stand-in meshes (same geometry, material, name, world matrix) filed with the other solids in 8 m cells by world bounds plus reach, keeping probes, offsets and the 0.3 m clearance unchanged. A one-off comparison against the whole-scene cast on every 7th probe (20,823 probes; repeated at 3 m reach, 986 with hits) gave identical object names and distances. The file now takes ~45 s locally (root `npm test` 2 min 58 s); branch CI run 42645964933 took 9 min total with `npm test` at 7 min 21 s; the housing H2 city check (~12 s) was not the bottleneck. A configured workflow is not a passing run. [Git workflow](CONTRIBUTING.md) defines exact checks and race handling.

Test memory guard (2026-11-24, `fix/test-memory-guard`): a failing `assert.equal(hit?.object, mesh)` in an uncommitted hull-facade R14 test grew one `node` process past 380 GB of footprint and raised the macOS out-of-memory dialog. node:assert inspects both operands without depth or array limits and diffs the text, even when a message is given (Node 26); reproduced on two megastructure meshes at ~1.7 GB/s, unaffected by `--max-old-space-size`. Root tests now import [tests/assert.ts](../tests/assert.ts): equality failures on operands whose inspection exceeds 20,000 characters fail at once with a short message, and a worker thread kills the process above `CITY2127_TEST_RSS_MB` (default 3072 MB; normal root `npm test` peak 1.48 GB). [assertGuard.test.ts](../tests/assertGuard.test.ts) checks the imports, the fast failures, small-value diffs and the watchdog kill. The same mesh failure now ends in under a second; a raw `node:assert` copy was killed at 3.2 GB.

Documentation-only changes require local Markdown file/anchor checks, tracked-target checks, renamed-path/plain-text-reference checks, source fact checks and self-review of the complete diff. Check both working/staged diffs and `git diff --check origin/main...HEAD`. Rendering/tests/builds are not required for prose-only changes, and CI skips pushes that touch only `docs/**` or `*.md`. No source/asset change can be disguised as documentation-only.

階梯巨構公共退台 R1（2026-11-22）：[megastructures.test.ts](../tests/megastructures.test.ts) 以向下射線檢查 15、60、105 m 三處鋪面及兩側植栽，既有測試繼續核對巨構和交通淨空。Root test／build／diff check 與桌面畫面紀錄見 [交接](handoffs/hull-terraces.md)。

## 啟動模式及 URL 參數盤點

2026-12-06 於 `pivot/2027-2127`（分支 `claude/project-thread-tvcbj7`）逐項試跑：本機 macOS、headless Chrome（Metal），每頁記錄頁面錯誤、console 錯誤、失敗請求及截圖。證據在 `~/city2127-evidence/launch-inventory/`（`servers/`、`city/`、`screens/`，各有 `results.jsonl`）。「現行」為展覽或日常驗收所用；「DEV」只在 Vite 開發模式生效；「legacy」屬已退役流程，代碼仍在，列為移除候選（P5），毋須再維護。

### npm 指令

| 套件 | 指令 | 用途 | 狀態／結果 |
| --- | --- | --- | --- |
| root | `npm run dev -- --port 5173` | 城市及大屏幕頁（展覽必須用 Vite） | 現行；正常 |
| root | `npm test` | root 全部測試 | 現行；通過（2026-12-06） |
| root | `npm run build` | `tsc` 及 Vite build | 現行；通過 |
| root | `npm run capture -- …` | 可重複截圖（證據用） | 現行；本次 54 張巡禮站圖用此拍攝 |
| root | — | 沒有 `preview` 指令；`vite preview` 亦不能用於展覽（大屏幕需要 DEV 掛鈎） | 記錄 |
| survey | `npm run build`、`npm test` | 伺服器靜態頁及全部測試 | 現行；通過 |
| survey | `SURVEY_TIMEJUMP=1 npm run server` | 時空跳躍展覽伺服器 | 現行；只列 `/guest?hand`，A/B 拒絕 |
| survey | `npm run server`（無 `SURVEY_TIMEJUMP`） | 舊輪換流程（預設九題輪換題組）；四題流程須 `SURVEY_QUESTIONS=src/survey/questions.exhibition.json` | legacy；仍可啟動 |
| survey | `npm run fetch:hand-model` | 下載手勢模型 WASM | 現行；未下載時 `/guest?hand` 回退觸控（見下） |
| survey | `npm run test:hand-browser` | 手勢頁瀏覽器回歸（`?station=A`） | 現行（一般流程） |
| survey | `npm run pool:build`、`test:pool`、`test:rotation`、`test:meters` | 題庫建置及子測試（`npm test` 已包含後三項） | 現行；`test:meters` 屬 legacy Meter |
| module-swap | `npm run install:app`、`npm test`、`npm run build` | 保留的 v1 示範 | legacy；本次未改動 |
| root | `./start-mac.command`（`--windowed`、`--medium`／`--low`、`--rehearsal`、`--no-browser`、`--no-admin`、`--local`） | 展場 Mac mini 一鍵啟動（`scripts/start-mac.sh`）；2026-12-16 起大屏幕預設 kiosk，聲音只喺視窗在前面時播放 | 現行；2026-12-09 加入，未在本盤點試跑 |
| root | `start-windows.cmd`（`-Full`、`-Medium`、`-Kiosk`、`-NoBrowser`、`-NoAdmin`、`-Local`） | Windows 後備機一鍵啟動 | 現行（後備）；未在本盤點試跑 |

### 問卷伺服器環境變數

| 變數 | 作用 | 狀態 |
| --- | --- | --- |
| `SURVEY_TIMEJUMP=1` | 時空跳躍：單站、抽最少人答的四題、旅程鎖；預設輪換題組 | 現行 |
| `SURVEY_CONSOLE=0`、`SURVEY_CONSOLE_PIN` | 停用手機控制台（預設開啟，只限時空跳躍）；固定 PIN（4–8 位數字，預設隨機並保存） | 現行 |
| `SURVEY_HOST`、`SURVEY_PORT`（8787） | 監聽位址及 HTTP port | 現行 |
| `SURVEY_TLS_CERT`、`SURVEY_TLS_KEY`、`SURVEY_TLS_PORT`（8443） | iPad 所需 HTTPS | 現行 |
| `SURVEY_QUESTIONS` | 題組檔；預設九題輪換題組 `questions.rotation.v1.json`（所有模式），可省略 | 現行（可選） |
| `SURVEY_DB_PATH`、`SURVEY_STATIC_DIR` | SQLite 路徑、靜態頁目錄 | 現行（測試及耐久測試用） |
| `SURVEY_VENUE=1` | 舊流程的會場飛入飛出（時空跳躍已內含） | legacy |
| `SURVEY_DEV_HAND=1` | 手勢記錄及 `/hand-mock` | DEV |

### 伺服器頁面及 API（三種模式：一般 8781、`SURVEY_VENUE` 8782、`SURVEY_TIMEJUMP` 8783）

| 網址 | 結果 |
| --- | --- |
| `/guest`、`/admin`、`/monitor` | 三種模式均 200，無頁面錯誤 |
| `/guest?hand` | 200；手勢模型 WASM 404（本 checkout 未執行 `fetch:hand-model`），頁面正確顯示「手の操作は利用できません」並回退觸控；另有 `/api/dev/hand-spike-log` 404（未設 `SURVEY_DEV_HAND`，預期） |
| `/guest?station=A&hand`（時空跳躍） | 頁面載入，開始時伺服器拒絕 A/B（`survey/tests/timeJump.test.ts` 覆蓋） |
| `/guest?hand&dev-hand` | 200，合成手勢正常 |
| `/pool` | 200，九題預覽 |
| `/hand-spike` | 200；WASM 404 同上（DEV 實驗頁） |
| `/hand-mock` | 404（只在 `SURVEY_DEV_HAND=1` 時存在，預期） |
| `/api/health`、`/api/city-view` | 200 |
| `/console`（時空跳躍） | 職員手機控制台（PIN；待機擺幅 0–60°、跳過、重播、調校、更正觀眾角色）；2026-12-09 加入，未在本盤點試跑 |
| `/guest?hand&scandebug` | 職員用掃描診斷（鏡頭、分色圖、讀取結果；不儲存）；2026-12-09 加入，未在本盤點試跑 |
| Admin「未完了の体験を終了」 | 時空跳躍下可即時結束未送出的體驗（`data.lifecycle.revision`），之後可再開始 |

### 大屏幕 `/opening/` 參數

| 參數 | 作用 | 狀態／結果 |
| --- | --- | --- |
| `?screen&timejump` | 展覽大屏幕：2027 待機、飛入、飛出、巡禮、結尾 | 現行；2027 主鏡及「手のひらを、かざしてください。」正常，無錯誤 |
| `&quality=medium／low`、`&scale=` | 傳入城市 iframe | 現行 |
| `&survey=ws://…/ws` | 指定問卷伺服器 | 現行 |
| `&idleAt=秒` | 待機弧線由指定秒數開始（截圖用） | DEV；載入正常，無頁面或 console 錯誤 |
| `&dev` | 大屏幕調試面板 | DEV；載入正常，無頁面或 console 錯誤 |
| `?timejump&answers=Q01A,…` | 毋須伺服器的一位觀眾樣片；`dwell=`、`dwells=`、`answer=`、`nofilter` | DEV；三個變體（一般、`nofilter`、`quality=medium`）載入正常，無頁面或 console 錯誤 |
| `&tune=guest.on:0,…`、`&look=2f80ed,long,brown,glasses,mask`、`&guestStyle=soft` | 觀眾角色的開關及常數、外觀、方案（`tune` 亦可用於 `?screen&timejump`；iPad 以 `/guest?hand&noscan` 停用掃描） | DEV；2026-12-08 截圖及整段錄影無頁面錯誤（[交接](handoffs/guest-hologram-console.md)） |
| 大屏 `&tune=holo.on:0,…`；`openingTurn(站, 左右°, 上下°)` | 全息圖的大屏開關及常數、截圖用角度 | DEV；2026-12-08 iPad 頁面與大屏同時錄影（[交接](handoffs/hologram-rollout.md)） |
| `node --experimental-strip-types scripts/hologramRoom.mjs [網址] [Q01A …] [--all]` | 在城市內量度每座全息轉鏡範圍有否被鄰近建築遮擋（全部 27 座約 20–25 分鐘） | 2026-12-08 全部 27 座通過（[交接](handoffs/hologram-rollout.md)） |
| `?screen`（無 `timejump`） | 舊輪換大屏幕 | legacy；仍顯示舊「四つの問い」卡片（舊流程文案），載入正常，無頁面或 console 錯誤 |
| `?arrival`、`?room=holo`、`?preset=`、`?align`、`?fresh`、`?splat=`、`?solid`、`?city=`、`?dpr=`、`?loop`、`?capture`、`?hal` | 會場開場、對位及錄影工具 | DEV；`/opening/`、`?room=holo`、`?arrival`、`?preset=venue&room=holo` 載入正常，無頁面或 console 錯誤；`?align` 沒有掃描資料時畫面全黑，只見對位面板（工具本身如此） |

### 城市 `/` 參數

| 參數 | 作用 | 狀態／結果 |
| --- | --- | --- |
| `?rotation&nopanel&venue&hour=&jump=Q01A,…` | 大屏幕 iframe 實際載入的城市 | 現行；載入正常，無頁面或 console 錯誤。注意格式為 `Q01:A`（冒號）；寫成 `Q01A` 會被靜默忽略、顯示預設選項 |
| `?quality=high／medium／low`、`?scale=0.5–1`、`?hour=` | 畫質、內部解析度、固定時間 | 現行；high／medium／low、`scale=0.75`、`hour=20` 載入正常，無頁面或 console 錯誤 |
| `?rotation` | 「モデルシーン · DEV」面板，逐一播放 27 個模型 | DEV；載入正常，無頁面或 console 錯誤 |
| `?shot=free&pose=x,y,z,tx,ty,tz&fov=`、`?shot=<site>`、`?reviewTime=`、`?review=civic／ring／street` | 截圖機位及審閱 | DEV；載入正常，無頁面或 console 錯誤；截圖請用 `npm run capture`（等待場景穩定） |
| `?showcase`、`?asset-preview`、`?elevatorNear`、`?calib=`、`?q06=`、`?housing`、`?energy`、`?scaleLab` | 模型及周邊審閱工具 | DEV；載入正常，無頁面或 console 錯誤 |
| `?attract`、`?attractVoices=`、`?attractIdle` | 声の灯待機循環（輪換流程） | legacy；載入正常，無頁面或 console 錯誤 |
| `?meters`、`?metersAge`、`?metersTo`、`?orbital`、`?orbitalTo` | 四題 Meter 流程 | legacy；載入正常，無頁面或 console 錯誤 |
| `?genTime`、`?genBeat`、`?genDemo`、`?residentDemo`、`?itsuki*`、`?shino*`、`?aoi*`、`?shot=energy:aoi`、`?shot=nw:resident` | 居民情景（巡禮無位置，只限 DEV） | legacy；載入正常，無頁面或 console 錯誤（`?shot=energy:aoi` 載入後停在主鏡，未見居民鏡頭，與舊 Meter 流程一同視為 legacy） |
| `?survey=ws://…`（無 `venue`） | 舊直連問卷的城市頁 | legacy；載入正常，無頁面或 console 錯誤，顯示舊「四つの問い」卡片 |
| `?explore`、`?kiosk=`、`?cam=`、`?pins`、`?pinsAll`、`?bayFlower` | 探索模式及調試 | DEV |

### 結論

城市 38 個網址、大屏幕 6 個、伺服器頁面及 API 20 個全部載入，沒有頁面錯誤；失敗請求只有上表註明的預期 404（手勢模型未下載、DEV 端點未啟用）。冒煙測試每頁只等 8 秒，只證明能載入，不代表各 DEV 工具的完整功能；部分 DEV 參數在 8 秒內畫面與預設相同。展覽現行路徑只有 `/opening/?screen&timejump`、`/guest?hand`、`/admin`、`/monitor` 及上述畫質參數，其餘均為 DEV 或 legacy；legacy 參數（`attract*`、`meters*`、`orbital*`、居民情景、舊 `?survey` 直連、`SURVEY_VENUE`）留待 P5 移除舊流程時一併刪除，本次不刪，以免影響仍在使用的模型審閱工具。手勢實機、實體 iPad、展場 4K Mac mini 未測。

## Evidence storage

2026-12-13 [Opening Camera V2 試片與驗證](handoffs/opening-camera-v2.md) 用固定的 Q01A/Q05B/Q07C/Q09A。加速版 `cameraV2=A-fast` 的起飛首 6 秒以 120 Hz 檢查只有一次加速，60 fps 成片在 7.2、41.2 秒進出玻璃，53.2 秒穿環，59.2 秒到全景，61.4 秒前結束錄片。比較 `cameraV2=A`、`B`、`C` 三條路線時，檢查 9.5、44.2 秒進出玻璃，44.6 至 44.64 秒角色出現，60.2 秒穿環，67.2 秒全景及 69.4 秒前四個標記。獨立跑 `node --experimental-strip-types tests/timeJump.test.ts` 可檢查路徑、轉角及時間映射。展覽 `?screen&timejump` 忽略試片參數，預設 A-fast。iPad 登錄後提示望大屏，4 秒重載仍在飛行，8 秒才顯示第一題。送出後 26.6 秒開始首站移動，29.6 秒到達。

2026-12-13 [開場視覺審閱與畫面間隔](OPENING_REVIEW.md) 記錄 Chrome 的 46 個 sample 時點、展場待機及掌掃頁。本機證據在 `~/city2127-evidence/opening-polish/`。錄影終點用 `openingSegments().hero[1]` 減 0.001 秒，因為 clip 會包含剛好落在終點的幀。

On macOS, launch Chrome for capture or browser tests from Terminal or through Codex's per-command approval flow. The shared [capture launcher](../scripts/capture.mjs) checks for Codex's macOS command sandbox before starting Chrome, since Chrome can abort during macOS application registration. This also applies to review scripts that call `launchBrowser()`.

Owner decision 2026-11-03: screenshots and round evidence are two layers.

- **Evidence** (raw captures, rounds, crops, Gemini candidates, logs): outside Git in `$CITY2127_EVIDENCE_ROOT/<task>/`, default `~/city2127-evidence/`. Every worktree on one Mac shares that absolute path, so sessions hand evidence over without pushing it. Browser runners write there through `scripts/evidence.mjs`; `CITY2127_EVIDENCE_DIR` still overrides one run. Fixed captures: `npm run capture -- [--size=WxH] [--settle=s] <url> <task/round/name> ...` (a `?…` url goes to `$CITY2127_URL`, default `http://127.0.0.1:5173/`) reuses one headless Chrome for every pair, keeps the UI on screen, and writes a `.json` sidecar beside each image with the URL, commit, branch, dirty-tree flag, viewport and canvas diagnostics; `scripts/closeupSheet.mjs` shares its loader and hides the UI for its sheet. Resident beat reels: `node scripts/beatReel.mjs [--fps=30] [--from=0] [--to=s] [--size=1920x1080] [--settle=5] [--keep-frames] <url> <task/round/name>` uses the same loader. It steps a DEV beat with `window.__residentSeek(t)` (Aoi only so far, `?shot=energy:aoi&orbital=3`), captures every frame, encodes `<name>.mp4` with the system ffmpeg, and lays out `<name>-sheet.jpg` at 0.5 s steps with a `.json` sidecar. It adds `reviewTime=20` when the url has no `reviewTime`, so traffic, water and sky stay frozen in every reel. Frames from one page load are bit-identical when a time is captured again. Two loads differ only below visible level (48 dB PSNR, Aoi 2026-11-26). The sidecar's canvas FPS is the capture rate, not playback FPS. Time-jump clips (big screen): `npm run clip -- <task/round/name> --at=<part> [--sound] [--answers=…] [--draft]` ([record-clip skill](../.agents/skills/record-clip/SKILL.md)) records one part of the journey (a stop by model id, `flyout`, `reveal`, `gate`, `ending`, … from `openingSegments`) on its own Vite, with the city clock pinned to the journey (`cityClock`) and the sound swept from journey 0 and rendered offline; it writes `<name>.mp4` under 19 MB, `<name>-sheet.jpg` and a `.json` sidecar. A 12 s stop with sound takes about 1.5 minutes on the M6 (2026-12-12).
- **Records** (owner targets, review boards, the captures a document links to): committed under `artifacts/<task>/` only through `node scripts/publish-evidence.mjs <task> <image>...`, which writes JPEG q85 at ≤ 2400 px width.
- CI (`scripts/check-artifacts.sh`) fails when a push adds a PNG/video or a file over 4 MB to `artifacts/`; split or crop a larger board. Existing files are unaffected.
- On 2026-11-03, 968 tracked captures (1.19 GB) that no document, skill, source or artifact page linked to moved to the evidence folder at the same relative path ([handoff](handoffs/archive/artifacts-evidence-split.md)). Evidence exists only on the owner's Mac and its Time Machine backup; collaborators see records.

## Browser regression checks for the current prototype

Legacy opening geometry · [review](OPENING_REVIEW.md). With sample Q01A/Q05B/Q07C/Q09A, check the 4.6 s passage, the empty right wall at 33.4 s, every frame of the window head from 34 to 35.6 s and the sphere silhouette from 41.5 to 43.5 s. Use `npm run clip -- opening-polish/verify/sequence --query=cameraV2=legacy --range=0,57.399 --sound --max-mb=48` at 30 fps. The first tour move is outside the clip. The Odaiba test also probes the shell and cradle on both facade variants.

Start the services and use their printed ports as described in [README](../README.md). Use scratch SQLite for destructive reset/Undo checks; preserve the exhibition DB. Use desktop for City and iPad Safari for the guest hardware check. Record actual viewport, browser/GPU/device, commit, hour/actor time and console/network results. Reuse project previews; do not kill unrelated processes.

| Check | Expected result |
| --- | --- |
| Standalone `/` | Odaiba landmarks/civic core, connected backdrop, bay, six waterfront islands and base mobility load without errors; no survey-dependent district layer |
| Day/dusk/night | Review `?hour=12`, `18.5`, `22`; structure, public paths and windows remain readable; automatic clock wraps in 180 s |
| Camera/resize | Initial authored desktop hero; orbit/zoom/pan limits and ordinary renderer resize work; no adaptive camera or mobile requirement |
| Rotation Guest | A new session draws four of nine online questions. One submission counts four answers, focuses on at most one model swap, and keeps its original display slot across reload or retry. |
| Rotation lots | Q01 switches one NW model. Q02 shows one model across its three lots. Q03, Q06 and Q08 keep fixed road access in vacant states. A result without visible change takes the visit or concept-lot path. |
| Live transition | Changed targets retarget over 3 s with local pulses; duplicate/no-op events do not replay; late assets/roof publication use latest target |
| Immediate recovery | Snapshot/reset/Undo/reconnect/reduced motion settle immediately, clear pulses/queued display, restore latest state; lighting-only snapshots do not skip live queue |
| Single station | Next Start automatically ends completed experience; queued reset applies before new answers; no Admin exit confirmation; Admin can end unfinished questionnaire |
| A/B | Independent draft/result/recovery; both accumulate in commit order; displays ≥13 s apart with separate3s city motion; each Guest sees its own queued result; newer starts close old Undo |
| A/B reset/cancel/expiry | New starts stop during reset; both sessions drain; named unfinished cancellation affects one; questionnaire/result leases release abandoned stations |
| Undo | Latest completed proposal only, before next start; restore the shown options and active tallies/counts; original event preserved; cancelled newer draft cannot reopen prior Undo |
| Admin display | Day 12:00 / Night 22:00 / Auto saved across reset/restart; explicit City `?hour` wins; LAN access to Admin denied |
| Persistence | Restart existing SQLite and reconnect pages; state/history/settings recover; do not delete DB to simulate recovery |
| Routes/actors | No actor passes through another: mobility tests check boat hulls over the whole water period, train spacing per track and walker lanes; for people, sample overlaps of the real fleets with doorways published. Sample repeated guideway, promenade/deck walker parties, joggers passing in the outer lane, promenade stool sitters and rail-spot parties veering out of the lane, doorway walkers emerging from the facade, bench sitters/rail couples/forecourt groups, delivery robots and their collector hand-offs, street cars on both avenues and the drop-off bays (indicators, brake lamp, nose dip), gait/items, day rhythm at `?hour=4/12/19/21`, boats, both aerial loops and berths, interchange boat/transfers, district crowd/drone cycles; no ground/landmark/site collisions, half-faded settled aircraft or stale visible batches. DEV `?meters=nw:high&reviewTime=<s>` (low/mixed/high) holds a review time; `?review=street` frames people and street cars up close (`&cam=x,y,z` moves that camera, `&at=x,y,z` aims it); `?review=ring` takes the same `cam`/`at` without the district pan clamp and may look up, for Sky Ring close-ups ([shots](handoffs/hero-sky-ring.md#close-up-polish-r1)) |

Optional runnable browser checks use installed Playwright and local services: [adminUndo.browser.mjs](../tests/adminUndo.browser.mjs), [twoStations.browser.mjs](../tests/twoStations.browser.mjs), [rotationFullFlow.browser.mjs](../tests/rotationFullFlow.browser.mjs) (rotation run, port 8789), [residentP2.browser.mjs](../tests/residentP2.browser.mjs), [residentP3.browser.mjs](../tests/residentP3.browser.mjs), [residentP4.browser.mjs](../tests/residentP4.browser.mjs). Read each script's environment/ports before execution. These are focused regressions, not proof of exhibition-day hardware acceptance.

獨立 DEV 會場開場以 [opening/check.mjs](../opening/check.mjs) 驗證掃描／全息切換、故障後備、窗格淨空、穿窗速度、回望構圖、穿梭機及 hero。R5 另檢查玻璃前最後一刻、窗離開視野、首次返入鏡、拉遠至 hero 同正常播放／seek 一致。畫面驗收由室內首次露出窗角、窗框遮擋同穿窗前後，睇到室外返望、外牆遮擋及拉開，並以 1× 播完整段。測試指令及錄影見 [opening README](../opening/README.md)，實測環境及結果見 [交接](handoffs/holo-opening.md)。

同一瀏覽器回歸覆蓋 `?arrival` 嘅城市主鏡、窗格光暈及光場、室內 0.8 m 淨空、室外路徑只穿過目標玻璃、穿窗速度連續、R5 人眼鏡位、自動播放、定點 seek 及 Space 重播。畫面驗收用 1× 睇主鏡辨認窗格、推近同轉向、穿窗、越過背板，以及 HAL223 枱面辨識。

Browser assertions on City state must wait for the state they check, not only for `snapshot()` (guest count and layout). A Playwright `emulateMedia` change reaches the page's `matchMedia` `change` listener on a later rendering frame, so `residentP3` waits up to 1 s for `data-presentation="ambient"` after enabling reduced motion; an immediate read raced that frame and saw `result` (2026-10-29, reproduced on `main` 8f2a8d9; PASS ×2 after the fix, Chrome 1280×720 hour16).

Street-life interactions (2026-10-06): root `mobility.test.ts` checks conversational speaker/listener/quiet turns and continuous
outbound/stay/return/indoor timing. `odaiba.test.ts` publishes real landmark doorways after creating the actor fleets, checks the
visitor curves on actual paving and clear of buildings/sites, then samples each journey against actual people/robots for 240 s
at .25 s in low/mixed/high, hours 12/21. Every journey must actually be drawn in all six cases; seated matrices and folded legs
remain fixed. Repeat visual checks with companion gaze/hand gestures, visitor arrival/chat/turn/return, and held day/dusk/night.
The same loop asserts doorway people (0.62 m) and robots (0.85 m) never overlap and that no promenade walker, and at most 2 % of slow doorway frames (tight forecourt corners), strides in place; `districtMeters.test.ts` checks street cars → pods at low/mixed/high with unchanged traffic. `mobility.test.ts` runs the real traffic simulation 15 min (evening) with drawn bodies and 30 min (morning): lane bumper gaps > 1.5 m, ≤ 15 m/s, no car between stop line and far side while residents cross, crossers outside every drawn car footprint, real stops/queues/brake lamps, lag < 200 m, drop-off cars still parking; crossing bands on road and footways on paving, and both avenues' car edges on road or paving with the junction fill. `odaiba.test.ts` sweeps every lane's car body (as drawn, ends faded) along both avenues against the real landmarks, civic core and environment and requires 0.3 m clearance (fails with the old lane positions).
NW focal デックス西接駁的幾何測試量度支路、海濱步道與斜路各接點的鋪面高差，並核對平台與兩組地台邊緣。候選證據見 [NW focal 交接](handoffs/archive/nw-focal-connections.md)。

Dated results and any integration limits belong in the [street-life handoff](handoffs/archive/street-life.md).

Building interactions (round 9, 2026-10-06): `mobility.test.ts` checks arrival/wait/exit/greeting/departure/indoor stages,
bounded continuous movement and stopped service feet. `odaiba.test.ts` samples the actual four entrance people against paving,
static city geometry and all existing person/robot fleets at low/mixed/high, hours 12/21. `automationHub.test.ts` checks actual
service actor size, platform support and counter/facade clearance, human/assisted/autonomous use, live handover, immediate
recovery and hidden frontage. Review entrance stages and service scenes in the browser, keeping the original hero day/dusk/night;
use explicit `nw:-12/0/12` for 0/3/6 automated ports (band shorthand `low/high` maps to scores −7.5/+7.5, not the endpoints).

### iPad「住民の窓」實測與回歸

- **實機紀錄（2026-11-23）。** rex 喺 iPad Air Safari 用 `2bec2f77` 走完五頁。約 15 分鐘連續測試一次載入、完成 3 位來賓及 3 筆提案。描畫最低 58 fps、中位 60 fps。推論全程 worker-gpu，中位 30 Hz，worker 重開 0 次。兩筆停頓診斷出現喺關閉分頁時。詳見[原始交接](handoffs/hand-guest.md#目前狀態2026-11-23)。
- **可重跑嘅軟件檢查。** 安裝 Playwright 後喺 `survey/` 設定 `CITY2127_PLAYWRIGHT_PATH`，以項目嘅 Chrome 執行 `npm run test:hand-browser`。測試用獨立 SQLite 同合成手勢，涵蓋登錄、閱讀鎖、四題、編輯、握住送出、上望、比例、導覽同交接。亦檢查下一位來賓嘅上望頁會再次顯示，以及舞台錯誤時可以用原頁面接續。入口見[瀏覽器測試](../survey/tests/handGuest.browser.mjs)同[survey 指引](../survey/README.md#手勢介面實作與開發工具)。
- **仍待現場驗收。** 以兩部 iPad 喺現場可信 HTTPS LAN 跑 A/B。核對相機權限、觸控後備、兩站排隊與地標互斥，再檢查休眠或斷線後復原、實際閱讀距離同長時間穩定性。單站實測未覆蓋雙站手勢，亦未執行 Playwright WebKit。參考 [P5 驗收](handoffs/archive/resident-experience-p5.md)及 [LAN 雙站交接](handoffs/lan-guest-stations.md)。

## Performance evidence

大屏幕冷啟動（2026-12-12，分支 `claude/project-thread-6tl81i`）：Apple M6／Chrome headless 3840×2160 Metal／Vite dev，`/opening/?screen&timejump` 由開啟至 2027 待機原本約 72 秒，其中約 36 秒為建 2127 城時的地面射線。改用 BVH（`src/fastRaycast.ts`）後約 41 秒；1,398,359 條射線與原本計法逐條比較，不一致 0 條；自動客人完整旅程的 ride、tour 卡頓與原本相若。展場 Mac mini 未實測。[交接](handoffs/cold-start.md)。

富士大樓幕牆 R1（owner 已選定，`19432b63`）：Blender QA 無錯誤，GLB 重匯入 39,924 面，Three.js 整棟 2,184,776 → 931,724 面、10 材質批次。根 `npm test`、`npm run build`、`git diff --check` 通過。開發 Mac／Chrome 157 headless／1920×1080 DPR 1，固定 `reviewTime=20`，日夜主鏡及近鏡各一，GLB 200、零頁面錯誤；模擬 GLB 404 回退可見。主鏡 6 秒短測日 53.8 → 58.8 FPS、夜 56.2 → 58.9 FPS，展覽機與長跑未量。[實測交接](handoffs/fuji-civic-facade.md)。

富士大樓 R3 導光候選（2026-11-22）：[Odaiba 射線測試](../tests/odaiba.test.ts) 驗證前庭導線貼住鋪面、梯級與公共平台燈條有原表面承托及頭部淨空；同時沿用住民及泊位航線淨空測試。Chrome headless 3200×1800 固定 12:00／21:00、DPR 1、`reviewTime=20`，同鏡比較 R1／R3 的前庭及主鏡，另看入口近鏡。根目錄測試、build 與差異檢查通過。Apple M6／Chrome 157 headless 1920×1080 主鏡短測，日 59.3 → 59.0 FPS、夜 59.5 → 59.2 FPS，一般幀日夜各增加 2 次 draw call；展覽機待測。[夜景對照](../artifacts/fuji-civic-facade/r3/night-comparison.jpg) · [實測交接](handoffs/fuji-civic-facade.md#r3-夜間導光候選)。

富士大樓 R4 公共接駁候選（2026-11-22，`83dffbfa`）。[Odaiba 射線測試](../tests/odaiba.test.ts) 檢查細級梯、開口、大堂步廊、低位轉乘與扶梯踏面的連續承托及頭部淨空，亦檢查拱腳、高架支柱和鄰近建築。根目錄測試、build 與差異檢查通過。Chrome headless 3200×1800／DPR 1 同鏡日夜、R3 對照及夜間主鏡四張均零頁面錯誤。大樓增 7,672 個三角面，維持 10 個材質批次。展覽機未測。[日景](../artifacts/fuji-civic-facade/r4/south-day.jpg) · [夜景](../artifacts/fuji-civic-facade/r4/south-night.jpg) · [交接](handoffs/fuji-civic-facade.md#r4-公共接駁體塊候選)

富士大樓 R5 上層扶梯候選（2026-11-22，`e63c3433`）。[Odaiba 射線測試](../tests/odaiba.test.ts) 從末段進場到上層步道，以三條探線核對連續踏面與 2.3 m 頭頂空間，另用雙向射線檢查薄欄板及開口。沿保留基座周邊抽樣至基座最外半徑外 1.05 m，核對富士地台退讓，並重跑 R4 入口梯、步廊、低位接駁與泊位測試。根目錄測試、build 與差異檢查通過。Mac Chrome headless 3200×1800／DPR 1 擷取五張圖，零頁面錯誤。展覽機未測。[扶梯頂日景](../artifacts/fuji-civic-facade/r5/upper-day.jpg) · [拱腳近鏡](../artifacts/fuji-civic-facade/r5/arch-foot-day.jpg) · [驗證交接](handoffs/fuji-civic-facade.md#r5-上層扶梯出口與拱腳收邊)

富士大樓 R6 導向候選（2026-11-22，`2e7da194`）。[Odaiba 射線測試](../tests/odaiba.test.ts) 驗證兩種幕牆嘅導線沿原踏面、開口和步道入口貼地，沿用 R5 扶梯、拱腳及泊位淨空檢查。根目錄測試、build 和差異檢查通過。開發 Mac Chrome headless 同鏡日夜 3200×1800，另錄 1440×810 日夜行人視角。[日景對照](../artifacts/fuji-civic-facade/r6/comparison-day.jpg) · [夜景對照](../artifacts/fuji-civic-facade/r6/comparison-night.jpg) · [R6 交接](handoffs/fuji-civic-facade.md#r6-轉乘台與上層出口導向)

富士大樓 R7 外牆樣板（2026-11-22，`c9792c7b`）。Blender Game QA 無幾何錯誤，GLB 重匯入 39,428 面、五個材質角色。[Odaiba 幾何回歸](../tests/odaiba.test.ts) 驗證兩組窗嘅外框、退入玻璃、轉角接縫同整棟包圍盒。根測試、build 同差異檢查通過。開發 Mac Chrome headless 3200×1800／DPR 1 同鏡日夜及城市主鏡共四張零頁面錯誤，真 GLB 200 同模擬 404 回退通過。展覽機及 owner 樣板驗收待做。[日景](../artifacts/fuji-civic-facade/r7/comparison-day.jpg) · [夜景](../artifacts/fuji-civic-facade/r7/comparison-night.jpg) · [R7 交接](handoffs/fuji-civic-facade.md#r7-兩翼外牆樣板)。

富士大樓 R8 外牆樣板（2026-11-22，`352f07fe`）。Blender Game QA 通過，五種材質及 39,428 個三角面。[Odaiba 幾何回歸](../tests/odaiba.test.ts) 射線核對斜肋折面、轉角窗台斜接、側邊收分、兩面玻璃及原路徑淨空。根目錄測試、build 和差異檢查通過。開發 Mac Chrome headless 3200×1800／DPR 1 同鏡日夜及城市主鏡四張零頁面錯誤。Owner 已接受外牆樣板，展覽機待測。[近鏡日景](../artifacts/fuji-civic-facade/r8/comparison-day.jpg) · [近鏡夜景](../artifacts/fuji-civic-facade/r8/comparison-night.jpg) · [R8 交接](handoffs/fuji-civic-facade.md#r8-轉角陶板折面)。

富士大樓 R9 窗套導光（2026-11-23，`3bf3a92e`）。Blender Game QA 核對夾層承托，重匯入 39,512 個三角面、六種材質。[Odaiba 幾何回歸](../tests/odaiba.test.ts) 覆核光線 UV 斜接、燈粒間隙、材質合批、原玻璃及通行淨空。根目錄測試、build、差異檢查通過。開發 Mac Chrome headless 3200×1800／DPR 1 同鏡日夜近鏡及主鏡四張零頁面錯誤。展覽機待測。[近鏡夜景對照](../artifacts/fuji-civic-facade/r9/comparison-night.jpg) · [主鏡夜景對照](../artifacts/fuji-civic-facade/r9/hero-comparison-night.jpg) · [R9 交接](handoffs/fuji-civic-facade.md#r9-窗套導光)。

Measure current Odaiba on the stated real GPU, ideally the exhibition machine at 1920×1080. State pixel ratio, actual viewport, camera/hour/mode, frame sampling interval, draw calls/triangles and console/network results. Mesh counts, source file size, headless/software FPS and old Shibuya 60 FPS are not equivalent to a current measurement. Do not claim Windows or another workstation was tested from Mac evidence.

Opening origin card (2026-10-19, `feat/intro-origin-card` from `5e2fc3a`): ambient resident cards now open with `intro.origin` 「街は、誰が決めるのか。」 before `intro.identity`; READMEs gain an about-the-work section. Root `npm test`/`npm run build`, `git diff --check` PASS; scratch-DB headless Google Chrome 1280×720 `?survey=…&hour=16`: rotation origin → identity → lineage → participation → four facility cards → origin at 12 s each, both sentences fit the card ([screenshot](../artifacts/intro-origin/intro-origin.png), second cycle). The first card is in the DOM at ~8 s but is not painted while the scene is still loading (pre-existing, also true of identity before). Physical display NOT RUN; [handoff](handoffs/archive/intro-origin-card.md).

Guest handoff wait notice (2026-10-15, `feat/guest-handoff-wait-notice` from `db561a1`): pressing 「はじめる画面へ」 inside the protected reading slot now shows the `control.handoffWait` status notice instead of silently re-rendering. `survey/` `npm test`/`npm run build`, `git diff --check` PASS; scratch-DB headless Google Chrome 1280×720, single and station A: notice shown, still on handoff, auto welcome after ~9.7 s with notice cleared, no page errors ([screenshot](../artifacts/guest-handoff/handoff-wait-notice.png)). iPad NOT RUN; [handoff](handoffs/archive/guest-handoff-wait-notice.md).

Hero towers and traffic R2 (2026-11-02, `feat/hero-towers-traffic` from `5fb2428`): open-frame towers on concentration slots 0/2/3/5, ambient sky corridors and bay ferries, GTAO skips transparent overlays. Development Mac headless Chrome (playwright-cli), 1920×1080/DPR1, Vite DEV `?meters=nw:0,ne:0,sw:0,se:0&reviewTime=40`, canvas `data-fps` 6×2.5 s after 14 s load: vsync day/night 60.0 (cap); uncapped day main 88.7 → branch 88.1, night branch 88–90 (main 76.8 measured under different machine load, not an improvement); draws 970 → 1000, triangles 16.27M → 16.49M. Root `npm test`/`npm run build`, `git diff --check` PASS. Owner accepted R2 visually 2026-11-02. [Before/after day+night](../artifacts/hero-towers-traffic/r2/before-after-day-night.jpg), [fps](../artifacts/hero-towers-traffic/r2/fps.txt). Exhibition machine NOT RUN; [handoff](handoffs/archive/hero-towers-traffic.md).
Sky Ring 空の環 (2026-11-02, `feat/hero-sky-ring` from `7d09859`, integrated with main after `a553f60`): fixed 700 m truss ring at deck 250 m on six V pylons, ten berths, 240 count-lit voice nodes; regional loop now a 350 m circle under it (still 160–170 m). Root `npm test` (new [skyRing test](../tests/skyRing.test.ts): 12 hero sightlines, loop tier/clearance, count-only voices), `npm run build`, `git diff --check` PASS. Development Mac headless Chrome (playwright-cli), 1920×1080/DPR1, Vite DEV, canvas after 25 s load: hero `?meters=nw:0,ne:0,sw:0,se:0&reviewTime=40` vsync 60 FPS at `hour=16` and `hour=21`, draws 972 → 983/984; civic review 60 FPS; 0 console errors. Pylon legs raycast-checked clear of skyways, Yurikamome and context blocks in the browser. [Before/after](../artifacts/hero-sky-ring/before-after.jpg), [civic](../artifacts/hero-sky-ring/civic-h16.jpg), [160–170 m comparison](../artifacts/hero-sky-ring/spec-height-152-h16.jpg). Uncapped FPS, exhibition machine, headline close-ups, Meter high/low and live survey counts NOT RUN; height kept at 250 m by owner 2026-11-02; close-up polish R1–R5 (`?review=ring` truss/pylon/berth/voices shots; berth to owner reference) owner-accepted R5 2026-11-02, hero vsync 60 FPS day/night, draws 1009/1010, triangles 17.60M; [handoff](handoffs/hero-sky-ring.md).

Hero holograms (2026-11-02, `feat/hero-holograms` from `c166ae5`): 8 resident-scale light panels (Fuji TV landmark screens 48×34 / 44×31 m, station, Aqua City air and live 住民の声, three sky-bridge tags), owner-accepted R5. Root `npm test` (new [heroHolograms test](../tests/heroHolograms.test.ts): Japanese-only copy, ≤ 2 strings per panel, main word ≥ view distance / 40, resident facing and tilt, hero sightlines to the four sites and Civic Core, live count and tier bars, 99,999件 spacing), `npm run build`, `git diff --check` PASS. Development Mac headless Chrome, 1920×1080, Vite DEV, hero `?meters=nw:0,ne:0,sw:0,se:0&reviewTime=40`: R1–R3 vsync 60 FPS at `hour=16`/`21` (draws 1081/1082); R4/R5 read 38–41 FPS with holograms on and the same with them hidden at load average 3–6 (machine busy); holograms add about 26 draws and 48 triangles. 60 FPS on a quiet machine for R5 NOT RE-RUN. [R5 hero](../artifacts/hero-holograms/r5/hero-h16.png), [R4 → R5](../artifacts/hero-holograms/r5/vs-r4.jpg), [street views](../artifacts/hero-holograms/r4/panels-crop.jpg). Headline close-ups, live survey counts and iPad flow NOT RUN; [handoff](handoffs/archive/hero-holograms.md).
Space elevator 軌道エレベーター (2026-11-02, `feat/far-landmark` from `c166ae5`): fixed far backdrop silhouette, owner-accepted R6. Root `npm test` (new [spaceElevator test](../tests/spaceElevator.test.ts): day/night tone, ≤ 4 shadowless batches, station at hero screen x ≈ 1230, 12 hero site sightlines clear), `npm run build`, `git diff --check` PASS. Development Mac headless Chrome (playwright-cli), 1920×1080/DPR1, Vite DEV, canvas after 25 s: hero `?meters=nw:0,ne:0,sw:0,se:0&reviewTime=40` vsync 60.0/60.0/59.9 FPS at `hour=16` (draws 1043, triangles 17.83M) and 60.1/60.0/59.9 at `hour=21` (draws 1044); 0 console errors. Evidence `artifacts/far-landmark/r6/` against Gemini targets `artifacts/far-landmark/target/`. Uncapped FPS, exhibition machine, dusk and headline close-ups NOT RUN; [handoff](handoffs/archive/far-landmark.md).

Guest explore 空の環を見る (2026-11-02, `feat/guest-explore` from `8d89ca4`): root `npm test` (new [guestExplore test](../tests/guestExplore.test.ts): pod path lands/leaves without jumps above the loop tier, camera weight continuous across cycles, caption ≤ 16 characters, explore message parsing; skyRing test still 12 sightlines clear), `npm run build`; survey `npm test` (new [explore test](../survey/tests/explore.test.ts): validation, own-slot block, queued-result and one-holder `explore_busy`, holder-only stop, station Start release, HTTP + WebSocket broadcast), `npm run build`; `git diff --check` PASS. Development Mac headless Chrome (playwright-core), 1920×1080, Vite DEV: candidates `?meters&explore=12&exploreAt=<s>&exploreShot=side|low|high&hour=12|21&reviewTime=30` in [artifacts/guest-explore/r1](../artifacts/guest-explore/r1/) (`high` blows out in noon sun glare); end-to-end with `survey dev:auto` single station: real guest answers → handoff → 空の環を見る → city `body[data-explore]` step 1 with caption, guest stays on handoff past the 5 s auto-advance, 戻る ends it, re-explore then はじめる画面へ ends it; 0 page errors ([city frame](../artifacts/guest-explore/r1/e2e-survey-h16.png)). Live-result interruption in the browser, A/B two-iPad contention on devices, FPS during the look and owner visual acceptance NOT RUN. Follow-up same day (owner: `side`, 20 s button window): candidates `low`/`high` removed, guest handoff auto-advance 5 → 20 s (guest UI only); root/survey test+build and `git diff --check` re-run; `survey dev:auto` headless Chrome: handoff still shows an enabled 空の環を見る at 18 s and returns to welcome at 20.0 s, 0 page errors; surveyAuto/residentP4 browser runners (welcome wait raised to 45 s) NOT RUN. Owner accepted the look 2026-11-02.

Elevator explore R4 軌道エレベーターを見る (2026-11-02, `feat/elevator-closeup-lod` from `97d665e`): explore target `space-elevator` end to end (protocol, `POST /api/explore`, second iPad button, `parseExplore`, `GuestExplore` pose E1 + `ELEVATOR_COPY`, near LOD and hidden `regional-air-trails` during the look). Root `npm test` ([guestExplore test](../tests/guestExplore.test.ts): both copies three steps ≤ 16 characters, E1 inside `EARTH.plate`, `space-elevator` parsing), `npm run build`; survey `npm test` ([explore test](../survey/tests/explore.test.ts): `explore_busy` for either landmark, holder switches landmark), `npm run build`; `git diff --check` PASS. Development Mac headless Google Chrome (playwright-core, Metal), 1920×1080/DPR1, Vite DEV `?meters&hour=14|21&reviewTime=40&explore=1&exploreTarget=space-elevator&exploreAt=4|8|12`: each caption step day and night, reduced motion (all steps, pose held), hero check day/night (far silhouette and trails back) in [artifacts/elevator-closeup-lod/r4](../artifacts/elevator-closeup-lod/r4/); 0 page errors. Canvas `data-fps` (headless, not display vsync; first sample discarded): look 52.7–54.5 FPS, 421/422 draws, 9.03M triangles; hero in the same run 35.5–41.2 FPS, 1069/1070 draws ([fps](../artifacts/elevator-closeup-lod/r4/fps.txt)). Headed vsync FPS, live-result interruption and the iPad button in a `survey dev:auto` end-to-end run, exhibition machine NOT RUN. Owner accepted the look 2026-11-02.

Hero futurism R1 (2026-11-01, `feat/hero-futurism` from `f35fe17`): c2 low hero pose plus sky-reflective materials and brighter route bands. Development Mac headless Chrome (playwright-cli), 1920×1080/DPR1, Vite DEV `?meters=nw:0,ne:0,sw:0,se:0&reviewTime=40`, canvas `data-fps` 6×2.5 s after 14 s load, main and branch measured back to back: vsync day/night both 60.0 (cap); uncapped (`--disable-gpu-vsync`) main 87.0–87.8 / 86.2–86.9 → branch 89.0–90.3 / 89.1–90.2 FPS; draws 972 → 970, triangles 16.27M unchanged (shadow-update frames ~1350 / 21.07M on both). Root `npm test`/`npm run build`, `git diff --check` PASS. [Before/after](../artifacts/hero-futurism/before-after.jpg). Exhibition machine NOT RUN; owner visual acceptance pending; [handoff](handoffs/archive/hero-futurism.md).

2026-12-13 大屏陰影更新測試。固定光照維持 4 Hz，太陽移動時按平均幀時間調至 8、12 或 20 Hz，負載高時回落至 4 Hz。低畫質繼續關閉陰影。本機 Apple M6、Chrome 1920×1080、2027 主鏡，時刻由 14 時推至 17 時 15 分，每輪 6.5 秒，兩輪實測由 3.85–4.00 Hz 提升至 14.43–14.61 Hz，兩版均約 60 FPS，P95 幀時間均為 17.6–17.8 ms。展場 4K 仍需另測。

Render performance defaults (2026-10-27, `feat/render-perf` from `96369f9`): default preset now half-size GTAO, 2× MSAA, 4 Hz shadow-map redraw and no shadows from `mobility.ts` fleets. Development Mac (Apple M6, headless Google Chrome via playwright-core, ANGLE Metal), 1920×1080/DPR1, Vite DEV `?meters=nw:0,ne:0,sw:0,se:0&reviewTime=40`, 5 s rAF windows after 16 s load: uncapped (`--disable-gpu-vsync`) main vs branch, two rounds each, day `hour=16` 40.4/40.3 → 81.7/79.6 FPS, night `hour=21` 35.8/39.6 → 79.1/76.9. With vsync, hero day/dusk/night, `review=street` and `review=civic` all go from 38–44 to 60 FPS (the cap); a shadow-update frame drops from 1840 draws/32.2M triangles to ~950/16.1M. Before/after captures: hero mean per-pixel difference 2.6–3.3/255 ([hero day](../artifacts/render-perf/compare-hero-day.jpg), [dusk](../artifacts/render-perf/compare-hero-dusk.jpg), [night](../artifacts/render-perf/compare-hero-night.jpg), [civic](../artifacts/render-perf/compare-civic-day.jpg), [1:1 crop](../artifacts/render-perf/crop-hero-day.jpg)); at the 40 m DEV street review, benches and walkers lose their shadows ([crop](../artifacts/render-perf/crop-street-day.jpg)), which the exhibition orbit (≥150 m) never reaches. Live-clock burst near hour 16.6: each 4 Hz shadow step changes ~0.3% more pixels than actor motion alone ([sheet](../artifacts/render-perf/dusk-shadow-step.jpg)). Root `npm test`/`npm run build`, `git diff --check` PASS; only the known favicon 404. Integrated as `3591af7`; main CI success. The owner then viewed the live-clock city in their own Chrome on the development Mac and accepted the look (no FPS recorded there). Exhibition machine and user-display DPR 2 FPS NOT RUN; [handoff](handoffs/render-quality.md).

Render quality low (2026-10-15, `feat/render-quality-low` from `29d12db`): user-run Brave on the owner's M1 16 GB, external 4K monitor, canvas 2131×1334 (DPR 1), Vite DEV `?survey&hour=15`, rAF frames counted over 3×4 s after load. Temporary uncommitted pass switches gave base 9.4 FPS; no MSAA 12.9, no GTAO 14.6, GTAO 8 samples 9.6, no bloom 10.0, 2048 shadow 10.3, no shadows 13.1, no MSAA+GTAO+shadows 33.3. `?quality=low` ships that last set. `tests/renderQuality.test.ts`, root `npm test`/`npm run build`, `git diff --check` PASS. Development Mac headless Chromium (Playwright, ANGLE Metal) 1280×720/DPR1, same URL: default 15.5 FPS, low 52.5 FPS, no console errors ([default](../artifacts/render-quality/quality-default.png), [low](../artifacts/render-quality/quality-low.png)). Exhibition machine, phones and automatic quality stepping NOT RUN; [handoff](handoffs/render-quality.md).

Street traffic round 10 (2026-10-07, development Mac, not the exhibition machine): Apple M6, headed Chromium 151.0.7922.34 (Playwright,
ANGLE Metal), Vite DEV, 1920×1080 viewport, deviceScaleFactor 1 (renderer pixel ratio 1), authored hero camera, canvas `data-fps`
(mean over 120 frames) sampled 5× at 2.5 s after 8 s warm-up: standalone `?hour=16` 56 FPS / 946 draws; `meters=nw:low` 53 / 1585;
`nw:0` 53 / 1585; `nw:high` 53 / 1601; `nw:high` at hour 21 52 / 1607. Triangles not recorded; console shows only the missing `/favicon.ico` 404, no page errors.
[report](../artifacts/street-traffic-automation/browser.json). Exhibition-machine FPS remains unmeasured.

## Current evidence and open acceptance

階梯巨構立面 R2（2026-11-22）：[megastructures.test.ts](../tests/megastructures.test.ts) 射線檢查八級凹入窗面、背牆、廣場入口和三處公共退台。Chrome 2400×1350／DPR 1 同鏡位日夜對照與正式 build 日夜載入檢查見 [立面交接](handoffs/hull-facade.md)。展覽機未測。

階梯巨構立面 R3（2026-11-22）：[megastructures.test.ts](../tests/megastructures.test.ts) 以射線核對三處退台鋪面、60 m 退台望海淨空、廣場入口、大堂玻璃深度、兩翼夾層及柱列。兩端列車洞口網格與 R2 基準逐三角核對。Mac Chrome 檢查正式 build，並以 R2 主鏡及近鏡比較 12:00、18:00、21:25。[數據及圖集](handoffs/hull-facade.md#r3--中段退台與廣場大堂)

階梯巨構立面 R4（2026-11-22）：[megastructures.test.ts](../tests/megastructures.test.ts) 加驗跨層折面的樓板邊、頂面及上層框腳，以及玻璃前的門楣和暖天花兩側的高差。三處退台鋪面、望海淨空及入口射線沿用 R3。列車口按 R3 基準比較局部三角網格。[Chrome 日昏夜對照和正式 build 結果](handoffs/hull-facade.md#r4--樓板折返與大堂層次)

階梯巨構 R5（2026-11-23）：[巨構幾何測試](../tests/megastructures.test.ts) 核對頂層屋面剖面、五處跨層銀框、三處公共退台樓面和入口淨空，以及上層船身距實際 Grand Nikko GLB 至少 1.5 m。兩側列車口繼續對 R4 逐面比對。[Mac Chrome 主鏡和近鏡日昏夜對照、入口回歸及量測](handoffs/hull-facade.md#r5--船身輪廓與量體)

階梯巨構 R6（2026-11-23）：[巨構測試](../tests/megastructures.test.ts) 核對兩個金屬批次、合批後 UV、mipmap 及外立面命中。Mac Chrome 主鏡、近鏡、近鏡原尺寸局部和入口回歸見 [R6 交接](handoffs/hull-facade.md#r6--曲框與深灰金屬)。展覽機待驗證。

階梯巨構 R7（2026-11-23）：[巨構測試](../tests/megastructures.test.ts) 檢查原洞口包絡、凹入深度與內緣導光。沿兩條實際軌道抽樣 GLB 的頭／中／尾車，最小側面或上下淨距為 1.84／3.75 m。[實時列車、日昏夜回歸與交接](handoffs/hull-facade.md#r7--船首列車口)。業主目視驗收及展覽機驗證待完成。

階梯巨構 R8（2026-11-23）：[巨構測試](../tests/megastructures.test.ts) 從固定 Hero 驗證折面導光的通視，並將 R7 的通車包絡延至新外框前方。沿兩路抽樣實際 GLB 頭／中／尾車，在 R7 量測段仍有 1.84／3.75 m 淨距，延至新門套前方後為 1.84／3.12 m。[固定黃昏 A/B、實時入洞及入口回歸](handoffs/hull-facade.md#r8--船首門套向主鏡折返)。業主目視驗收及展覽機驗證待完成。

階梯巨構 R9（2026-11-23）：[巨構測試](../tests/megastructures.test.ts) 檢查 Hero 到內壁和深處的通視、近側導光、18 × 14 m 通車包絡及兩路 GLB 淨空。延伸量測段為 1.84／3.12 m，原口面段為 1.84／3.75 m。[固定黃昏主鏡、實時入洞及廣場入口回歸](handoffs/hull-facade.md#r9--削開船首近側牆)。業主目視驗收及展覽機驗證待完成。

階梯巨構 R10（2026-11-23）：巨構測試以固定 Hero 射線核對雙銀緣及中間凹槽，從端牆前核對上框轉角和下框跨角肋，並重驗洞腔、兩路實際 GLB 淨空、大堂及公共退台。[巨構測試](../tests/megastructures.test.ts) · [Chrome 圖集及驗證](handoffs/hull-facade.md#r10--船首洞口雙層銀框)。

階梯巨構 R11（2026-11-23）以固定 Hero 射線檢查雙緣及洞腔通視，斜前方核對頂弧越過端牆，另外檢查銀帶接點及下框繞過角肋。兩路實際 GLB 的延伸段最小淨距為 1.84／3.12 m。大堂、三處公共退台及另一端洞口的區域網格與 R10 一致。[巨構測試](../tests/megastructures.test.ts) · [Chrome 對照與交接](handoffs/hull-facade.md#r11--連續橢圓弧與船身曲帶)。

階梯巨構 R12（2026-11-23）以正式 Blender GLB 建造船身後再測雙緣、銀帶銜接、洞腔和下框包角。兩路實際列車的延伸段最小淨距為 1.84／3.12 m。另一端、大堂及三處退台通過 R11 區域網格比對。[巨構測試](../tests/megastructures.test.ts) · [Blender QA 和 Chrome 對照](handoffs/hull-facade.md#r12--blender-船首洞口)。

階梯巨構 R13（2026-11-23）重驗 18 × 14 m 包絡、9.1 m 洞深、靠海通視、兩道導光及兩處支座落點。兩路實際頭／中／尾車 GLB 的延伸段最小淨距為 1.84／3.12 m，原口面段為 1.84／3.75 m。另一端、大堂及 15／60／105 m 公共退台通過與 R12 的逐面比對。[巨構測試](../tests/megastructures.test.ts) · [日昏夜、固定 Hero 及廣場對照](handoffs/hull-facade.md#r13--洞腔層次與軌道支座)。

階梯巨構 R14（2026-11-24）重驗 18 × 14 m 包絡、9.1 m 開放內咽口、R9 靠海通視和 R13 支座。按每 0.02 秒抽樣兩路實際頭／中／尾車 GLB，延伸段最小淨距為 1.84／3.12 m，原口面段為 1.84／3.75 m。新內層通道按沿軸每 0.25 m 的掃掠盒核對，兩路在上下和橫向均另有至少 0.32 m 淨距。業主目視驗收通過，展覽機驗證待完成。[巨構測試](../tests/megastructures.test.ts) · [同鏡對照與實時驗證](handoffs/hull-facade.md#r14--船首深洞)。

直立環形巨構 R6（2026-11-21，main 整合 `ca3b8663`）：根目錄測試、build、差異及圖檔檢查通過。合併後重新擷取原 Hero 日夜，覆核居民接駁門牌視線與正式 GLB 載入／R2 回退。展覽機未測。[整合記錄](handoffs/ring-glb-pilot.md)

直立環形巨構 R6 候選 `dadffcc2`（2026-11-21）：根目錄 `npm test`、`npm run build`、`git diff --check` 通過。實際種植面測試覆蓋四個載入版本、四道下環種植帶及道路 ①／Yurikamome 淨空。Chrome 日夜共 1,116 條居民視線均先命中門牌，正式 build 的日夜載入及夜間 R2 回退通過。開發 Mac 1080p／DPR 1 的三個 120 幀窗口為 60.0 FPS。展覽機未測。[Gemini 目標、日夜對照及完整驗證](handoffs/ring-glb-pilot.md#round-6)

直立環形巨構 R5 候選 `f1fd0933` 於 2026-11-21 通過根目錄 `npm test`、`npm run build` 及 `git diff --check`。[幾何測試](../tests/megastructures.test.ts) 核對環內兩側樹根接入種植帶，並重跑道路 ①、Yurikamome 同下環接駁淨空。Chrome 日夜各 558 條居民視線先命中門牌，正式 build 的日夜載入及夜間 R2 回退通過。[原鏡位日夜對照、紅圈裁圖及驗證記錄](handoffs/ring-glb-pilot.md#round-5)

直立環形巨構 R4（2026-11-21，`codex/ring-glb-pilot` 候選，實作 `865cd505`）：根目錄測試、正式 build、Blender game-profile QA 及空場景 GLB 重匯通過。用匯出枝葉驗證 5.4 m 中央帶，沿環身軸線與 DECKS 最小距離 1.723 m。Chrome 日夜各從實際居民路線查核 558 條門牌視線，並驗證正式 build 載入及 R2 回退。[日夜近鏡、R3／R4 對照及完整驗證](handoffs/ring-glb-pilot.md#round-4)。

直立環形巨構 R3（2026-11-21，`codex/ring-glb-pilot` 候選，實作 `1cfe3321`）：根目錄 `npm test`／`npm run build`／`git diff --check`、Blender game-profile QA、空場景重匯及正式 build 資源載入／回退通過。[實際三角面測試](../tests/megastructures.test.ts) 覆蓋道路 ①、Yurikamome、橋端至庭園樓面、兩條接續步行線及室內往返。完整城市 Chrome 算得庭園板與 DECKS 最窄相距 0.342 m，36 個地面／頭頂探點通過。Apple M6／Chrome 157／ANGLE Metal、1080p／DPR 1 固定主遠景三個 120 幀窗口，R3 日景 60.0 FPS、夜景 59.5–60.0 FPS。展覽機未測；[日夜審圖、R2 對照及完整方法](handoffs/ring-glb-pilot.md#round-3)。


直立環形巨構 GLB 試作（2026-11-21，`0bbb94da`）：root `npm test`、`npm run build`、`git diff --check`、Blender 5.2.2 game QA 及空場景重匯通過。測試核對實際 GLB 隧道淨空、6 m 闊花園入口、坡面高度和接入後行人淨空。開發 Mac 以 Chrome 157 擷取 3200×1800 日夜近鏡，正式 build 驗證 GLB 200 及模擬 404 後程序入口均能渲染，冇 page error。[試作交接及效能紀錄](handoffs/ring-glb-pilot.md)

直立環形巨構 R2（2026-11-21，`5d80004d`）：三段環身及 R1 入口均通過 Blender 重匯；環身 game QA 通過。四份 GLB 實際三角面核對道路／Yurikamome 隧道、6 m 花園入口、步行淨空及橋端坡面。根目錄 `npm test`、`npm run build` 和 `git diff --check` 通過。Apple M6／Chrome 157 headless（Metal）1080p／DPR 1 固定主鏡，各取三個 120 幀窗口，R2 日 58.5–60.0 FPS／夜 60.0 FPS；一般幀較 R1 增加 22 次 draw calls。四張 3200 × 1800 日夜主鏡及斜側近鏡無 page error，展覽機待測。[審圖、回退測試及效能紀錄](handoffs/ring-glb-pilot.md#round-2)

Road polish (2026-10-07, `feat/road-polish` from `4ced019`): a colour probe (road magenta, paving cyan, markings red) shows the hero frame already has no visible asphalt or painted markings — the avenues read as the pale paving slab — so the change adds only shared-surface inlays: stone seams at both carriageway edges and a mint guide per lane (two merged meshes, +2 draws). Root `npm test` (new inlay face-up/height check in [mobility tests](../tests/mobility.test.ts)), `npm run build`, `git diff --check` PASS. Development Mac headless Chrome via playwright-cli, 1280×720, `?hour=12`: [hero before](../artifacts/road-polish/before-hero.jpg)/[after](../artifacts/road-polish/after-hero.jpg) (inlays below hero resolution, as intended), [seaside avenue before](../artifacts/road-polish/before-sea.jpg)/[after](../artifacts/road-polish/after-sea.jpg) (`review=street&cam=40,22,-195`), [probe](../artifacts/road-polish/probe-hero.jpg); no console errors. Night, Meter states, FPS and the guideway avenue close-up (hidden under the guideway) NOT RUN; [handoff](handoffs/archive/road-polish.md).

Roof and interior life (2026-10-08, `feat/roof-interior-life` from `051614f`, uncommitted worktree): `odaiba.test.ts` checks every Fuji TV occupant on real floor or seat with headroom, every stroll/ride sample (shown part) supported, ≥ 0.8 m from standing and 1 m from seated people, lanes ≥ 0.95 m apart; Aqua City/DECKS roof residents on open roof, out of planting, meadow mounds and sail posts; and the drawn `building-occupants` fleet (1084 people) at hours 12/21, automation 0/1, over 150 s: full size or absent, no jumps, no stepping in place. Root `npm test`, `npm run build`, `git diff --check` PASS. Headless Chrome 154, 1400×900: [Fuji wing at dusk](../artifacts/roof-interior-life/fuji-wing-dusk.png), [theatre](../artifacts/roof-interior-life/fuji-theatre.png), [forum by day](../artifacts/roof-interior-life/fuji-forum-day.png); exhibition FPS NOT RUN; [handoff](handoffs/archive/roof-interior-life.md).

Meter scale lab and vote journey (2026-10-13, `feat/meter-scale-journey` from `a888082`, DEV-only prototype, not integrated): `tests/scaleLab.test.ts` checks seeded replay, the server reducer (#1 +1 → 7.5), seed folding, ×1 = server layout and Scale A band spread. Root and `survey/` `npm test`/`npm run build`, `git diff --check` PASS; production bundle has no lab chunk. Development Mac headless Chrome via playwright-core, 1280×720/DPR1, frozen `reviewTime`: [flight](../artifacts/meter-scale-journey/journey-1-flight.jpg), [scan](../artifacts/meter-scale-journey/journey-3-scan.jpg), [#40 current](../artifacts/meter-scale-journey/scale-current-40.jpg)/[Scale A](../artifacts/meter-scale-journey/scale-a-40.jpg), [night lanterns](../artifacts/meter-scale-journey/lanterns-night-120.jpg); only the known favicon 404. FPS, live survey and owner visual review NOT RUN; [handoff](handoffs/archive/meter-scale-journey.md).

Scale A adopted (2026-10-13, `feat/meter-scale-a` from `3c78210`): authoritative layout reads `clamp(M × g(n))`, g = 0.85 → 2.4 by guest #12 ([spec](EXHIBITION_SPEC.md)). New ramp/clamp tests in `exhibitionRules`, first-vote goldens in `meterContract`, P4 pipeline history kept below the cap. `survey/` and root `npm test`/`npm run build`, `git diff --check` PASS. Headless Chrome 1280×720 lab captures old vs Scale A at guests #1/#3/#40 ([#40 Scale A](../artifacts/meter-scale-a/guest40-a.jpg)); only the known favicon 404. Resident browser regressions and FPS NOT RUN; [handoff](handoffs/archive/meter-scale-a.md).

Vote journey live (2026-10-13, `feat/vote-journey` from `8566c10`): `tests/voteJourney.test.ts` checks journey + transition fit the reading slot with 4 s to spare and lantern placement; root/`survey/` tests and builds, `git diff --check` PASS. Scratch `dev:auto` server + headless Chrome 1280×720/DPR1: one real HTTP proposal shows orbs (0.9 s), pulses/scan and transition (3.6 s) with correct carrier evidence in the result card, then a `hour=21` reload rebuilds lanterns ([transition](../artifacts/vote-journey/live-3-transition.jpg)); only the known favicon 404. A/B and resident browser regressions, FPS and exhibition hardware NOT RUN; [handoff](handoffs/archive/vote-journey.md).

NW close-up polish (2026-11-04, `feat/nw-closeup-polish` from `34f1fd3`): AUTO HUB flagship (R1–R9) and the six NW service bays (Bay R1–R2; R3 judged and rolled back), judged with [rubric.md](../artifacts/nw-closeup-polish/rubric.md), a fresh blind judge per round and blind pairwise vs the previous round: flagship R9 25/28, bays R2 19/20 (aligned capture crops, owner decision 2026-11-03); owner accepted both scores. Root `npm test` ([districtMeters](../tests/districtMeters.test.ts) adds the Bay R1 drone/plinth block; [surveyMeterPipeline](../tests/surveyMeterPipeline.test.ts) counts `automation-bay-drones` as animated actors; no assertion removed or loosened), `npm run build`, `git diff --check` PASS. Captures 3200×1800 at `nw:e` / `nw:bay-e`, day and night, in `~/city2127-evidence/nw-closeup-polish/` (published: per-round `vs-target.jpg`, scores, pair). FPS, development Mac, headed Google Chrome via playwright-cli (`--browser=chrome --headed`), 1920×1080/DPR1, Vite DEV, canvas `data-fps` 6×2.6 s after 14 s load, first sample discarded: hero `?meters=nw:high` day 40.7–41.1, night 40.2–41.3; main `34f1fd3` (same run conditions, partial run) hero `nw:mixed` 41.3–41.8 / 40.5–41.4, so no measurable regression, but this machine does not reach 60 at hero on either ([fps](handoffs/archive/nw-closeup-polish.md#fps-2026-11-04)). Remaining items below 2: flagship `fl-glazing`, `fl-material`, `fm-hall`; bays `bl-canopy`, `bl-glazing`. Exhibition machine NOT RUN; [handoff](handoffs/archive/nw-closeup-polish.md).

Car family (2026-11-07, `feat/car-closeup-polish`, owner-accepted at R2): root checks pass; `car_pod` 3,704 / `car_human` 3,776 tris, GLB 275 KB, 23 draw calls for the three fleets (15 before). Hero `se:high` FPS about 22–26 on this Mac with either the family or the box fallback, the order flipping between runs, so no regression was measured and no 60 FPS claim is made.

Guideway train (2026-11-09, `feat/train-closeup-polish`, owner-accepted at R3): root checks pass (new `train-2127` GLB test: variants, roles, ≤ 4,000 tris, bounds; `districtMeters` counts the lead, middle and tail fleets together); lead 3,262 / mid 2,894 / tail 2,322 tris, GLB 375 KB. Review pose `?review=ring&reviewTime=40&cam=100,25,-114&at=106,16,-146`, `hour=12/21`, 1600×900, playwright-cli headless Chrome; [R3 board](../artifacts/train-closeup-polish/r3/vs-target.jpg). Hero `se:high` FPS (`fps.sh`, headed Chrome, 1920×1080, same session, first sample dropped): train GLB day 38.4–39.8 / night 38.4–40.8, box fallback day 38.8–40.9 / night 39.8–40.4 — about 1 FPS lower by day, none at night; no 60 FPS claim. Known gaps (owner-accepted): opaque dark windscreen where the target shows clear glass, pale day glass on the rear cars, dimmer night riders; judges and rubric NOT RUN (Opus visual review only).

SE +1 Blender tower (2026-11-06, `feat/se-high-blender` from `304084d`, merged by owner request at R3): `concentration-tower-high` GLB (15,820 tris, 9 role materials, 525 KB) and prop kit `city-kit-2127` (8,468 tris, 262 KB) built headless in Blender 5.2.2. Root `npm test` (new [propKit test](../tests/propKit.test.ts); [siteAssets](../tests/siteAssets.test.ts) parses the real GLB; [concentrationTower](../tests/concentrationTower.test.ts) checks the shell/kit swap), `npm run build`, `git diff --check` PASS. Captures `se:focal` 3200×1800 day/night in `~/city2127-evidence/se-high-blender/` (outside Git). Fresh blind judges on the six `fh-*` items against the target: R1 6/12, R2 10/12, R3 day median 9/12 (10/9/9), night 9/12; R3 vs R2 pairwise day 4–0, night 2–2 (lost `fh-crown`, `fh-lift`). Items below 2 at R3: `fh-frame`, `fh-crown`, `fh-lift`. FPS (headed Chrome, hero `se:high`, 1920×1080/DPR1, first sample not discarded): day 60.0, night 53.1–56.9 — below R6's 60, cause not isolated. −1/0 captures, exhibition machine NOT RUN; [handoff](handoffs/archive/se-high-blender.md).

Rectenna Farm R1 (2026-11-15, candidate on `feat/rectenna-farm-placement`): root and survey tests and builds pass. Scratch survey browser confirms both threshold-crossing results and the two destination cameras. Captures at 3200×1800 show both fades at 5.12 / 6.62 / 8.12 s, with one receiver at each settled end. Exact scene-mesh checks found a canopy intersection with the adjacent megastructure at the approved site. Owner review and exhibition hardware validation are pending. [R1 evidence and measurements](handoffs/archive/rectenna-farm-placement.md#r1-2026-11-15).

Rectenna Farm R2 (2026-11-15, feature branch): the 2× farm moved 44 m south of the scale trial. Scene checks found zero fixed mesh and grove crown intersections, zero grove plinth bounds inside the farm radius, and no sampled shared route inside the padded envelope. The footway join was sampled through the ramp edge. Root tests, build and diff check passed. Scratch survey verified live farm/offshore shots, Undo, reconnect, reload and reset. Day/night/access stills at 3200×1800. Exhibition hardware and independent service sweeps remain unverified. [R2 handoff](handoffs/archive/rectenna-farm-placement.md#r2--south-edge-placement-2026-11-15).

Rectenna Farm R3 (2026-11-15, owner approved integration): the west public garden joins the preserved through walk and lower terrace ramp. Scene raycasts and mesh checks verified the connection, four west column feet, nearby groves and sampled rail clearance. Root tests, build and whitespace check passed. Scratch survey and Chrome verified Q3 transitions both ways, Undo, reconnect, reload and reset. Day/night close-up, plan and access evidence at 3200 × 1800. See the [R3 handoff](handoffs/archive/rectenna-farm-placement.md#r3--public-garden-entrance-2026-11-15).

Q02-A hydro terrace R1 (2026-11-17, owner accepted): fixed background at (−375, −170) on the west-shore sea. Measured world bounds x −408.0…−342.9, z −200.9…−137.2; GLB sea strip removed; 275k triangles. New [hydroTerrace test](../tests/hydroTerrace.test.ts): every boat over the full period stays > 10 m from the lot, water rooms and beacons clear it, the walk lands on the north revetment > 5 m from tidal islets, pavilions and water court 1. Root `npm test`, `npm run build`, `git diff --check` pass. Headed Chrome 1920 × 1080 hero FPS before 45.9–47.6 / after 47.1–49.0. The building is not in the hero frame; three water rooms moved. Evidence at 3200 × 1800 outside Git; see the [handoff](handoffs/archive/q02a-hydro-placement.md).

Resident scene, Aoi (2026-11-16, `feat/resident-aoi`, DEV review candidate): root tests, build and diff check passed. Captured the west approach, entrance plan, palm, falling seeds, single cyan pane with localized mist, and the night scene in Chrome at 1920 × 1080 / DPR 1. Blender geometry QA passed on the render profile. [Review sheet](../artifacts/change-review/index.html#Q02-C) and [handoff](handoffs/archive/resident-aoi.md).

Aoi west entrance R2 (2026-11-16): root test/build/diff checks passed. Chrome desktop captures and route probes cover the existing through walk, the gravel tie-in and the ramp sill. The existing outer planter slab crosses the lower ramp, so walking up the ramp remains obstructed. See the [R2 handoff](handoffs/archive/resident-aoi.md).

Aoi west ramp R3 (2026-11-16, local candidate): 43,710 GLB probes cover both lanes, the level landing and the terrace exit with 2.25 m of sampled vertical clearance. Chrome measured a 2.8–2.9 mm gravel-to-ramp seam at 24 points. The [change sheet](../artifacts/change-review/index.html#Q02-C) contains fixed before/after, walking, plan and landing views. See the [R3 handoff](handoffs/archive/resident-aoi.md#r3--西坡道開口2026-11-16).

Aoi archived sunlight (2026-11-16, local DEV candidate): caption-free Chrome captures at 1920 × 1080 / DPR 1 compare the palm, seed fall, and the same canopy shot before and after activation. The crop sample brightens and warms while the neighbouring tree sample stays within 1 JPEG RGB level. A CDP screencast confirms the full continuous beat with zero page errors. See the [change sheet](../artifacts/change-review/index.html#Q02-C) and [handoff](handoffs/archive/resident-aoi.md#葵的日照版2026-11-16).

Aoi seed scatter and pullback (2026-11-16, local DEV candidate): caption-free Chrome captures at 1920 × 1080 / DPR 1 show the separate seeds and the same wide shot before and after the roof panel activates. A CDP screencast confirms that the camera pulls back after the seeds fall, then the panel lights and the beam reaches the crop bed. Zero page errors. [Change sheet](../artifacts/change-review/index.html#Q02-C) · [handoff](handoffs/archive/resident-aoi.md#種子與拉遠鏡頭2026-11-16).



SE district towers and pods R1 (2026-11-12, feature branch `d80eb33`): root tests, build, whitespace check, six-variant Blender QA and separate GLB reimport pass. Headless Chrome 3200×1800 day/night, three blind judges, median 12/30 each. In headed Chrome at 1920×1080 DPR 1, hero `se:high` day 45.2–48.0 FPS and night 47.2–48.5 FPS. Five DEV result transitions reached the expected stage, completed construction and returned to hero. Nearby facades briefly obscure both straight flight paths. Exhibition hardware validation pending. [Handoff](handoffs/archive/se-stage-closeup-polish.md).

SE district R3 (2026-11-13, feature branch `9848a71`): six Blender variants pass geometry QA and empty-scene GLB reimport. Root tests, build and whitespace checks pass. Six authored desktop captures (3200×1800 at 12:00 and 22:00) score a median 20/30 day and 19/30 night. Headed Chrome hero `se:high` at 1920×1080 DPR 1 records 46.0–48.7 FPS day and 47.4–49.3 FPS night. Six seeded DEV transitions at 1600×900 verify loading, camera choice, build settlement and hero return across 48 samples, with zero page errors. Exhibition machine and actual guest visual acceptance remain open. [R3 scores](../artifacts/se-stage-closeup-polish/r3/vs-target.jpg) · [handoff](handoffs/archive/se-stage-closeup-polish.md).

Journey landing on changed slots (2026-11-03, `feat/journey-landing` from `b565368`): root `npm test` ([voteJourney test](../tests/voteJourney.test.ts) adds `landingFor`: district headline lands on the changed-slot centroid with one scan per slot, capped at 8; other axes, missing points and energy keep the focal site), `npm run build`, `git diff --check` PASS. Scratch `dev:auto`-mode server + Vite 5174 + headless Chrome 1920×1080/DPR1, hour 12: one reduced-motion automation-high proposal (nw 0→1), then a live one (nw 1→2, district headline); at 1.9 s the automation scan rises over the changed service bays in the central plaza, while the same run with the old call shows no automation scan in the hero frame (evidence outside Git: `~/city2127-evidence/journey-landing/`, `before/`); 0 page errors. Night, SW/SE district landings, A/B, FPS and owner visual acceptance NOT RUN; [handoff](handoffs/archive/journey-landing.md).

Resident scene, Minato (2026-11-12, `feat/resident-minato-proto` from `8773dab`, DEV-only demo merged on owner instruction): root `npm test` passes with three new tests ([minatoTimeline](../tests/minatoTimeline.test.ts), [minatoGlb](../tests/minatoGlb.test.ts) 2,356 tris, [kioskGlb](../tests/kioskGlb.test.ts) 5,088 tris); `npm run build` passes. Browser: `?survey=…&residentDemo` recorded for the four NW focal transitions at hours 12 and 22, plus Undo and a second result mid-beat, in headless Chrome 1600×900 (`~/city2127-evidence/resident-minato/r5`, `r6`). NOT RUN: FPS, snapshot/reset/reconnect during a beat, iPad and A/B timing at the ≈ 20 s length. Owner accepted it as a demo, not as exhibition runtime. [Handoff](handoffs/archive/resident-minato.md).

Change review sheet (2026-11-13): `scripts/changeSheet.ts` joins the unit table and residents in RESIDENT_SCENE_PLAN, `residentResult()`／`RESIDENT_CARDS`, the live question set, the per-option building stories in BUILDING_STORIES (2026-12-04: each question's intro and each option's bullet or `### Q0n-X` section) and the `closeupSheet.mjs` frames into `artifacts/change-review/index.html`. It throws when a unit, resident, question or option is missing. A review aid generated from static DEV frames, not evidence of the live transition.

## Compatible paths and dated evidence

The following records cover earlier work, including retired version4 or DEV paths. Use the rotation and iPad checks above for exhibition acceptance.

### Guest graphite UI — 2026-11-07 feature branch

`feat/guest-ui-graphite`, based on `cbc58cca32d11f44b2e03e71fb2bf5c71d2949c8`, implements the approved graphite / soft cyan / amber palette and 5px corners in the existing Guest adapter. Root and survey builds PASS. Root native tests through the full Odaiba geometry suite PASS, then the command stops at the existing Windows file-URL issue in `surveyMeterPipeline.test.ts`. Every remaining root test command PASSes under the same external adapter. The combined runs cover all commands, while unadapted root `npm test` remains blocked on this platform. Survey native tests hit the existing Windows `new URL(...).pathname` file-path issue; the full survey suite PASSes with an external, temporary `fileURLToPath` load adapter, with assertions and production files unchanged.

The focused [Guest UI browser check](../tests/guestUi.browser.mjs) PASSes in Windows Chrome 157.0.8103.38, 1024x900 with emulated touch and an ephemeral server/SQLite. It verifies all four questions, keyboard radio selection, selected style, disabled Next, energy 2x2 layout, no horizontal overflow, review reload/restoration and editing, no partial vote, real submission, result/handoff, both exploration API destinations and return, next guest, A/B independent drafts/queued B display, and Admin stylesheet isolation. Zero page exceptions. Captures [welcome](../artifacts/guest-ui-graphite/welcome.jpg), [energy](../artifacts/guest-ui-graphite/energy-selected.jpg) and [review](../artifacts/guest-ui-graphite/review.jpg) were visually inspected. [Browser report](../artifacts/guest-ui-graphite/report.json) and [handoff](handoffs/archive/guest-ui-graphite.md) give exact scope and reproduction settings. Real iPad/Safari, shared 3D playback and venue-lighting comfort remain unverified. This evidence belongs to the feature branch.

Sky Ring Blender polish R4（2026-11-08）嘅候選模型、採樣淨空與待驗證項目見 [交接](handoffs/skyring-closeup-polish.md)；舊 R5 測試及視覺接受不代表此候選通過。

Q03-A A 位（2026-11-17）：Chrome 1600 × 900／DPR 1 已檢查主視角及同鏡頭日夜近景。DEV mixed → high → low 時保持同一個住宅實例及變換。[實景](../artifacts/change-review/index.html#drawer-housing) · [取景和驗證](handoffs/archive/drawer-housing-placement.md)。Root `npm test`、`npm run build`、`git diff --check` 通過。展覽機未測。

Q03-A A 位街道候選（2026-11-17）：原近鏡射線及三角網格確認住宅與右方梯田巨構相交；A 位內平移後淨距 15.93 m。Chrome 3200 × 1800／DPR 1 比較固定日景、同角度日／夜，並看接駁及主視角。分散配置下沿路共驗證 467 個路面點；兩個載車艙維持固定。[街道候選圖集](../artifacts/change-review/index.html#drawer-housing) · [量測與交接](handoffs/archive/drawer-housing-placement.md#a-位街道候選2026-11-17)。

Q03-A 街道 R2（2026-11-17）：保留住宅與鄰樓，以 6.2 m 貼樓環道接導軌大道 ②。Mac Chrome 以 SE low／mixed／high 各掃 1,651 個近邊及路面樣點，車路 3.2 m、步道 2.3 m 淨高內零阻擋；右側車道與梯田巨構抽樣最小水平餘量 2.09 m。另驗證同角度 3200 × 1800／DPR 1 日夜與接駁俯視。[圖集](../artifacts/change-review/index.html#drawer-housing) · [方法與差異](handoffs/archive/drawer-housing-placement.md#街道-r2--由目標反推平面2026-11-17)。

Q03-A 紅線修訂：同角度 Chrome 俯視確認住宅步道與草地斜線已移除。Root 回歸測試核對車道接縫和環道鋪面。[修訂俯視](https://github.com/cc100053/city2127/blob/b5abab21/artifacts/change-review/drawer-housing/plan.jpg)。

抽題輪換階段 1 純函數（2026-11-18，`feat/question-rotation`，未接 server）：`survey/tests/rotation.test.ts` 核對 draft 題組載入及拒絕條件、抽題（最久未變、題組次序平手、少於 5 題 online 拋錯）、直接換（含 A→C）、每份只換一題、保底、兩站同城預約、答題與抽題不符、fold 及 Undo、群眾比例門檻。`survey/scripts/rotationSim.ts` 以正式函數跑 400 run × 120 假訪客（A／B 交錯）：原設定分佈 5 題無變化 1.6%、每 run 全部模型出場（另三個 seed 1.4%–1.6%，同樣 400/400）；10 題 1.5%，388/400 run 全出場；偏斜分佈見 [handoff](handoffs/archive/question-rotation.md#actual-validation-results)。Gate 只卡 5 題原設定（暫定，待 owner）。`survey/` `npm test`／`npm run build`、`git diff --check` 通過；root 未改，未跑。假答案，非真人。

抽題輪換 survey 接線（2026-11-18，`feat/question-rotation`）：owner 決定 9 題全部上台後，`SURVEY_QUESTIONS=src/survey/questions.rotation.v1.json` 啟用輪換；schema 9。`survey/tests/rotationFlow.test.ts`（真 service）核對預約抽題及重新載入不變、未抽中題／不明選項被拒、直接換、群眾比例、下一位抽最久未變、Undo、重啟重算、version4 題組遇輪換 run 時要求重設、A／B 同抽時後者略過已換題；root `tests/rotationPipeline.test.ts` 核對真 server 事件經 `parseSurveyEvent` 通過及竄改被拒。正式模擬 9 題原設定無變化 1.5%（gate ≤ 2%），389/400 run 全部模型出場。survey 與 root `npm test`／`npm run build`、`git diff --check` 通過。內置瀏覽器（800 × 600）以 `survey-rotation` scratch server 走一次 guest：抽中 Q01–Q04、送出、交接頁顯示「住民の声」及少人數文案，console 無錯誤。另以 root `?survey` 連同一 server 送一份提案：無 console 錯誤，結果卡為通用句，城市不變（預期，階段 2 未做）。Guest 重新載入、A／B 瀏覽器、iPad 未測。

抽題輪換城市端 Q01（2026-11-18，`feat/question-rotation`）：新 [rotationLayout](../tests/rotationLayout.test.ts) 測試核對 Q01 A／B／C → NW −1／0／+1（band、端口與 `ladderLayout` 相同，其餘欄位不變）、version4 view（無 `rotation`）回傳同一 layout 物件、Q01 缺失或不明選項不改、環境卡隨顯示選項、Q01 換時結果卡用 NW 近鏡文案（B→C 端口、C→A 窗口）、其他題換及保底不畫。[rotationPipeline](../tests/rotationPipeline.test.ts) 以真 server 走 B→C，再以其他題 fold 至 Q01 再被抽中後直接 C→A。[automationHub](../tests/automationHub.test.ts) 加 −1↔+1 直接跳：途中 mixed 全程為 0，3 秒內完成。root 及 `survey/` `npm test`／`npm run build`、`git diff --check` 通過。瀏覽器：`root`＋`survey-rotation`（scratch DB，port 8789），內置瀏覽器 800 × 600 實時看 B→C 及 C→A，console 無錯誤；證據以 capture 載入器（`launchBrowser`／`newCityPage`，headless Chrome 1600 × 900）在頁面就緒後送出訪客，結果後 2.5／6.5／10.5 秒各一張，sidecar 無 page error，存 `~/city2127-evidence/question-rotation/q01-city/`（`sheet.jpg` 為總覽；`npm run capture` 固定 settle 因頁面載入時間浮動約 5 秒而無法對準實時結果，故改用同一載入器的腳本，腳本副本存同目錄）。另以 `npm run capture`（`9c72c82a` 乾淨樹）用 DEV `?meters` 確定性地拍 A→C、C→A 結果後 6.5／10.5 秒：中段 +1 塔身從低層大廳頂篷穿出；A→C 落定時 `nw:focal-low` 鏡把 +1 塔頂裁出畫面。Owner 同意後修正（`0f80be71`）：low→high 直接跳改用 `nw:focal`（[cityChangeManager](../tests/cityChangeManager.test.ts) 新斷言）；root／`survey/` `npm test`／`npm run build`、`git diff --check` 通過；`npm run capture` 於 `0f80be71` 乾淨樹拍 A→C 6.5／10.5 秒及 C→A 10.5 秒，塔身完整入鏡，C→A 不變，page error 0。version4 外觀不變由物件同一性測試保證，未拍前後對照截圖。FPS、iPad、A／B 雙站未測。

抽題輪換城市端 Q02（2026-11-19，`feat/question-rotation`）：新 [lotRuntime](../tests/lotRuntime.test.ts) 測試核對 Q02 A／B／C 各只顯示一個模型、三個地塊都在 `LOTS`、version4 不被接手（不改可見度、不複製材質）、GLB 遲載入、實時 3 秒淡入淡出、reduced motion、回到 version4 還原，以及 `EnergyRuntime.setFarmOverride`。root 及 `survey/` `npm test`／`npm run build`、`git diff --check` 通過。瀏覽器：`root`＋`survey-rotation`，以 capture 載入器（headless Chrome 1600 × 900）及固定俯瞰鏡頭實時拍 A→B、B→C、C→A，結果後 4／6.6／10／14 秒，13 張 sidecar 無 page error；花、農園、棚田按選項出現及淡出，結果卡為暫定文案。證據在 `~/city2127-evidence/question-rotation/q02-lots/`。FPS、iPad、A／B 雙站未測。

抽題輪換完整流程 6.3（2026-11-19，`feat/question-rotation`，Q01／Q02／Q08 已接）：新 [rotationFullFlow.browser.mjs](../tests/rotationFullFlow.browser.mjs)（不入 `npm test`；`root`＋`survey-rotation` scratch DB），城市 canvas 新增 `data-lots`（`LotRuntime` 診斷）供檢查。headless Chrome，城市 1600 × 900、guest 1280 × 720，`hour=12`，真 guest 介面（ステーション A／B）走 11 位訪客（另一次 Undo），一次通過：Q01 B→C（NW 轉 high，結果卡及少人數比例句）；Q02 A→B 期間 guest 答完第一題後重新載入，抽中題及答案保留、回到「質問 2 / 4」；Admin Undo 後 city-view 與換前逐欄相等，花收起、棚田返回（約 1.7 秒內）；Q02 A→C 後於結果 6 秒重新載入城市，落定為農園；保底（全部保留）結果卡為「維持」句、城市不變；兩位換未接題（Q03、Q04）後 Q08 C→A，SW 空置；城市 context 斷網期間一位訪客換 Q05，恢復後城市追上；A／B 同時預約並同時送出，兩站都抽 Q06、Q07、Q09、Q01，A 換 Q01 C→A，B 同答而成保底（3.2 規則），各自看到自己的結果編號，城市兩份結果相隔 13.0 秒；reduced motion 下 Q02 C→A 由送出至城市落定 3.3 秒（含 guest 送出）；Admin 重設後新 run 回到題組起始選項（Q01 B、Q02 A、Q08 C），城市重新載入亦同。四個頁面 page error 0。證據 `~/city2127-evidence/question-rotation/full-flow/`（`sheet.jpg`、`log.json`）。另以正式函數模擬（`visible.ts`，400 run × 120 位）：現時接線下約 33% 訪客的結果會令城市可見地改變（均勻答案 33.2%，原設定偏好 32.6%），約 65% 換了未接題而只見「維持」句，保底 1.3%–2.2%。FPS、iPad、展覽機、夜景未測；`setOffline` 是否真的中斷已開 WebSocket 未另行核實（城市能追上狀態）。

抽題輪換 Q02 近鏡（2026-11-19）：`q02:hydro`／`q02:flower`／`q02:farm` 三鏡及 `HeadlineCamera.playShot`；旅程 `rotationSite` 令 Q02 大光點落在顯示模型的地塊（能源色）並留一盞燈籠。新測試：`voteJourney` Q02 三例（落點、掃描環、燈籠、重建相同；version4 緩衝區摘要不變）、`lotRuntime` 三鏡看向各自地塊、`headlineCamera` 鏡頭數 27。root 及 `survey/` `npm test`／`npm run build`、`git diff --check` 通過。capture 載入器（headless Chrome 1600 × 900）實時日景及夜景各拍 A→B、B→C、C→A，32 張 sidecar 無 page error，三個模型日夜完整入鏡。證據 `~/city2127-evidence/question-rotation/q02-closeup/`。FPS、iPad、A／B 雙站未測。

抽題輪換 Q08（2026-11-19，`feat/question-rotation`）：owner 決定只接已有的活動模組棚（C），A／B 未有模型時 SW 地塊空置。[commonsPlaza](../tests/commonsPlaza.test.ts) 新測試核對 `setVacant`：C→A 按模組棚 5 秒反向序列收起（變化時間前不動），落定後三態全收、無居民，Meter band 保留；中性 layout 重送 mixed 及 snapshot（重新載入到 A）仍空置；A→B 不動；A→C 按已驗收次序升起；`restoreLegacy` 清除。[lotRuntime](../tests/lotRuntime.test.ts) 核對 `q08Vacant`、Q08 三選項同一地塊 `sw`、version4 不接手、`q08Swap`／`q08Shot`（A↔B 留在 hero）、A／B 文案不說新建築、`sw:focal` 看向 SW、旅程大光點落 SW（publicSharing 槽）。root `npm test`／`npm run build`、`git diff --check` 通過；survey 未改。瀏覽器：`root`＋`survey-rotation`，capture 載入器（headless Chrome 1600 × 900）實時日景 C→A、A→C、C→B，夜景 B→C、C→A，結果後 3／6.5／8／11／12.5 秒及 16.5 秒 SW 固定鏡，32 張 sidecar 無 page error。第一次日景跑的首個 C→A 結果未實時播出（頁面似在載入後重新整理，sidecar 無 SW 診斷），重跑正常。證據 `~/city2127-evidence/question-rotation/q08-sw/`（`sheet-day.jpg`、`sheet-night.jpg`）。FPS、iPad、A／B 雙站未測。

抽題輪換 Q03（2026-11-19，`feat/question-rotation`）：owner 選 B／C 未有模型時「住宅淡出，留環道」及 B↔C 留 hero。[lotRuntime](../tests/lotRuntime.test.ts) 核對 `q03Housing`、Q03 三選項同一地塊 `drawer-housing`（覆蓋 R2 包絡及前場）、version4 不接手（GLB 載入後仍不改可見度、不複製材質）、實時 A→B 變化時間前不動、中段透明度 0.5、落定隱藏而環道保留、B→C 不動、C→A 返回、snapshot 即時、回到 version4 還原、共用石材不被淡出、`q03Swap`／`q03Shot`（B↔C 留 hero）、B／C 文案不說新建築、`q03:housing` 看向地塊；[rotationLayout](../tests/rotationLayout.test.ts) 三種結果卡及保底「維持」；[voteJourney](../tests/voteJourney.test.ts) Q03 換及保底落在地塊（sharing 色、一個掃描環、一盞燈籠、重建相同），version4 緩衝區摘要不變；`headlineCamera` 鏡頭數 28。root 及 `survey/` `npm test`／`npm run build`、`git diff --check` 通過。瀏覽器：`root`＋`survey-rotation`（scratch DB），capture 載入器（headless Chrome 1600 × 900）實時日景 `hour=12` 及夜景 `hour=21` 各拍 A→B、B→C、C→A，結果後 3／5.5／7／10／12.5 秒及 16.5 秒住宅固定鏡，38 張 sidecar 無 page error：A→B 及 C→A 飛 `q03:housing`，住宅 3 秒淡出／淡入，B→C 留 hero；夜景來回後 A 與起始畫面相同。之後以新 scratch DB 重跑 [rotationFullFlow.browser.mjs](../tests/rotationFullFlow.browser.mjs)（`checkCity` 加 `housing`，`WIRED` 加 Q03）一次通過，途中 Q03 A→B 實時換，四頁 page error 0。證據 `~/city2127-evidence/question-rotation/q03-drawer/`（`sheet-day.jpg`、`sheet-night.jpg`、`full-flow/`）。FPS、iPad、A／B 雙站未測。

抽題輪換 Q06（2026-11-19，`feat/question-rotation`）：owner 選撤走住宅 U、蛋艙塔放其舊址 (−258, −75)（`SCAN_LOT=58,46` 只報住宅 U 本身及西南艙尖旁一條步行路；hero 約 10,000 px），A／C 未有模型時「塔淡出留草地」、A↔C 留 hero，version4 中塔為固定背景。放置一輪（`npm run capture` 3200 × 1800，近鏡日／夜、hero、俯視）page error 0，owner 接受位置及東北近鏡。[lotRuntime](../tests/lotRuntime.test.ts) 核對 `q06Tower`、Q06 三選項同一地塊 `pod-tower`（覆蓋 R4 包絡、在住宅 U 舊址）、B 的 `modelId`、version4 不接手（不改可見度、不複製材質）、實時 B→A 中段透明度 0.5、落定隱藏、A→C 不動、C→B 返回、snapshot 即時、回 version4 還原、`q06Swap`／`q06Shot`／文案、鏡頭及旅程落在地塊；[rotationLayout](../tests/rotationLayout.test.ts) Q06 三種結果卡及保底「維持」；[voteJourney](../tests/voteJourney.test.ts) Q06 換兩向及保底落地塊、一個掃描環、一盞環境色燈籠、重建相同；`headlineCamera` 鏡頭數 29；`SCAN_LOT` 視住宅 U 已撤、塔包絡已佔。root 及 `survey/` `npm test`、`npm run build`、`git diff --check` 通過。瀏覽器 `root`＋`survey-rotation`（scratch DB）：日景 B→A、A→C、C→B，夜景 B→A、A→B，26 張 sidecar page error 0；中段淡出時暖色樓板發光較明顯（共用 `fadeFinishes`，與 Q03 玻璃半透明同理）。之後 fresh `survey-rotation` 重跑 `node tests/rotationFullFlow.browser.mjs`（`WIRED` 加 Q06，`checkCity` 核對 `lots.tower`）通過，四頁 page error 0。證據 `~/city2127-evidence/question-rotation/q06-pod/`（`lots/` 選址、`r1/` 放置、`sheet-day.jpg`、`sheet-night.jpg`）。FPS、iPad、A／B 雙站實機未測。

Q06-B 道路與入口（2026-11-19，`feat/question-rotation`）：道路 ③ 外彎接陶板支路，步道連接北面兩個門罩及東面入口。導光沿用街道日夜調光。[odaiba.test.ts](../tests/odaiba.test.ts) 用射線核對車道及步道接駁兩端的鋪面高度差各低於 2.5 cm、三個入口都有鋪面、樓身位置保留草地。Chrome headless 1600 × 900 檢查固定日景 12:00、夜景 21:00、俯視及入口近鏡。兩個暫存輪換 run 各走 B→A→B→C，核對 A／C 塔收起而道路及入口平台保留，B 恢復塔及入口銜接。18 張截圖皆無頁面錯誤。根目錄 `npm test`、`npm run build`、`git diff --check` 通過。證據在 `~/city2127-evidence/question-rotation/q06-access/`。未測展覽機效能或 iPad。

Q08-C 道路與入口（2026-11-19，`feat/question-rotation`）：[odaiba.test.ts](../tests/odaiba.test.ts) 以射線核對道路 ④ 過街位與支路高度差低於 2.5 cm，兩條地軌接到平台，中央步道接大堂基座。共享庭園與新鋪面有淨空，棚身原址保留草地。Chrome headless 1600 × 900 日（12:00）、夜（21:00）定點俯視及大堂近鏡，另用控制快照以同一鏡位比較 A／B 空置及 C 顯示的六張日夜落定圖。暫存輪換問卷實時驗證日景 C→B、夜景 B→C→A，畫面與地塊診斷相符，頁面錯誤為 0。根目錄 `npm test`、`npm run build`、`git diff --check` 通過。證據在 `~/city2127-evidence/question-rotation/q08-access/`。未測展覽機效能或 iPad。

抽題輪換保底三層（2026-11-20，`feat/question-rotation`，計劃 3.4）：[rotation](../survey/tests/rotation.test.ts)、[rotationLayout](../tests/rotationLayout.test.ts)、[voteJourney](../tests/voteJourney.test.ts)、[rotationPipeline](../tests/rotationPipeline.test.ts) 核對保底選有模型的題、探訪條件、可見換不探訪、卡文、鏡頭、旅程落點及 `visit` 驗證。root 及 `survey/` `npm test`／`npm run build`、`git diff --check` 通過。[rotationFullFlow.browser.mjs](../tests/rotationFullFlow.browser.mjs) 一次通過，保底探訪 Q03 住宅近鏡，page error 0；證據 `~/city2127-evidence/question-rotation/fallback-tiers/full-flow/`。模擬（真題組、原設定）：可見 45.2%、探訪 24.6%、只記錄 30.2%。FPS、iPad、夜景未測。

輪換結果字幕守門（2026-11-28，`claude/project-thread-63j8fu`）：新 [rotationCaptions](../tests/rotationCaptions.test.ts) 讀取 `questions.rotation.v1.json`，對 `ROTATION_VISITS` 中每個有模型的選項核對：探訪結果卡有該選項專屬的偏好文案（非選項原文回聲或通用句）；同題每一個 from→to 互換的效果文案皆非通用句（`FACILITY_TO_COME`、「回答を記録しました。」），涉及模型出入者為 configuration 卡且效果只一句；`featuredAnswer` 於互換、探訪及構想地三種結果皆回傳選項原文（去句末「。」）。本地暫時加入無文案的 `ROTATION_VISITS` 項目及刪去 Q05-C 文案行，測試均失敗，還原後通過。root `npm test`、`git diff --check` 通過；未改畫面，無瀏覽器檢查。

抽題輪換投票旅程方案 A（2026-11-18，`feat/question-rotation`）：[voteJourney](../tests/voteJourney.test.ts) 以 headless three.js（canvas stub）實際跑旅程：version4 `play`／`setLanterns` 四組旅程八個時刻的全部緩衝區摘要等於改動前 `93720bb5` 錄得的值；Q01 換模型為一個 automation 色大光點到 NW 加三個中性淡出光點（到頂點時暗至零，不落地），一個掃描環及一盞 NW 燈籠；Q01 保底落地，中性 0.7 倍燈籠；無地塊題四個淡出光點，無掃描環及燈籠；`setRotationLanterns` 重建與實時落地相同，只在 NW。root 及 `survey/` `npm test`／`npm run build`、`git diff --check` 通過。瀏覽器：`root`＋`survey-rotation`，capture 載入器（headless Chrome 1600 × 900）頁面就緒後送出訪客，Q01 B→C 結果後 0.5–3.5 秒每 0.5 秒一張，另 Q02 換（無地塊）五張，12 張 page error 0；原尺寸可見藍色大光點及暖白淡出光點，3 秒 NW 掃描環可見，Q02 換無藍色光點。證據 `~/city2127-evidence/question-rotation/journey/`。FPS、iPad、A／B 雙站未測。
SW focal south shore access (2026-11-17; superseded 2026-11-20 by the Q08-C event shelf frontage when `claude/project-thread-je3092` merged main, owner choice A: `southShoreSpur`, `SOUTH_SHORE` and these checks were removed): `tests/odaiba.test.ts` probes the surveyed terrain beneath the new spur every metre across its centre and both sides, checks the flush boulevard join and verifies that the two walks reach the sharing courts. Headless Chrome desktop day and night captures cover the three settled bands. See the [old ground-rail shelf, now Q09-C](../artifacts/change-review/index.html#Q09-C), [plan](../artifacts/sw-focal-connections/plan.jpg) and [handoff](handoffs/archive/sw-focal-connections.md).


**Q06-A 避難所步道 R3（2026-12-02）。** 真實地形回歸確認三個候停鋪面與 6 m 主步道齊平，並以街具頂點核對步道及環軌的淨空。1600 × 900 Chrome 日夜拍攝。使用暫存問卷及 WebSocket 確認 A→B、B→A 的街景可見性、重載、Undo 和 City Reset，頁面錯誤 0。展覽機及實機 iPad 待測。[量度及日夜圖](handoffs/archive/q06-shore-access.md#r3-a-避難所步道街景)

**Q06-A 避難所街景 R4（2026-12-02）。** 城市 `npm test`、`npm run build`、差異檢查及問卷 `npm run test:rotation` 通過。真地形核對連續鋪面、兩端接駁、三處展寬、6 m 通道及環軌淨空。Chrome Headless 3200 × 1800 日夜共六張，頁面錯誤 0。另以 1600 × 900 跑兩個真問卷暫存 run，確認 A→B、B→A 互斥出入、字幕、重載、Undo 及 City Reset。另實測已落定 A 的地燈與街具隨管理頁日夜模式調光。頁面錯誤 0。R4 待屋主目視驗收。 [實測及圖片](handoffs/archive/q06-shore-access.md#r4-驗證)

### Q04 住まい、Q06 嵐、Q08 ゴミ的新地塊（2026-12-01）

城市及 survey 全套測試、build 和差異檢查通過。實地形採樣核對西岸陸地、西南沖及南側腹地；西南沖步道及島緣避開全周期船隊。Headless Chrome 1600 × 900、DPR 1，九款日夜近鏡各一。真實問卷 WebSocket 的 A→C 結果在 3.5 秒顯示選項原文及浮標、10.5 秒顯示落定模型及效果句。雙站 Q08 A→B 與 Q04 C→A 相隔 13.018 秒，重設恢復三題 A。目視驗收及展覽機實測待做。[落位及證據](handoffs/archive/rotation-new-lots.md)

**Q04 固定接駁候選（2026-12-01）。** 城市 `npm test`、`npm run build`、`git diff --check` 通過。`odaiba.test.ts` 沿支路與平台採樣真地形，核對海濱步道接縫、三款 GLB 前場接縫及既有路線淨空。`lotRuntime.test.ts` 核對兩款前場同時淡變，共用接駁持續可見。Headless Chrome 1600 × 900、DPR 1 核對 A／B／C 日夜近鏡、日夜路網俯視、真問卷 HTTP／WebSocket 的 A→B 及 DEV 的 B→C、C→A，零頁面錯誤。候選待 owner 驗收，展覽機及實機 iPad 待測。[Q04 交接](handoffs/archive/rotation-new-lots.md#q04-固定接駁候選2026-12-01) · [Q04 變化總覽](../artifacts/change-review/index.html#Q04)

**Q04 西岸住宅前庭外圍 R1（2026-12-02）。** 城市 `npm test`、`npm run build`、`git diff --check` 通過。`odaiba.test.ts` 在真地形核對新增鋪面與原支路及東平台平接，並核對植床避開原住宅包絡與既有設施。疊上 Q06 R2 的暫存版本覆核 Q06-A 步道與原平台接縫小於 2 cm。Headless Chrome 1600 × 900、DPR 1 核對三組日景同鏡前後照、B／C 近鏡及夜景，共九張，頁面錯誤 0。DEV 播放 A→B→C→A，逐格核對共用景觀維持顯示、各款前場隨模型淡變，結果卡與浮標字句正確。屋主同日同意整合，合併提交 `c915d8d1` 重跑三段 Chrome 換場並補拍三款夜景，頁面錯誤 0。[交接及重現資料](handoffs/archive/q04-west-homes-forecourt.md) · [日夜變化總覽](../artifacts/change-review/index.html#Q04)

**Q05 變化總覽實時截圖（2026-12-01，`docs/q05-live-frames`）。** 變化總覽的 Q05 三格原顯示「未有實時截圖」：Q05 三款於 2026-11-26 至 28 逐款接入時，各輪只拍近鏡及目標比較，`scripts/changeSheet.ts` 的 `LIVE` 表亦沒有 Q05。城市接線本身無誤：DEV `?rotation&hour=12` 實時播 A→B→C→A，`data-lots` 每次只顯示一款（`reverseAc`／`breathingLeaf`／`snowCloud`），結果卡為選項原文及效果句，page error 0。補拍以 capture 載入器（headless Chrome 1600 × 900、DPR 1）開 `?rotation&nopanel&hour=12|21&jump=Q05:<前一款>`，就緒後 8 秒呼叫 `cityRotation('Q05', <款>)`，換入後 10 秒截圖，日夜各 C→A、A→B、B→C 共六張，sidecar page error 0，腳本副本與 `sheet.jpg` 存於 `~/city2127-evidence/question-rotation/q05-live/`。夜景地面亮度約為日景的 63%，與 Q02 相若（64%）；Q05 畫面較亮源於公園淺色鋪面，並非夜間調光失效。`LIVE` 加入 Q05 後重生成變化總覽，六張 960 px JPEG 於瀏覽器載入正常。以上截圖來自 DEV 本地輪換，非真問卷 WebSocket。

**變化總覽實時截圖重拍（2026-12-01，`docs/rotation-live-frames`）。** 逐題檢查變化總覽：Q02、Q03、Q07 的實時截圖拍於 2026-11-19，結果卡仍為舊通用句，未符合 2026-11-28 的 `featuredAnswer` 字幕格式；Q07-A、Q07-C 及 Q09-A 當時未有模型，畫面只見空地；Q09 三格為靜態快照。以 Q05 同一方法（DEV `?rotation&nopanel`，就緒後 8 秒播放，換入後 10 秒截圖，headless Chrome 1600 × 900、DPR 1，日 12:00、夜 21:00）重拍 Q02、Q03、Q07、Q09 共 24 張，`data-lots` 與選項相符，page error 0；證據及腳本副本在 `~/city2127-evidence/question-rotation/<題>-live/`。`changeSheet.ts` 改為五題共用同一 `LIVE` 路徑規則，Q09 改用實時結果；Q04、Q06、Q08 保留今日的落定近鏡。發現：Q07-B 近鏡 `q07:tower`（鏡位 (−208, 50, −158)，定於 Q05-A 落成之前）位於 NE PARK 旁，Q05 顯示 A（起始版本）時，冷房塔頂冠佔去畫面左側約三分之一；Q05 為 B 時只見葉尖，C 不受影響（`~/city2127-evidence/rotation-live-frames/q07-occlusion/sheet.jpg`）。鏡位未改，待 owner 決定。Q02-C 的結果卡為核融合文案而畫面仍為受電テラス農園，屬 owner 已知的暫不處理項目。以上截圖來自 DEV 本地輪換，非真問卷 WebSocket。

**Q07-B 近鏡改鏡位（2026-12-01，`fix/q07-tower-shot`）。** `q07:tower` 由 (−208, 50, −158) 改為東南 (−186, 44, −18)，目標 (−250, 20, −76)，避開 Q05-A 冷房塔頂冠。DEV `?rotation&jump=Q05:A,Q07:B` 於頁面內覆寫鏡位比較候選：r1 舊鏡位、東南、東、東北東，東及東北東的塔貼近結果卡；r2 三個東南微調，選塔最大且不碰結果卡的 se3（`~/city2127-evidence/rotation-live-frames/q07-shot/`）。`lotRuntime.test.ts` 新增三個 Q07 近鏡視線與 NE PARK 中心的水平距離須大於 40 m，舊鏡位不通過、新鏡位通過。以實時流程重拍 Q07 三款日夜換入後 10 秒，Q07-B 無遮擋，page error 0，變化總覽已更新。城市 `npm test`、`npm run build`、`git diff --check` 通過。Owner 視覺驗收、展覽機及 iPad 未測。

**Q07 東側辦公街區 R1（2026-12-01 至 02）。** Root `npm test`、`npm run build`、`git diff --check` 通過。 [場景回歸](../tests/odaiba.test.ts)驗證三款實際 GLB 放置包絡、地形、路線、巨構足跡、步道坡度及入口高差。[近鏡回歸](../tests/headlineCamera.test.ts)驗證三款新飛行弧線的浮標畫面位置。Chrome 3200 × 1800 比較三款日夜；真暫存問卷在 Chrome 1600 × 900 驗證 B→C 的 3.5 秒原文、10.5 秒效果句、重載及 Undo；兩組均無頁面錯誤。新址、前庭和入口於 2026-12-02 獲 owner 驗收，展覽機及 iPad 待測。[交接及圖片](handoffs/archive/q07-east-office-siting.md)

**Q06 分岸接駁 R1（2026-12-02）。** Root `npm test`、`npm run build`、`git diff --check` 通過。 [場景回歸](../tests/odaiba.test.ts)核對 Q04 平台接縫、A 路線、B 兩級升降及浮台門檻、護岸、模型包絡和全船隊淨空。開發 Mac 的 Chrome headless 1920 × 1080、DPR 1，九張原況與候選日夜審閱圖，頁面錯誤 0。另以 1280 × 720 驗證正常 DEV 輪換 C 同原接岸橋。首輪候選待屋主驗收。 [交接及圖片](handoffs/archive/q06-shore-access.md)

**Q06 現有模型分岸輪換 R2（2026-12-02）。** Root 及 survey 的 `npm test`、`npm run build` 和差異檢查通過。以暫存問卷伺服器同 Chrome headless 1600 × 900、DPR 1 驗證 B→C、C→B，各有空場一拍，沒有兩款同時出現。結果卡和浮標讀到選項原文，重載、Undo 及排隊 City Reset 恢復對應款式。頁面錯誤 0。A 由 Q04 東平台向西繞固定庭院，近鏡及日夜圖已更新。 [實測及結果畫面](handoffs/archive/q06-shore-access.md#r2-現有模型接入輪換)
