# rotation-wire-glbs — 已完成 GLB 逐項接入城市

> **2026-12-04 更新。** 下文「Q02-C 暫不改」是 12-01 接線輪的歷史決定。核融合必須接入展覽，農園在驗證後退出 Q02-C。現行模型配置及接入待辦見[展覽換版](../../QUESTION_ROTATION_PLAN.md#exhibition-model-replacements)。

- Owner: cc100053
- Status: IN_PROGRESS（第 1 單元 Q06-A／Q06-C、第 2 單元 Q08-A 已接入，均待 owner 視覺判斷）
- Branch: `feat/rotation-wire-glbs`（第 1 單元）；第 2 單元在 `claude/rotation-wire-q08a-7b214e`（由第 1 單元分支切出）
- Base commit: `3cfa4731`（origin/main，2026-12-01）
- Last verified commit: 見下方「Actual validation results」
- Remote availability: `origin/feat/rotation-wire-glbs`

> 2026-12-01 題組遷移（[question-set-migration](question-set-migration.md)）之後，本文的程式 Q06 即新 Q07、程式 Q08 即新 Q09；近鏡改名為 `q07:floors`／`q07:tower`／`q07:strata`、`q09:hall`，`setQ06`／`setQ08` 等亦隨之改名。下文保留記錄當時的名稱。

## Session Git state

- Session starting branch and HEAD: `main` `1017da46`，工作樹乾淨
- Last fetched origin/main commit: `3cfa4731`（2026-12-01 fetch 成功；main 落後 3 個 commit，已 fast-forward）
- Local changes present at session start: NONE
- Upstream integration status: NOT INTEGRATED
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

把 `asset/models/` 中已完成、但未放入城市的輪換模型逐項接入展覽：每項模型在其地塊隨投票淡入淡出，結果卡按 `featuredAnswer` 模式寫好（`tests/rotationCaptions.test.ts` 通過），有近鏡，並由 owner 視覺判斷。

## 清單（2026-12-01，以 owner 最新設問 PDF 編號）

設問來源：`~/Downloads/2127_設問まとめ_9問 1.pdf`（2026-12-01，不在 Git）。asset 資料夾沿用舊 12 題編號；程式內問題集 `questions.rotation.v1.json` 仍是舊題號及舊題目文字。

| PDF 新題 | 已完成 GLB（資料夾） | 程式內對應 | 地塊 | 狀態 |
|---|---|---|---|---|
| Q07-A 細い棒と糸 | `q06a-tensegrity-floors-2127` | Q06-A | `pod-tower` | **本單元接入** |
| Q07-C 階を積み重ねた建物 | `q06c-strata-tower-2127` | Q06-C | `pod-tower` | **本單元接入** |
| Q09-A 暦の日に壁が倒れる会堂 | `q08a-calendar-hall-2127` | Q08-A | `sw`（SW COMMONS，`commonsPlaza.setVacant`） | **第 2 單元接入** |
| Q02-C 核融合 | `q02c-fusion-pulse-2127` | Q02-C（現為受電テラス農園） | `q02-farm-south`（需擴大） | owner 2026-12-01：暫時唔郁 |
| Q04 A/B/C 住まいの単位 | `q04a-suspended-pod-tower`、`q04b-sky-village`、`q04c-shared-floor-residence`（約 91 萬三角形，需先量 FPS） | 程式 Q04 仍是舊「プライバシー」題 | 無 | 待問題集遷移及新地塊 |
| Q06 A/B/C 嵐 | `q11a-rotating-shell-shelter`、`q11b-floating-civic`、`q11c-vortex-power-station`（owner 2026-12-01 選此版，不用 `q11c-storm-vortex` R1） | 程式無此題 | 無 | 待問題集遷移及新地塊 |
| Q08 A/B/C ゴミ | `q10a-solar-furnace`（有／無 crown 兩版，未定）、`q10b-material-bank`、`q10c-spiral-soil-hill` | 程式無此題 | 無 | 待問題集遷移及新地塊 |

不接（舊題已刪）：`q09a-wing-wellness`、`q09b-petal-canteen`、`q09c-skywalk-market`（舊「自由な午後」題）、`q08c-housing-tower-2127`。

## In-scope files and dependencies

- 本單元：`src/lotRuntime.ts`、`src/rotationLayout.ts`、`src/main.ts`、`src/headlineCamera.ts`、`src/devRotationPanel.ts`、`survey/src/survey/questions.rotation.v1.json`、相關測試、文件同步。
- 不包括：問題集遷移至 PDF 新題（owner 2026-12-01：另開任務，iPad 用 P 版文字）、各模型的動態 TODO（升降機、無人機吊運，見 `q06a-tensegrity-floors.md`、`q06c-strata-tower.md`）。

## Completed work

第 1 單元（Q06-A／Q06-C，pod-tower 地塊）：

- 問題集 Q06-A `modelId` = `q06a-tensegrity-floors-2127`，Q06-C = `q06c-strata-tower-2127`；Q06 三態齊全。
- `main.ts` 以 `POD_TOWER` 原點及 yaw 0 載入兩個 GLB（不透明網格合批），命名後交 `LotRuntime`。
- `LotRuntime.setQ06`：按 `q06Model(option)` 顯示 floors／tower／strata 其中之一，3 秒互相淡入淡出；version4 照舊只顯示蛋艙塔。
- `rotationLayout.ts`：`Q06_RESULTS` A／C 地點改為「西岸の糸で浮かぶ床のビル」「西岸の階を重ねたビル」；`q06Swap` 改回傳 `changes`（每次切換都有可見變化）；`q06Result` 每個到達模型一句效果；`Q06_SHOTS`；`ROTATION_VISITS.Q06` 三態；`conceptVisit` 不再對 Q06 飛概念地塊。
- 新近鏡 `q06:floors` (−180, 48, −20)→(−258, 20, −75) 及 `q06:strata` (−160, 70, 0)→(−258, 38, −75)：由東南望向海灣，因原 `q06:tower` 的角度會穿過 NE PARK 的 Q05-A 塔。
- 偏好句（preference）暫沿用舊家具題意思，待問題集遷移時一併改。

第 2 單元（Q08-A 暦の会堂，SW 地塊，2026-12-01）：

- 問題集 Q08-A `modelId` = `q08a-calendar-hall-2127`；Q08 為 A 會堂／B 空置／C 活動模組棚。survey `rotation.test.ts` 的空置↔空置例子改用 Q03 B↔C。
- `main.ts` 以 `changeSites.sw` (−100, 297) 為原點、`yaw` π 隱藏載入會堂（不透明網格合批，移除 `q08a_chain_link` 鏈節模板）。朝向：最近的海在西面約 400 m，地塊長邊東西向，會堂無法轉向西；海側客席（模型 −z）放在南面遠側，使由北面支路望入的鏡頭與設計主鏡相同（越過前方客席望向舞台及海側客席）。
- `SCAN_LOT=48,40,-100,297`：只報 `site:sw` 及其自身前庭步道（`event-shelf-forecourt`，北緣 z 275；會堂由 z 277.7 開始），無其他衝突。
- `rotationLayout.ts`：`q08Model`（A hall／B vacant／C shelf）；`Q08_RESULTS.A` 地點「南岸の暦の会堂」；`q08Swap` 加 `changes`（概念地塊判斷）及 `seconds`（結果文字延遲）；`q08Result` 會堂到達／離開各一句；`q08Shot` 會堂出入飛 `q08:hall`，模組棚出入（不涉會堂）仍飛 `sw:focal`；`ROTATION_VISITS.Q08.A`。
- 錯開（`Q08_STAGGER`）：C→A 會堂於模組棚序列開始後 2 秒才淡入（總長仍 5 秒）；A→C 模組棚 5 秒序列延後 1 秒（總長 6 秒，效果句於約 11.1 秒出現）。C→A 中段（約 8.5 秒）仍見半透明會堂在模組棚框架內，為閱讀時間所作的取捨，待 owner 判斷。
- 新近鏡 `q08:hall` (−72, 58, 222)→(−100, 12, 297)：由北面約 32° 俯視，視線無阻擋。
- 順手修正第 1 單元：Q06-A／C GLB 原本以可見狀態載入，在獨立預覽及 version4 畫面會與蛋艙塔重疊；現與會堂一樣隱藏載入，由 `LotRuntime` 顯示。

第 2 單元第 2 輪（Q08-A 牆身開合及觀眾，2026-12-01）：

- 新模組 `src/calendarHall.ts`（`prepareCalendarHall`、`calendarHallBakes`、`wallOpening`、`chainEnds`、`hallSeats`）：會堂實時到達時以關閉狀態淡入；海側牆在淡入開始後 1–5 秒、前方牆在 1.8–5.8 秒放下至 25°（C→A 前方牆約 12.9 秒落定，早於 13 秒 fly-out）。鏈條逐幀由捲筒下緣重排至牆耳（一個 InstancedMesh，節距 0.48 m，交替 90°，不拉長）；彩帶隨鏈條轉向及伸縮；捲筒按放出長度轉動；配重由 18.5 m 降至 4.5 m；旗幟輕擺。
- 觀眾：`pedestrians()` 坐姿，海側約 390、前方約 210（按 hash 固定），避開通道及軸承缺口；每側牆落定後 0.3 秒起逐排出現；約四分一人輪流舉手。舞台有樂隊 5 人、舞者 8 人（牆落定後出現），兩側通道各有人上落。觀眾組在場景內（不在模型下），只在會堂完全顯示時出現，不參與淡入淡出。
- `LotRuntime.hallState()` 提供淡入程度及開啟時間（快照為 −Infinity，即直接打開）；`main.ts` 每幀交給 `calendarHallMotion`。減少動態：直接顯示打開及坐滿，無擺動。
- 測試：新 `tests/calendarHall.test.ts`（時鐘、開啟鏈條端點與 GLB 吻合、合批分割、關閉→打開鏈節數增加、配重、觀眾只在完全顯示時出現），`lotRuntime` 加 `hallState` 斷言。
- 截圖：`~/city2127-evidence/rotation-wire-glbs/q08a-r2/`（`open-BA-*`、`open-BA-sheet.jpg`、`open-CA-*`、`q08a-focal-day/night`、`q08a-stands-close`）。近鏡 headless FPS 40.4（第 1 輪無觀眾時 60），近距客席 38。
- 未做：塔樓樓梯上的行人；夜間筒燈發光。

## Actual validation results

- Verification status: PARTIAL
- Date and checked commit/worktree: 2026-12-01，`feat/rotation-wire-glbs` 工作樹（未 commit 時檢查）
- Commands/manual checks and results:
  - 單項：`tests/lotRuntime`、`rotationLayout`、`rotationCaptions`、`headlineCamera`、`devRotation`、`voteJourney` 全部通過
  - survey：`npm test` exit 0，`npm run build` exit 0
  - root `npm test` exit 0（全套，約 10 分鐘）、`npm run build` exit 0、`git diff --check` 無輸出
  - 地塊：兩模型平面均在 56 × 38 m 內（建模時已按此地塊設計）；高度 40.8 m／65.8 m（C 頂部無人機約 89 m），最近 shore lane（80 m）水平距離 > 100 m，無衝突
  - 瀏覽器（headless Chrome，Vite DEV，`?rotation` 本地輪換）：B→A、A→C 實時結果，3.5 s 浮標及卡片標題為顧客原句，10.5 s 顯示效果句，模型切換正確；0 page errors
- Evidence/environment: `~/city2127-evidence/rotation-wire-glbs/r1/`（`q06a-focal-day/night`、`q06c-focal-day/night`、`overview-q06c`、`caption-q06-BA-3_5s/10_5s`、`caption-q06-AC-3_5s/10_5s`），3200 × 1800 及 1600 × 900
- FPS（capture 側記，headless，非展覽機）：近鏡 38–44，全景 30.6
- Integrated commit and checks: 2026-12-01 經 [question-set-migration](question-set-migration.md) 一併 merge 入 main `d5cc9942`（owner 指示）
- Changes since verification: NONE

### 第 2 單元（Q08-A）

- Verification status: PARTIAL（未經 owner 視覺判斷）
- 單項：`tests/lotRuntime`、`rotationLayout`、`rotationCaptions`、`headlineCamera`、`devRotation`、`voteJourney`、`commonsPlaza` 通過；survey `npm test`、`npm run build` exit 0；root `npm run build` exit 0；root `npm test` 全套 exit 0；`git diff --check` 無輸出
- 瀏覽器（headless Chrome，Vite DEV，`?rotation&nopanel` 本地輪換，`window.cityRotation('Q08', …)`，無 `reviewTime`）：C→A、A→B、B→A、A→C 實時結果；3.5 秒卡片標題及浮標為顧客原句，10.5 秒顯示效果句；0 page errors。獨立預覽 `?shot=sw:focal` 只見模組棚、`?shot=q06:tower` 只見蛋艙塔
- Evidence：`~/city2127-evidence/rotation-wire-glbs/q08a/`（`q08a-focal-day/night`、`overview-q08a`、`caption-q08-CA/AB/BA/AC-*`、`standalone-sw/q06`、`probe-*`）
- FPS（capture 側記，headless，非展覽機）：近鏡 60，全景 29.4

## Known issues and blockers

- 第 2 單元：會堂夜間無發光（GLB 筒燈非發光材質）；牆身開合、鏈條 InstancedMesh、捲筒及配重動作、約 600 名觀眾未做（見 `q08a-calendar-hall.md` TODO）；西塔旁有一支街燈貼近塔頂橫樑（未改）；真實投票管線（`dev:auto`）截圖 NOT RUN，以 DEV `?rotation` 代替。

- 未經 owner 視覺判斷。
- C 夜景窗戶不亮（GLB 未有夜間發光材質）。
- 原 `q06:tower` 近鏡在 Q05 顯示 A 時被逆向冷房塔遮擋（既有問題，未改）；A→C 飛入途中亦短暫穿過該塔。
- 真實投票管線（survey `dev:auto`）截圖 NOT RUN；以 DEV `?rotation` 本地輪換代替（同一 `startSurveyAtmosphere` 路徑）。
- 兩模型的動態（升降機、無人機吊運新樓層）未接。

## Important decisions

- owner 2026-12-01：先在現有題號下接已有地塊的模型；問題集遷移為獨立任務；iPad 文字用 P 版；Q02-C 暫不改；新 Q06-C 用 `q11c-vortex-power-station`。

## Next expected step

Q04 住まい、Q06 嵐與 Q08 ゴミ的新地塊及九款模型已接入審閱分支，見[本輪交接](rotation-new-lots.md)。
以下保留前兩輪當時的下一步。

2026-12-01 當時先審閱第 1、2 單元，當時暫留 Q02-C 農園。接續展覽工作按 [2026-12-04 換版交接](exhibition-model-status.md) 執行。

舊記錄：
owner 判斷第 1 單元截圖。接受後 merge，並開下一單元：Q08-A 暦の会堂（`q08a-calendar-hall-2127`）接 SW 地塊——`commonsPlaza.setVacant` 目前對 A／B 留空，需改為 A 顯示會堂、B 留空；近鏡、結果卡、`ROTATION_VISITS.Q08.A`；牆壁開合及觀眾為後續輪次（見 `q08a-calendar-hall.md` TODO）。
