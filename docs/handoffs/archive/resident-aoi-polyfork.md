# resident-aoi-polyfork — 以 Polyfork 有骨架人物重做葵

> **2026-12-04 展覽換版。** 角色驗收針對農園 DEV 場景。核融合為未接入的 Q02-C 替換模型，葵的農園版仍保留供審閱。[換版交接](exhibition-model-status.md)

- Owner: cc100053
- Status: DONE（模型及 DEV 場景接入已獲 owner 接受，2026-12-02；合併至 main）
- Branch: claude/resident-aoi-polyfork-58074e（worktree `.claude/worktrees/resident-aoi-polyfork-58074e`）
- Base commit: b23618d9fc0d2a5a2133f836379548e75c0b44cc（origin/main，2026-12-02 fetch）
- Last verified commit: f3bfba01（程式）；合併結果見 main 上的合併 commit
- Remote availability: origin/claude/resident-aoi-polyfork-58074e；合併入 origin/main
- 流程：[resident-scene](../../../.agents/skills/resident-scene/SKILL.md) 第 5、7 步及 Polyfork lessons；樣本見 [polyfork-resident-trial](polyfork-resident-trial.md)

## Session Git state

- Session starting branch and HEAD: `claude/resident-aoi-polyfork-58074e`，`b23618d9`，工作樹乾淨。
- Last fetched origin/main commit: `b23618d9`（2026-12-02），與本分支起點相同，未分叉；本分支尚無遠端同名分支。
- Local changes present at session start: NONE。
- Upstream integration status: NOT INTEGRATED（合併前再 fetch）。
- Pending Git conflicts or synchronization blockers: NONE。

## Goal and acceptance criteria

葵（アオイ，Q02-C 受電テラス農園／天氣圖書館）原為 11 個剛體零件的人物（[resident-aoi](../../../asset/models/resident-aoi)，2,620 三角面）。依 owner 2026-12-02 的決定，改以 polyfork.dev 的有骨架人物為底，只改服裝及裝備，保留身形、面孔、骨架及原有 clips。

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

- 2026-12-02 owner 揀選 **Parrilla Cook**。
- 2026-12-02 改裝第一輪（[build_outfit.py](../../../asset/models/resident-aoi-polyfork/build_outfit.py)、[CHANGES.txt](../../../asset/models/resident-aoi-polyfork/CHANGES.txt)）：條紋恤衫改為葵的藍色工作外套（同色調條紋、卡其袖口），白圍裙改卡其色，皮帶加深，褲改藍灰，皮靴改灰色園藝靴，頭髮改深啡；紅頭巾改鼠尾草綠（頭巾下的頭髮完整，但頂部是為頭巾而設的平頂方塊，故保留頭巾；無頭巾版本只作對照）。移除燒烤叉，因葵的動作是攤手撒種。新增右腰種子袋（帆布袋、袋蓋、青色檔案封條，綁 `Hips`）及圍裙胸前的青色天氣圖書館名牌（綁 `Spine2`）。
- 匯出使用 `export_force_sampling=False`：預設重新取樣會以 24 fps 整數格截斷 clips（Walk 1.333 → 1.29 s、Run 0.933 → 0.92 s；courier 樣本亦有此損失）。
- 2026-12-02 owner 接受改裝模型。
- 2026-12-02 場景接入（`f3bfba01`）：
  - `src/devAoi.ts`：`?shot=energy:aoi` 預設載入 `resident-aoi-polyfork.glb`，放在剛體葵的根節點下，剛體網格隱藏但其關節照舊由 `aoiPose` 驅動；`?aoiRigid` 顯示舊剛體葵；GLB 載入失敗時保留剛體葵（resident-scene：保留後備）。
  - 葵整段都站着，故以模型自身的 `Idle` 作每根骨的基本姿勢：每格 `mixer.setTime(aoiIdleTime(t))`（2.5 s 循環，不用 `update(dt)`），保持動作套用、不呼叫 `stopAllAction()`。`skinFollow` 把剛體 torso、head、上臂、前臂、手的旋轉轉到 `Spine`、`Head`、`*Arm`、`*ForeArm`、`*Hand`；三組（頭、手臂、軀幹）按 `aoiFollow` 權重在 figure 空間由 Idle slerp 到剛體姿勢：該組動作通道離開靜止 0.6 即全數跟隨，回到靜止即交還 Idle（S1 及收手後的手臂為 Idle；S4 抬頭時頭與軀幹跟隨）。腿、髖、`Spine1/2`、頸及肩只播 Idle。模型沒有 `Walk` 的段落，故未用 `Walk`。
  - 種子由 skinned 右手掌心（手腕沿前臂 7 cm、上 3.5 cm）落下；S4 景深對焦改用 skinned `Head`。
  - **近裁面**：城市相機的 near plane 為 2 m；S4 鏡頭距葵最近點 1.67 m（skinned 人物比剛體寬厚），近裁面切入身體，遠側手臂及軀幹出現破洞與碎片（起初誤以為面向翻轉；Blender 回讀、CPU skinning 及 matrix determinant 均正常）。skinned 版 S4 改用 1.6 m，剛體版維持 2 m，前景菜畦仍被裁去，構圖接近已接受版本。
  - `src/aoiTimeline.ts` 新增 `AOI_IDLE_SECONDS`、`AOI_FOLLOW_FULL`、`aoiIdleTime`、`aoiFollow`；`tests/aoiTimeline.test.ts` 測試 Idle 時間循環、權重在 [0, 1]、每 10 ms 變化 < 0.2（無突變）、開始為 0、撒種定格及最後抬頭為 1、收手後手臂回到 0。

## Actual validation results

- Verification status: PARTIAL（模型及 DEV 場景定格已驗；連續播放錄影、headed FPS、正式投票流程未測）。
- 場景接入（`f3bfba01`）：root `npm test` EXIT 0（含 `aoiTimeline skin follow: ok`、`skinFollow: ok`、`assetLibrary`）、`npm run build` EXIT 0、`git diff --check` 乾淨；`dist/` 無葵的 DEV 模組或 `resident-aoi-polyfork` 模型。
- 前後定格：headless Chrome 1600 × 900，`npm run capture`，URL `?shot=energy:aoi&orbital=3&nopanel&reviewTime=20&aoiNoCaption&hour=12|22&aoiView=<view>&aoiTime=<t>`，前版加 `aoiRigid`；時間 entry 1.5、hands 3.5／4.8／5.2、canopy 7、payoff 9.8 s；24 張 sidecar 皆為 `f3bfba01`、`pageErrors` 空（文件改動未提交時拍攝，程式與該 commit 相同）。原圖 `~/city2127-evidence/resident-aoi-polyfork/r2/`，對照表 `compare-day.png`、`compare-night.png`，已發佈至 [artifacts/resident-aoi/polyfork](../../../artifacts/resident-aoi/polyfork) 及[變化總覽](../../../artifacts/change-review/index.html#Q02-C)。
- 頁內檢查：S4 修正前 skinned 人物最近點距相機 1.67–1.73 m（9.0／9.8／10.8 s）；Head 由 0 至 9.8 s 轉 0.35 rad。探針圖 `~/city2127-evidence/resident-aoi-polyfork/probe/`。
- 回讀 `resident-aoi-polyfork.glb`（868,884 bytes）：31 骨與原檔相同；clips 與原檔的 key 數、通道數（23）及長度相同（Idle 2.5 s／Walk 1.333 s／Run 0.933 s）；4,991 三角面；四件裝備各只有一根骨的權重；copyright 載明 Polyfork 出處及修改。
- Lineup（左起現有葵、改裝版、無頭巾對照、原版，Idle 第 1 格）及 Walk 六格接觸表：`~/city2127-evidence/resident-aoi-polyfork/r1/lineup_front.png`、`lineup_three.png`、`walk_sheet.png`。行走時無裝備剪切或穿插。

## Known issues and blockers

- **撒種手勢變形**：剛體葵向前下方伸出手掌；skinned 版前臂上舉、拳頭在面前（3.5–5.2 s）。旋轉轉移正確，但 Polyfork Idle 參考姿勢的手肘已彎，疊加後彎得更多。可於微調時把手臂參考改為較直的姿勢，或為手臂另設偏移。
- **S4 構圖**：人物較寬，前景菜畦在 1.6 m 近裁面下佔畫面左下較多。
- S4 抬頭：Head 由開始至 9.8 s 轉約 0.35 rad（剛體 0.48 rad，起點姿勢不同），但 Polyfork 方臉讀起來較平；如需更明顯，可於微調階段加大頭部或用面部骨。
- 正式投票接入、夜間 headed FPS、展場硬件未測。
- 原模型為短袖，葵舊版為長袖；加袖會跨越手肘關節，故未改。

## Important decisions

- owner 2026-12-02：居民由網上有骨架模型開始，只改服裝及裝備；先用模型本身的 clips，最後才微調。
- 本任務在 session worktree 的分支上進行（非 `feat/resident-aoi-polyfork`），由 origin/main 開出。

## Next expected step

owner 2026-12-02 接受模型及場景接入，以 `--no-ff` 合併入 main，worktree 於合併後清理。撒種手勢及 S4 構圖（見上）留待微調，屬日後另項工作。下一位以此流程重做的居民是**源（Gen）**：沿用本交接的 `build_outfit.py`（`export_force_sampling=False`）、Idle 加 `skinFollow` 分組過渡，以及近鏡的近裁面檢查。
