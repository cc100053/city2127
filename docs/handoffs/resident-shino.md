# resident-shino — Q05-C 雪雲噴泉居民：志乃（シノ）

- Owner：cc100053（rex）；2026-11-29 起 rex 授權協調 session 代為批准例行選擇，最終成果及審閱影片由 rex 驗收。
- 狀態：DEV 住民段落完成（步驟 3–8），附審閱影片；步驟 9 部分完成，待 rex 驗收（2026-11-30）。
- 分支：`claude/project-thread-4ek1t6`（worktree `.claude/worktrees/resident-shino`），由 `origin/main` `0a6e2746` 開出，其後快轉至含 PR 15（樹）的 `2e4cef84`。Q05-A 源（`feat/resident-gen`）未合併時不接觸 `main.ts`／`package.json`。
- 故事、台詞及行動：[居民情景計劃 #q05c-shino](../RESIDENT_SCENE_PLAN.md#q05c-shino)、[建築故事 #q05c-snow-cloud](../BUILDING_STORIES.md#q05c-snow-cloud)。協調 session 曾提及「9 歲、每日 20 分鐘」，經確認為早期草稿設定，不採用（2026-11-29）。

## 場地與狀態

- 雪雲 GLB `q05c-snow-cloud-2127` 放在 NE PARK (−210, 0, −135)，無旋轉、無縮放。方位角 = atan2(z − (−135), x − (−210))，與 `build_snow_cloud.py` 的模型座標相同（three.js 軸）。
- 雪地半徑 9.5 m、頂 y ≈ 0.58；霜帶 r 9.3–12.45（y 0.50）；環形融水渠 r 12.8–14.2；兩條小徑在 −135°（近鏡側）及 45°，由 r 9.7 起跨渠；跌水口 −110°；泵 −73°。
- 志乃只在 Q05 選 C、雪雲浮起後出場，故狀態為日間正午（`hour=12`）及夜晚（`hour=22`）兩種。
- 人物比例 ×1.0：模型內 bake 的大人 ×1.0（`M.person` 約 1.78 m）、小孩 ×0.66（約 1.2 m）。
- 模型內 bake 的路人：以 Blender 重跑 `build_snow_cloud.py` 並攔截 `M.person`／`seated_person`／`kit_prop` 取得，共 14 個小孩（r 1.6–6.1）、10 個大人（r 7.4–10.7）、5 張長椅（r 15.5，其中 3 張有坐人）。座標表：[baked-people.json](../../artifacts/resident-shino/survey/baked-people.json)。西南象限（−95° 至 −165°）大人只有 −94.8° r 9.26、−97.7° r 10.29、−163.5° r 9.9 三個，小孩在 r ≤ 6.1。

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
- 對照：[stage-day.jpg](../../artifacts/resident-shino/survey/stage-day.jpg)、[stage-night.jpg](../../artifacts/resident-shino/survey/stage-night.jpg)（第 4 輪，P／Q／R 各三格）。

## 時間預算

前兩位居民段落分別為 17 s（源）及 27 s（樹）。本段固定為：移入 1.5 s → 動作 **8.0 s**（字幕至少 4 s）→ 回到 headline 1.5 s，hero 約在 8.1 + 11 ≈ 19 s 回來（湊的計劃值約 20 s）。動作長度在時間軸單元測試中斷言。仍超出伺服器 13 s 閱讀時段，只屬 DEV。

## 夜晚

源的夜晚因「日夜臉部亮度差 ≤ 15 %」規則而未能調暗。本段依協調指示（真正較暗）優先：夜晚 beat 期間調低曝光，另以一盞暖色低位燈照亮臉、手及掌心的雪，臉部亮度規則放寬，實測值記錄於下方。勘察所見夜晚的雪地及雪粒是主要光源，調暗須作用在它們身上。

## 目標圖（步驟 4）

Prompts：[artifacts/resident-shino/prompts.md](../../artifacts/resident-shino/prompts.md)，底圖在 `artifacts/resident-shino/target/baseline/`。Gemini（Claude in Chrome）生成，均為第一次生成（夜晚第一次被拒，追問後生成），在 rex 授權下自選：

| 圖 | 檔案 | 備註 |
| --- | --- | --- |
| 角色設定 | [character.jpg](../../artifacts/resident-shino/target/character.jpg) | 志乃正面、三分之二側、背面、持帽攤掌；孫兒（ハル，9 歲，名字為新設定）正面及側面 |
| K1 長椅 | [k1-bench.jpg](../../artifacts/resident-shino/target/k1-bench.jpg) | 鏡頭被推近；長椅為木條椅 |
| K2 除帽 | [k2-hat.jpg](../../artifacts/resident-shino/target/k2-hat.jpg) | 志乃站在霜帶上而非雪中；建模時站入雪地邊 |
| K3 掌心 | [k3-palm.jpg](../../artifacts/resident-shino/target/k3-palm.jpg) | 攤右掌給孫兒看，帽在左手 |
| 夜晚 | [night-palm.jpg](../../artifacts/resident-shino/target/night-palm.jpg) | 比城市實際夜晚暗；暖光不明顯，作為調暗方向參考 |

志乃造型（白色短髮、闊邊草帽及淡紫絲帶、淡紫上衣、深灰藍長褲、灰平底鞋、米色布斜揹袋）及孫兒「ハル」（黑髮、黃 T 恤、海軍藍短褲、白波鞋）為本輪新設定。

## 角色（步驟 5）

[build_shino.py](../../asset/models/resident-shino/build_shino.py)（`build_nagi.Part`，同葵、樹）：24 個節點、2,842 tris、13 個 `res_*` 材質、GLB 約 103 KB。身高 1.50 m，頭稍大、上背微駝（做在幾何內）。

| 部件 | 世界高度 | 顏色 |
| --- | --- | --- |
| 帽頂／帽簷 | 1.56／1.46 m（簷半徑 0.19） | 草帽 #e6d5ae、淡紫絲帶 #b39bd0 |
| 頭（臉中心） | 1.37 m | 膚色 #ecc6a8，白髮 #e4e2df（短 bob 至下顎） |
| 肩 | 1.17 m | 淡紫上衣 #cdbfdc，七分袖（袖口 #b6a6c8） |
| 上衣下擺／胯 | 0.79／0.78 m | 深灰藍長褲 #6a7183 |
| 膝／腳踝 | 0.41／0.07 m | 灰平底鞋 #8f8f8c |

節點：`hips > torso > head > hair / hat.worn / hairSnow / mouth.calm / mouth.smile / mouth.wistful`；`torso > bag`；`torso > upperArm.L/R > lowerArm.L/R > hand.L/R`；`hand.L > hat.held`；`hand.R > palmSnow`（執行時移到世界座標，放在向上的掌心上）；`hips > upperLeg > lowerLeg > foot`。靜止姿勢：戴帽、平口、無雪。對照圖：`~/city2127-evidence/resident-shino/character/r3/sheet.jpg`（R1→R3：臉改圓、頸縮短、上衣改為一塊梯形、瀏海不再穿出帽帶）。

## 場景（步驟 6）

[build_shino_set.py](../../asset/models/resident-shino/build_shino_set.py)：庫存 `bench`（`modules.kit_prop`，108 tris）、夜晚亮起的紙燈籠、孫兒ハル（1.32 m，重用 `build_itsuki_set.kid()`）、一滴融水；1,384 tris、GLB 約 48 KB。所有節點由 [src/devShino.ts](../../src/devShino.ts) 擺放。兩者已加入 [LIBRARY](../../asset/models/LIBRARY.md)。

- 長椅在 (−216.77, 0.50, −143.67)，`rotation.y` 1.39（面向雪地中心與鏡頭之間），志乃坐在椅上稍後 0.12 m。
- 地面高度在載入後以向下射線取得（略過雪粒、霧、薄霧及雲）；ハル的腳最高放在 0.64 m，踏入雪堆而不會站得比她高。
- 補光：鏡頭右側低位的 SpotLight（日 1.2、夜 34），夜晚另有燈籠 PointLight 2.2。

## 動作（步驟 7）

[src/shinoTimeline.ts](../../src/shinoTimeline.ts)：`shinoPose(t, night)` 及 `shinoCamera(t)`，動作固定 8.0 s，一個連續鏡頭（無剪接）。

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

測試 [tests/shinoTimeline.test.ts](../../tests/shinoTimeline.test.ts)（已加入 `npm test`）：動作長 8 s、字幕 ≥ 4 s 及 ≤ 34 字；日夜各關節每 1/120 s 最大跳動 0.056、位置 0.036 m；坐→站→雪地邊→除帽→髮上雪→掌心雪→融化→水滴落地的次序；終點位置、wistful 口型；鏡頭每 10 ms 最大位移 0.014 m 並推近。

## 接入（步驟 8，DEV）

- [src/main.ts](../../src/main.ts)：`?rotation&shino`（或真投票流程 `?survey=…&shino`）載入 `startShino`；Q05 結果換成 C 且鏡頭為 `q05:cloud` 時，建築變化結束（約 8.1 s）即切到志乃的鏡頭，播 8 s 後 `returnHome`。新結果、snapshot、reset、Undo、重連都會呼叫 `shino.cancel()`。改動全為加法，與樹的 `itsuki` 並排。
- 預覽：`cityShinoSeek(t, night)` 定格；`&shinoNoCaption` 隱藏字幕；`&shinoReel`（`&shinoNight`）供 `scripts/beatReel.mjs`。
- hero 約在結果後 8.1 + 8.0 + 回程 ≈ 17–18 s 回來（源 30 s、樹 35 s）；仍超出 13 s 閱讀時段，只屬 DEV。

## 驗證（步驟 9，部分；未 build）

- Root `npm test` 通過（含 `shinoTimeline: PASS (worst joint step 0.056, position 0.036 m, camera 0.016 m)`、`assetLibrary`）；`npx tsc --noEmit` 無錯；`git diff --check` 乾淨。依指示未跑 `npm run build`；FPS 未在有視窗的瀏覽器量度。
- 逐格 reel（`scripts/beatReel.mjs`，1600 × 900、30 fps、城市時鐘固定於 `reviewTime=20`，所以雪粒在 reel 中不動）：`~/city2127-evidence/resident-shino/review/r3/shino-day.mp4`、`shino-night.mp4`（各 241 格），0.5 s 接觸表在 [artifacts/resident-shino/review/](../../artifacts/resident-shino/review/)。
- 實時 DEV 輪換流程（`?rotation&shino&hour=12|22`，`cityRotation('Q05','C')`，CDP screencast 1280 × 720）：`flow-day.mp4`、`flow-night.mp4`（hero → 雪雲近鏡 → 8.2 s 起志乃 8 s → 約 16.0 s 回程，hero 約 18 s）、`flow-interrupt.mp4`（段落約第 3 s 收到 Q05-A 結果，即時取消，鏡頭轉去塔）；第三輪（`review/r3/`，夜晚補光 34、站位定值、曝光收尾回升後）重錄全部五段；三段頁面錯誤皆為空，截圖率 45–60 fps（headless，非播放 FPS）。每 2 s 一格的接觸表 `flow-*-sheet.jpg` 在同一資料夾。
- 夜晚亮度（12 × 12 px 臉部平均亮度／整幅平均，1600 × 900）：日間 0.5 s 191／173、5.6 s 139／169、6.5 s 167／164；夜晚 0.5 s 125／84、5.6 s 86／91、6.5 s 116／89。夜晚整幅比日間暗約 45 %，臉部比日間暗 30–40 %，超出源的 15 % 規則（本段依指示以真正較暗優先）。
- 未用真投票流程（`survey` 伺服器）錄影；Undo 及 snapshot 走同一 `cancel()`，未另錄。

## 仍不足

1. 由雪雲近鏡直接剪接到長椅鏡頭（同樹），沒有移入鏡頭；剪接前一格是高空近鏡，跳躍感明顯。
2. 志乃在畫面中仍偏小（收尾約佔畫面高度 40 %，目標圖約一半）；鏡頭 near plane 2 m，不能再貼近，要再推只能收窄 fov。
3. 地面高度：志乃站位固定用雪地頂 0.58 m（實時流程在建築變化結束時射線讀到 0.70 m，疑為被取代的公園，已改為定值）；長椅 0.50 m；ハル以射線取得並夾在 0.50–0.64 m，在雪堆上腳會略陷。
4. 掌心的雪只有約 4 cm，在此距離只見一小點白；水滴（約 2.4 cm）幾乎看不見。「融水流回海裡」沒有鏡頭交代（只靠模型本身的融水渠光點）。
5. 髮上的雪片細小，遠看與白髮分不出；除帽一刻帽仍在臉前約 0.3 s。
6. 手臂是逐關節旋轉，沒有 IK；攤掌時掌心方向靠手腕扭轉估算，未逐格核對是否正向上。
7. ハル是樹的簡單剛體小孩（手臂無手肘、無表情變化），轉圈時腳沒有踏步。
8. 模型內 bake 的大人小孩在兩人背後排成一行，與目標圖相同，但令前景稍亂。
9. hero 約 18 s 回來，仍超出伺服器 13 s 閱讀時段及 iPad 排程；只屬 DEV。
10. 未做：FPS 對照、`npm run build`（待 rex 要求）。Change sheet 已按計劃表改動重新生成。

## Next step

rex 看審閱影片後驗收或指出要改的地方；正式接入投票流程（非 DEV）是另項任務。合併時 `feat/resident-gen`（源）亦改 `main.ts` 及 `package.json` 測試行，三者的加法須全部保留。
