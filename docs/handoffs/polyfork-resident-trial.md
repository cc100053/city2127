# polyfork-resident-trial — 以 Polyfork 骨架角色試代湊

- Owner: cc100053
- Status: IN_PROGRESS（待 owner 判斷外觀）
- Branch: feat/polyfork-resident-minato
- Base commit: bc172cdf（origin/main，2026-12-02 fetch）
- Last verified commit: 本分支首個 commit（見 `git log`）
- Remote availability: origin/feat/polyfork-resident-minato

## Session Git state

- Session starting branch and HEAD: 主 checkout 屬另一 session（`codex/q07-east-office-siting`），本任務於 worktree `../city2127-polyfork-resident` 由 origin/main 開出。
- Last fetched origin/main commit: bc172cdf（2026-12-02）
- Local changes present at session start: NONE（worktree 全新）
- Upstream integration status: NOT INTEGRATED（未合併 main）

## Goal and acceptance criteria

驗證 Polyfork（polyfork.dev，CC BY 4.0）有骨架角色能否取代現有剛體住民。owner 決定（2026-12-01）：住民可改用 skinned 角色，保留 Polyfork 原有身形與面孔，只改服裝與裝備以符合 2127。驗收：owner 於湊的場景看過後判斷。

## In-scope files and dependencies

- `asset/models/resident-polyfork-courier/`：GLB、`build_outfit.py`（需先下載 Polyfork 原始 GLB）、`CHANGES.txt`（CC BY 出處與修改說明）。
- `src/skinFollow.ts`：每格把剛體節點自靜止以來的旋轉，套到骨架角色的對應骨頭（以人物根節點為座標系）。
- `src/devMinato.ts`：DEV 參數 `?minatoSkin` 時載入快遞員，湊的剛體骨架照常由 `minatoPose` 驅動但隱藏。
- `tests/skinFollow.test.ts`、`asset/models/LIBRARY.md`（資料夾一行）。

## Completed work

- 以 Delivery Courier 為底：外套柔白配石板色拼接、深石板色褲及帽、白鞋青色鞋底、送貨箱改白色外殼與青色屏幕及燈帶、紙袋換成包裹艙、加 AR 目鏡及手腕終端。3,919 三角形，31 骨，Idle/Walk/Run 三段動畫原封不動。
- 湊的 DEV 場景可切換為快遞員；參考姿勢取 Idle 第 0 格（手臂垂下）。

## Actual validation results

- `npm test` EXIT 0（含 `skinFollow: ok`）、`npm run build` EXIT 0、`git diff --check` 乾淨。
- 場景截圖（無頭 Chrome，1600×900，`?meters=nw:2&shot=nw:resident&hour=12&reviewTime=20&minatoSkin`，`cityMinatoT` 0.7–8 s 六格）存於 `~/city2127-evidence/polyfork-characters/scene/`，與原版湊對照：行走、拉閘舉手、持物姿勢均跟隨，無 T-pose、無錯位。
- 未測：夜間、`?residentDemo` 即時投票流程、FPS。

## Known issues and blockers

- 步行沿用湊的剛體擺腿（幅度較小），未用角色本身的 Walk clip；站立時兩腳較開（來自 Idle 參考姿勢）。
- 包裹艙沿用湊「舉起平板」的左手姿勢，故一直舉在胸前。
- Vite 會把 GLB（0.7 MB）打包進正式版，雖然只有 DEV 用到。
- 膝部外骨骼護甲於行走時變形，已移除。
- `resident-scene` skill 第 5 步仍寫「剛體零件、無骨架」；若 owner 接受此路線，須同步修改。

## Important decisions

- owner 2026-12-01：住民可改用 skinned 角色；Polyfork 角色只改服裝及裝備，不改身形與面孔。
- 公開 repo 採 CC BY 4.0 路線：GLB 內 copyright 及 `CHANGES.txt` 註明出處與修改；不提交 Polyfork 的 `.mjs`。

## Next expected step

owner 看湊場景對照後決定：（1）接受則改用角色自身 Walk/Idle clip 處理行走與待機，並更新 skill；（2）不接受則刪除本分支。
