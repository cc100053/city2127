## Work
- 2026-12-16 東京 · R0/R1 2027 城市審計及平面圖 https://github.com/cc100053/city2127/pull/74 （draft，未合併）codex/2027-map-r0-r1 @ 437fb99dd2b729410cf2a482e71da2e4168aab87，base main 5af065e7。GitHub CI check、guard 通過。只含版本庫檔案的副本 npm run check PASS，主工作目錄另跑 docsGuard 113 份及 git diff --check PASS。 原工作目錄獨立未追蹤 resident-bedroom 缺資產表記錄，未修改。
- 2026-12-16 東京 · rex 指示「跟建議全部合併」及「審閱新 PR，冇問題直接 merge」。已 squash 合併入 main（次序）：PR 69 ecca3319 → PR 67 5af065e7（update-branch 後 CI 綠）→ PR 70 254a98e6 → PR 68 2f6ce0a1（同 PR 67 喺 docs/EXHIBITION_SPEC.md 結尾行衝突，採用 main 版再改名「時の光、還る」，merge commit ccc86265，CI 綠）→ PR 72 dda2c318（審閱：rotor 改為 pose×local-x spin，數學正確）→ PR 73 d21348fe（審閱：kiosk 預設、sound.focus 預設 1；CI 綠）。每個合併前 check／guard 全綠。未合併：PR 71（PR 自己寫明文案待 rex 校對；page6Tour.ts 同已合併嘅 PR 70 相鄰行，或要解衝突；EXHIBITION_SPEC／PROJECT iPad 巡禮描述仍待補）；PR 74（隊友 noifex，draft，2027 台場 R0/R1 道路平面圖重烘，寫明等 rex 視覺驗收及獨立合併指示，R3/R4 未完）。
- 2026-12-16 東京 · 大屏幕 kiosk＋只喺前面先有聲：cc100053/city2127 https://github.com/cc100053/city2127/pull/73（draft，未合併），claude/kiosk-focus-sound，base main ec967030。rex 要大屏一開就真全螢幕、冇任何介面，同埋視窗唔喺前面就靜音。scripts/start-mac.sh 預設 Chrome --kiosk（新增 --windowed 返舊全螢幕，--kiosk 照收）；先關上次留低嘅 chrome-exhibition profile（否則 flags 唔生效），先開 Admin 再用 open -na 開大屏令佢喺最前；加 --hide-crash-restore-bubble --noerrdialogs --disable-features=Translate --overscroll-history-navigation=0 --disable-pinch。opening/screenSound.js 用 visibilitychange／focus／blur，document.hidden 或冇 focus 就 master 靜音；console 新 knob sound.focus（預設 1，0＝一直有聲，雙顯示器時用）。三語 README、VALIDATION 已改。本地冇裝依賴，未跑 npm run check，等 CI；未喺真 Mac 試。
- 2026-12-16 東京 · iPad 巡禮頁簡短文字：cc100053/city2127 https://github.com/cc100053/city2127/pull/71（draft，未合併），claude/ipad-short-building-text @ 3f5864c0，base main ec967030。rex 要 iPad 同大屏分開：大屏巡禮卡保持 TOUR_TITLES＋tourCopy 效果句；iPad page6Tour 改讀新 survey/src/shared/tourPad.ts（27 座各簡短名＋一句說明，冇就退返原文）。文案對照 Claude Doc https://claude.ai/artifact/8cpgsq8bvj4reapvDP3mS1 ，待 rex 校對。EXHIBITION_SPEC／PROJECT 嘅 iPad 巡禮描述未改（PR 67、68 改緊附近），合併後補。page6Tour 第 153 行同 PR 70 第 152 行相鄰，或要解一行衝突。本地未跑 npm test（未裝依賴）。
- 2026-12-16 東京 · 巡禮頁頂行編號字體：cc100053/city2127 https://github.com/cc100053/city2127/pull/70（draft，未合併），claude/tour-counter-font @ 6ea5ce69，base main ec967030。rex 相片指「②／4」中 ② 同全形／唔係 Plex Mono（字體冇呢兩個字，fallback）。改成同題目頁一樣「2 / 4 ・ 2127年の台場」（page6Tour.ts、guestDebugView.ts、timeJumpGuest.browser.mjs）。全息卡角 .tr-num 圓圈數字及 journeyLock 未改。本地未跑 npm run check（session 未裝依賴），等 GitHub CI。
- 2026-12-15 東京 · 結び住民畫像＋多數決結尾句：cc100053/city2127 https://github.com/cc100053/city2127/pull/67（open，未合併），claude/sweet-galileo-mhlfry @ 0272065adefa2181cd4b7de6aa0aa221798245a8，base main ec9670301c562ab8a0ab7e40f8cf2616d06ec81a。只改 iPad 放行後結び頁：標題「あなたは、{一句}、2127年の住民。」（survey/src/shared/residentPortrait.ts portraitOf，27 句），卡下固定「光る4つは、あなたの声。ほかの建物は、住民みんなの多数決で決まっていきます。」，刪「上の画面で…」及比例說明，倒數移至 744px。EXHIBITION_SPEC 結尾行及「其餘五題」已更新。npm run check 因 main 既有失敗而紅（見下），其餘 104 步逐個通過。
- 2026-12-16 東京 · 修 main CI 紅：cc100053/city2127 https://github.com/cc100053/city2127/pull/69 已由 rex 合併入 main ecca3319（2026-12-16 14:48 JST），main CI（check、guard）轉綠。claude/ferry-clear-of-bridge @ 699e5a0b，base main ec967030。原因：ec96703 隊友合入嘅彩虹橋台場引橋（src/roadEdges27.ts landing）向市區移近約 40 米，2127 渡輪航線東端穿過橋底，船身離橋墩只約 0.2 米。修法：src/layout.ts ferryLane 首兩點北移（-640→-598、-615→-610），離橋墩 21 米。渡輪過咗之後露出第二個失敗：引橋落地尾段（-0.18 米）入 Q08 地塊南邊 2 米；2127 有 Q08 草地及環路（約 +0.1 米）蓋住，tests/odaiba.test.ts 只放行該段瀝青（bay-context-static、低於 0 米、對得上 landingTop）。npm run check 本地全過。PR 68 冇改呢兩個檔，合併後重跑應轉綠。
- 2026-12-15 東京 · https://github.com/cc100053/city2127/pull/66 已 squash 合併入 main 3f10051ec8e6ddfe30cf22a3e9c71b024ec9254d。codex/train-alongside @ 26b30e301cf7b2503b729bb30817d0edb6836441，base 0bdefc8d，npm run check、GitHub CI、Docs 通過。
- 2026-12-15 東京 · rex 指示「合併」。cc100053/city2127 https://github.com/cc100053/city2127/pull/65 已 squash 合併入 main 0bdefc8d（claude/idle-day-2127-pace @ 840d57b8）。2027 待機日夜完全跟 2127 結局閘門節奏：idleHour = gateHour，35 秒一日、21:00 停 4 秒，擺動仍 72 秒。CI 及 npm run check 通過。

## Decisions
- rex 明確限制：不可改 2127 地形，不可改富士 HAL223 飛入飛出窗口、穿窗淨空及飛行銜接。2027 幾何請用最新七個 GLB，舊 .blend 缺下沉道路。未獲視覺驗收或合併批准。
- rex 已試聽收貨並批准合併列車連續版。A-fast 跟車鏡頭 20 米內保持連續風壓與馬達低鳴，避免重複掠過的強弱變化。PR 61 維持關閉。
- rex 2026-12-15：2027 待機日夜照搬 2127 節奏（做法 A），不改擺速；接受擺出去時見到下午或早上海面反光；夜晚海面反光不需處理。
- rex 2026-12-15（討論，未開工）：約一個月後開展（約 2027-01 中），人流未知；不加每人固定秒數，不加自由縮放鏡頭。rex 擔心代入感不足及「選擇 → 城市」連結不夠強，已試過多種方法。Claude 發現：答題時 iPad 選定後約 1.3 秒即出下一題，大屏打印（選定後 0.5–3.8 秒）期間觀眾視線多半在 iPad，未經真人觀察證實。rex 揀咗兩個方向深入討論，未開工：(2) 由四個答案寫出觀眾的「2127 年暮らし」畫像；(3)「你的 4 座＋住民的 5 座」，並在觀眾一票改變多數時告知。兩者都先做 iPad 放行後的結尾頁。rex 跟進：(2) 太長，只用一至兩句，而且要換字眼，不可照抄選項原文；(3) 簡化為結尾固定一句「其餘建築由住民多數票選出」，不送票數、不分情況（rex 等同確認其餘五題用多數票）。Claude 建議用「決まっていきます」令頭幾位客人時亦屬實，並留意「ほかの建物」範圍大過實際投票的五座。rex 2026-12-15 揀定並開工：結尾句用文案 A（決まっていきます），「ほかの建物」屬刻意簡化；畫像一句取最低比例答案（同比例按巡禮次序，全部未滿 10 票取第一站）；其餘五題多數票規則 rex 確認。27 句畫像由 Claude 起稿，待日文母語者校對；視覺驗收及合併由 rex 決定。比例說明句因標題兩行排唔落而刪去（PR 內已說明）。

## Evidence
- 本機 ~/city2127-evidence/city-model-repair/r0-r1/ 有 REPORT.md、audit.json、2027-exhibition-R0.blend、before/、final/。固定 cityTimeJump(0,0)、cityClock(30)、正午、1600×900，鏡位見 poses.json。node scripts/bake2027Map.mjs 直接讀 GLB。14,187 個樣本全在對應高度路面。原報告 step2.ts 600 秒，車路出現 0/7864、重疊 0、1,882/545,458 個行人姿勢在柏油上（包括過路）。
- ~/city2127-evidence/ending-portrait/：ending-before／ending-shares／ending-fallback（PNG @2x），已發佈 JPEG 於 PR 分支 artifacts/ending-portrait/。重現：npm --prefix survey run build；伺服器 timeJump:true＋暫存 SQLite，照 survey/tests/timeJumpGuest.browser.mjs 觸控流程至「2027へ還す」；有比例 case 先以 createProposalSession／submitProposal 於一日前灌 40 位客人。27 句標題於 IBM Plex Sans JP 700 38px 全部兩行，最闊第一行 814/988px（Q07A）。未在真 iPad 看過。
- train-parallel.mp4，使用 train-close/r1/train-0.mp4 首 10 秒畫面，A-fast 離線 WebAudio 混音，旅程時間 40.2–50.2 秒，track 1。見 docs/SOUND_SPOTTING.md J8。
- ~/city2127-evidence/pr65-idle-2127-pace/：idle-day.mp4 及日落、夜晚停頓、日出、正午最遠四張相。

## Next
- PR 74 等 rex 視覺驗收。R2 再處理酒店路寬接縫、下沉道路和 2027 專用海面裁切；R3 還有 29 條未用車道；R4 核對酒店附近兩段 3/5 m 穿柏油路線。
- PR 71：rex 校對 iPad 簡短文案（Claude Doc 8cpgsq8bvj4reapvDP3mS1）後 update-branch 解 page6Tour 衝突、補 EXHIBITION_SPEC／PROJECT 描述，再合併。
- PR 74：等 rex 視覺驗收及合併指示（隊友 PR）。
- PR 73：展場 Mac 實測 kiosk 及前景先有聲；雙顯示器時 console sound.focus 設 0。
- PR 67：27 句畫像仍待日文母語者校對（已合併）。
- 2127 灣內遊船 12 號（bayCruisers [-420,-700]）離引橋橋墩約 1 米，3 號約 6.5 米，未處理。
- 尚未在展場喇叭實測列車低頻；4K 真機睇待機日夜及幀率。
