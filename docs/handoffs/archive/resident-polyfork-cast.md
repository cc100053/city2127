# resident-polyfork-cast — 源、樹、志乃及小孩改用 Polyfork 有骨架人物

- Owner: cc100053
- Status: IMPLEMENTED（第二輪 2026-12-03），待 rex 審閱（人物揀選、改裝及源／樹的輕修動作均未經 rex 驗收）
- Branch: claude/project-thread-pfqn5v（worktree `../city2127-resident-swap`，由 origin/main `e9f0d9ce` 開出）
- Base commit: e9f0d9ce（origin/main，2026-12-03 fetch）
- Last verified commit: 23c49398（第二輪；npm test EXIT 0、tsc 無錯、diff --check 乾淨，未跑 build）
- Remote availability: origin/claude/project-thread-pfqn5v；未合併
- 流程：[resident-scene](../../../.agents/skills/resident-scene/SKILL.md) 第 5、7 步；前例 [resident-aoi-polyfork](resident-aoi-polyfork.md)

## Session Git state

- 主 checkout 屬另一 session（`codex/q01-shore-interchange`），本任務另開 worktree，未觸碰其他 worktree 或 `claude/project-thread-4e46lp`。
- Local changes present at session start: NONE（worktree 全新）。
- Upstream integration status: NOT INTEGRATED（由 coordinator 合併）。

## Goal and acceptance criteria

rex 2026-12-02 指示：把現有住民場景中的舊剛體人物全部換成角色庫（Polyfork）人物，做法沿用葵；並加入規則「住民情景中，人物享受或操作 2127 年的科技，不擔任修理者」，標出違規場景並提出輕修建議，不改寫故事。

範圍：源（Q05-A）、樹（Q05-B）、志乃（Q05-C）及三場的小孩配角。葵已於 2026-12-02 完成；凪只有角色模型、未有場景；湊的場景已退役，故三者不在範圍內。

## Completed work

- **規則**（`d9d45ba6`）：[建築故事規則](../../BUILDING_STORIES.md#story-rules)第 4 條由「使用或維修」改為「使用或操作」，新增第 7 條；同步 resident-scene 第 2 步、AGENTS.md、[居民故事交接](resident-story-guide.md)。[居民情景計劃](../../RESIDENT_SCENE_PLAN.md#fixer-rule)逐一檢查：源（抹百葉塵）及樹（掃鹽殼）違反，各附只改動作的輕修建議（源：毛巾被吸向百葉、塵由塔上維修無人機吹走；樹：按維修艙口面板，水沖走鹽殼）；未改時間線，待 owner 批准。
- **人物**（`asset/models/resident-polyfork-cast/`，[build_cast.py](../../../asset/models/resident-polyfork-cast/build_cast.py)、[CHANGES.txt](../../../asset/models/resident-polyfork-cast/CHANGES.txt)）：由 polyfork.dev 208 個人物中按年齡、性別、服裝可改程度揀選，下載至 `~/city2127-evidence/resident-polyfork-swap/download/`：
  - 源 ← Professor（灰髮老人；大衣改深藍工作外套加冰藍胸帶，頸掛白毛巾；除去公事包及眼鏡）。
  - 樹 ← Barista（除去圍裙，鼠尾草綠恤衫、卡其褲、腰帶及小袋）。
  - 志乃 ← Grandmother in a Rebozo（白髮；除去披肩及花束，裙改淡紫上身配石板色裙，右腰小袋）。草帽沿用場景原有道具。
  - 小孩 ← Neighborhood Child（源的風車小孩、樹的第一個小孩）、Schoolkid 除背包（樹的第二個小孩、志乃的孫兒 Haru）。
  - 全部保留 31 骨及 Idle／Walk／Run 原長度（回讀確認），`export_force_sampling=False`。
- **驅動**（[src/skinResident.ts](../../../src/skinResident.ts)）：把葵的做法通用化。剛體時間線照舊隱藏運行；Polyfork Idle 按 beat 時間播放，作為脊、頸、肩的呼吸；每個對應的剛體關節（髖、軀幹、頭、雙臂、雙腿、足）由 `skinFollow` 完整跟隨。參考姿勢為 Idle 第 0 格但手肘及手腕拉直（剛體靜止時手臂是直的，避免葵的「手肘疊加彎曲」問題）。可平移的剛體髖（源跪下）按兩者髖高比例搬到 `Hips` 骨。每個關節有 anchor（世界旋轉等於剛體關節，位置在 skinned 骨），手持道具及燈光改讀 anchor。剛體網格以 layers 隱藏（不用 `visible`，因小孩的髖本身是網格、場景亦會切換嘴形及腰間道具的 `visible`）。載入失敗時保留剛體人物。
- **場景接入**：`src/devGen.ts`（`?genRigid` 保留舊人物）、`src/devItsuki.ts`（`?itsukiRigid`）、`src/devShino.ts`（`?shinoRigid`）。人物按剛體身高等比縮放：樹 0.95、志乃 0.9、小孩 0.96–1.1，源及風車小孩 1.0。源的頭燈環不合 Polyfork 較闊的頭，故只保留光錐，由前額射出。

## Actual validation results

- Verification status: PARTIAL（DEV 逐格 reel 日夜已驗；連續播放、FPS、正式投票流程未測；未經 owner 驗收）。
- root `npm test` EXIT 0（含 `skinFollow`、`genTimeline`、`itsukiTimeline`、`shinoTimeline`、`assetLibrary`）；`npx tsc --noEmit` 無錯；`git diff --check` 乾淨。按 coordinator 指示**未跑** `npm run build`。
- 回讀 GLB（`review_cast.py`）：七個檔案皆 31 骨，clips Idle 2.5 s／Walk 1.333 s／Run 0.933 s；三角面及大小見 [LIBRARY](../../../asset/models/LIBRARY.md)。Lineup：[正面](../../../artifacts/resident-polyfork-cast/lineup_front.jpg)、[四分三](../../../artifacts/resident-polyfork-cast/lineup_three.jpg)。
- 逐格 reel（`scripts/beatReel.mjs`，1600 × 900，2 fps，`reviewTime=20`）：
  - 源 `?rotation&genBeat&hour=12|22&nopanel` 0–10 s：[日](../../../artifacts/resident-polyfork-cast/gen-day-sheet.jpg)、[夜](../../../artifacts/resident-polyfork-cast/gen-night-sheet.jpg)。行走、跪下、放保溫瓶、伸毛巾、無人機吹塵、站起及望上均跟隨（第二輪重錄）。
  - 樹 `?rotation&jump=Q05%3AB&itsuki&itsukiReel&hour=12&nopanel` 0–27 s，夜 `&itsukiNight&hour=22` 0–6.5 s：[日](../../../artifacts/resident-polyfork-cast/itsuki-day-sheet.jpg)、[夜](../../../artifacts/resident-polyfork-cast/itsuki-night-sheet.jpg)。
  - 志乃 `?rotation&jump=Q05%3AC&shino&shinoReel&hour=12|22&nopanel`（夜加 `shinoNight`）0–8 s：[日](../../../artifacts/resident-polyfork-cast/shino-day-sheet.jpg)、[夜](../../../artifacts/resident-polyfork-cast/shino-night-sheet.jpg)。坐長椅、起身、行入雪地、脫帽、攤掌均跟隨。
  - 第二輪重錄：源日夜、樹日夜、志乃夜（`r2/*-full`）及志乃日（`r2/shino-day`）；[一頁 lineup](../../../artifacts/resident-polyfork-cast/cast-sheet.jpg)（五個人物四分三角度及三場 hero frame：源 4.5 s、樹 14.5 s、志乃 6.0 s）。
  - 原片：`~/city2127-evidence/resident-polyfork-swap/{gen,itsuki,shino,r2}/`。樹及志乃須加 `jump=Q05:B／C`，否則場上是 Q05-A 的塔。

## 第二輪（2026-12-03，coordinator 代 rex 要求）

coordinator 以通宵審閱身分要求：先改源及樹的時間線（rex 可撤回）、保留角色揀選、出一頁 lineup，並修頭燈、手部接觸、樹特寫塊面、志乃身形及帽，再做完整播放、中途取消及 FPS 檢查。各項獨立 commit：

- **源**（`9493b9db`、`14b94403`）：工具箱改保溫瓶（剛體工具箱只留骨架）；跪下後把毛巾（白色，1.5 倍）伸向百葉，塔的維修無人機（自動化套件四旋翼 `quadFleet`，深色機身，0.84 m）由上方飛到塵膜前，沿清除邊緣吹走灰塵後飛走，毛巾隨即被吸向百葉；右臂以 skinned IK 伸向百葉。夜景保留頭燈，新造頭帶及燈戴在 Polyfork 頭上，光錐由燈頭射出。
- **樹**（`2cb792c0`、`887d58d1`）：K3 改為按步道旁沖洗柱（場景內部件，白柱、水藍環、按鈕亮起）的面板，水沿葉脈流到葉尖把鹽殼沖落；全日不上凳，刷子留在腰間。夜景拍葉的凳加高至 1.25 m 並踮腳。溫度計特寫改為 fov 12、對正顯示屏，臉退到畫面左邊。另修正 reel 直接跳到特寫時，人物未載入即讀溫度計節點而報錯。
- **手部接觸**（`d14ea0cb`）：`skinResident.reach()` 直接在 Polyfork 骨上做雙骨 IK（剛體臂長及靜止方向不同，在剛體上解再複製會差 6–10 cm）。量度（`cityItsuki().contact`，掌心中心 = 手骨沿前臂再延 7 cm，至目標距離）：撫莖、按掣、夜晚拍葉均為 0.000 m。手持道具掛在手骨 anchor 上，與手的距離恆為 0。
- **志乃**（`742c6393`）：草帽 1.25 倍，對正頭骨中心，帽冠底坐在髮上（head-anchor y 0.15）。身形未改：owner 先前否決收窄身體（resident-scene「Restyle beats reshape」），故不作非等比縮放。
- **真實流程**（`?rotation` 本地輪換，`cityRotation('Q05', A/B/C)` 觸發真實結果；headless Chrome，本機 macOS，1600 × 900）：
  - 源：結果後 8.1 s 開始，25.2 s 完（17.1 s），日夜各一次；樹：8.1 → 35.1 s（27 s）；志乃：6.9 → 14.9 s。
  - 中途取消：beat 播放 3 s 後再來一個同題結果，1.5 s 內三場均已停止；其後再出結果，beat 可再播。無頁面錯誤。
  - 幀率（beat 期間 rAF，Chrome headless 受 60 Hz 限制）：源 skinned 60.0／剛體 59.3 fps，夜 59.2；樹 59.0／59.0；志乃 55.4／55.9；p95 均 16.7–16.8 ms。樹及志乃開頭各有一格 400–500 ms（剛體版同樣出現，屬建築切換載入，非人物）。展場硬件未測。



## 第三輪補修（2026-12-03，coordinator 接受第二輪後要求）

- **源的毛巾**：跪位由離塔軸 9.55 m 移近至 9.3 m，毛巾被吸的上限由 0.22 m 加至 0.4 m；毛巾中心至塵膜平面由 0.28 m 減至 0.04–0.06 m（`cityGenDemo().towel`，action 3.9–4.9 s）。
- **源的無人機氣流**：無人機懸停期間，一個淡白、條紋向下捲動的開口圓錐由旋翼射向清除邊緣，另有 28 粒塵屑由邊緣沿塔身飄走上升，塵膜清完即淡出。白錐在白色塔身上幾乎看不見，主要靠塵屑表達。
- **樹的溫度計特寫**：改為顯示屏與臉的兩人鏡，對準兩者中點，鏡頭闊度剛好容納兩者再加邊距（約 fov 15–18），臉完整入鏡。
- 證據：`~/city2127-evidence/resident-polyfork-swap/r3/`。

## Known issues and blockers

- **嘴形消失**：剛體人物以三個嘴形節點表達情緒，Polyfork 人物沒有，現時全程同一表情。可日後以 `Face_MouthL/R` 骨做微笑。
- **源的毛巾細小**：手上毛巾是摺起的布（約 0.24 m），側面對鏡時只見一條白邊。頸上毛巾烤在 GLB 內。
- **源的無人機氣流**：白色下沖氣流錐在白色塔身上不明顯，主要靠塵屑。
- **樹的沖洗柱**：場景內新部件，未入 LIBRARY；巨葉 GLB 的維修艙口在 23 m 外，未用。
- **志乃身形**：比舊版闊；按 owner 先前決定不作非等比縮放。
- 角色揀選、改裝及源／樹的新動作均未經 rex 驗收；新動作為 coordinator 代 rex 要求，可逐 commit 撤回。
- 展場硬件 FPS 未測（只有本機 headless Chrome，受 60 Hz 限制）。

## Important decisions

- 角色只改服裝及裝備，不改身形與面孔；為配合場景佈置，運行時對整個人物等比縮放至剛體身高（未改骨或 clip）。
- 第一輪只提出輕修建議；第二輪按 coordinator 代 rex 的要求改了源及樹的時間線（獨立 commit，可撤回），台詞、鏡頭、時長不變。
- 源的夜景保留頭燈（coordinator 同時要求頭燈實物），未採用計劃原文「坐在草地乘涼」。

## Next expected step

rex 審閱[一頁 lineup](../../../artifacts/resident-polyfork-cast/cast-sheet.jpg)及三場 reel：接受或指定換人／改色，並確認或撤回源及樹的新動作。其後：Polyfork 面部骨嘴形；源的吹塵氣流；沖洗柱如獲接受則入 LIBRARY。
