## Work
- PR https://github.com/cc100053/city2127/pull/95 docs/led-akihabara c9c8cda8e441faeec8735f4bf76d63bcfcb69cc8 from 2cca519d merged into main 90f2d27561b6b51d21d610a4dd39580430b50ba7 at rex’s request.
- 2026-12-27 東京 · 效能量度腳本修正 https://github.com/cc100053/city2127/pull/94 （draft，base main，未合併，同 #74–#93 無關）。fix/perf-baseline-wait @ 0919a8da：scripts/perfBaseline.mjs 改為等城市載入完先量度（原本固定 25 秒，M1 實測要 26–29 秒）。乾淨副本 140 步中 139 步過，docsGuard 因副本冇 .git 失敗，喺原 repo 另跑 PASS。
- 2026-12-27 東京 · 台場 R7b https://github.com/cc100053/city2127/pull/93 （draft，base main，未合併）。feat/odaiba2027-r7b-alignment @ 96cd761ea719f8cdf9a499150af1a21d2df5d6a3，由 R6 4fb51f74 開出；只看 4fb51f74..HEAD。DECKS 轉 180° 向海移 4.3 m（src/odaiba-layout.json、scripts/read-odaiba-layout.py），花園橋落腳加電梯廳（src/skyways.ts）；全息清空改整件隱藏（src/lotClearing.ts，tjHoles 已移除）。乾淨副本 107 步全過；GitHub CI 當時未確認。
- 2026-12-22 東京 · 2027／2127 海岸 R6 三節全部完成，待 rex 驗收 https://github.com/cc100053/city2127/pull/92 （draft，base main，未合併）。feat/odaiba2027-r6-coastline @ 4fb51f749df0c1ccda65027933b907f7a856e9d0，由 R4.4 0ca754de 疊 R5 444eaba6 及 main 2cca519d；只看 33d50964..HEAD。2027：src/shore27.ts 載入時裁補（GLB 不變），地圖烘焙同步。2127：src/arenaPlatform.ts。乾淨副本 check 全部步驟分套件 PASS，GitHub CI 4/4 PASS。
- 2026-12-22 東京 · 重構 src/main.ts（畫面和流程不變），三個 PR 已於 2026-12-22 按 rex 指示依次合併到 main 2cca519d，GitHub CI 全綠，由 main a3a2d428 開出：PR #88 接口測試 claude/project-thread-dm77ia @ 8467002175f63ed846a180111efd0bb68c8e1602；PR #89 建築載入搬到 src/cityModels.ts，claude/project-thread-dm77ia-2 @ 0d1a032e796c9b43b94e619abb1d6efee7c98c05；第 3 步天空和後期效果搬到 src/citySky.ts、src/cityComposer.ts，claude/project-thread-dm77ia-3 @ 9b31f5d2a822899ca647dca65b1aeac1eaa34f91。三個 commit 的乾淨匯出副本 npm run check 均 PASS。試合併 #87 只有原有的 package.json 衝突。
- 2026-12-21 東京 · city2127 台場 R4.4 https://github.com/cc100053/city2127/pull/87 （draft，base main，未合併）。codex/2027-people-r4-4 @ 0ca754de，由 #83 9b42d30b 開，只看 9b42d30b..HEAD。S1 9f3d9904：DiverCity 回程路緣運行時降低（src/paving27.ts dropKerb／landingHeight），動畫網格接觸 4→0。S2 0ca754de：87 次草邊＝84 鋪面裂縫（誤報，但睇得到，待 rex 判斷）＋2 誤報草邊＋1 真（步道 2 偏離木板 0.4 m，已修）。S3：產品鏡頭每 0.5 秒，待機／飛入 0，出窗第 1.5–3 秒海濱公園 4 個端點 6–10 px，只記錄。步程 10,798.2142、出現 11,657、指定三測、乾淨副本 npm run check、GitHub CI 全 PASS。REPORT＋zip：~/city2127-evidence/city-model-repair/r4.4/、r4.4.zip。量度工作夾 /private/tmp/city2127-r44。
- 2026-12-22 東京 · 2027 台場 R5 完成，待 rex 驗收 https://github.com/cc100053/city2127/pull/91 （draft，base main，未合併）。feat/odaiba2027-r5-visual-repair @ 444eaba6cdf3a4ad889b0a0164dfd94fb284ffbe，由 jerrycai88 636c6e61 疊加，已普通 merge main a3a2d428（exitGlass 測試衝突兩邊保留）。今輪：大井起重機加碼頭、青海 6→3 支全部落地、city_backdrop.py 可自行匯出 GLB。npm run check 全部步驟喺乾淨副本分套件通過。
- 2026-12-20 · rex 確認本機音效已修好，指示 push main。PR #85 已關閉，直接 fast-forward main 8683a0ae → e1696d29928a5596f0273adf557e496fded69f3f，已核對遠端。
- 2026-12-20 東京 · iPad 穩定性 https://github.com/cc100053/city2127/pull/86 （按 rex 指示合併到 main，a3a2d42855f46057d3cdc58c3e1c47ff4e753f0c，GitHub CI 和 Docs 通過）。claude/ipad-stability @ 6632819c4c50eca09e30eef7d9a139f50d3e347d，由 main 8683a0ae 開分支。手部追蹤：看門狗（無結果 4 秒×2 次或鏡頭 track ended → 重開鏡頭）、fail 唔再永久（2–30 秒自動重試，拒絕／無鏡頭除外）、getUserMedia／play 20 秒逾時、pageshow／pagehide。防縮放：guest.html maximum-scale=1、src/ui/noZoom.ts（gesture／dblclick 取消、visualViewport>1 彈返）。另：WebSocket 背景 10 秒後或 online 時重連、全息 GPU 失效每站重建一次、guest-terminal 禁 pull-to-refresh／長按／選字。已修正兩種啟動失敗次序：重試時重建 Worker，舊相機請求回來時停止其串流。
- 2026-12-19 東京 · 夜間穿窗閃白／變黑已修正，按 rex 指示直接推上 main 8683a0ae（無 PR）。時空旅程不再建立 `holo-opening-exit-frame`；`FUJI27_HAL223_glass` 改用獨立材質（src/odaiba2027.ts `exitGlass`），穿窗前 0.8 至 0.1 秒淡出（`cityExitGlass`），穿窗後還原。乾淨副本 npm run check PASS。
- 2026-12-19 東京 · 穿窗兩個黑色閃動已修正並按 rex 指示直接推上 main e081327f（無 PR）。左上角大方塊：src/answerHolo.ts 全息邊緣 pow 底數加 max(0.,…)，src/floaters.ts、src/timeJump.ts 同式一併改；黑邊：opening/venueRoom.js `exit-frame-ring` 改為只加顏色的混色。乾淨副本 npm run check PASS；18 位真流程測試觀眾、日夜窗邊掃描均無黑塊。推送時 GitHub CI 未完成。未查：夜間 22 時穿窗一刻閃白後變黑。
- 2026-12-18 東京 · city2127 台場 R4.3 https://github.com/cc100053/city2127/pull/83 （draft，base main，未合併）。codex/2027-people-r4-3 @ 9b42d30b296d344d3b5d307b6d06d488b312f31e，依賴 #82 → #81 → #80 → #74–78；只看 38483710..HEAD。Codex 額度用完前已完成修正、指定三測、全城回歸、乾淨副本 npm run check 及 GitHub CI 4/4 PASS；PR 描述已更新。Claude 收尾：REPORT.md 補齊程式、出入、測試、未修正及下一輪各節，數據搬入證據目錄，sha256 已生成。
- 2026-12-18 東京 · transit27 三個自動防護 https://github.com/cc100053/city2127/pull/82 （draft，base main，未合併）。claude/transit27-guards @ 384837100541569c18329baac43f8d803219847b，由 R4.2 db3b1e96 開分支，依賴 #81 → #80 → #74–78；只看 db3b1e96..HEAD。survey 對位測試、createTrafficLoops skipped/services + streets.json sha256、修整搬去 src/transit27Host.ts（index.js 還原 fd4e09c7）。指定三測、tsc、git ls-files 乾淨副本 npm run check PASS；GitHub CI 4/4 PASS。
- 2026-12-17 東京 · city2127 2027 台場 R4.2 https://github.com/cc100053/city2127/pull/81 （draft，base main，未合併）。codex/2027-people-r4-2 @ db3b1e96afd80351093300b12dbf592ce088473a，依賴 #80 509824747240d09f382d62a96e699a456b7454b6，含 #74–78。七檔，63 條步道及地區活動，runtime 接合海濱板縫、南岸石壆及廣場支路。指定測試、乾淨追蹤檔 npm run check 和 GitHub CI 4/4 通過。
- 2026-12-17 東京 · 2027 台場 R4.1 https://github.com/cc100053/city2127/pull/80 （draft，base main，未合併）。codex/2027-people-r4-1 @ 509824747240d09f382d62a96e699a456b7454b6，基於待審 #78 011aeae8048537b4dda4ad02df9b540dab68b807，包含 #74–#78。指定三測、git ls-files 乾淨副本 npm run check（113 docs）、GitHub check ×2 及 guard ×2 PASS。
- 2026-12-17 東京 · 詳細 iPad 第 1 步量度頁 https://github.com/cc100053/city2127/pull/79 （base main，未合併）。detail-ipad-perf @ 1b774350（draft），由 main 3f10051e 開分支。新增 detail-perf.html + src/detailPerf.ts（開發頁，不屬任何 build input），src/rotationMotion.ts 純新增 stopRotationMotion(root)，docs/handoffs/detail-ipad-step1.md 及 handoffs/README.md 一行。npm test 全部項目（docsGuard 之後逐項另行執行）、三套件 build、git diff --check PASS；本機 docsGuard 只因工作目錄既有未提交的 fuji-r*.html 刪除而紅。CI 當時 pending，未確認轉綠。已在區域網非安全來源確認結果匯出方框與「保存」可用；未在 WebKit／觸控跑過（本機 iOS 模擬器無存取權）。另在 .claude/launch.json（本機、未入 Git）加了 detail-perf-lan 一項，rex 不需要可刪。
- 2026-12-17 東京 · R4 行人 https://github.com/cc100053/city2127/pull/78 （draft，base main，未合併）。codex/2027-people-r4 @ 011aeae8048537b4dda4ad02df9b540dab68b807，基於 #77 a48302c583880ed506da340a3564b00bac69a4e7，包含 #74–#77。只看本輪 a48302c5..011aeae8。指定三測和 git ls-files 乾淨副本 npm run check PASS。未追蹤 resident-bedroom 等未動。
- 2026-12-17 東京 · 2027 台場 R3.1 車流收尾 https://github.com/cc100053/city2127/pull/77 （draft，base main，未合併）。codex/2027-traffic-r3-1 @ a48302c583880ed506da340a3564b00bac69a4e7，由 #76 61844703542a5885cc77f15a0303c0f9d80ff6de 開分支，包含 #74、#75、#76。只看本輪比較 61844703..a48302c5。指定 3 個測試及 git ls-files 副本 npm run check PASS（113 docs）。GitHub CI check ×2、guard ×2 已全綠。 本機未追蹤 resident-bedroom 等未動。當時尚未開 R4。
- 2026-12-17 東京 · PR 71 iPad 短文案：rex 喺 Doc 留「FIX」，27 條名稱跟 BUILDING_STORIES.md 建物名、一句跟問題選項要點，Q01A 刪「友だちの家」。claude/ipad-short-building-text @ 54ba760d，已 merge main 6beec50b（page6Tour 同 PR 70 衝突已解：保留「n / total」）、PROJECT.md iPad 巡禮描述已補。docsGuard、git diff --check、TOUR_PAD 鍵及長度檢查 PASS。仍 draft，等 rex 校對及合併。
## Decisions
- LED purchasing and wiring guide merged. No orders or reservations. Verify ESP32 variant before choosing GPIO. Hardware untested.
- rex 2026-12-27 回覆 R7a：DECKS 轉 180°；全息圖出現時車輛完整、樹木隱藏、大樓不切開；富士對位接受。街燈跟樹一齊隱藏、天橋／高架廣場保持完整係 Claude 補嘅決定，Q03B／Q03C 因此被廣場遮住下半部，待 rex 睇。R6 驗收未有明確回覆。
- rex 2026-12-22：R6 六區全部採用建議 a（A–F），按 PROMPT_R6.md 執行；B 平台是「2127 地形鎖定」唯一例外。待決定：B 平台用途；0／1／3 號步道縮短後人數不減（間距 26–29 m）是否接受。
- rex 2026-12-22：R5（PR #91）驗收 OK，包括青海 3 支起重機及大井碼頭。合併時間未指示。BACK27 遠景樓及彩虹橋暫時擱置，rex 會再講，勿主動提出改動。
- rex 2026-12-22：同意開展前按三步重構 main.ts，每步一個 PR；rex 同日指示三個全部合併（未說明是否已看大屏）。opening.js 拆分及 2027 檔案整理留待展覽後，survey/ 不在範圍。
- rex 2026-12-21：R4.3 視覺 OK（合併另等指示）；R4.4 由 Claude 執行。
- rex 2026-12-21：S1 揀「降低路緣」——步道 34 跨越嘅 11.5 cm 垂直路緣，喺運行時局部改成 1:12 斜坡（3.8 m 闊＋兩邊 1 m 漸變），因為「鞋底陷入 ≤2 cm」同 R4.2 428 號「中心浮空 <10 cm」單靠身體高度無法同時成立。
- 計劃書 R0–R7 原文：~/city2127-evidence/city-model-repair/PLAN_R0_R7.md。R5 已做完（PR #91），餘下 R6（海岸，要 rex 先定 A–F 設計方向）、R7。
- rex 2026-12-21：R5 暫不合併 main；計劃書尚餘約 3 輪，全部做完先考慮合併。
- 音效修正已上 main，未包括本機 fuji-r4 至 r9 的 HTML 刪除。
- rex 2026-12-19：夜間穿窗閃白變黑「直接改, verify then push main」。
- rex 2026-12-19：穿窗兩個黑色閃動「直接改, verify then push main」。
- rex 2026-12-18：R4 之後做 R4.4 收尾（DiverCity 34 四組接觸、87 次草邊分真假、產品鏡頭內出入端點），唔開新美術方向。交俾隊友喺佢自己部電腦用 Codex 做；指示分 S1–S3 三個 session（慳 token）。
- R4.3 由 #82 38483710 開出，行人對照 R4.2 db3b1e96。保留 103 路、1088 位置、15 對朋友及約 3 m 比例漸現。未獲視覺驗收或合併許可。
- rex 2026-12-18：R4.3 開喺 #82（claude/transit27-guards）上面。
- 2026-12-18 rex：R4.2 完成，R4.3 已出但未開工；空檔先做 transit27 防護（#82）。合併另等 rex。
- R4.2 保留 103 條、1,088 個位置及 15 組朋友。2、62 窄位同向，十條分段，九條起點移逾 50 m。有效長度少 7.05%，全城出現 9,589 → 11,784。漸現機制不變。分布及視覺未驗收，合併另待 rex 決定，未開下一輪。
- rex 2026-12-17：交通模型（transit27 五個車輛 GLB，jerrycai88 fd4e09c7）之後可能同名換新版。注意事項已寫入計劃書 PROMPT_R3.1_R4.md（先讀第 6 項、不可修改、回覆 rex），全文喺 ~/city2127-evidence/city-model-repair/TRANSIT_MODEL_NOTES.md。R4.2 起每輪開工前都要對五個 GLB 嘅 sha 同 fd4e09c7 基準，有變就先停報 rex；換新版要開獨立 branch，唔好直接覆蓋 index.js。rex 已批三個自動防護（survey 對位、車道迴圈＋streets.json hash、index.js 7 行搬去 src/transit27Host.ts），揀咗等 R4.2 push 之後由 Claude 開 claude/transit27-guards 做。Codex token 用完，R4.2 暫時未 commit。
- rex 指示 R4.1 修正後備列車及行人，保留原正常模式、1 米柏油採樣、原車道及未追蹤檔案。烘焙用 transit27 平面雙軌各自量石質軌面。Teleport 16 三組家庭同向過窄位，20 保留五個位置繞入口外圍，36 避座椅與上蓋柱。人流密度不改，視覺及合併分別由 rex 決定。
- rex 2026-12-17：執行 detail iPad 計劃第 1 步（只做量度，第 2 步起未開工）。詳細 iPad 機種未定，由本測試結果決定。通過標準：≥30 fps、載入 <約 5 秒、20 次切換不崩潰且物件不增。真機測試與視覺／合併決定全在 rex。
- rex 指示執行 R4。保留 1 米柏油採樣。Teleport 窄斜邊的兩個行人位置轉到站前廣場，另一條前庭步道兩端各縮入 3 米。Arena 收窄後少一組並排朋友。未改 HAL223、地形、鏡頭、原模型或 57 條原始車道。視覺及合併都等 rex 決定。
- rex 本輪只指示 R3.1，視覺驗收同合併另等指示。i6 原問題來自 0 → 14 及 3 → 53 橫過導流區，現由 0 → 53 → 3 → 14 繞回。46／47 西端經路口繞回，盡頭可行路面約 8 米，保留一次三點掉頭在 (673, −389) 無斜紋直路。R2 61271454 的 medianReturns() 米色半圓保留。酒店沿用 GLB z27_road 貼圖和頂點色。維持行人 1 米採樣。
- rex 2026-12-17（Doc 留言「FIX」）：iPad 短文案要跟最新建物故事同問題答案；大畫面文案不變。
## Evidence
- docs/CITY2127_LED_HANDOFF.md and docs/EXHIBITION_POWER_PLAN.md. Amazon ¥3590 + stores ¥1080 = ¥4670, ¥4750 with spares. npm run check passed on a clean exported PR snapshot with local test sockets enabled. Five-page docs/CITY2127_LED_WIRING.pdf and .html added. npm run check and both GitHub docs checks passed on c9c8cda8. Verified main PDF byte-for-byte.
- R7b ~/city2127-evidence/city-model-repair/r7b/：REPORT.md、1–5 對照圖、analysis/（poses.mjs 用展演答題鏡頭影各選項、perf.mjs）。Playwright 改用 CITY2127_PLAYWRIGHT_PATH=~/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs。已錄 wave.mp4、answers.mp4（無聲）；6-Q03-through.jpg、7-Q03-pink.jpg 係 Q03 比較；未測展場電腦。
- R6 ~/city2127-evidence/city-model-repair/r6/：REPORT.md、compare/ 九張、before／after、analysis/（land.mjs、zones.mjs、zfight.mjs、perf2.mjs）。兩代陸地差 A 35,107→2,187、B 35,098→108、C 18,443→2,703、D 21,301→3,373 m²。行人踩水、踩草、車道均 0。未測展場電腦、4K、?screen；perfBaseline 未跑成，無旅程最忙一刻數字。
- R6 簡報 ~/city2127-evidence/city-model-repair/r6-brief/：台場海岸線修正目標_R6.pdf（8 頁，團隊分享用）、0–7 對照圖、raw/target-*.jpg 目標標示圖、analysis/（影相及 PDF 腳本）。量度原報告：~/city2127-evidence/main-update-traffic/REPORT.md 第 4、8 節。
- R5 ~/city2127-evidence/city-model-repair/r5/：REPORT.md、compare/ 六張對照、before／after、analysis/（量度工具及數據）。遠景 12,828→12,122 三角面；88 座樓仍同共用方塊相交，待機 0 px、旅程最多 102 px，不改。本機 Homebrew Node 及全域 Playwright 已不存在，影相要設 CITY2127_PLAYWRIGHT_PATH。未測展場電腦、4K、?screen。
- 重構前後畫面及場景物件比對：~/city2127-evidence/refactor-main/（shoot.mjs、diff.mjs）。未量度 4K 幀率。全息圖薄片數目會因建立時間差一塊，屬隨機差異。
- PR #86 6632819c：npm run check -- 8683a0ae PASS。Mac Chromium npm run test:hand-browser PASS，新增 handRecovery.browser.mjs 模擬相機與 Worker 各自先失敗並驗證只有新串流活躍及持續送幀，兩位訪客流程 20 次抓取。未測真機 iPad Safari。
- 音效 sound、screenFocus.test.ts 及 git diff --check 通過。main CI 50581755053 和 Docs 50581754988 PASS。本機 npm run check 因未提交的 fuji-r4 至 r9 HTML 刪除而 docsGuard FAIL。
- 夜間穿窗 ~/city2127-evidence/flyout-night-flash/：base/night.mp4（22 時整段）、crossing-night-slow.mp4、crossing-night-vs-noon.jpg、layers.jpg、probe.mjs／probe2.mjs（逐層隱藏，1600×900 headless 定格）。隱藏兩件物件後兩個跳變全消失。現場 ?screen、4K 未測。 修正後：before-after.jpg、crossing-night-fixed-slow.mp4、after/、probe-after.mjs；穿窗一刻天空每格變化由約 41 降至 1 以下。
- 穿窗黑閃 ~/city2127-evidence/flyout-black-glitch/：base（整段）、before／after／before-after（39–41.6 s，after 為記憶體內試改）、night-crossing.jpg。日間兩組答案及夜間都有黑邊；試改後日夜皆無。三次實時播放（headless 1600×900）未見全屏黑；現場 ?screen 路徑及 4K 未測。另：hour=22 於 41.19 s 城市層先閃白再轉黑，原因未查。 大方塊證據在 square/（reproduced*.jpg、square-before-after.jpg、probes/）：真流程 18 位測試觀眾出現 2 次；同一批隨機鏡頭 3,200 次，現有 12 次出錯，修正 0 次。
- R4.3 ~/city2127-evidence/city-model-repair/r4.3/：REPORT.md、review.html（259 組、0 錯誤）、density/index.html、summary/issues/contacts/endpoints.json、routes.csv、analysis/（shots.json 機位、verify.log、npm-check.log、browser.json、head-ci.json）、sha256.txt。正午 1600×900、cityTimeJump(0,0)。600 秒：接觸組 48→4（剩 DiverCity 34 斜面，最大陷入 11.24 cm），草蓋鋪裝 713→0，草邊 81→87，步程 10,692.46→10,798.21 m（+105.75），出現 11,784→11,657。9 條移線 0/9 搬回、10 條分段 0/10 接通。Codex 暫存 /private/tmp/city2127-r43/ 保留作重現。
- ~/city2127-evidence/transit27-guards/：host.mjs（Vite 5180，R4.2 vs 本 branch，before/after/after2/after-fallback）、check.sh、diff-*.jpg。列車 5,564 instance 喺 t=0/30/83 差 0 m；21 個 Z27_A_roads/underpass、D27_* mesh 位置/顏色/index hash 全同；酒店路用同一 z27_road。s1/s3/s7 相只有邊緣雜點，同本 branch 兩次之間一樣（渲染雜訊）。後備模式起到（36 instance、灰路面、0 error）。反向測試：survey +5 cm、車道 99、streets 3↔14、一點 +1 cm 全紅；service 內 53/3 對調由舊有重疊測試捉到。
- R4.2 本機 ~/city2127-evidence/city-model-repair/r4.2/ 的 REPORT.md、issues.json、summary.json、review.html、analysis/routes.csv。shoot.sh + frames.json / endpoints.json，正午 1600×900，cityTimeJump(0,0)，各組同一 cityClock。146 組。600 秒草面 11,484 → 794（覆蓋 713、接縫 81），矮籬 229 → 0，逾 20 cm 高差 11,635 → 4（41 細縫，雙腳各 ≥7/9）。水平穿越 23,488 → 0，動畫網格接觸逾基點 20 cm 2,913 組 → 0，仍有 48 組低位接觸。抽樣限制見報告。
- ~/city2127-evidence/city-model-repair/r4.1/REPORT.md、review.html 46 組、analysis/。1600×900 正午 cityTimeJump(0,0)、cityClock(30)，例外時刻見 views.mjs，攔截 prepare() 觸發後備。7 處 >3 m 跳變歸零，雙軌 14.20–14.21 m。103 步道、1088 位置、15 組朋友，出現 9589 和行進 315144 次，未命中及車道均 0。六段實際高差 >20 cm 342→0，矮籬 22→0，草面 339→25。原 597 次前庭柏油保留。47/57 車道、10 迴圈、192 車含 9 巴士，車身、車人、中心及車輪越界均 0。
- 詳細 iPad 量度（Mac Chromium 前景、DPR 1、約 1024×768，非 iPad 結論）：Q06-A 20 秒旋回 60 fps、最差 18 ms、動き 0.1 ms／描画 1.1–2.1 ms；dispose 10 圈 40 次切換每次 200–250 ms，各模型形狀數每圈不變，JS 堆 170–395 MB 鋸齒無單向增長；keep 3 圈每次 16–34 ms；人物 instanceMatrix 抽樣確認走動；區域網 http://192.168.0.215:5173/detail-perf.html 回 200。測法全文見 docs/handoffs/detail-ipad-step1.md。
- ~/city2127-evidence/city-model-repair/r4/REPORT.md、review.html 15 組、compare/ 35 組、replay.html 及 analysis/。Chrome 1600×900 正午，cityTimeJump(0,0)，cityClock(30)，後備模式令 transit27.prepare 拋錯，台場站第 83 秒。R3.1→R4 運行時步道 84→103，出現未命中 81→0，格網柏油出現 14→0，行進中射線未命中 1406→0，行車面 229→0 / 315128，出現 9602 次。47 車道、10 迴圈，車身車人重疊、中心及輪位越界、18 秒草地均 0。台場站軌道點 172–176 由 7 升至 14.9–15.2 米，酒店後備路面已繪製。
- ~/city2127-evidence/city-model-repair/r3.1/REPORT.md、replay.html、compare/ 22 組、details/ 6 張、analysis/。Chrome 1600×900 正午 cityTimeJump(0,0) cityClock(30)，詳細時刻見 poses.json。接通 34、43、45、51、56，47 / 57 條，10 迴圈，192 車含 9 巴士。600 秒輪位 0 / 4,608,000，車身、車人、中心偏離 0，18 秒草地 0，z27_granite 332。行人 229 / 288,454，車道出現 0 / 7,562。加密抽樣和每段 200 等分輪位亦為 0。
- TOUR_PAD 27 鍵 = TOUR_ORDER，名稱 ≤14 字、一句 ≤29 字；docsGuard PASS（113 份）；git diff --check PASS。CI 紅只因 ferry lane 已知問題（如 main 已有 #69 應轉綠）。
## Next
- Recheck store stock before Jan 5–6 shopping, especially Pikari. Verify polarity, available current, inrush, protection and sustained operation before use.
- R5（PR #91，draft）已驗收，CI 全過，等 rex 指示合併；同 R4.x 一齊上要重跑 node scripts/bake2027Map.mjs。
- R6（PR #92，draft）等 rex 驗收及指示合併；依賴 #74–#78、#80–#83、#87、#91。
- R7b（PR #93，draft）等 rex 視覺驗收；依賴 #92。先睇 7-Q03-pink.jpg：全息係粉紅色時同紅磚廣場相近，睇唔清。Claude 建議被遮部分用 60% 亮度透出，只係頁面試作，未入程式，等 rex 揀。
- #74–#93 使用者想之後一次過合併（#93 已包含其餘 12 條分支，2026-12-27 核對）；等 rex 指示，合併前重新核對衝突同 CI。
- F0–F6 未來感計劃由另一位隊友負責，進度未知。
- 音效已完成，後續分支請核對最新 main。
- PR #86：rex 喺真 iPad 按 PR 描述 7 步測（雙擊／捏、鎖機 10 秒、開相機 app、控制中心、轉直再轉橫、完整一位觀眾），PR #86 已合併。
- 穿窗黑閃及夜間閃白變黑：均已修正並在 main；大屏重新載入後由 rex 實機確認（?screen 及 4K 未測）。
- R4.4 kit：~/city2127-evidence/city-model-repair/r4.4-kit.zip（PROMPT_R4.4.md、R4.3 REPORT 及剩餘問題 JSON、Codex 量度腳本，路徑要改）。隊友由 #83 head 開 codex/2027-people-r4-4；完成後交證據 zip 俾 rex。合併仍待 rex。
- R4.3 完成，等 rex 睇 REPORT「建議先看」及 review.html，決定 #83 視覺驗收、九條移線／十條分段是否接受，及是否開下一輪（候選：DiverCity 34 四組接觸）。不要合併或自動開工。
- R4.2 等 rex 查看 joint、inspect-support41、inspect-cover58/64、inspect-moved 和六區 fade 連拍。若授權下一輪，先核對南廣場 24 次草面覆蓋逾 10 cm 及舊路分段後的進出節奏。不要自動開工或合併。
- #82 等 rex 決定合併（要喺 #81 之後）。R4.3 開工前照 TRANSIT_MODEL_NOTES.md「每輪開始前」核對（已更新：#82 之後 src/transit27 全部要同 fd4e09c7 一樣）。R4.3 由 #82 head 開 branch。
- 下一輪（R4.2 或之後）開工前，先跑 TRANSIT_MODEL_NOTES.md「每輪開始前」三條指令；REPORT 加「交通模型版本」一節。
- #80 等 rex 查看同時刻列車、親子走線、廣場密度和漸現，合併另等指示。建議後續先分辨海濱第 4 段 25 次板緣草面（差約 15 cm）及其他舊路線草面、矮籬和重疊層。未開始下一輪。#77 東端仍有一次三點掉頭、10 條未用車道，半圓保留。
- 詳細 iPad：rex 在候選 iPad 上跑 detail-perf.html（冷快取、自動鎖定永不、Safari 網頁檢閱器看記憶體），回報 JSON；據此選機，再開第 2 步（詳細頁與佇列）。PR #79 等 rex 指示才合併。
- rex 校對 Doc 及 PR 71，轉 ready 後合併（rex 決定）。22:00 JST code freeze。
Local checkout ## main...origin/main
 D fuji-r4.html
 D fuji-r5.html
 D fuji-r6.html
 D fuji-r7.html
 D fuji-r8.html
 D fuji-r9.html
Live remote heads
4d5588fd6a1da45535a1738e8894bbfac67f4705	refs/heads/codex/2027-map-r0-r1
011aeae8048537b4dda4ad02df9b540dab68b807	refs/heads/codex/2027-people-r4
509824747240d09f382d62a96e699a456b7454b6	refs/heads/codex/2027-people-r4-1
db3b1e96afd80351093300b12dbf592ce088473a	refs/heads/codex/2027-people-r4-2
9b42d30b296d344d3b5d307b6d06d488b312f31e	refs/heads/codex/2027-people-r4-3
5df8d19b4568d867d25b7fc2268960d873cda591	refs/heads/codex/2027-road-r2
61844703542a5885cc77f15a0303c0f9d80ff6de	refs/heads/codex/2027-traffic-r3
a48302c583880ed506da340a3564b00bac69a4e7	refs/heads/codex/2027-traffic-r3-1
fa522e167f229e046248410405c00f2bb9d0d7d4	refs/heads/codex/resident-2027-first
26b30e301cf7b2503b729bb30817d0edb6836441	refs/heads/codex/train-alongside
b35dffc5576c50d007588e04acb45814ceb392ea	refs/heads/main
Local checkout ## main...origin/main
 D fuji-r4.html
 D fuji-r5.html
 D fuji-r6.html
 D fuji-r7.html
 D fuji-r8.html
 D fuji-r9.html
Live remote heads
4d5588fd6a1da45535a1738e8894bbfac67f4705	refs/heads/codex/2027-map-r0-r1
011aeae8048537b4dda4ad02df9b540dab68b807	refs/heads/codex/2027-people-r4
509824747240d09f382d62a96e699a456b7454b6	refs/heads/codex/2027-people-r4-1
db3b1e96afd80351093300b12dbf592ce088473a	refs/heads/codex/2027-people-r4-2
9b42d30b296d344d3b5d307b6d06d488b312f31e	refs/heads/codex/2027-people-r4-3
5df8d19b4568d867d25b7fc2268960d873cda591	refs/heads/codex/2027-road-r2
61844703542a5885cc77f15a0303c0f9d80ff6de	refs/heads/codex/2027-traffic-r3
a48302c583880ed506da340a3564b00bac69a4e7	refs/heads/codex/2027-traffic-r3-1
fa522e167f229e046248410405c00f2bb9d0d7d4	refs/heads/codex/resident-2027-first
26b30e301cf7b2503b729bb30817d0edb6836441	refs/heads/codex/train-alongside
e081327fc13794c88c38b353fa064cc8677149c9	refs/heads/main
Local checkout ## main...origin/main
 D fuji-r4.html
 D fuji-r5.html
 D fuji-r6.html
 D fuji-r7.html
 D fuji-r8.html
 D fuji-r9.html
Live remote heads
4d5588fd6a1da45535a1738e8894bbfac67f4705	refs/heads/codex/2027-map-r0-r1
011aeae8048537b4dda4ad02df9b540dab68b807	refs/heads/codex/2027-people-r4
509824747240d09f382d62a96e699a456b7454b6	refs/heads/codex/2027-people-r4-1
db3b1e96afd80351093300b12dbf592ce088473a	refs/heads/codex/2027-people-r4-2
9b42d30b296d344d3b5d307b6d06d488b312f31e	refs/heads/codex/2027-people-r4-3
5df8d19b4568d867d25b7fc2268960d873cda591	refs/heads/codex/2027-road-r2
61844703542a5885cc77f15a0303c0f9d80ff6de	refs/heads/codex/2027-traffic-r3
a48302c583880ed506da340a3564b00bac69a4e7	refs/heads/codex/2027-traffic-r3-1
fa522e167f229e046248410405c00f2bb9d0d7d4	refs/heads/codex/resident-2027-first
26b30e301cf7b2503b729bb30817d0edb6836441	refs/heads/codex/train-alongside
e081327fc13794c88c38b353fa064cc8677149c9	refs/heads/main
Local checkout ## codex/2027-people-r4-4...origin/codex/2027-people-r4-4
?? .claude/skills/weekly-changes/
?? artifacts/resident-bedroom/
?? asset/models/resident-bedroom/
?? docs/handoffs/resident-bedroom.md
?? docs/planning-team/HYPOTHESES_BUILDING.md
?? scripts/check-resident-bedroom.py
Live remote heads
4d5588fd6a1da45535a1738e8894bbfac67f4705	refs/heads/codex/2027-map-r0-r1
011aeae8048537b4dda4ad02df9b540dab68b807	refs/heads/codex/2027-people-r4
509824747240d09f382d62a96e699a456b7454b6	refs/heads/codex/2027-people-r4-1
db3b1e96afd80351093300b12dbf592ce088473a	refs/heads/codex/2027-people-r4-2
9b42d30b296d344d3b5d307b6d06d488b312f31e	refs/heads/codex/2027-people-r4-3
0ca754de599701d3260348b64e87ade6d41e49c3	refs/heads/codex/2027-people-r4-4
5df8d19b4568d867d25b7fc2268960d873cda591	refs/heads/codex/2027-road-r2
61844703542a5885cc77f15a0303c0f9d80ff6de	refs/heads/codex/2027-traffic-r3
a48302c583880ed506da340a3564b00bac69a4e7	refs/heads/codex/2027-traffic-r3-1
fa522e167f229e046248410405c00f2bb9d0d7d4	refs/heads/codex/resident-2027-first
e1696d29928a5596f0273adf557e496fded69f3f	refs/heads/codex/screen-audio-return
26b30e301cf7b2503b729bb30817d0edb6836441	refs/heads/codex/train-alongside
a3a2d42855f46057d3cdc58c3e1c47ff4e753f0c	refs/heads/main
