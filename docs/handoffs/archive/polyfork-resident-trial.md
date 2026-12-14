# polyfork-resident-trial — 以網上有骨架模型製作居民

- Owner: cc100053
- Status: DONE（方向已獲 owner 接受，2026-12-02）
- Branch: feat/polyfork-resident-minato（合併入 main）
- Base commit: bc172cdf（origin/main，2026-12-02 fetch）
- Last verified commit: 見 main 上本分支的合併 commit
- Remote availability: origin/main

## Session Git state

- Session starting branch and HEAD: 主 checkout 屬另一 session（`codex/q07-east-office-siting`），本任務於 worktree `../city2127-polyfork-resident` 由 origin/main 開出。
- Last fetched origin/main commit: bc172cdf（2026-12-02）
- Local changes present at session start: NONE（worktree 全新）
- Upstream integration status: 合併前再 fetch 並整合最新 origin/main。

## Goal and acceptance criteria

驗證網上有骨架人物模型能否取代由零建模的剛體居民。owner 接受方向（2026-12-02）：以後居民故事先從網站（首選 polyfork.dev）尋找合適人物，只按故事改裝備及服裝，盡量使用模型本身的動畫，最後才微調。

## In-scope files and dependencies

- `asset/models/resident-polyfork-courier/`：樣本居民 GLB、`build_outfit.py`（需先下載 Polyfork 原始 GLB）、`CHANGES.txt`（CC BY 出處及修改）。
- `src/skinFollow.ts`、`tests/skinFollow.test.ts`：把剛體節點時間線的旋轉逐格轉到 skinned 骨頭，供舊居民轉換。
- `.agents/skills/resident-scene/SKILL.md`（第 4、5、7、9 步及新 Lessons）、`.agents/skills/resident-cinematic/SKILL.md`（剛體規則限於舊居民、armature track）。
- `AGENTS.md`、`docs/PROJECT.md`、`docs/RESIDENT_SCENE_PLAN.md`、`asset/models/LIBRARY.md`。

## Completed work

- 評估：tree.js（需 WebGPURenderer，未採用）、Polyfork 素材（道具風格與題材多不合；人物合用）。
- 以 Polyfork「Delivery Courier」為底，保留身形、面孔、31 骨（含面部骨）及 Idle 2.5 s／Walk 1.29 s／Run 0.92 s：外套柔白配石板色拼接、深石板色褲及帽、白鞋青色鞋底、送貨箱改白色外殼與青色屏幕及燈帶、紙袋換成包裹艙、加 AR 目鏡及手腕終端；3,919 三角形。
- 曾於湊的 DEV 場景以 `?minatoSkin` 試代（`skinFollow` 驅動，commit bfe9459f）；owner 表示湊的場景已退役，故合併前移除該接線，只保留樣本模型及 `skinFollow`。
- skills 及文件改為「搵模型 → 改裝備服裝 → 用原有動畫 → 微調」流程。

## Actual validation results

- bfe9459f：`npm test` EXIT 0（含 `skinFollow: ok`）、`npm run build` EXIT 0、`git diff --check` 乾淨。
- 湊場景試代截圖（無頭 Chrome，1600×900，`?meters=nw:2&shot=nw:resident&hour=12&reviewTime=20&minatoSkin`，`cityMinatoT` 0.7–8 s 六格）及原版對照：`~/city2127-evidence/polyfork-characters/scene/`。行走、拉閘舉手、持物均跟隨，無 T-pose、無錯位。
- 樣本模型 lineup 及 Walk 四格：`~/city2127-evidence/polyfork-characters/r5/`。
- 合併前的最終驗證結果記於合併 commit 訊息。

## Known issues and blockers

- 樣本模型未放置任何場景；夜間、FPS、即時投票流程未測。
- 齊膝的裝備會隨關節彎曲而變形（膝部護甲已移除）；裝備應只綁一根骨。
- Polyfork 戴帽人物的頭髮只有後側一圈，除帽須借用同骨架模型的頭髮。

## Important decisions

- owner 2026-12-01：住民可改用 skinned 角色；Polyfork 人物只改服裝及裝備，不改身形與面孔。
- owner 2026-12-02：接受此方向，寫入 skills；湊的 NW 場景已退役，不再製作。
- 公開 repo 採 CC BY 4.0：GLB copyright 及 `CHANGES.txt` 註明出處與修改；不提交 Polyfork 的 `.mjs`。

## Next expected step

owner 逐個場景製作居民，每個場景依 `resident-scene` 第 5 步從 polyfork.dev 選人物。
