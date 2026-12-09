# 九問建築故事與假說對照

- **Owner** cc100053
- **狀態** 文件完成，新增故事供審閱
- **分支** `codex/building-stories`
- **基準** `d6139b1b1b1a7e4cc227556ee627e33df95d8138`
- **最後驗證提交** `f522ea27eb2a85d19a86e490b5568f3edf419c5d`

## Git 起點

2026-12-04，原工作樹為乾淨的 `codex/q01-shore-interchange`（`25501638e9ed39b00cd37a178d56bf6143b8a17a`），與同名遠端分支相差 0／0，與 fetch 後的 `origin/main` 相差 4／130。從已確認的遠端主線開獨立工作樹。

## 完成內容

- 保存提供的日文 [九問假說](../../planning-team/HYPOTHESES_NINE_QUESTIONS.md)。原稿含當時的 U 版選項及模型備註，另設入口通往[現行 P 版](../../../survey/src/survey/questions.rotation.v1.json)和[輪換矩陣](../../QUESTION_ROTATION_PLAN.md)。
- [建築故事集](../../BUILDING_STORIES.md)依現行 Q01–Q09 收齊 27 個選項，補上造型、居民用途及各案代價，列出舊題號，保留既有故事及連結。新增的生活細節屬 2127 年敘事。
- [展覽規格](../../EXHIBITION_SPEC.md)、[居民文案](../../RESIDENT_COPY.md)、文件索引及[居民情景草稿](../../RESIDENT_SCENE_DRAFTS.md)同步連入。情景角色、台詞及演出沿用各自審閱流程。

## 接入時待核對

- Q02-C 核融合 GLB 已在主線（合併 `0c33454b`）。現行 P 版寫核融合，題組 `modelId` 則是 `rectenna-farm-canopy`，城市 Q02-C 路徑亦仍呼叫農園。2026-12-04 已確認核融合必須接入。換版驗證後，農園退出 Q02-C 並保留 DEV。[建模交接](q02c-fusion-pulse.md)
- Q03-B 採用後續木簷泊口設計。Q03-C 按光簷接客與庭園方案記錄。B 已於 2026-12-04 接入，C 的模型進度見輪換矩陣。原稿的 U 版 A／C 備註供文案接續。
- Q09-B 大廣間及 Q09-C 飛行船棚已於 2026-12-04 接入（[接入交接](q03b-q09b-placement.md)），P 版已改「飛行船で」，地軌棚退出 Q09-C 輪換。凪的情景同日退役（rex）。[建模交接](q08c-module-shelf.md)

## 驗證

- 2026-12-04，比對日文原稿正文、九題的 What／How／Why、題號對照、27 個故事、題組 JSON 資產與交接狀態。已核對新增連結與保留的故事錨點，並審閱完整文件 diff。`git diff --check` 通過。
- 本次是 Markdown 文件改動，依[文件驗證流程](../../VALIDATION.md#automated-checks-for-the-current-prototype)執行。展覽模型、程式及生成的審閱頁沿用現行版本。
- 主線合併 `1a493d759b727e7df62dd418ba449620fafedbb6` 已重跑原文、故事覆蓋和連結核對（10 份文件、249 個連結），`git diff --check origin/main..HEAD` 通過。此合併之後只補記交接結果。
- 兩款新模型已確認要接入展覽。最新狀態、舊版退役和各款驗收條件見[換版交接](exhibition-model-status.md)。
- 2026-12-04 複核（claude/project-thread-lgv18l）：逐款對照模型庫、題組 JSON、結果卡及故事準則。修正 Q03-B／Q09-B／Q09-C 過時狀態、Q06-B 接駁（升降機及短橋）、Q05-B「每天要有人照顧」、Q06-A 草稿位置、Q07-B 結果卡「蛋」改「卵」及白拱段落改書面語；凪的情景退役；變化總覽改為逐版本顯示本文件段落。root `npm test`、`tsc --noEmit`、`git diff --check` 通過。Q02-C 文字與農園模型不符，待核融合接入時處理。
