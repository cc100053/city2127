# Q02-C／Q09-C 展覽換版及退役交接

- **Owner** cc100053
- **決策日期** 2026-12-04
- **狀態** 兩款新模型必須接入展覽。模型已建，城市接入與驗收待做
- **文件分支** `codex/exhibition-model-status`
- **文件基準** `3414fc14575042f94ed64f53d3c489e4b13f0b9f`

[輪換狀態總表](../QUESTION_ROTATION_PLAN.md#exhibition-model-replacements)記錄現行、待換入及換版後退出的模型。[展覽規格](../EXHIBITION_SPEC.md#抽題輪換唯一現行版本)記錄產品要求。

## 查核所得

- **Q02-C。** 核融合 GLB 已在主線（`0c33454b`）。[現行題組](../../survey/src/survey/questions.rotation.v1.json)的 P 版已寫核融合，`modelId` 仍為 `rectenna-farm-canopy`。[LotRuntime](../../src/lotRuntime.ts) 的 Q02-C 仍顯示農園。12-01 暫留農園的決定由 12-04 的接入要求取代。[新模型交接](q02c-fusion-pulse.md)
- **Q09-C。** 飛行船棚 GLB 已在主線（`3108737a`）。現行 P 版寫船運，題組 `modelId` 與[資產目錄](../../src/siteAssets/assetCatalog.ts)仍為 `event-shelf-2127`，實際展示地軌棚。[新模型交接](q08c-module-shelf.md) · [地軌版交接](sw-event-shelf.md)
- **退出時間。** 各新模型通過接入驗證後，舊模型才退出相應的展覽輪換。兩個選項 Q02-C、Q09-C 保留。保留農園、地軌棚資產及各自證據。葵的農園演示留在 DEV，凪的角色與舊地軌分鏡保留作參考。兩款新模型的居民場景仍按[情景計劃](../RESIDENT_SCENE_PLAN.md)另行審閱。

## 接入驗收

1. **Q02-C。** 接入 `q02c-fusion-pulse-2127`。接入輪確認地塊、足印、入口及既有路線。測試主鏡、近鏡、3.6 秒脈衝效果及減少動態。P 版保留核融合語義，大屏幕設施卡及結果效果句改用核融合。換入後實測 farm 顯隱，確認農園退出 Q02-C，舊 DEV 演示仍可開啟。
2. **Q09-C。** 在 SW 以 `q08c-module-shelf-2127` 取代地軌棚。實測飛行船吊送、入架及 A／C 往返的換場。更新 iPad P 版，由「船で運んでもらって」改成飛行船，並同步大屏幕設施卡、結果效果句與鏡頭。核對共用前庭與行人接駁。換入後確認地軌棚及其序列退出 Q09-C。
3. **每款換版。** 在真投票流程核對選中 C 的換入及離場、快照、重載／重連、Undo 和減少動態。大屏幕標題及浮標使用該次 P 版答案，建成後顯示一句效果文案。依現行[驗證流程](../VALIDATION.md)跑 `tests/rotationCaptions.test.ts` 及所需測試。換版通過才在[輪換表](../QUESTION_ROTATION_PLAN.md#exhibition-model-replacements)把新模型標成已接入、舊模型標成已退役，更新[變化總覽](../../artifacts/change-review/index.html)的實景與證據。

## 文件範圍

核對展覽規格、輪換矩陣、實作地圖、建築故事、居民文案及情景、素材庫、交接、企劃原文與生成總覽。早期設計檔、原日文假說正文、已驗收的照片／測量和 Scene Taste Decision Log 保存當時記錄。現行文件與仍可指派工作的舊交接已補上最新狀態。此輪交付文件與審閱總覽，城市、模型和題組的實際接入留在上方兩項實作工作。

## 驗證

以原工作樹 `codex/q01-shore-interchange`（`25501638e9ed39b00cd37a178d56bf6143b8a17a`）開始，與同名上游 0／0、與 fetch 後的 `origin/main` 4／133。原工作樹乾淨。獨立工作樹由文件基準建立。

- 2026-12-04 核對 31 份相關文件及審閱頁，共 1,108 個連結／圖像引用。原日文假說正文及現行題組與基準相符。核實四款新舊 GLB、展覽資產 ID 和文案狀態。
- 審閱頁重建兩次一致，共九題 27 個選項，0 張證據圖更新。素材庫索引檢查及 `git diff --check` 通過。
- 文件提交 `5a404235505f5d751b2bb3f70a33f05c504ebfc5` 經主線合併 `9f2f01338556622ce814955111bf644214cd79a4`，合併後再核對文件、來源、審閱頁與差異，均通過。
