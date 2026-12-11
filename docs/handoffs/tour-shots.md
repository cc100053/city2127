# tour-shots — 巡禮站內電影式鏡頭

- Owner: rex
- Status: IN_PROGRESS（樣板及第 1 批 rex 2026-12-10 接受；第 2 批 Q04-A/B/C、Q05-A/C、第 3 批 Q06、Q07 及第 4 批 Q08、Q09 2026-12-11 已實作待 rex 評審；27 座鏡頭表齊全）
- Branch: `claude/project-thread-0u02fg`
- Base commit: `09ca49f7`（`pivot/2027-2127`）
- Last verified commit: 第 2 批提交（root `npm test`、`npm run build`、`git diff --check` 2026-12-11 通過）；之前 `ef438850`（tourCamera、guestJourney、hologram、surroundings27 測試及 `tsc` 通過；第 1 批後未重跑全套 `npm test`/`build`）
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

- `opening/tourShots.js`（新）：每座的鏡頭表 `[至, 起, 終, 移動秒數, fov, 'orbit'?]`，`HERO_S = 3.6`；`'orbit'` 令鏡頭沿弧線繞目標轉（角度、距離、高度同步插值），任何鏡頭可用。型別見 `opening/tourShots.d.ts`（供 `src/guestJourney.ts` 讀切點）。
- `src/rotationMotion.ts`：`TOUR_KEY` 把 GLB 的動畫對拍到 `beatClock`（GLB id 與題號錯開，見檔內對照）。
- `src/bayFlower.ts`：Q02-B 光包沿光柱落入花心（`beamPulses`）；花冠以頂點著色器向一個緩慢繞圈的點傾斜約 4°（`petalTracking`），每個光包落下時一圈光沿太陽能板向外掃。
- `src/guestAnchors.ts`：`aloft: true` 表示該站無落腳點（水面），觀眾角色整段停留跟鏡頭留在空中，不落地、無旁人；`guestJourney.ts` 在有切鏡的站把飛行所依的鏡頭夾在當前鏡頭內，切鏡時角色不會被甩過畫面。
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
- 第 1 批（rex 接受）：Q01-A/B/C、Q02-A/B、Q03-A/B 鏡頭表及 `BEAT_AT`；Q02-C 閃光峰值約加倍（`fusionPlant.ts` `PEAK`）；Q03-C 簷燈加發光層（`gardenEaveHousing.ts`，日光下仍偏弱）。提交 `92d41317`、`3e4273c3`。
- 第 2 批（2026-12-11，待 rex）：Q04-A 主鏡由廣場邊樹頂高度環繞仰望吊房，居民鏡頭在南草地觀眾角色身後仰望；Q04-B 主鏡樹幹高度環繞，第二鏡在一戶空中小庭旁（22 米高，看不到觀眾角色，同 Q01-A）；Q04-C 主鏡在樓面高度橫移看長桌，第二鏡在觀眾角色一組身後看樓下長桌；Q05-A 主鏡由樹頂升起仰望玻璃芯及冠頂，第二鏡在塔腳草地；Q05-C 主鏡環外低位環繞看雲下落雪，第二鏡在雪中。Q04-A／B 的升降艙各自錯開，任何時刻都有一個在動，未加 `BEAT_AT`。`tests/hologram.test.ts` 加 `CLEARED`：Q02A 轉 15° 後起飛時，粗格網在東面水面上空報約 70 米屋頂，實城逐幀向下射線證實只有水面，故 Q02A 的豁免半徑由 30 米改為 45 米（Q04-B、Q04-C 的東側主鏡令航段在 30–36 米處經過）。
- Q02-B 重做（rex 2026-12-10「good」）：花冠追光及光環、第二鏡改俯視、第一鏡在花瓣高度環繞約 40°、角色停空中。提交 `6d472ddf`、`ef438850`。

- Q05-A 重做（2026-12-11，`claude/project-thread-ubyo5d`，基於本分支 `d45db523`，待 rex）：rex 指第一鏡只拍塔頂、看不出用途，要求先全貌後細節、3–4 個鏡位。改為三鏡：南面上空推近全塔 → 塔腳西北由百葉仰搖上玻璃芯 → 冠頂熱浪柱（原擬四鏡，把百葉與玻璃芯合成一個仰搖，因為草地四周樹冠密，只有西北一處上空無樹冠，其他低位鏡頭在短停留離站時會穿過樹冠）。同時修正：`shotPose` 加 `stay`，停留結束後不再切到下一鏡（否則離站航段會在後面的切點跳一下）；`guestJourney.ts` 對所有有鏡頭表的站把角色飛行所依的鏡頭夾在當前鏡頭內（原只限 `aloft`），只計停留內的切點；`tests/guestJourney.test.ts` 的切鏡豁免改按每站全部切點，並只砌真實巡禮次序（`TOUR_ORDER` 之後的站），因為 `gazeBetween` 在不可能出現的次序（如 Q05A→Q02C）會一跳。全部可能航段（1,944 段，停留 4–8 秒）掃描：Q05-A 沒有新增急轉；原有 4 段在 400°/s 以上（Q06C→Q01A 停留 4／4.6 秒、Q07A→Q03B 停留 4／4.6 秒），與本次無關，未修。證據 `~/city2127-evidence/tour-shots/q05a/`（`rec/Q05A-v3-d8.mp4`、`rec/Q05A-v3-d4.mp4`、`v3-d8.jpg`、`v3-d4.jpg`）。

- Q01-A 第二鏡重做（2026-12-11，同分支，待 rex）：rex 指第二鏡不知要看甚麼（塔腳白牆）。改為在泊口東南斜前方（約 50 米高）看主鏡倒入的同一架艙停 1 秒、滑出、飛過海往對岸；`src/rotationMotion.ts` 在 `touring('Q01A')` 時用 `tourFly`／`tourSlide`（泊位停 13.5–14.5 秒、滑出 14.5–16.5 秒、起飛 16.5–23.5 秒），非巡禮不變。證據 `~/city2127-evidence/tour-shots/q01a/`（`Q01A-v3-d8.mp4`、`Q01A-stills.jpg`）。

- Q01-B 船（2026-12-11，同分支，待 rex）：rex 指船橫向飄埋岸。`src/rotationMotion.ts` 改為船頭向前沿三次貝茲 S 形線入 B2（兩端都沿 +z），船頭跟住線的切線轉，落水點提前到 z −16 至 −6；離站沿同一條線船尾先退出到口，再照舊在口轉頭起翼。全城動畫同巡禮一樣改。證據 `~/city2127-evidence/tour-shots/q01b/Q01B-v1-d8.mp4`。
- Q07-A 重新設計（2026-12-11，同分支，待 rex）：`opening/tourShots.js` 三個鏡位：西南上空全貌 → 市集邊樓板底仰望（在樓板範圍外，離站航段不穿樓板）→ 東北低位以天空為底仰拍升降艙。原東北 16 米高的升降艙鏡位背後是大白辦公樓，曝光過亮看不清，已改低位。證據 `~/city2127-evidence/tour-shots/q07a/rec/Q07A-v2-d8.mp4`、`v1-d4`（停 4 秒）。
- Q09-A 觀眾入場（2026-12-11，同分支，待 rex）：`src/calendarHall.ts` 觀眾不再按比例放大出現，改為 `entryPath` 步行入座（兩端塔後或走道腳下地下樓梯 → 走道 → 該行 → 坐下）；走道上的四名行人只在走道腳下加入；樂隊舞者一開始已在台上。`BEAT_AT.Q09A` 1 → 3。全城（非巡禮）開牆亦同樣步行入場。原提議「由廣場走入」因 600 人路程太長，改為由端塔及地下樓梯入場。證據 `~/city2127-evidence/tour-shots/q09a/rec/Q09A-v1-d8.mp4`、`-d4.mp4`。
- Q09-B 重新設計（2026-12-11，同分支，待 rex）：全貌 → 館內舞台旁低位看地板升成座席 → 屋頂上空全貌。停 4–6 秒的離站航段由館內穿玻璃屋頂飛出，令 Q09B→Q03B 在 tourCamera 計入 tight（總數 2 → 4，門檻 < 0.5 %），錄影 `q09b/rec/Q09B-Q03B-d4.mp4` 已看，航段在塔間通過無穿樓。滑牆被座席遮住，未加顏色。證據 `~/city2127-evidence/tour-shots/q09b/rec/Q09B-v3-d8.mp4`。
- Q06-B（2026-12-11）：併入 `claude/project-thread-npt6bc`（新卡片標題 `survey/src/shared/tourTitles.ts`、Q06-B 浮台居民 `q06bResidents`，連帶 pivot 至 a355a02c），root 及 survey 測試、build 全過。巡禮錄影所見居民站或坐在各層平台及甲板上，未見陷入樓梯或花槽，隨 FLOAT 節點與潮位一同升起。證據 `~/city2127-evidence/tour-shots/q06b/rec/Q06B-d8.mp4`。

## Actual validation results

- Verification status: PARTIAL（自動測試通過；視覺待 owner）
- Commands: root `npm test`、`npm run build`、`git diff --check`；`survey/` `npm test`、`npm run build`。
- 第 1 批證據：`~/city2127-evidence/tour-shots/b1/`（`batch1-a/b/d.mp4`、`batch1-stills.jpg`）；Q02-B：`tour-shots/q02b/`（`q02b-orbit.mp4`）。
- 第 3 批（2026-12-11，待 rex）：Q06-A 外殼巡禮時改為抵站轉動（`src/rotationMotion.ts` q11a：只在 `touring('Q06A')` 時由 −0.3 轉到 +0.3 rad，約 34°，4 秒內完成，停 11 秒再轉回；非巡禮仍是 90 秒 ±0.26 rad 擺動），`BEAT_AT.Q06A = 29.6` 令抵站即轉；主鏡在西南外殼高度看轉動，第二鏡在觀眾角色身後看轉好的外殼和階台。Q06-B 巡禮時加潮位：浮台及其水面在 6 秒內升起 2.4 米、停 6 秒、再 6 秒降回，搭板以近岸一端為鉸點隨坡度轉動（`BEAT_AT.Q06B = 0.5`）；主鏡由西南水面低位看浮台升起，第二鏡在階梯廣場面向觀眾角色，背後浮台仍在升。Q06-C 主鏡西北低位環繞看導風牆與白渦，第二鏡在觀眾角色身後。Q07-A 主鏡西北仰拍拉索樓板，升降艙在抵站時上升（`BEAT_AT.Q07A = 3.5`）；Q07-B 主鏡由東北看柱列與蛋艙（原西側機位下降時穿過西面 113 米高樓，改東）；Q07-C 主鏡北面環繞仰望新層，無人機吊板在主鏡內落位（`BEAT_AT.Q07C = 16.6`）。`src/tourBeat.ts` 新增 `touring(key)`。`opening/tourCamera.js` 的 `courseOf`：由街道鏡頭（`roomAt < ROOM`）離站時先試近乎垂直爬升（`steep = .2`），仍撞屋頂才回退原搜尋取較好者；原因是實城射線證實 Q07-B 原航段穿過自己的樓身。`tests/hologram.test.ts` 加 `LANDING = { Q07A: 75 }`：粗格網把 Q07-C 塔的包絡算入 Q07-A 落點附近，實城射線證實 60 米外仍是空地。tourCamera 測試現有 2 個 tight 航段（Q06B→Q02A 在 −321,−221 上空 37 米，實城射線證實是水面；Q01C→Q04C −0.4 米），上限 4 個。
- 第 4 批（2026-12-11，待 rex）：Q08-A 主鏡池邊低位環繞仰望玻璃球及餵料管，第二鏡在池邊看溫水池；Q08-B 主鏡在廣場色帶上空看圖書館玻璃牆上的素材光點（`BEAT_AT.Q08B = 6.5`，機械臂擺件在主鏡、夾具閃光及小車出發在第二鏡），第二鏡沿玻璃走廊；Q08-C 主鏡在螺旋槽高度環繞，看槽中舊物由白變深土，第二鏡在丘頂菜畦（同 Q04-B，看不到觀眾角色）；Q09-A 主鏡由西面側看兩面牆，抵站前牆直立、抵站即放下成客席（`BEAT_AT.Q09A = 1`），第二鏡在草坡上空看海側客席坐滿人；Q09-B 主鏡在玻璃環上方看舞台及地板升起，第二鏡斜向下穿玻璃屋頂看座席成形（正下望會令鏡頭方向退化，`tourCamera` 測試報「never stands still」，故改約 40° 俯角並向後拉）；Q09-C 主鏡仰望飛行船吊房下降，第二鏡在棚前等候的人群中看房間被叉入棚格。測試：tourCamera 2 個 tight（同第 3 批），hologram PASS，guestJourney ok。
- Evidence: `~/city2127-evidence/tour-shots/after/`（`S2.mp4` 停留 8 秒、`S2-min.mp4` 停留 4 秒；答案 Q02C,Q03C,Q05B,Q04C）。錄影器 `tools/tourRec.mjs` 以虛擬時鐘驅動城市動畫。
- 未測：真機大屏 4K、iPad 實際轉動全息圖時的切換（只以時間函數及測試覆蓋）。

## Known issues and blockers

- `BEAT_AT` 為首次校準值，owner 看片後可能要微調。
- Q01-A 居民鏡頭偏弱：塔腳只有樹，改用 9 米高的第二鏡，看不到觀眾角色。
- Q03-C 簷燈在日光下仍不明顯。
- `capture.mjs` 與 `tourRec.mjs` 同時跑會令截圖逾時（`waitForFunction` TimeoutError）：兩者要分開跑。
- 低位街景鏡頭附近的航段不受屋頂格檢查（測試同樣豁免 60 米）；已逐段看片，但改周邊（#35）後須重看。

## Important decisions

- rex 2026-12-11：Q01-C 第二鏡企喺車站簷篷下，離站航段原本直穿屋頂。`tourShots.js` `EXITS` 令該鏡離站時先貼水面向西滑出約 35 米（1 秒），`tourCamera.js` 喺滑出期間壓住航線爬升，滑出後先計屋頂；Q01-C 接 Q04-A／B／C、Q06-A，停 6／8／10 秒，出簷後全部高於屋頂。證據 `~/city2127-evidence/tour-10s/roof-fix/`。
- rex 2026-12-11：每站無人操作 10 秒、「次へ」最快 6 秒（`DWELL_MIN_S` 6、`DWELL_MAX_S` 10）；巡禮卡抵站 1 秒後淡入；主鏡 0–4 秒（`HERO_S`，移動速度維持 3.6 秒的 `HERO_PACE`），居民鏡頭 4–10 秒，三鏡頭建築 0–4／4–7／7–10 秒；每個鏡頭以原速移動到切點（`tourShots.js` `along`）。`BEAT_AT` 不變。
- rex 2026-12-10：站內可硬切、站間連續；主鏡先行 3.6 秒；建立鏡頭由 3 秒航段兼任；轉全息圖即回原近景；移除第 1 站俯衝、不揮手；卡片在主鏡後出現。
- rex 2026-12-10：Q02-B 要睇得出功能，加俯視鏡頭；平視主鏡加環繞運鏡（「good」）。觀眾角色站點無落腳點（如水面）時改為停在空中（`aloft`），其他站遇到同樣情況照用。
- 有鏡頭表的站，最後一個鏡頭守住本站到離站，不預先轉望下一座（避免 D2 望入牆身），`tourCamera` 測試的「下一座先入鏡」對這些站豁免。

## Next expected step

新 thread 接手（rex 2026-12-10 同意交接，避免上下文污染）。按 [TOUR_SHOTS](../TOUR_SHOTS.md) 建議逐批實作，每批錄片（`tools/tourRec.mjs`，答案組合中每站一段）連靜幀交 rex：

1. 第 2 批（已實作，待 rex）：證據 `~/city2127-evidence/tour-shots/b2/`（三段片及每站靜幀；候選 `c6`、`c7`）。rex 意見後微調。
2. 第 3 批：已實作，待 rex 評審（見上）。
3. 第 4 批：已實作，待 rex 評審（見上）。證據 `~/city2127-evidence/tour-shots/b4/`。
4. 收尾已做（2026-12-11）：root `npm test`、`npm run build`、`git diff --check`，`survey/` test/build 全部通過；伺服器已停。下一步：按 rex 對第 2–4 批的意見微調；不併入 pivot 或 main，除非 rex 同意。

候選截圖工具在 `~/city2127-evidence/tour-shots/tools/`（`poses2.mjs` 一次載入城市逐個 `cityPose` 截圖，最快；`poses.mjs` 的 `cityPose` 會被開場鏡頭蓋過，不要用；`cands.py`、`sheet.py`、`where.mjs`、`names.mjs`）；Vite 用 5180 埠，`CITY2127_URL` 要 export。
