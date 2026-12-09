# q03b-q09b-placement — Q03-B、Q09-B 及新版 Q09-C 接入城市

隊友交來的三款模型接入輪換城市：Q03-B 縁側の車の集合住宅、Q09-B 組み替わる大広間、Q09-C 飛行船で届く部屋を差し込む棚（取代舊活動模組棚）。

- Owner: cc100053
- Status: DONE（已合併 main，待 owner 目視驗收）
- Branch: `claude/project-thread-os76zy`
- Base commit: `3da0865c`（origin/main，2026-12-04）
- Last verified commit: 見「Actual validation results」
- Remote availability: `origin/claude/project-thread-os76zy`

## Session Git state

- Session starting branch and HEAD: 新 worktree `../city2127-q03b-q09b`，由 origin/main `3da0865c` 開出；主 checkout 留在 `codex/q01-shore-interchange`，未動
- Last fetched origin/main commit: 2026-12-04 fetch 成功
- Local changes present at session start: NONE（worktree 乾淨）
- Upstream integration status: 見 Actual validation results
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

owner 2026-12-04：Q03-B 用隊友新做的縁側模型（舊回轉車庫分支 `claude/project-thread-tr8l36` 不用、不動）；Q09-C 改用新版飛行船棚取代舊棚；審查過關即合併 main 並清理 worktree。每款模型要有機關動畫、按 `artifacts/surroundings-calibration/principles.md`（以功能及地方為先）做周邊，結果文案符合 `featuredAnswer` 模式。

## In-scope files and dependencies

- `src/engawaHousing.ts`（新）：Q03-B 兩架蛋車 60 秒出入循環及周邊。
- `src/swEventHalls.ts`（新）：Q09-B 地板／牆身循環、Q09-C 飛行船吊房循環，按各自建築腳本的 `state_at` 移植。
- `src/swEventSurroundings.ts`（已於 2026-12-08 由 `src/q09bCourt.ts`、`src/q09cCourt.ts` 取代）：Q09-B、Q09-C 周邊，附 SW 地塊地面高度表。
- `src/main.ts`、`src/lotRuntime.ts`、`src/rotationLayout.ts`、`src/headlineCamera.ts`、`src/devRotationPanel.ts`。
- `survey/src/survey/questions.rotation.v1.json`：Q03-B、Q09-B、Q09-C 的 `modelId`；Q09-C 選項改為「飛行船で運んでもらって」。
- 測試：`tests/lotRuntime.test.ts`、`tests/rotationLayout.test.ts`、`tests/headlineCamera.test.ts`、`survey/tests/rotation.test.ts`。
- 只讀：三款模型的 `build_*.py`、`asset/models/LIBRARY.md` 條目、`streetKit.ts` `drawerHousingAccess`。

## Completed work

- Q03-B：GLB 與車抽屜住宅同原點、`yaw` π；五個插座中兩架車輪流離開及回來（車頂 0–1 秒閉合、踏板收起、經環道前直路及西角支路上大道；回程倒車入座、踏板放下、車頂打開成榻榻米房間），兩架車不會在支路相遇。周邊：路邊石帶、暖色行人道、長椅、細燈柱、斑馬線及盲道、東側菜園、西側單車架、包裹櫃及充電柱、後方步道及行道樹、約 23 名居民。近鏡 `q03:engawa`（壓低至看得見簷下車輛）。
- Q09-B：`yaw` 0，北門對大堂步道；地板逐排升成階梯、欄杆升起、兩道房間牆滑到今日尺寸，停 21 秒後收回平地（64 秒循環）。周邊：北門排隊前庭（欄柱、售票亭、長椅）、西側單車、東側佈景搬入口（卸貨台、手推車、貨箱）、南面咖啡平台及攤檔。近鏡 `q09:reconfig`。
- Q09-C：`yaw` 0；飛行船約 54 m（頂 61 m）浮動、四個風扇轉動；吊房降到前排、叉臂伸出、房間滑入鎖定、吊鈎收回，之後同一房間抽出吊回（72 秒循環）。周邊：拱廊外圍步道、北面前庭、南面攤檔、桌椅及望向吊房的長椅、西側單車及包裹櫃、東側補貨手推車。近鏡 `q09:shelf`（整艘飛行船入鏡）。
- 換款：任一 Q09 選項都令舊活動模組棚收起；離開的模型 3 秒淡出，到達的模型 1.5 秒後開始淡入（`Q09_STAGGER` 共 4.5 秒），機關由到達時刻起播。
- 空中航線：飛行船包圍盒與 `airLoop`、`shoreLane`、`sphereApproach`、`skyCorridors` 最近距離分別約 105 m（垂直在上）、460 m、280 m、3.4 km，無衝突，不需轉向。
- 凪：其居民情景只完成角色模型（步驟 5），尚未有佈景或 DEV 演示，程式碼不受影響；但情景原定在舊活動模組棚，現行 Q09-C 改為飛行船棚，凪的佈景（步驟 6 起）需改以新棚為舞台，另行處理。

## Actual validation results

- Verification status: PASSED（自動檢查）；目視驗收待 owner
- Date and checked commit/worktree: 2026-12-04，合併 origin/main `fb4b05c7` 後的分支
- Commands/manual checks and results: `tests/lotRuntime.test.ts`、`tests/rotationLayout.test.ts`、`tests/headlineCamera.test.ts`、`tests/rotationCaptions.test.ts`、`tests/rotationPipeline.test.ts`、`tests/voteJourney.test.ts` 通過；survey `npm test` 通過；`tsc --noEmit` 通過；合併後 root `npm test` 全套通過、`git diff --check` 通過、變更審閱表已重生成。owner 指示不跑 `npm run build`。
- Evidence/environment: `~/city2127-evidence/q03b-q09b/`（r1–r4 審查輪、`final/` 日夜相片、動畫影片），headless Chrome 1600 × 900。
- Integrated commit and checks: 合併 main 後同上檢查通過
- Changes since verification: NONE

## Known issues and blockers

- SW 地塊東高西低約 1.2 m；模型原點在 y 0，東緣基座埋入地面約 0.6–0.9 m，西緣離地少於 0.1 m，目視不明顯。周邊按烘焙高度表貼地，地形改動後需重新取樣（`swEventSurroundings.ts` 註解）。
- 設問表 PDF（不在 Git）的 Q09-C 選項仍寫「船で」，題組已改為「飛行船で」。

## Important decisions

- owner 2026-12-04：Q03-B 用縁側模型；Q09-C 用新版飛行船棚，舊棚只在版本 4／`?meters` DEV 視圖出現。
- 所有周邊掛在模型根節點之下，隨模型淡入淡出；不動 27 款以外的背景建築。

## Next expected step

owner 目視驗收三款模型的近鏡、日夜相片及動畫；凪情景改以新版 Q09-C 為舞台（另行任務）；Q03-C 建模及接入。
