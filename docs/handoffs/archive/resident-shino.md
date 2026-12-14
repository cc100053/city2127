# resident-shino — Q05-C 雪雲噴泉居民：志乃（シノ）

- Owner：cc100053（rex）；2026-11-29 起 rex 授權協調 session 代為批准例行選擇，最終成果及審閱影片由 rex 驗收。
- 狀態：第三輪細修完成（2026-11-30）：鏡頭避開雪柱及樹冠、收尾升鏡、掌心雪放大；真投票流程四段重錄、審閱影片更新；待 rex 驗收（PR #17）。
- 分支：`claude/project-thread-4ek1t6`（worktree `.claude/worktrees/resident-shino`），由 `origin/main` `0a6e2746` 開出，其後快轉至含 PR 15（樹）的 `2e4cef84`，第二輪合併含 PR 16（源）的 `origin/main` `2cad5816`（`main.ts`、`package.json`、計劃表三處衝突，三位居民的加法全部保留）。
- 故事、台詞及行動：[居民情景計劃 #q05c-shino](../../RESIDENT_SCENE_PLAN.md#q05c-shino)、[建築故事 #q05c-snow-cloud](../../BUILDING_STORIES.md#q05c-snow-cloud)。協調 session 曾提及「9 歲、每日 20 分鐘」，經確認為早期草稿設定，不採用（2026-11-29）。

## 場地與狀態

- 雪雲 GLB `q05c-snow-cloud-2127` 放在 NE PARK (−210, 0, −135)，無旋轉、無縮放。方位角 = atan2(z − (−135), x − (−210))，與 `build_snow_cloud.py` 的模型座標相同（three.js 軸）。
- 雪地半徑 9.5 m、頂 y ≈ 0.58；霜帶 r 9.3–12.45（y 0.50）；環形融水渠 r 12.8–14.2；兩條小徑在 −135°（近鏡側）及 45°，由 r 9.7 起跨渠；跌水口 −110°；泵 −73°。
- 志乃只在 Q05 選 C、雪雲浮起後出場，故狀態為日間正午（`hour=12`）及夜晚（`hour=22`）兩種。
- 人物比例 ×1.0：模型內 bake 的大人 ×1.0（`M.person` 約 1.78 m）、小孩 ×0.66（約 1.2 m）。
- 模型內 bake 的路人：以 Blender 重跑 `build_snow_cloud.py` 並攔截 `M.person`／`seated_person`／`kit_prop` 取得，共 14 個小孩（r 1.6–6.1）、10 個大人（r 7.4–10.7）、5 張長椅（r 15.5，其中 3 張有坐人）。座標表：[baked-people.json](../../../artifacts/resident-shino/survey/baked-people.json)。西南象限（−95° 至 −165°）大人只有 −94.8° r 9.26、−97.7° r 10.29、−163.5° r 9.9 三個，小孩在 r ≤ 6.1。

## 勘察（步驟 3）

方法同源：`?rotation&jump=Q05:C&hour=12|22&nopanel`，等 `canvas.dataset.fps` 再等 9 s，`window.cityPose`，隱藏 UI；以 `window.cityScene` 加臨時標記（紅膠囊＝志乃 1.52 m、黃膠囊＝孫兒 1.3 m、啡色方塊＝長椅）。城市相機 near plane 為 2 m，故鏡頭與人物須相距 ≥ 2.5 m。原圖在 `~/city2127-evidence/resident-shino/survey/`。

| 輪 | 內容 | 結論 |
| --- | --- | --- |
| 1 | 8 個位：雪地內向外望、環外向內望、切線方向 | 雪地內鏡頭被雪堆及 bake 小孩擋住；環外向內望只見人物背面 |
| 2 | 長鏡／中鏡／融水渠／仰望 | 中鏡 r 11.8 −117° 右側近處有 bake 大人；渠邊鏡頭落入渠緣 |
| 3 | 方案 A／B 加標記 | 長椅若放在台座 r 16.3，會壓在小徑綠邊及白邊花槽上 |
| 4 | 長椅改放霜帶 r 11.0，三個方案 P／Q／R | **Q** 最乾淨：志乃與孫兒之間的背景是深綠樹林，日夜皆無 bake 人物遮擋 |

**決定（方案 Q）：**

- 長椅：(−216.77, 0.50, −143.67)，即 r 11.0、−128°，霜帶上、西南小徑末端旁（故事「環外長椅」理解為雪地外圈）。用庫存 `bench`。
- 志乃站位：(−214.81, 0.58, −141.39)，r 8.0、−127°，雪地邊。孫兒：(−213.30, 0.58, −140.72)，r 6.6、−120°。由長椅走約 3 m。
- 主鏡頭：(−212.78, 1.30, −146.16) → (−214.06, 1.25, −141.06)，fov 40（r 11.5、−104°，霜帶上，稍低於成人眼高）。長椅鏡頭同一位置、高 1.45，望 (−216.77, 1.0, −143.67)。兩者只差約 50° 平移，可用一次連續搖鏡代替剪接。
- 最近的 bake 大人 (−211.39, −145.20) 距鏡頭約 1.7 m，在 near plane 之內，不會入鏡；搖鏡時須再核對。
- 對照：[stage-day.jpg](../../../artifacts/resident-shino/survey/stage-day.jpg)、[stage-night.jpg](../../../artifacts/resident-shino/survey/stage-night.jpg)（第 4 輪，P／Q／R 各三格）。

## 時間預算

前兩位居民段落分別為 17 s（源）及 27 s（樹）。本段固定為：移入 1.5 s → 動作 **8.0 s**（字幕至少 4 s）→ 回到 headline 1.5 s，hero 約在 8.1 + 11 ≈ 19 s 回來（湊的計劃值約 20 s）。動作長度在時間軸單元測試中斷言。仍超出伺服器 13 s 閱讀時段，只屬 DEV。

## 夜晚

源的夜晚因「日夜臉部亮度差 ≤ 15 %」規則而未能調暗。本段依協調指示（真正較暗）優先：夜晚 beat 期間調低曝光，另以一盞暖色低位燈照亮臉、手及掌心的雪，臉部亮度規則放寬，實測值記錄於下方。勘察所見夜晚的雪地及雪粒是主要光源，調暗須作用在它們身上。

## 目標圖（步驟 4）

Prompts：[artifacts/resident-shino/prompts.md](../../../artifacts/resident-shino/prompts.md)，底圖在 `artifacts/resident-shino/target/baseline/`。Gemini（Claude in Chrome）生成，均為第一次生成（夜晚第一次被拒，追問後生成），在 rex 授權下自選：

| 圖 | 檔案 | 備註 |
| --- | --- | --- |
| 角色設定 | [character.jpg](../../../artifacts/resident-shino/target/character.jpg) | 志乃正面、三分之二側、背面、持帽攤掌；孫兒（ハル，9 歲，名字為新設定）正面及側面 |
| K1 長椅 | [k1-bench.jpg](../../../artifacts/resident-shino/target/k1-bench.jpg) | 鏡頭被推近；長椅為木條椅 |
| K2 除帽 | [k2-hat.jpg](../../../artifacts/resident-shino/target/k2-hat.jpg) | 志乃站在霜帶上而非雪中；建模時站入雪地邊 |
| K3 掌心 | [k3-palm.jpg](../../../artifacts/resident-shino/target/k3-palm.jpg) | 攤右掌給孫兒看，帽在左手 |
| 夜晚 | [night-palm.jpg](../../../artifacts/resident-shino/target/night-palm.jpg) | 比城市實際夜晚暗；暖光不明顯，作為調暗方向參考 |

志乃造型（白色短髮、闊邊草帽及淡紫絲帶、淡紫上衣、深灰藍長褲、灰平底鞋、米色布斜揹袋）及孫兒「ハル」（黑髮、黃 T 恤、海軍藍短褲、白波鞋）為本輪新設定。

## 角色（步驟 5）

[build_shino.py](../../../asset/models/resident-shino/build_shino.py)（`build_nagi.Part`，同葵、樹）：24 個節點、2,842 tris、13 個 `res_*` 材質、GLB 約 103 KB。身高 1.50 m，頭稍大、上背微駝（做在幾何內）。

| 部件 | 世界高度 | 顏色 |
| --- | --- | --- |
| 帽頂／帽簷 | 1.56／1.46 m（簷半徑 0.19） | 草帽 #e6d5ae、淡紫絲帶 #b39bd0 |
| 頭（臉中心） | 1.37 m | 膚色 #ecc6a8，白髮 #e4e2df（短 bob 至下顎） |
| 肩 | 1.17 m | 淡紫上衣 #cdbfdc，七分袖（袖口 #b6a6c8） |
| 上衣下擺／胯 | 0.79／0.78 m | 深灰藍長褲 #6a7183 |
| 膝／腳踝 | 0.41／0.07 m | 灰平底鞋 #8f8f8c |

節點：`hips > torso > head > hair / hat.worn / hairSnow / mouth.calm / mouth.smile / mouth.wistful`；`torso > bag`；`torso > upperArm.L/R > lowerArm.L/R > hand.L/R`；`hand.L > hat.held`；`hand.R > palmSnow`（執行時移到世界座標，放在向上的掌心上）；`hips > upperLeg > lowerLeg > foot`。靜止姿勢：戴帽、平口、無雪。對照圖：`~/city2127-evidence/resident-shino/character/r3/sheet.jpg`（R1→R3：臉改圓、頸縮短、上衣改為一塊梯形、瀏海不再穿出帽帶）。

## 場景（步驟 6）

[build_shino_set.py](../../../asset/models/resident-shino/build_shino_set.py)：庫存 `bench`（`modules.kit_prop`，108 tris）、夜晚亮起的紙燈籠、孫兒ハル（1.32 m，重用 `build_itsuki_set.kid()`）、一滴融水；1,384 tris、GLB 約 48 KB。所有節點由 [src/devShino.ts](../../../src/devShino.ts) 擺放。兩者已加入 [LIBRARY](../../../asset/models/LIBRARY.md)。

- 長椅在 (−216.77, 0.50, −143.67)，`rotation.y` 1.39（面向雪地中心與鏡頭之間），志乃坐在椅上稍後 0.12 m。
- 地面高度在載入後以向下射線取得（略過雪粒、霧、薄霧及雲）；ハル的腳最高放在 0.64 m，踏入雪堆而不會站得比她高。
- 補光：鏡頭右側低位的 SpotLight（日 1.2、夜 34），夜晚另有燈籠 PointLight 2.2。

## 動作（步驟 7）

[src/shinoTimeline.ts](../../../src/shinoTimeline.ts)：`shinoPose(t, night)` 及 `shinoCamera(t)`，動作固定 8.0 s，一個連續鏡頭（無剪接）。

| 秒 | 志乃 | ハル | 鏡頭 |
| --- | --- | --- | --- |
| 0–1.0 | 坐在長椅上，雙手放膝，轉頭看孫兒，微笑 | 0.2 s 起由椅旁衝入雪地 | 對著長椅 |
| 1.0–2.0 | 前傾撐起、站直 | 1.9–3.3 s 雙手舉起轉一圈接雪 | 1.6 s 起隨她搖鏡 |
| 1.9–4.3 | 慢步 3 m 走到雪地邊 | 3.4–4.9 s 走回她身旁 | 搖到雪地邊 |
| 4.2–5.2 | 左手提起帽簷除帽（4.75 s 換成手持），抬頭望雪 | 望著她 | 4 s 起推近、fov 40→30 |
| 4.7–6.2 | 雪落在白髮上（`hairSnow` 漸大） | | |
| 5.4–6.4 | 右掌伸向孫兒，掌心一撮雪；身子微彎 | 抬頭看她的手 | |
| 6.6–7.65 | 雪在掌心融化，一滴水落入雪地；口型轉 wistful | | |

字幕「七十年ぶりの雪。街の電気を、いちばん使う冬。」由 4.0 s 至 8.0 s（4 s）。夜晚動作相同，曝光在 0.6 s 內降至 ×0.5（實測 0.51，日間 0.974），最後 0.5 s 回升，交回 hero 時不跳。

測試 [tests/shinoTimeline.test.ts](../../../tests/shinoTimeline.test.ts)（已加入 `npm test`）：動作長 8 s、字幕 ≥ 4 s 及 ≤ 34 字；日夜各關節每 1/120 s 最大跳動 0.056、位置 0.036 m；坐→站→雪地邊→除帽→髮上雪→掌心雪→融化→水滴落地的次序；終點位置、wistful 口型；鏡頭每 10 ms 最大位移 0.014 m 並推近。

## 接入（步驟 8，DEV）

- [src/main.ts](../../../src/main.ts)：`?rotation&shino`（或真投票流程 `?survey=…&shino`）載入 `startShino`；Q05 結果換成 C 且鏡頭為 `q05:cloud` 時，建築變化結束（約 8.1 s）即切到志乃的鏡頭，播 8 s 後 `returnHome`。新結果、snapshot、reset、Undo、重連都會呼叫 `shino.cancel()`。改動全為加法，與樹的 `itsuki` 並排。
- 預覽：`cityShinoSeek(t, night)` 定格；`&shinoNoCaption` 隱藏字幕；`&shinoReel`（`&shinoNight`）供 `scripts/beatReel.mjs`。
- hero 約在結果後 8.1 + 8.0 + 回程 ≈ 17–18 s 回來（源 30 s、樹 35 s）；仍超出 13 s 閱讀時段，只屬 DEV。

## 驗證（步驟 9，部分；未 build）

- Root `npm test` 通過（含 `shinoTimeline: PASS (worst joint step 0.056, position 0.036 m, camera 0.016 m)`、`assetLibrary`）；`npx tsc --noEmit` 無錯；`git diff --check` 乾淨。依指示未跑 `npm run build`；FPS 未在有視窗的瀏覽器量度。
- 逐格 reel（`scripts/beatReel.mjs`，1600 × 900、30 fps、城市時鐘固定於 `reviewTime=20`，所以雪粒在 reel 中不動）：`~/city2127-evidence/resident-shino/review/r3/shino-day.mp4`、`shino-night.mp4`（各 241 格），0.5 s 接觸表在 [artifacts/resident-shino/review/](../../../artifacts/resident-shino/review)。
- 實時 DEV 輪換流程（`?rotation&shino&hour=12|22`，`cityRotation('Q05','C')`，CDP screencast 1280 × 720）：`flow-day.mp4`、`flow-night.mp4`（hero → 雪雲近鏡 → 8.2 s 起志乃 8 s → 約 16.0 s 回程，hero 約 18 s）、`flow-interrupt.mp4`（段落約第 3 s 收到 Q05-A 結果，即時取消，鏡頭轉去塔）；第三輪（`review/r3/`，夜晚補光 34、站位定值、曝光收尾回升後）重錄全部五段；三段頁面錯誤皆為空，截圖率 45–60 fps（headless，非播放 FPS）。每 2 s 一格的接觸表在 artifacts 為 `r1-flow-*-sheet.jpg`。
- 夜晚亮度（12 × 12 px 臉部平均亮度／整幅平均，1600 × 900）：日間 0.5 s 191／173、5.6 s 139／169、6.5 s 167／164；夜晚 0.5 s 125／84、5.6 s 86／91、6.5 s 116／89。夜晚整幅比日間暗約 45 %，臉部比日間暗 30–40 %，超出源的 15 % 規則（本段依指示以真正較暗優先）。
- 未用真投票流程（`survey` 伺服器）錄影；Undo 及 snapshot 走同一 `cancel()`，未另錄。

## 第二輪（2026-11-30，協調 session 代 rex 指示）

要求：雪雲近鏡到長椅改為連續鏡頭；人物放大；盡量縮短 hero 返回時間；錄真投票流程（日、夜、Undo、第二結果中途到達）及審閱影片。

- **連續移入**：`shinoBeatCamera(u, from)`。段落在建築變化結束前 `SHINO_EARLY` 1.2 s 開始（雲已大致成形），由當下的 headline 近鏡姿勢（第一格讀取，headline 鏡頭放手前）沿二次曲線 1.6 s 飛落長椅取景；控制點在終點上方 7 m、向起點方向 35 %，前八成路程高於 2.5 m，不穿過台座的矮植栽（單元測試斷言）。reel 及 `cityShinoSeek` 由 `q05:cloud` 起飛。
- **時間**：動作壓縮至 7.2 s（各節拍 ×0.9），動作時鐘在移入開始後 `SHINO_LEAD` 0.8 s 起步，段落共 `SHINO_BEAT` 8.0 s，之後交回 2 s 的 fly-out。hero 在結果後 changeEnd − 1.2 + 8.0 + 2 ≈ **16.9 s** 回來（第一輪約 18 s；源 30 s、樹 35 s）；單元測試斷言 < 17.2 s。字幕由動作 3.2 s 起，仍有 4 s。
- **放大**：長椅取景 fov 34（第一輪 40），收尾 fov 28、推近 26 %，目標點抬高至 1.72 m，令她與ハル的頭留在畫面內；收尾時她約佔畫面高度六成。
- **夜晚**：曝光 ×0.5 在段落頭 0.8 s 內降、最後 0.5 s 內回升。
- 測試：`shinoTimeline: PASS (hero 16.92 s, move 1.00 %/10 ms, worst joint step 0.062, position 0.040 m, camera 0.021 m)`。

### 真投票流程（survey 伺服器原始碼，每段新 scratch DB）

`cd survey && SURVEY_PORT=8789 SURVEY_DB_PATH=<scratch> SURVEY_DEV_AUTO=1 SURVEY_QUESTIONS=src/survey/questions.rotation.v1.json node --experimental-strip-types src/server/server.ts`；城市 `?survey=ws://127.0.0.1:8789/ws&shino&hour=12|22`；以 HTTP（`/api/proposal-sessions`、`/api/proposals`、`/api/admin/lifecycle`）送訪客：第 1 位抽到 Q01–Q04，Q01 改 C（輪換前進）；13.6 s 後第 2 位抽到 Q02–Q05，Q05 由 A 改 C → 雪雲浮起 → 志乃。錄影 `~/city2127-evidence/resident-shino/vote/r3/{day,night,undo,second}.mp4`，各附 `.json`（訪客、結果、每 0.5 s `cityShino()` 狀態、伺服器輸出）。

| 段 | 結果 |
| --- | --- |
| day | 結果後約 7.4 s 起段落（移入），約 15.0 s 結束並 fly-out，hero 約 17 s；頁面錯誤為空 |
| night | 同上，曝光 0.62 → 0.51；頁面錯誤為空 |
| undo | 段落 u = 5.2 s 時送 `undo-proposal`，段落即時取消，城市回到快照 |
| second | 段落 u = 6.4 s 時第 3 位訪客（Q02 A → B）到達，段落即時取消，鏡頭飛向新結果 |

### 審閱影片

`~/city2127-evidence/resident-shino/review/r5/review.mp4`：標題 → 改前改後（第一輪實時流程 vs 第二輪真投票流程，日、夜各 15 s 並排）→ 真投票流程日、夜、Undo、第二結果 → 目標圖對照（角色、K1、K2、K3、夜晚，各 4.5 s）；下方燒入英文標籤。每 3 s 一格的總覽 `review-contact.jpg`；逐格 reel `review/r5/shino-{day,night}.mp4`。接觸表副本在 [artifacts/resident-shino/review/](../../../artifacts/resident-shino/review)（`review-contact.jpg`、`vote-*-sheet.jpg`、`shino-*-sheet.jpg`；第一輪實時流程為 `r1-flow-*-sheet.jpg`）。

## 第三輪細修（2026-11-30，協調 session 代 rex 指示）

要求：鏡頭路徑避開雪柱邊及樹冠（不穿模）；掌心雪放大至看得清。

- **移入**：改為三次曲線，經兩個控制點 `SHINO_MOVE_VIA`：r 34 m、−114°、高 25 m（共用周邊樹林之上），再 r 19 m、−105°、高 4.6 m（台座矮植栽之上）滑入長椅取景。單元測試斷言：雲底 21 m 以下時鏡頭與軸距離 ≥ 10 m（實測最近 10.5 m，雪柱半徑 9.5 m），在 r 24–34 m（周邊樹林，樹高 ≤ 9 m）上空時高於 10 m（實測 11.0 m）。
- **收尾升鏡**：段落最後 `SHINO_RISE` 1.2 s 鏡頭向後升到 `SHINO_EXIT`（r 15.5 m、−108°、高 8.5 m），由此直線飛回 hero 時經過 r 20–45 m 一帶最低 10.6 m，不再穿過樹冠。不加時間，hero 仍約 16.9 s。
- **中途取消**（Undo、snapshot、新結果）：先切回段落開始時的近鏡姿勢，再由呼叫者飛走（這些事件本就即時）；Undo 錄影所見不再穿過樹林。
- **掌心雪**：放大 2.4 倍（約 10 cm），水滴 2.2 倍；靜幀中日夜都清楚可見。
- 測試：`shinoTimeline: PASS (hero 16.92 s, column 10.5 m, trees 11.0 m, move 1.12 %/10 ms, …)`。
- 重錄：`~/city2127-evidence/resident-shino/vote/r4/{day,night,undo,second}.mp4`（undo 於 u = 5.16 s、第二結果於 u = 6.43 s，均即時取消；頁面錯誤皆為空）；reel 及靜幀 `review/r6/`；審閱影片 `review/r6/review.mp4`（135 s，`review-compact.mp4` 13 MB），結構同第二輪，改前為第一輪實時流程。

## 仍不足（第三輪後）

1. 移入途中約 0.2 s 有一道半透明帶掠過畫面（疑為雲的薄霧殼或地面冷霧，從高處斜看所見），未再追查。
2. 段落在建築變化最後 1.2 s 開始，近鏡看雲成形的時間比其他結果短。
3. 「融水流回海裡」沒有鏡頭交代（只有模型本身的融水渠光點）。
4. 髮上的雪片細小，與白髮難分；除帽一刻帽仍在臉前約 0.3 s。
5. 手臂為逐關節旋轉，沒有 IK；攤掌方向以手腕扭轉估算。
6. ハル是樹的簡單剛體小孩（手臂無手肘、無表情），轉圈時腳不踏步。
7. 模型內 bake 的大人小孩在兩人背後排成一行（與目標圖相同）。
8. 中途取消時鏡頭先切回近鏡再飛，是一次剪接（取消事件本為即時）。
9. hero 約 16.9 s 回來，仍超出 13 s 閱讀時段及 iPad 排程；只屬 DEV。
10. 角色 2,842 tris，略高於 2,500 預算。
11. 未做：`npm run build`（依指示）、有視窗瀏覽器的 FPS。

## Next step

rex 看審閱影片後驗收或指出要改的地方；正式接入投票流程（非 DEV）是另項任務。合併時 `feat/resident-gen`（源）亦改 `main.ts` 及 `package.json` 測試行，三者的加法須全部保留。
