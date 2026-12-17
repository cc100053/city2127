## Work
- 2026-12-17 東京 · 2027 台場 R3.1 車流收尾 https://github.com/cc100053/city2127/pull/77 （draft，base main，未合併）。codex/2027-traffic-r3-1 @ a48302c583880ed506da340a3564b00bac69a4e7，由 #76 61844703542a5885cc77f15a0303c0f9d80ff6de 開分支，包含 #74、#75、#76。只看本輪比較 61844703..a48302c5。指定 3 個測試及 git ls-files 副本 npm run check PASS（113 docs）。GitHub CI check ×2、guard ×2 已全綠。 本機未追蹤 resident-bedroom 等未動。沒有開 R4。
- 2026-12-17 東京 · PR 71 iPad 短文案：rex 喺 Doc 留「FIX」，27 條名稱跟 BUILDING_STORIES.md 建物名、一句跟問題選項要點，Q01A 刪「友だちの家」。claude/ipad-short-building-text @ 54ba760d，已 merge main 6beec50b（page6Tour 同 PR 70 衝突已解：保留「n / total」）、PROJECT.md iPad 巡禮描述已補。docsGuard、git diff --check、TOUR_PAD 鍵及長度檢查 PASS。仍 draft，等 rex 校對及合併。
## Decisions
- rex 本輪只指示 R3.1，視覺驗收同合併另等指示。i6 原問題來自 0 → 14 及 3 → 53 橫過導流區，現由 0 → 53 → 3 → 14 繞回。46／47 西端經路口繞回，盡頭可行路面約 8 米，保留一次三點掉頭在 (673, −389) 無斜紋直路。R2 61271454 的 medianReturns() 米色半圓保留。酒店沿用 GLB z27_road 貼圖和頂點色。維持行人 1 米採樣。
- rex 2026-12-17（Doc 留言「FIX」）：iPad 短文案要跟最新建物故事同問題答案；大畫面文案不變。
## Evidence
- ~/city2127-evidence/city-model-repair/r3.1/REPORT.md、replay.html、compare/ 22 組、details/ 6 張、analysis/。Chrome 1600×900 正午 cityTimeJump(0,0) cityClock(30)，詳細時刻見 poses.json。接通 34、43、45、51、56，47 / 57 條，10 迴圈，192 車含 9 巴士。600 秒輪位 0 / 4,608,000，車身、車人、中心偏離 0，18 秒草地 0，z27_granite 332。行人 229 / 288,454，車道出現 0 / 7,562。加密抽樣和每段 200 等分輪位亦為 0。
- TOUR_PAD 27 鍵 = TOUR_ORDER，名稱 ≤14 字、一句 ≤29 字；docsGuard PASS（113 份）；git diff --check PASS。CI 紅只因 ferry lane 已知問題（如 main 已有 #69 應轉綠）。
## Next
- #77 等 rex 視覺驗收及獨立合併指示。下輪如獲指示從 codex/2027-traffic-r3-1 開 codex/2027-people-r4，讀 ~/city2127-evidence/city-model-repair/PROMPT_R3.1_R4.md 及 r2/REVIEW_PR75.md 第 5、6 節。先查 81 次腳下未命中、Teleport 格網 14 次，再補鋪裝區覆蓋及後備模式。R3 舊待查車道及輪位以 R3.1 報告為準。
- rex 校對 Doc 及 PR 71，轉 ready 後合併（rex 決定）。22:00 JST code freeze。
