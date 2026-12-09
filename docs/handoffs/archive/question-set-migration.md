# question-set-migration — 輪換題組遷移至 2026-12-01 九題設問表

> **2026-12-04 更新。** 本文保存 12-01 的題組遷移狀態。當時暫留農園的決定已由核融合換版要求取代。Q09-C 同時列入飛行船棚換版，兩款舊模型在接入及驗證前仍供展覽使用。[現行及目標配置](../../QUESTION_ROTATION_PLAN.md#exhibition-model-replacements)

- Owner: cc100053
- Status: DONE（2026-12-01 owner 指示 merge 入 main；視覺仍待 owner 判斷）
- Branch: `claude/question-set-migration-dc7fb9`（由第 2 單元 `claude/rotation-wire-q08a-7b214e` 的 `1acfd231` 切出）
- Base commit: `1acfd231751f3b5c01836d50240ebd086932b018`（未 merge 的第 1、2 單元之上；origin/main 為 `3cfa4731`）
- Last verified commit: `cfd67321`（程式及測試；其後只改文件）
- Remote availability: `origin/claude/question-set-migration-dc7fb9`

## Session Git state

- Session starting branch and HEAD: `claude/question-set-migration-dc7fb9` `1acfd231`，工作樹乾淨
- Last fetched origin/main commit: `3cfa4731`（2026-12-01 fetch 成功）
- Local changes present at session start: NONE
- Upstream integration status: 已整合：main `d5cc9942`（`--no-ff`，2026-12-01，owner「merge main」；連同第 1、2 單元一併入 main，合併樹與 `da0422b0` 相同）
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

把輪換題組由 SURVEY_V2 暫定稿（version 1）遷移至 owner 2026-12-01 九題設問表（`~/Downloads/2127_設問まとめ_9問 1.pdf`，不在 Git）：題號、題目及選項用設問表 P 版（心理テスト系）文字；城市側題號同步；結果卡偏好句與新題一致；`tests/rotationCaptions.test.ts` 通過；變化總覽重新生成；全部檢查通過。

## 題號對照（程式舊題號 → 設問表新題號）

| 新題 | 內容 | 舊程式題 | 模型及地塊 |
|---|---|---|---|
| Q01 | 移動の時間の使い方（乗り物の駅） | 新題（舊 Q01 委任度退役） | 三選項 `modelId: null`，結果飛構想地；AUTO HUB 凍結於 tier 0（人機協作）作固定背景（owner 2026-12-01） |
| Q02 | 技術受容性（発電所） | Q02 | 不變；C 仍為受電テラス農園（owner：暫不改），選項文字已是核融合 |
| Q03 | 共有志向 | Q03 | 不變 |
| Q04 | 人との距離（暮らしの単位） | 新題（舊 Q04 プライバシー退役） | null；模型已建未放置 |
| Q05 | 環境調整志向 | Q05 | 不變；題目及選項改為 P 版 |
| Q06 | 自然の力の受け入れ度（嵐） | 新題（舊 Q07 日用品退役） | null；模型已建未放置 |
| Q07 | 資源循環志向（古いオフィスビル） | Q06 | `pod-tower` 三態 |
| Q08 | 使い終わった物の行き先（ゴミ） | 新題（舊 Q09 自由な午後退役） | null；模型已建未放置 |
| Q09 | 計画・柔軟性（催しの建物） | Q08 | `sw`：A 會堂、B 空置、C 模組棚 |

Asset 資料夾、模型 ID、場景名常數及證據資料夾沿用舊編號（`q06a-…`、`q06c-…`、`q08a-…`、`q08a_chain_link`、`q06-access`、`q08-access`），未改。

## In-scope files and dependencies

- 題組：`survey/src/survey/questions.rotation.v1.json`（同一檔案，`version` 1 → 2）。
- 城市：`src/rotationLayout.ts`、`src/lotRuntime.ts`、`src/main.ts`、`src/surveyAtmosphere.ts`、`src/voteJourney.ts`、`src/devRotationPanel.ts`、`src/headlineCamera.ts`、`src/layout.ts`、`src/surveyView.ts` 及註解內題號（`calendarHall.ts`、`commonsPlaza.ts`、`districtMeters.ts`、`streetKit.ts`、`cityChangeManager.ts`）。
- 測試：root `rotationLayout`、`rotationCaptions`、`rotationPipeline`、`devRotation`、`voteJourney`、`lotRuntime`、`headlineCamera`、`calendarHall`、`commonsPlaza`、`odaiba`、`rotationFullFlow.browser.mjs`；survey `rotation`、`rotationFlow`。
- 生成器及總覽：`scripts/changeSheet.ts`、`artifacts/change-review/`。
- 文件：QUESTION_ROTATION_PLAN 總表、EXHIBITION_SPEC、PROJECT、RESIDENT_COPY、RESIDENT_SCENE_PLAN、AGENTS.md、本交接。
- 不包括：`survey/src/pool/questionPool.v1.json`（舊十二題池，另一用途）；`survey/src/ui/handMock.ts`（DEV 靜態版面稿，仍用舊題文字）；新地塊及模型接線。

## Completed work

- 題組 version 2：九題 P 版文字（略去 Q01 P 版的編輯備註「要修正」；Q09-C 換行處接回「差し込む。」）。初始選項：Q01 A、Q02 A、Q03 A、Q04 A、Q05 A、Q06 A、Q07 B、Q08 A、Q09 C（暫定）。
- 城市改名：Q06 → Q07、Q08 → Q09（`setQ07`/`setQ09`、`Q07_RESULTS`/`Q09_RESULTS`、`Q09_STAGGER`、`q07Swap` 等），近鏡 `q06:floors/tower/strata` → `q07:…`、`q08:hall` → `q09:hall`（`?shot=` 用新名）。測試中原先代表「無模型題」的舊 Q07、Q09 對調為新 Q06、Q08，語意不變。
- Q01：刪除 `withQ01`、`q01Swap`、`Q01_NW_TIERS`、`rotationLayout()`、`Q01_PREFERENCES`、`ROTATION_VISITS.Q01`、`ROTATION_SITE_AXIS.Q01` 及 DEV 面板 HUB 名稱；城市直接用 server 的中性 layout（NW tier 0）。Q01 結果與 Q04／Q06／Q08 一樣飛構想地，旅程光點只淡出。
- 偏好句重寫（日文）：Q02（海の水／宇宙の光／核融合）、Q07（新しい素材で建て直す／骨組みを受け継ぐ／100年の記憶を重ねる）、Q09（伝統／街の仕組み／持ち寄り）。效果句及地點不變。
- 新測試：`tests/rotationLayout.test.ts` 斷言 Q01、Q04、Q06、Q08 的 swap 走構想地、無近鏡、光點無著陸地；survey `rotation.test.ts` 斷言 version 2 及「三態齊全＝Q02、Q05、Q07；全無模型＝Q01、Q04、Q06、Q08」。
- 變化總覽：重新生成；舊 `rotation/Q06-*`、`Q08-*` 截圖改名為 `Q07-*`、`Q09-*`；刪除 Q01 AUTO HUB 近鏡 `frames/nw-focal-*`（不再屬任何題目）。
- 湊（AUTO HUB）的居民場景失去對應題目；變化總覽不再列出，DEV 演示代碼未改。

## Actual validation results

- Verification status: PASSED（自動檢查）；視覺未經 owner 判斷
- Date and checked commit/worktree: 2026-12-01，`cfd67321`
- Commands/manual checks and results:
  - root `npm test` exit 0（全套）；`npm run build` exit 0；`git diff --check` 無輸出
  - survey `npm test` exit 0；`npm run build` exit 0
  - `node --experimental-strip-types tests/rotationCaptions.test.ts` exit 0
  - `node --experimental-strip-types scripts/changeSheet.ts`：9 題、27 版本（12 有模型、3 空置地塊、12 未有模型及地塊）
  - 瀏覽器（headless Chrome，Vite DEV 5174，`?rotation&nopanel`，`window.cityRotation(q, o)`，無 `reviewTime`，1600 × 900）：Q09 C→A、Q07 B→A、Q02 A→B、Q05 A→C 為模型切換，3.5 秒卡片標題為 P 版選項原文，浮標亦然（Q02 A→B 除外：3.5 秒時鏡頭仍飛往外海的湾の花，浮標未出現，10.5 秒已顯示；屬遠地塊飛行時間，未改），10.5 秒顯示效果句；Q01 A→C、Q06 A→C、Q08 A→B 飛構想地，全息標示選項原文，卡片「あなたの声は、この暮らしの構想に加わりました。」；0 page errors
- Evidence/environment: `~/city2127-evidence/question-set-migration/`（`<Q>-<O>-3_5s.jpg`、`-10_5s.jpg`、`probe.json`）
- Integrated commit and checks: main `d5cc9942`，合併樹與已驗證分支相同；main CI run 46598972333 success
- NOT RUN：iPad `/guest?hand` 題目頁及交接頁（P 版選項由約 20 字增至最長 37 字，未截圖）；真實投票管線（survey `dev:auto` + 城市 `?survey=`）；`tests/rotationFullFlow.browser.mjs`（已把 Q01 部分改為 Q07，NW 改為固定 mixed，未執行）
- Changes since verification: 文件（本交接、各文件同步）；`tests/rotationFullFlow.browser.mjs`（不在 `npm test` 內）

## Known issues and blockers

- 以 version 1 開始的 run 必須重設：`runRotation` 重播舊提案時不檢查 `question_set_version`，舊答案會以新題意思重播（同一組題號）而不報錯。version 2 只阻止 version 1 預約的 session 提交。
- Q02-C 選項文字為核融合，但城市仍顯示受電テラス農園及其效果句（owner 2026-12-01 暫不改）。
- 九題中四題（Q01、Q04、Q06、Q08）於遷移時未有模型；Q04、Q06、Q08 其後由 [rotation-new-lots](rotation-new-lots.md) 接入（main `1b2fde77`）。2026-12-04 核對時，Q01 三站已接入。Q03-B 和 Q09-B 已建待接，Q03-C 新模型待建。
- 湊（Minato，AUTO HUB 居民場景）暫無對應題目；其程式碼及資產保留，不刪。
- P 版選項較長（最長 37 字），卡片標題可達四行（見 `Q09-A-10_5s.jpg`），未見溢出。
- 題組文字仍為草稿（`draft: true`），待 RESIDENT_COPY 定稿。
- `survey/src/ui/handMock.ts` 仍用舊題文字（DEV 靜態稿）。
- 設問表 P 版每題的情境說明句（如「違うのは…だけ」）未放入題組：輪換題組只有 `text`，iPad 只顯示問句。是否加入待 owner 決定。
- 新 Q01 三選項 `lotId` 為 null（未定地塊；原提議為 `nw`，因 AUTO HUB 已不屬 Q01 而改為 null）。

## Important decisions

- owner 2026-12-01：iPad 用 P 版；Q02-C 暫不改；新 Q06-C 用 `q11c-vortex-power-station`。
- owner 2026-12-01（本任務）：新 Q01 三選項 null，AUTO HUB 凍結於 mixed 作背景。
- 沿用 `questions.rotation.v1.json` 檔名（loader 不需新檔）；`version` 升為 2。

## Next expected step

owner 判斷 P 版文案及結果卡截圖（已在 main）。之後的接線單元（各需新地塊、近鏡、結果卡及 `rotationCaptions`）：

1. Q04 住まいの単位：`q04a-suspended-pod-tower`、`q04b-sky-village`、`q04c-shared-floor-residence`（合計約 91 萬三角形，先量 FPS）。
2. Q06 嵐：`q11a-rotating-shell-shelter`、`q11b-floating-civic`、`q11c-vortex-power-station`（海邊地塊）。
3. Q08 ゴミ：`q10a-solar-furnace`（有／無 crown 兩版待 owner 定）、`q10b-material-bank`、`q10c-spiral-soil-hill`。
4. 後續狀態：Q01 三站已接入。Q02-C 核融合及 Q09-C 飛行船棚必須接入，見 [2026-12-04 換版交接](exhibition-model-status.md)。
