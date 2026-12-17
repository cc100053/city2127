## Work
- 2026-12-17 東京 · 詳細 iPad 第 1 步量度頁 https://github.com/cc100053/city2127/pull/79 （base main，未合併）。detail-ipad-perf @ 1b774350（draft），由 main 3f10051e 開分支。新增 detail-perf.html + src/detailPerf.ts（開發頁，不屬任何 build input），src/rotationMotion.ts 純新增 stopRotationMotion(root)，docs/handoffs/detail-ipad-step1.md 及 handoffs/README.md 一行。npm test 全部項目（docsGuard 之後逐項另行執行）、三套件 build、git diff --check PASS；本機 docsGuard 只因工作目錄既有未提交的 fuji-r*.html 刪除而紅。CI 當時 pending，未確認轉綠。已在區域網非安全來源確認結果匯出方框與「保存」可用；未在 WebKit／觸控跑過（本機 iOS 模擬器無存取權）。另在 .claude/launch.json（本機、未入 Git）加了 detail-perf-lan 一項，rex 不需要可刪。
- 2026-12-17 東京 · R4 行人 https://github.com/cc100053/city2127/pull/78 （draft，base main，未合併）。codex/2027-people-r4 @ 011aeae8048537b4dda4ad02df9b540dab68b807，基於 #77 a48302c583880ed506da340a3564b00bac69a4e7，包含 #74–#77。只看本輪 a48302c5..011aeae8。指定三測和 git ls-files 乾淨副本 npm run check PASS。未追蹤 resident-bedroom 等未動。
- 2026-12-17 東京 · 2027 台場 R3.1 車流收尾 https://github.com/cc100053/city2127/pull/77 （draft，base main，未合併）。codex/2027-traffic-r3-1 @ a48302c583880ed506da340a3564b00bac69a4e7，由 #76 61844703542a5885cc77f15a0303c0f9d80ff6de 開分支，包含 #74、#75、#76。只看本輪比較 61844703..a48302c5。指定 3 個測試及 git ls-files 副本 npm run check PASS（113 docs）。GitHub CI check ×2、guard ×2 已全綠。 本機未追蹤 resident-bedroom 等未動。當時尚未開 R4。
- 2026-12-17 東京 · PR 71 iPad 短文案：rex 喺 Doc 留「FIX」，27 條名稱跟 BUILDING_STORIES.md 建物名、一句跟問題選項要點，Q01A 刪「友だちの家」。claude/ipad-short-building-text @ 54ba760d，已 merge main 6beec50b（page6Tour 同 PR 70 衝突已解：保留「n / total」）、PROJECT.md iPad 巡禮描述已補。docsGuard、git diff --check、TOUR_PAD 鍵及長度檢查 PASS。仍 draft，等 rex 校對及合併。
## Decisions
- rex 2026-12-17：執行 detail iPad 計劃第 1 步（只做量度，第 2 步起未開工）。詳細 iPad 機種未定，由本測試結果決定。通過標準：≥30 fps、載入 <約 5 秒、20 次切換不崩潰且物件不增。真機測試與視覺／合併決定全在 rex。
- rex 指示執行 R4。保留 1 米柏油採樣。Teleport 窄斜邊的兩個行人位置轉到站前廣場，另一條前庭步道兩端各縮入 3 米。Arena 收窄後少一組並排朋友。未改 HAL223、地形、鏡頭、原模型或 57 條原始車道。視覺及合併都等 rex 決定。
- rex 本輪只指示 R3.1，視覺驗收同合併另等指示。i6 原問題來自 0 → 14 及 3 → 53 橫過導流區，現由 0 → 53 → 3 → 14 繞回。46／47 西端經路口繞回，盡頭可行路面約 8 米，保留一次三點掉頭在 (673, −389) 無斜紋直路。R2 61271454 的 medianReturns() 米色半圓保留。酒店沿用 GLB z27_road 貼圖和頂點色。維持行人 1 米採樣。
- rex 2026-12-17（Doc 留言「FIX」）：iPad 短文案要跟最新建物故事同問題答案；大畫面文案不變。
## Evidence
- 詳細 iPad 量度（Mac Chromium 前景、DPR 1、約 1024×768，非 iPad 結論）：Q06-A 20 秒旋回 60 fps、最差 18 ms、動き 0.1 ms／描画 1.1–2.1 ms；dispose 10 圈 40 次切換每次 200–250 ms，各模型形狀數每圈不變，JS 堆 170–395 MB 鋸齒無單向增長；keep 3 圈每次 16–34 ms；人物 instanceMatrix 抽樣確認走動；區域網 http://192.168.0.215:5173/detail-perf.html 回 200。測法全文見 docs/handoffs/detail-ipad-step1.md。
- ~/city2127-evidence/city-model-repair/r4/REPORT.md、review.html 15 組、compare/ 35 組、replay.html 及 analysis/。Chrome 1600×900 正午，cityTimeJump(0,0)，cityClock(30)，後備模式令 transit27.prepare 拋錯，台場站第 83 秒。R3.1→R4 運行時步道 84→103，出現未命中 81→0，格網柏油出現 14→0，行進中射線未命中 1406→0，行車面 229→0 / 315128，出現 9602 次。47 車道、10 迴圈，車身車人重疊、中心及輪位越界、18 秒草地均 0。台場站軌道點 172–176 由 7 升至 14.9–15.2 米，酒店後備路面已繪製。
- ~/city2127-evidence/city-model-repair/r3.1/REPORT.md、replay.html、compare/ 22 組、details/ 6 張、analysis/。Chrome 1600×900 正午 cityTimeJump(0,0) cityClock(30)，詳細時刻見 poses.json。接通 34、43、45、51、56，47 / 57 條，10 迴圈，192 車含 9 巴士。600 秒輪位 0 / 4,608,000，車身、車人、中心偏離 0，18 秒草地 0，z27_granite 332。行人 229 / 288,454，車道出現 0 / 7,562。加密抽樣和每段 200 等分輪位亦為 0。
- TOUR_PAD 27 鍵 = TOUR_ORDER，名稱 ≤14 字、一句 ≤29 字；docsGuard PASS（113 份）；git diff --check PASS。CI 紅只因 ferry lane 已知問題（如 main 已有 #69 應轉綠）。
## Next
- 詳細 iPad：rex 在候選 iPad 上跑 detail-perf.html（冷快取、自動鎖定永不、Safari 網頁檢閱器看記憶體），回報 JSON；據此選機，再開第 2 步（詳細頁與佇列）。PR #79 等 rex 指示才合併。
- #78 等 rex 人流密度、列車和後備酒店視覺驗收，等獨立合併指示。後續建議先查台場站外 7 個既有軌道高度跳變（8、26、260、276、395、410、575），再看 r4/analysis/detail.log 舊步道與矮籬、草邊高差。#77 東端仍有一次三點掉頭、10 條未用車道，半圓保留。
- rex 校對 Doc 及 PR 71，轉 ready 後合併（rex 決定）。22:00 JST code freeze。
