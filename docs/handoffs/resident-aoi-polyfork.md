# resident-aoi-polyfork — 以 Polyfork 有骨架人物重做葵

- Owner: cc100053
- Status: PLANNED（第 2 步「尋找」：候選 lineup 已送 owner，待 owner 揀選）
- Branch: claude/resident-aoi-polyfork-58074e（worktree `.claude/worktrees/resident-aoi-polyfork-58074e`）
- Base commit: b23618d9fc0d2a5a2133f836379548e75c0b44cc（origin/main，2026-12-02 fetch）
- Last verified commit: NONE
- Remote availability: NOT PUSHED
- 流程：[resident-scene](../../.agents/skills/resident-scene/SKILL.md) 第 5、7 步及 Polyfork lessons；樣本見 [polyfork-resident-trial](polyfork-resident-trial.md)

## Session Git state

- Session starting branch and HEAD: `claude/resident-aoi-polyfork-58074e`，`b23618d9`，工作樹乾淨。
- Last fetched origin/main commit: `b23618d9`（2026-12-02），與本分支起點相同，未分叉；本分支尚無遠端同名分支。
- Local changes present at session start: NONE。
- Upstream integration status: NOT INTEGRATED（合併前再 fetch）。
- Pending Git conflicts or synchronization blockers: NONE。

## Goal and acceptance criteria

葵（アオイ，Q02-C 受電テラス農園／天氣圖書館）原為 11 個剛體零件的人物（[resident-aoi](../../asset/models/resident-aoi)，2,620 三角面）。依 owner 2026-12-02 的決定，改以 polyfork.dev 的有骨架人物為底，只改服裝及裝備，保留身形、面孔、骨架及原有 clips。

1. **尋找**：兩至三個候選，與現有葵並排 lineup，owner 揀選。
2. **改裝**：配合葵已接受的外觀（藍色工作外套、卡其色前幅、深色長褲、髮髻）及故事道具（一撮舊種子）。裝備各綁單一骨，不改骨或 clip。GLB copyright 載明出處，附 `CHANGES.txt` 及 `build_outfit.py` 式腳本，放在 `asset/models/resident-aoi-polyfork/`。回讀匯出的 GLB，出正面／四分三 lineup 及 Walk 接觸表，owner 驗收。
3. **接入**：葵的 DEV 場景（`src/devAoi.ts`、`src/aoiTimeline.ts`）先以 `skinFollow` 由剛體時間線驅動新骨架；站立或行走處改由模型的 Idle／Walk 以 `mixer.setTime` 跟 beat 時鐘播放；保持參考姿勢時不呼叫 `stopAllAction()`。以葵交接所用的 URL 及時間，日夜各出前後對照。
4. **收尾**：`npm test && npm run build && git diff --check`、LIBRARY.md 一行、本交接及 RESIDENT_SCENE_PLAN 葵一行、重新生成變化總覽、commit 並 push 分支。owner 接受後才合併至 main，然後清理 worktree。

## In-scope files and dependencies

- 新增：`asset/models/resident-aoi-polyfork/`（GLB、腳本、`CHANGES.txt`）、本交接。
- 修改：`src/devAoi.ts`、`src/aoiTimeline.ts`（如需）、相關測試、`asset/models/LIBRARY.md`、`docs/RESIDENT_SCENE_PLAN.md`、`artifacts/change-review/`。
- 依賴：`src/skinFollow.ts`（只使用，不改）。
- 不包括：其他居民、正式投票接入、Polyfork 的 `.mjs` 模組。

## Completed work

- 2026-12-02 尋找：以 `https://polyfork.dev/api/assets?class=character`（208 個人物）篩選女性、有髮髻或工作服、配長褲者，下載三個 GLB 至 `~/city2127-evidence/resident-aoi-polyfork/download/`：

  | 候選 | 說明 | 三角面 | 網格（皆 vertex colour、單一材質） | 可對應葵的部分 |
  | --- | --- | --- | --- | --- |
  | [Parrilla Cook](https://polyfork.dev/asset/parrilla-cook-255918) | 五十多歲女性，黑髮髻配紅頭巾，條紋恤衫、深色長褲、長白圍裙、工作靴，手持燒烤叉 | 4,863 | body、hair、hat（頭巾）、top、coat（圍裙）、bottom、feet、lefthand（叉） | 圍裙對應卡其前幅；靴及頭巾合乎農務；叉可換成種子袋 |
  | [Blackjack Dealer](https://polyfork.dev/asset/blackjack-dealer-fc0ab1) | 四十多歲女性，黑色低髻、無帽，白恤衫、黑背心、黑長褲 | 3,341 | body、hair、top、coat（背心）、bottom、feet | 髮型最接近；背心可改藍色工作背心 |
  | [Park Ranger](https://polyfork.dev/asset/park-ranger-c1697e) | 四十多歲女性，低馬尾，卡其短袖、綠長褲、皮帶及對講機，戴寬邊帽 | 3,093 | body、hair、hat、top、belt、bottom、feet | 戶外工作服；但帽下頭髮只有一圈（trial lesson） |

  三者皆為 31 骨（22 身體骨及 9 個 `Face_*`），內含 `Idle` 2.5 s、`Walk` 1.33 s、`Run` 0.93 s（24 fps），授權 CC BY 4.0（以 credit 行標示）。
- Lineup（現有葵居左，Idle 第 1 格，Blender 5.2 EEVEE）：`~/city2127-evidence/resident-aoi-polyfork/shortlist/lineup_front.png`、`lineup_three.png`。Polyfork 人物比剛體葵寬厚，依 trial lesson 不改身形。

## Actual validation results

- Verification status: NOT RUN（尚無程式或模型改動）。

## Known issues and blockers

- 等待 owner 揀選候選。

## Important decisions

- owner 2026-12-02：居民由網上有骨架模型開始，只改服裝及裝備；先用模型本身的 clips，最後才微調。
- 本任務在 session worktree 的分支上進行（非 `feat/resident-aoi-polyfork`），由 origin/main 開出。

## Next expected step

owner 由 lineup 揀選一個候選；之後進行第 3 步改裝。
