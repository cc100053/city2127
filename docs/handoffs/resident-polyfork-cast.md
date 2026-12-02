# resident-polyfork-cast — 源、樹、志乃及小孩改用 Polyfork 有骨架人物

- Owner: cc100053
- Status: IMPLEMENTED，待 owner 審閱（人物揀選及改裝未經 owner 驗收）
- Branch: claude/project-thread-pfqn5v（worktree `../city2127-resident-swap`，由 origin/main `e9f0d9ce` 開出）
- Base commit: e9f0d9ce（origin/main，2026-12-03 fetch）
- Last verified commit: 751fd5a6（npm test EXIT 0、tsc 無錯，於此 commit 重跑）
- Remote availability: origin/claude/project-thread-pfqn5v；未合併
- 流程：[resident-scene](../../.agents/skills/resident-scene/SKILL.md) 第 5、7 步；前例 [resident-aoi-polyfork](resident-aoi-polyfork.md)

## Session Git state

- 主 checkout 屬另一 session（`codex/q01-shore-interchange`），本任務另開 worktree，未觸碰其他 worktree 或 `claude/project-thread-4e46lp`。
- Local changes present at session start: NONE（worktree 全新）。
- Upstream integration status: NOT INTEGRATED（由 coordinator 合併）。

## Goal and acceptance criteria

rex 2026-12-02 指示：把現有住民場景中的舊剛體人物全部換成角色庫（Polyfork）人物，做法沿用葵；並加入規則「住民情景中，人物享受或操作 2127 年的科技，不擔任修理者」，標出違規場景並提出輕修建議，不改寫故事。

範圍：源（Q05-A）、樹（Q05-B）、志乃（Q05-C）及三場的小孩配角。葵已於 2026-12-02 完成；凪只有角色模型、未有場景；湊的場景已退役，故三者不在範圍內。

## Completed work

- **規則**（`d9d45ba6`）：[建築故事規則](../BUILDING_STORIES.md#story-rules)第 4 條由「使用或維修」改為「使用或操作」，新增第 7 條；同步 resident-scene 第 2 步、AGENTS.md、[居民故事交接](resident-story-guide.md)。[居民情景計劃](../RESIDENT_SCENE_PLAN.md#fixer-rule)逐一檢查：源（抹百葉塵）及樹（掃鹽殼）違反，各附只改動作的輕修建議（源：毛巾被吸向百葉、塵由塔上維修無人機吹走；樹：按維修艙口面板，水沖走鹽殼）；未改時間線，待 owner 批准。
- **人物**（`asset/models/resident-polyfork-cast/`，[build_cast.py](../../asset/models/resident-polyfork-cast/build_cast.py)、[CHANGES.txt](../../asset/models/resident-polyfork-cast/CHANGES.txt)）：由 polyfork.dev 208 個人物中按年齡、性別、服裝可改程度揀選，下載至 `~/city2127-evidence/resident-polyfork-swap/download/`：
  - 源 ← Professor（灰髮老人；大衣改深藍工作外套加冰藍胸帶，頸掛白毛巾；除去公事包及眼鏡）。
  - 樹 ← Barista（除去圍裙，鼠尾草綠恤衫、卡其褲、腰帶及小袋）。
  - 志乃 ← Grandmother in a Rebozo（白髮；除去披肩及花束，裙改淡紫上身配石板色裙，右腰小袋）。草帽沿用場景原有道具。
  - 小孩 ← Neighborhood Child（源的風車小孩、樹的第一個小孩）、Schoolkid 除背包（樹的第二個小孩、志乃的孫兒 Haru）。
  - 全部保留 31 骨及 Idle／Walk／Run 原長度（回讀確認），`export_force_sampling=False`。
- **驅動**（[src/skinResident.ts](../../src/skinResident.ts)）：把葵的做法通用化。剛體時間線照舊隱藏運行；Polyfork Idle 按 beat 時間播放，作為脊、頸、肩的呼吸；每個對應的剛體關節（髖、軀幹、頭、雙臂、雙腿、足）由 `skinFollow` 完整跟隨。參考姿勢為 Idle 第 0 格但手肘及手腕拉直（剛體靜止時手臂是直的，避免葵的「手肘疊加彎曲」問題）。可平移的剛體髖（源跪下）按兩者髖高比例搬到 `Hips` 骨。每個關節有 anchor（世界旋轉等於剛體關節，位置在 skinned 骨），手持道具及燈光改讀 anchor。剛體網格以 layers 隱藏（不用 `visible`，因小孩的髖本身是網格、場景亦會切換嘴形及腰間道具的 `visible`）。載入失敗時保留剛體人物。
- **場景接入**：`src/devGen.ts`（`?genRigid` 保留舊人物）、`src/devItsuki.ts`（`?itsukiRigid`）、`src/devShino.ts`（`?shinoRigid`）。人物按剛體身高等比縮放：樹 0.95、志乃 0.9、小孩 0.96–1.1，源及風車小孩 1.0。源的頭燈環不合 Polyfork 較闊的頭，故只保留光錐，由前額射出。

## Actual validation results

- Verification status: PARTIAL（DEV 逐格 reel 日夜已驗；連續播放、FPS、正式投票流程未測；未經 owner 驗收）。
- root `npm test` EXIT 0（含 `skinFollow`、`genTimeline`、`itsukiTimeline`、`shinoTimeline`、`assetLibrary`）；`npx tsc --noEmit` 無錯；`git diff --check` 乾淨。按 coordinator 指示**未跑** `npm run build`。
- 回讀 GLB（`review_cast.py`）：七個檔案皆 31 骨，clips Idle 2.5 s／Walk 1.333 s／Run 0.933 s；三角面及大小見 [LIBRARY](../../asset/models/LIBRARY.md)。Lineup：[正面](../../artifacts/resident-polyfork-cast/lineup_front.jpg)、[四分三](../../artifacts/resident-polyfork-cast/lineup_three.jpg)。
- 逐格 reel（`scripts/beatReel.mjs`，1600 × 900，2 fps，`reviewTime=20`）：
  - 源 `?rotation&genBeat&hour=12|22&nopanel` 0–9 s：[日](../../artifacts/resident-polyfork-cast/gen-day-sheet.jpg)、[夜](../../artifacts/resident-polyfork-cast/gen-night-sheet.jpg)。行走、跪下、放工具箱、抹百葉、站起及望上均跟隨。
  - 樹 `?rotation&jump=Q05%3AB&itsuki&itsukiReel&hour=12&nopanel` 0–27 s，夜 `&itsukiNight&hour=22` 0–6.5 s：[日](../../artifacts/resident-polyfork-cast/itsuki-day-sheet.jpg)、[夜](../../artifacts/resident-polyfork-cast/itsuki-night-sheet.jpg)。
  - 志乃 `?rotation&jump=Q05%3AC&shino&shinoReel&hour=12|22&nopanel`（夜加 `shinoNight`）0–8 s：[日](../../artifacts/resident-polyfork-cast/shino-day-sheet.jpg)、[夜](../../artifacts/resident-polyfork-cast/shino-night-sheet.jpg)。坐長椅、起身、行入雪地、脫帽、攤掌均跟隨。
  - 原片：`~/city2127-evidence/resident-polyfork-swap/{gen,itsuki,shino}/`。樹及志乃須加 `jump=Q05:B／C`，否則場上是 Q05-A 的塔。

## Known issues and blockers

- **嘴形消失**：剛體人物以三個嘴形節點表達情緒，Polyfork 人物沒有，現時全程同一表情。可日後以 `Face_MouthL/R` 骨做微笑。
- **手部接觸未精確**：IK 及道具位置仍以剛體臂長計算（樹的刷／撫莖、志乃的掌心雪）。Polyfork 手臂較短，觸點約差數厘米；reel 上看得出動作，但未逐格量度 `reachMiss`。
- **樹的溫度計特寫**：Polyfork 頭較大，特寫中臉佔畫面左側較多。
- **源的頭燈**：只剩光錐，無頭燈實物。
- **志乃**：Polyfork 祖母較高大（已縮至 1.50 m），身形仍比舊版闊；草帽沿用舊道具，帽圈略小於方頭。
- 角色揀選及改裝屬本人判斷，未經 owner lineup 驗收（resident-scene 第 5 步要求 owner 揀選）。
- 正式投票接入、夜間 FPS、展場硬件未測。

## Important decisions

- 角色只改服裝及裝備，不改身形與面孔；為配合場景佈置，運行時對整個人物等比縮放至剛體身高（未改骨或 clip）。
- 違規場景只提出輕修建議，未改時間線（故事已獲 owner 批准，改動作須 owner 先批）。

## Next expected step

owner 審閱 lineup 及三場 reel：接受或指定換人／改色。其後：批准源及樹的輕修動作並改時間線；加 Polyfork 面部骨嘴形；量度手部觸點。
