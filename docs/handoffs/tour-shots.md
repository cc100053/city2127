# tour-shots — 巡禮站內電影式鏡頭（樣板三座）

- Owner: rex
- Status: IN_PROGRESS（樣板 rex 2026-12-10 接受；其餘 24 座、發光加強及幾何／時間建議為下一階段）
- Branch: `claude/project-thread-0u02fg`
- Base commit: `09ca49f7`（`pivot/2027-2127`）
- Last verified commit: 見本分支最新提交（提交前全套測試已跑）
- Remote availability: `origin/claude/project-thread-0u02fg`

## Session Git state

- Session starting branch and HEAD: `claude/project-thread-0u02fg` @ `09ca49f7`
- Last fetched origin/main commit: 2026-12-10 已 fetch；本分支基於 pivot，未與 main 整合
- Local changes present at session start: 無
- Upstream integration status: NOT INTEGRATED（未併入 pivot 或 main，待 rex 評審）
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

每座建築在巡禮中有多個鏡頭（功能主鏡、居民、只在有動畫時才有細節），交代用途或未來感；全部 27 座的審核及建議寫入 [TOUR_SHOTS](../TOUR_SHOTS.md)；先實作三座樣板（Q02-C、Q03-C、Q05-B），停留時間及旅程總長不變，全息圖接管照常。驗收由 owner 評審樣板。

## In-scope files and dependencies

- `opening/tourShots.js`（新）：每座的鏡頭表 `[至, 起, 終, 移動秒數, fov]`，`HERO_S = 3.6`。
- `opening/tourCamera.js`：有鏡頭表的站改用 `shotPose`；觀眾轉全息圖後回到原滑行；`early` 對有鏡頭表的站為 0；航段在低位街景鏡頭附近不按屋頂格避障（`buried`），離低位時航段斜升（`over` 的 `reach`）；`gazeBetween` 加 `way` 保持轉向一側（修正越過 180° 時視線中途翻轉）。
- `opening/opening.js`：卡片於主鏡後淡入；`cityTourBeats` 把抵站時刻送到城市。
- `src/tourBeat.ts`（新）、`src/main.ts`、`src/fusionPlant.ts`、`src/gardenEaveHousing.ts`、`src/breathingLeaf.ts`：三座的動畫循環對拍到抵站時刻（`BEAT_AT`）。
- `src/guestJourney.ts`、`survey/src/shared/hologram.ts`、`survey/src/shared/showTuning.ts`：移除第 1 站俯衝近景（`arrivalCloseUp`、`guest.widen`），全息圖解鎖時間各站一致。
- 測試：`tests/guestJourney.test.ts`、`tests/hologram.test.ts`、`tests/tourCamera.test.ts` 按新行為調整（見 Important decisions）。
- 不改：建築、比例、地塊、周邊、道路、觀眾角色位置。

## Completed work

- 現行 27 座錄影審核（七段旅程，`~/city2127-evidence/tour-shots/base/`，接觸表發佈於 `artifacts/tour-shots/base-J*.jpg`）。
- 樣板三座實作；第 1 站俯衝移除；卡片延遲；視線翻轉修正。
- [TOUR_SHOTS](../TOUR_SHOTS.md)：共通缺陷、動畫循環表、樣板說明、其餘 24 座建議、依賴。

## Actual validation results

- Verification status: PARTIAL（自動測試通過；視覺待 owner）
- Commands: root `npm test`、`npm run build`、`git diff --check`；`survey/` `npm test`、`npm run build`。
- Evidence: `~/city2127-evidence/tour-shots/after/`（`S2.mp4` 停留 8 秒、`S2-min.mp4` 停留 4 秒；答案 Q02C,Q03C,Q05B,Q04C）。錄影器 `tools/tourRec.mjs` 以虛擬時鐘驅動城市動畫。
- 未測：真機大屏 4K、iPad 實際轉動全息圖時的切換（只以時間函數及測試覆蓋）。

## Known issues and blockers

- `BEAT_AT` 為首次校準值，owner 看片後可能要微調。
- 低位街景鏡頭附近的航段不受屋頂格檢查（測試同樣豁免 60 米）；已逐段看片，但改周邊（#35）後須重看。

## Important decisions

- rex 2026-12-10：站內可硬切、站間連續；主鏡先行 3.6 秒；建立鏡頭由 3 秒航段兼任；轉全息圖即回原近景；移除第 1 站俯衝、不揮手；卡片在主鏡後出現。
- 有鏡頭表的站，最後一個鏡頭守住本站到離站，不預先轉望下一座（避免 D2 望入牆身），`tourCamera` 測試的「下一座先入鏡」對這些站豁免。

## Next expected step

rex 2026-12-10 回覆「yes all ok」：樣板及 3.6 秒主鏡接受；加強 Q02-C 閃光、Q03-C 簷燈；TOUR_SHOTS 所列幾何／時間建議全部做。下一階段（新 thread）：按 TOUR_SHOTS 逐座實作其餘 24 座，連同上述改動，每批交 rex 評審。不併入 pivot 或 main，除非 rex 同意。
