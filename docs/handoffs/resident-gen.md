# resident-gen — Q05-A 逆向冷房塔居民：源（ゲン）

- Owner: repository owner
- Status: 2026-12-03 按 rex 新分鏡重做，待 rex 審閱（分支 `claude/project-thread-bw9a28`）；2026-11-29 驗收的舊版已取代
- **2026-12-03 重做（現行版本）**：見下文「2026-12-03 重做」一節；其後各節為舊版記錄。
- 2026-12-03 更新：人物改用 Polyfork（[resident-polyfork-cast](resident-polyfork-cast.md)）；因「居民不擔任修理者」規則，動作改為提保溫瓶、毛巾湊近百葉、由維修無人機吹走塵（coordinator 代 rex 要求，待 rex 確認，見[規則檢查](../RESIDENT_SCENE_PLAN.md#fixer-rule)）。下文的抹百葉、工具箱為 2026-11-29 驗收時的版本。
- Branch: `feat/resident-gen`（worktree `.claude/worktrees/resident-gen`），自 `origin/main` `c22e99e3`
- 故事、台詞及行動：[居民情景計劃 #q05a-gen](../RESIDENT_SCENE_PLAN.md#q05a-gen)、[建築故事 #q05a-reverse-ac](../BUILDING_STORIES.md#q05a-reverse-ac)（PR #14 已合併入 `main`，兩個錨點均存在）

## 2026-12-03 重做

- **分鏡**（`src/genTimeline.ts`，約 18 s，四個鏡頭）：熱街 0–4.5 s（45° 白色小路外的低機位長焦，fov 34，鏡位 `polar(49, 31)`，避開塔模型內 bake 的方塊路人；源以 0.8 m/s 迎著鏡頭走來，以草帽搧風）→ 過冷線 4.5–8 s（人眼高度側面跟拍；5.9 s 踏過冷光線，外套下擺向塔擺動，停手、戴回草帽、臉轉向鏡頭）→ 長椅 8–13 s（坐下、扭開保溫瓶、喝一口、呼氣；一個小孩在鏡前跑過，一個在後方跑過，紙風車小孩對著百葉）→ 升起 13–18 s（a1 → a2 → e25h，字幕由 13 s 起）。
- **人物驅動**：`src/clipResident.ts` 以 Polyfork 本身的 Walk／Idle／Run 片段混合，再加骨骼角度偏移（搧風、戴帽、坐下、喝水）及雙骨 IK。混合器只在數值改變時寫入骨骼，故每格先還原上一格的片段姿勢再更新，否則偏移逐格累積（曾令人物翻轉）。
- **長椅方向**：塔模型八張長椅全部背向塔（椅背在內側），沒有「面向塔」的長椅。源坐在 67.5° 長椅遠離方塊路人的一端，背靠塔蔭、面向來時的熱街；鏡頭由街側略低拍攝，塔的百葉在他身後。如需真正面向塔，須修改塔模型的長椅方向（另項任務）。
- **方塊路人**：塔模型及公園周邊模型 bake 了方塊狀比例人（`fixed-kit`），站在每張長椅旁及步道上，無法在場景中移除；鏡位已盡量避開，長椅鏡頭兩側仍見兩個。
- **已移除**：跪下、毛巾（GLB 內 `gear_towel*` 於載入時隱藏，GLB 未重建）、維修無人機吹塵、夜景頭燈。
- **夜間**：結果在夜間出現時借用城市時鐘至正午（`src/residentClock.ts`，取較短方向，22 → 17 → 12），段落結束後還原。
- **審閱**：`?rotation&genTime=t`（固定某秒；DEV `genHold(t)` 可改秒數，`&genFree` 自由鏡頭）、`?rotation&genBeat`（reel，`&genNight` 夜間借鐘）。測試：`tests/genTimeline.test.ts`。
- **未完成／較弱**：步幅 `GEN_STRIDE` 1.36 m 為估計值，未逐格量度；熱街鏡頭最後 0.8 s 他轉身走向塔；外套下擺擺動只能在影片中判斷。

### 第二輪（2026-12-03，coordinator 依 rex 的 Q05 指揮規則要求）

- **方塊路人**：改為場景播放期間隱藏（`bakedFigures`，`src/clipResident.ts`）。Q05 各 GLB 的路人身體及頭部獨佔 `*_cloth*`／`*_skin*` 材質網格，整個隱藏；頭髮及鞋混在 dark／slate／wood／white 網格內，以連通分塊找出位於人物範圍內的小塊，換成不含這些三角形的 index，場景結束後還原。長椅椅腳及座板較大，保留。上一段「無法移除」的說法已失效。
- **升起**：塔周樹冠（67.5° 長椅一帶冠底約 4 m，樹頂至 10 m）在 42.5–50° 之間留有空隙。升起改為由長椅鏡頭切至 `lift`（`polar(46, 14.6)`，高 1.5 m，望塔腰），再經 a1（`polar(46.5, 17)`，4.8 m）、a2（`polar(46.5, 21.5)`，8.3 m）至勘察終點 e25h。起始數格完全無樹葉；14.6–15.8 s 畫面角落仍有細小葉尖掠過。升起不再由源身上開始（以切換代替連續運鏡）。

## 場地與狀態

- 塔 GLB `q05a-reverse-ac-2127` 放在 NE PARK (−210, 0, −135)，無旋轉、無縮放（1:1）。草地面 y = 0.48。
- 源只在 Q05 選 A、塔立起之後出場，所以不是 −1／0／+1，而是 A 的日間正午（`hour=12`）及夜晚（`hour=22`）兩個狀態。
- 人物比例 ×1.0：模型內 bake 的路人 1.66–1.92 m（`M.person` 1.78 m ×0.93–1.08），城市行人約 1.56–1.77 m，前者平均高約 6 %。

模型內佈局（`build_reverse_ac.py`，角度 = atan2(z, x)）：裙座百葉 r 4.9–8.8、高 4.6 m；裙座外鋪地 r 9.0–10.4，外緣冷線 r 10.4–10.75；16 道放射冷縫 r 10.6–22.4，角度 11.25° + 22.5°·k；4 條白色小路在 45°／135°／225°／315°；長椅 r 13.4；14 個路人隨機在 r 11.2–15.2；樹 r 16–21。這些都是 bake 的，不能移走，只能移動場景。

## 勘察方法

`?rotation&shot=free&pose=…` 不能固定鏡頭：rotation 面板第一個 snapshot 會把 `devShot` 設為 null（`src/main.ts` 約 401 行），畫面回到總覽。可行做法：載入 `?rotation&hour=12`（或 22），等 `canvas.dataset.fps` 再等 8 s，呼叫 `window.cityPose([px,py,pz],[tx,ty,tz],fov)`，再等 4 s 截圖。由 `scripts/capture.mjs` 的 `launchBrowser`／`newCityPage` 加臨時 driver 完成，隱藏 UI。

8 個候選位繞裙座每 45° 一個（源跪在 r ≈ 9.8），鏡頭約 r 14、高 2.1 m（平視，fov 50）／1.7 m 望塔頂 (−210, 62, −135)（仰望，fov 62）。圖：`~/city2127-evidence/resident-gen/survey/`（`sheet-all.jpg`：每行一個位，欄為日間平視／日間仰望／夜晚平視）。

## 結果

| 位 | 平視 | 仰望 |
| --- | --- | --- |
| s000 | 左下冷縫發光，只有遠處一個路人 | 右邊樹葉遮部分金冠 |
| s045 | 右下有小路，畫面乾淨，無人 | 金冠最清楚，只有左邊有樹冠 |
| s090 | 清楚，少許冷縫，遠處一個路人 | 樹葉蓋到金冠頂 |
| s135 | 右邊近處有路人被畫面切開，擋住 | 一片葉碰到金冠 |
| s180 | 左下冷縫發光，中景兩個路人 | 乾淨，只有頂部樹冠 |
| s225 | 路人正正企在畫面中間擋住百葉 | 金冠乾淨，右下太陽眩光 |
| s270 | 百葉清楚，右中有路人 | 樹冠邊接近金冠頂 |
| s315 | 右下有小路，乾淨 | 左上樹冠，左下太陽眩光 |

- 正午太陽在頭頂，所有平視都沒有逆光。
- 冰藍冷氣帶（加法混合）在每張平視都橫過百葉。
- **在人眼高度仰望，8 個位都看不到冠頂上的火焰及熱浪柱**，只見金冠、玻璃內的螺旋及三道環。無人機及天環桁架在每張仰望都會經過。
- 夜晚裙座及冷縫很亮，與日間分別不大，只有天空變暗。

## 決定

- **舞台：s045**（塔東北面）。源跪在 (−203.1, 0.48, −128.1) 的百葉前，小孩站在旁邊的白色小路上，鏡頭約在 (−202.2, 2.1, −123.0)。後備 s315（仰望有眩光）。避開 s135、s225。
- **熱浪柱（owner 2026-11-29）：** 源抬頭後，鏡頭由跪位慢慢升起並向後拉遠，直到塔冠及熱浪柱入鏡。不改塔模型。拉遠的終點姿勢見下一節。

## 拉遠終點勘察

方法同上（fov 55，1600×900，日間 `hour=12`、夜晚 `hour=22`），沿 45° 方向後退；r 為鏡頭與塔軸的水平距離。圖：`~/city2127-evidence/resident-gen/endpose/`（`end-sheet.jpg`：每行一個姿勢，左日右夜；工作樹副本 `.survey/endpose/`）。

| 姿勢 | 鏡頭 → 目標 | 火焰／熱浪柱 | 遮擋及眩光 |
| --- | --- | --- | --- |
| m0（起點，s045 仰望） | (−202.2, 1.7, −123.0) → (−210, 62, −135) | 看不到，被金冠鰭擋住 | 左上樹冠 |
| m1（直線 1/3） | (−199.6, 3.1, −120.4) → (−210, 57.3, −135) | 剛露出火焰尖 | 左半畫面樹冠 |
| m2（直線 2/3） | (−197.0, 4.6, −117.8) → (−210, 52.7, −135) | 被樹葉蓋住 | 鏡頭穿入樹冠（r ≈ 21.7） |
| a1（繞樹，升高） | (−200.9, 6, −121.7) → (−210, 55, −135) | 火焰尖可見 | 左上數片樹葉 |
| a2（繞樹，升高） | (−197.0, 10, −117.8) → (−210, 50, −135) | 清楚 | 乾淨 |
| e25 | (−194.4, 6, −115.2) → (−210, 48, −135) | 清楚，火焰及熱浪全高 | 左下樹冠 |
| **e25h** | (−194.4, 9, −115.2) → (−210, 48, −135) | 清楚 | 乾淨，無眩光 |
| e32 | (−189.5, 10, −110.3) → (−210, 48, −135) | 清楚 | 頂部街燈燈頭；夜晚強烈光暈 |
| e40／e40-tilt | (−183.8, 14, −104.6) → (−210, 48／60, −135) | 清楚 | 街燈柱及燈頭擋住金冠；夜晚光暈蓋住火焰 |
| e50／e50-tilt | (−176.8, 18, −97.5) → (−210, 48／62, −135) | 最長、最清楚 | 街燈頂擋住塔身下段；夜晚光暈蓋住金冠 |

- **熱浪柱看不到的原因是視角，不是材質。** 執行時 `q05a_flame`（y 37.4–79.7，opacity 0.55，NormalBlending，emissive ×1.6）及 `q05a_plume`（y 39–80，opacity 0.22，AdditiveBlending）均可見，`depthWrite` 關、`renderOrder` 2，霧（FogExp2 density 0.00042）在此距離可忽略。在 r ≈ 14、高 1.7 m 仰望約 77°，火焰被冠口外張的金色鰭及冠帶擋住；水平距離約 r 17–18 m 起火焰尖開始露出，r ≈ 25 m 時火焰及熱浪全高可讀。
- 所有終點都看不到源的跪位 (−203.1, 0.48, −128.1)：鏡頭仰角 ≥ 約 30°，跪位在畫面下方以外，r 16–21 的樹亦擋住地面。拉遠的鏡頭只交代塔冠。
- 沿 45° 線 r ≈ 32–50 一帶有一支街燈（白色燈柱、青色光帶），在 e32／e40／e50 都進入畫面，夜晚燈頭的光暈蓋住塔冠，故不用 r ≥ 32 的終點。
- 由起點直線插值到 e25 會穿過 r 16–21、高 6–8 m 的樹冠（m2）。鏡頭須先升高再後退：起點 → a1（y 6，r ≈ 16）→ a2（y 9–10，r ≈ 22，已在樹冠之上）→ 終點。

**推薦終點：e25h**，鏡頭 (−194.4, 9, −115.2) → 目標 (−210, 48, −135)，fov 55。日夜都乾淨，火焰及熱浪柱在金冠上清楚，無街燈、無眩光。路徑經 a1、a2（a2 高度可降至 9 m，與終點同高，避免最後一段下降）。後備 e25（高 6 m，熱浪柱較長，但左下有樹冠作前景）。

## 目標圖（步驟 4）

Prompts：[artifacts/resident-gen/prompts.md](../../artifacts/resident-gen/prompts.md)。Gemini（Claude in Chrome）生成，owner 2026-11-29 揀定：

| 圖 | 檔案 | 備註 |
| --- | --- | --- |
| 日間・抹百葉 | [day-wipe.jpg](../../artifacts/resident-gen/target/day-wipe.jpg) | 鏡頭與 s045 平視幾乎一致；多畫了一個工具箱，建模只用一個 |
| 日間・抬頭 | [day-lookup.jpg](../../artifacts/resident-gen/target/day-lookup.jpg) | Gemini 把鏡頭拉平，作為拉遠途中一格，不是陡峭仰望 |
| 熱浪柱終點 | [end-plume.jpg](../../artifacts/resident-gen/target/end-plume.jpg) | 第二次生成（第一次改成高空廣角，已棄）；保持 e25h 近鏡 |
| 夜晚・抹百葉 | [night-wipe.jpg](../../artifacts/resident-gen/target/night-wipe.jpg) | 夜色比城市實際夜晚暗得多，僅作氣氛參考 |
| 角色設定 | [character.jpg](../../artifacts/resident-gen/target/character.jpg) | 正面、三分之二側面、背面及跪姿 |

源的造型（灰短髮、無帽、頸掛白毛巾、褪色海軍藍工作服及冰藍反光帶、灰色鐵工具箱）及夜晚版「獨自戴頭燈、無小孩」為本輪新設定，已獲 owner 接受。

## 角色（步驟 5）

量度來源：[character.jpg](../../artifacts/resident-gen/target/character.jpg) 正面（髮頂 y 112 至鞋底 y 1265，共 1,153 px = 1.70 m，1 px ≈ 1.47 mm），以身體中線及腿中線的顏色交界量度。

| 部件 | 佔全高（由頂起） | 世界高度 | 寬度 | 顏色 |
| --- | --- | --- | --- | --- |
| 髮頂 | 0 | 1.70 m | 頭連髮 0.27 m | 灰髮 #a4a3a1 |
| 前額髮線 | 0.045 | 1.62 | — | — |
| 眼 | 0.12 | 1.50 | 眼距 0.09 | #2b2523 |
| 口 | 0.177 | 1.40 | — | — |
| 下巴 | 0.212 | 1.34 | 下顎 0.21 | 膚色 #d8b193 |
| 衣領／灰 T 恤 V 領 | 0.25–0.30 | 1.28–1.19 | — | T 恤 #b4b3ae |
| 白毛巾（頸圈及胸前兩端，末端捲起） | 0.19–0.36 | 1.31–1.09 | 每端 0.074，中心 ±0.10 | #e2e1dc |
| 肩 | 0.25 | 1.275 | 連袖 0.51–0.64 | — |
| 冰藍反光帶（前／後） | 0.325／0.30 | 1.147／1.19 | 0.014 高 | #a9d8e2 |
| 外套下擺 | 0.545 | 0.775 | 0.385 | 褪色海軍藍 #565d77 |
| 捲起袖口 | 0.437–0.472 | 0.96–0.90 | 直徑 0.13 | #6e748e |
| 手腕／手 | 0.585／0.64 | 0.71／0.61 | 手 0.09 | 膚色 |
| 胯 | 0.614 | 0.656 | 臀 0.36 | 灰褲 #777778 |
| 膝 | ≈0.75 | 0.43 | 每腿 0.14 | — |
| 褲腳／靴頂 | 0.881 | 0.20 | 靴 0.14 × 0.30 | 深色舊工作靴 #3a3a35 |

手持：右手（`hand.R`）摺布 #7f7e75（他用右手抹百葉）；工具箱為獨立節點，放地上。工具箱 0.17 × 0.33 × 0.155 m（含蓋 0.045），灰金屬 #828180，蓋以後緣鉸位轉動。

建模（R1）：[build_gen.py](../../asset/models/resident-gen/build_gen.py)，沿用 `build_nagi.Part`；23 個節點、2,592 tris、14 個 `res_*` 材質、GLB 101,616 bytes。節點：`hips > torso（腰樞，毛巾在此）> head > hair / mouth_smile / mouth_wistful / headlamp`；`torso > upperArm.L/R > lowerArm.L/R > hand.L/R`，`hand.R > cloth`；`hips > upperLeg > lowerLeg > foot`；`ROOT_GEN > toolbox > toolbox_lid`。靜止姿勢所有旋轉為零，駝背做在幾何內（頭頸前移 2 cm）。`mouth_wistful` 及 `headlamp` 以 scale 0.0001 隱藏。跪姿配方：[review_gen.py](../../asset/models/resident-gen/review_gen.py) `POSES["kneel"]`（hips z 0.43，右膝及右靴觸地，最低點 −0.01 m）；蓋開 −100° 時蓋頂 0.437 m。

對照圖：`~/city2127-evidence/resident-gen/character/r1/r1-sheet.jpg`（工作樹副本 `.survey/character/r1-sheet.jpg`）。

自評：
- 符合：比例（頭 21 %、外套 29.5 %、腿 39 %）、灰髮、白毛巾、褪色海軍藍外套與冰藍帶（前後）、捲袖、灰褲、深色靴、灰工具箱及摺布。
- 不符：髮型較光滑，只有四塊低平髮束，不及設定圖蓬鬆；靴無鞋帶、無磨損；工具箱無凹痕細節及鏽斑（只有一塊斜面）；手為連指手套形；預設口型為微笑，設定圖正面為平口；設定圖工具箱在右手、布在左手，GLB 依 brief 把布放右手（對照圖時兩者對調）；跪姿測試左手未扶工具箱。
- Blender 內建場景渲染時胸前反光帶偶爾穿過毛巾顯示；把 gen.glb 重新匯入渲染則正常，屬檢視渲染問題，非 GLB。

### R2（2026-11-29，owner 授權自審）

- 頭髮：外殼加大，九塊扁平髮束（頂、前額兩側、鬢、後腦），輪廓較蓬鬆。
- 靴：兩條交叉鞋帶（`res_face_dark`）及半嵌入的淺灰鞋頭磨損塊。
- 工具箱：兩塊斜面凹痕、底邊鏽線（新角色 `res_rust` #8a5a3c）；靜止時掛在 `hand.R`（節點 `hand.R > toolbox > toolbox_lid`），摺布改在 `hand.L`，與設定圖一致。執行時放下工具箱由程式重設父節點到地面。
- 手：拇指向前外移並轉 25°，與掌分開。
- 口型：新增 `mouth_neutral`（平口，預設顯示）；`mouth_smile`、`mouth_wistful`、`headlamp` 以 scale 0.0001 收起。
- 跪姿：左手（連布）扶工具箱，掌心比提手高約 5 cm。
- 反光帶穿過毛巾：只在 Blender 內建場景渲染出現，gen.glb 匯入渲染正常，不另改。
- 數字：24 節點、2,688 tris、15 個材質、112,672 bytes。對照圖 `~/city2127-evidence/resident-gen/character/r2/r2-sheet.jpg`。
- 仍不足：髮束為低多邊形塊面，近看呈稜角；工具箱無凹凸貼圖；手仍無手指。

## 場景（步驟 6）

- 道具 GLB：[build_gen_set.py](../../asset/models/resident-gen-set/build_gen_set.py) → `gen-set.glb`（10 節點、1,176 tris、13 個 `res_*` 材質、54,204 bytes）。小孩 1.15 m（`kid` > `kid_torso` > `kid_head`、`kid_arm.L/R`；可重用，`build_kid()`），`kid_arm.R > pinwheel > pinwheel_blades`（繞軸心轉），`dust`（1.0 × 0.62 m 灰褐塵膜，樞點在左緣，執行時透明並由右向左收窄），`beam`（頭燈光錐，執行時加法混合）。工具箱在 gen.glb 內，由程式放到地上。
- 執行：[src/devGen.ts](../../src/devGen.ts)（DEV-only），只在塔顯示時出現。`?rotation&genTime=t` 固定在動作第 t 秒；`cityPose` 取景。
- 佈景（方位角 = atan2(z − (−135), x − (−210))）：源跪在 48.75° 百葉間格前、r 9.55（(−203.70, 0.55, −127.82)，鋪地頂 y 0.55，不是草地 0.48），面向 95°，右側向百葉；由 −40° 方向沿鋪地走入。小孩站在 (−202.70, 0.53, −127.73) 白色小路上，面向 130°；夜晚隱藏（夜晚目標：獨自一人）。塵膜貼在同一間格的冰藍鐘形面上（r 8.29、y 1.15、後傾 63°、寬 0.9 m）。工具箱放在他右前方（Gen 空間 (−0.5, 0.2)，轉 35°），放下時蓋打開，內有螺絲批及扳手。
- 鏡頭 s045 收近：(−202.99, 1.62, −125.28) → (−204.05, 1.12, −128.36)，fov 50（原勘察位 (−202.2, 2.1, −123.0) 太遠，源只佔畫面一小部分）。
- 補光：一支 SpotLight 22（日夜同一數值）由鏡頭側打向面部；夜晚另加頭燈 SpotLight 14 及光錐。臉部亮度（12 × 12 px 平均，1600 × 900）：抹百葉 2.6 s 日 228.5／夜 222.9（差 2.5 %）；回望 4.6 s 日 226.3／夜 214.5（差 5 %），均在 15 % 內。
- 對照圖：`~/city2127-evidence/resident-gen/set/r1/set-sheet.jpg`（工作樹副本 `.survey/set/`）。
- 仍不足：城市夜晚在此位置仍很亮，夜晚畫面與日間分別不大，頭燈只見淡淡光暈；塔的冷氣流光帶（`q05a_flow`）橫過畫面，與目標相同但會蓋過人物；小孩及源仍是低多邊形塊面，遠不及目標圖細緻。

## 動作（步驟 7）

- [src/genTimeline.ts](../../src/genTimeline.ts)：`genPose(t)`（動作 7.5 s 的純函數，minatoPose 模式）、`kidPose`、`pinwheelAngle`（積分精確，可任意跳時）、鏡頭 `genBeat(u)` 及路徑 `genPath`（s045 → a1 → a2 → e25h）。
- 節拍：0–1 s 沿鋪地走入（右手提工具箱、左手拿布）；1–1.8 s 跪右膝，1.55 s 工具箱放到右前方地上並打開，1.75 s 布交到右手；2–3.7 s 右臂向右側伸出抹百葉間格三下，塵膜由右至左清走；3.6 s 吸氣增強，小孩的風車轉起；4.05–5.2 s 轉頭向左望小孩及風車，微笑（`mouth_smile`）；5.3–6.3 s 站起；6.2–7.3 s 抬頭望向塔頂，6.5 s 起口型轉 `mouth_wistful`。抹百葉時面向鏡頭約 40°，回望時正對鏡頭。
- 測試 [tests/genTimeline.test.ts](../../tests/genTimeline.test.ts)（已加入 `npm test`）：1/120 s 內關節最大跳動 3.75°（< 4°）；跪姿、工具箱、布、塵膜只減不增、微笑、終點姿勢（站立、抬頭 < −35°、wistful）及終點保持；風車只順轉；鏡頭路徑首尾等於 s045／e25h、每 0.5 % 最大位移 0.106 m、首段只升不降。
- 一秒一格對照（不顯示字幕）：`~/city2127-evidence/resident-gen/action/r1/contact-1s.jpg`（工作樹副本 `.survey/action/`），可讀出走入 → 跪下 → 抹 → 回望 → 站起 → 抬頭。
- 仍不足：走入時在畫面中經過小孩背後，兩人重疊約半秒；抬頭幅度在 s045 鏡頭下不明顯，要靠之後鏡頭升起交代；動作仍是逐關節平滑插值，未做預備動作及過衝（resident-cinematic）。

## 接入（步驟 8，DEV）

- [src/main.ts](../../src/main.ts)：`residentDemo`（真投票流程 `?survey=…` 或 `?rotation`）時載入 `startGenDemo`。結果是 Q05-A（塔到場的換模，或塔已立時的到訪 `rotationVisit`）且鏡頭為 `q05:tower`，headline 鏡頭多停 `GEN_BEAT` 14.5 s；建築變化完成後：1.5 s 弧線移到 s045 → 動作 7.5 s → 動作第 6 s 起 4 s 升起並後退 a1 → a2 → e25h → 在熱浪柱停 1.5 s → 1.5 s 回到 headline 鏡頭 → hero。字幕「芝生は涼しい。熱は、空へ引っ越しただけ。」在動作第 5 s 至停留結束顯示；結果卡隨鏡頭淡出、淡入。任何新結果、snapshot、reset、Undo、重連都會呼叫 `genDemo.cancel()`。拍完後源停在終點姿勢，直到下一次。
- 不經投票流程重播：`?rotation&genDemo=6`（載入 6 s 後由 DEV 面板送出 Q05-A），`&nopanel` 隱藏面板；逐格重播（reel）：`?rotation&genBeat`（`window.__residentSeek`，供 `scripts/beatReel.mjs`）。
- 真投票流程（無 build）：`cd survey && SURVEY_PORT=8789 SURVEY_DB_PATH=<scratch> SURVEY_DEV_AUTO=1 SURVEY_QUESTIONS=src/survey/questions.rotation.v1.json node --experimental-strip-types src/server/server.ts`（`npm run dev:auto` 會先 build，故不用）；城市 `?survey=ws://127.0.0.1:8789/ws&residentDemo&hour=12`。以 HTTP 送 8 位訪客：第 2 位把 Q05 改 B，其餘各換一題令題目變舊，第 8 位抽到 Q05 答 A，塔回來，觸發源。

## 驗證（步驟 9，部分；未 build）

- `npm test`（root）：全部通過，包括 `gen.glb: PASS (24 nodes, 2712 tris, 15 materials, 114100 bytes)`、`gen-set.glb: PASS (10 nodes, 1176 tris, 13 materials, 54204 bytes)`、`genTimeline: PASS (worst joint step 3.75 deg, camera step 0.106 m)`。`npx tsc --noEmit` 無錯；`git diff --check` 乾淨。按 owner 指示未跑 `npm run build`；FPS 未量（只在 headless Chrome 錄影）。
- 真投票流程錄影（survey 由原始碼啟動，每段用新的 scratch DB；CDP screencast → ffmpeg，1280 × 720）：`~/city2127-evidence/resident-gen/beat/{day,night,undo,second}/rec.mp4`，各附 `log.json`（訪客、時間、`cityGenDemo` 每 0.5 s 狀態）及 `contact.jpg`。
  - day（hour 12）、night（hour 22）：第 8 位訪客 Q05 B → A，塔建成後 beat 播完（u 0 → 14.5），回 headline 再回 hero；console 無錯誤。
  - undo：beat 到 u = 5.05 s 時 `undo-proposal` 撤回第 8 位，beat 即時取消（phase idle），城市回到 snapshot。
  - second：beat 到 u = 5.03 s 時第 9 位訪客（換 Q08）到達，beat 即時取消，鏡頭轉去新結果。
- 總覽影片：`~/city2127-evidence/resident-gen/review/review.mp4`（166 s：日 beat、夜 beat、Undo、第二結果，再逐張目標圖對照即時畫面；下方燒入英文標籤），`review-contact.jpg` 為每 3 s 一格；工作樹副本 `.survey/review/`。

## 打磨 R2（步驟 6–8，2026-11-29，owner 授權自審）

- **抬頭鏡頭**：站起後他轉身面向塔軸（`TURN_TOWER` −130°，先反向 4° 再過衝 5° 後停定），6.6–7.55 s 抬頭望玻璃芯，口型轉 wistful。鏡頭在動作 6.1–7.0 s 由 s045 平順移到他右肩後低位 `lookup` (−201.34, 1.5, −127.18) → (−208.41, 6.5, −133.2)，fov 64，停 1.6 s（至動作 8.6 s），再沿 lookup → a1 → a2 → e25h 升起後退，全程無剪接（測試：每 10 ms 最大位移 0.08 m）。他左方及前方近鏡頭處各有一叢 bake 的灌木／樹冠，所以鏡頭只能放在他右後方（同側另有小孩，距離 2.4 m 時不擋）；畫面為他在左下、側臉向上，玻璃芯及螺旋在上，看不到金冠（要升起後才見）。
- **夜晚**：不再望空地。3.9–5.45 s 頭燈兩次掃過抹乾淨的間格，然後輕輕點頭，5.05–5.5 s 淺笑。頭燈：光錐不透明度 0.5、SpotLight 40（窄角），光錐軸線與塵膜平面相交處放一個暖色加法光斑（r 0.55 m），隨頭轉動。只在夜晚 beat 期間（及 `genTime` 夜晚預覽）把曝光乘以 1 − 0.28 × blend（`NIGHT_DIM`），主迴圈每格重設曝光，所以不會影響其他畫面。臉部亮度（抹百葉 2.6 s）：日 228.3／夜 216.4（−5 %）；夜晚檢查 4.0 s 頭轉向百葉，臉部 169.6。
- **演技**：跪下先輕微上提再下沉並過衝 1.2 cm 後停定；站起先下沉再過衝；回望小孩及轉身都先反向再過衝。走入改由畫面左方（方位 140°，沿鋪地）走進，不再經過小孩背後。工具箱隨右手伸下 0.25 s 移到地上（位置及旋轉插值），布在雙手相碰的 0.18 s 內由左手移到右手，不再瞬移。
- **移入鏡頭**：自審發現 headline 鏡頭在塔的另一邊，原本的二次曲線會直穿裙座百葉。改為控制點向塔不在的一側推 70 m、升 25 m，鏡頭繞過塔再落到草地上（回程同一曲線）。
- 重錄（真投票流程，每段新 scratch DB）：`~/city2127-evidence/resident-gen/beat-r2/{day,night,undo,second}/rec.mp4` 及 `log.json`；日夜 beat 播完（u 0 → 17.1 s）；undo 在 u = 5.03 s、第二結果在 u = 5.1 s 到達，兩者都即時取消；四段 console 均無錯誤。總覽 `~/city2127-evidence/resident-gen/review/review.mp4`（178 s：開頭抬頭及夜晚前後對比，再日、夜、Undo、第二結果，最後目標圖對照），四張關鍵靜幀在工作樹 `.survey/review/stills/`（wipe-day、lookup-day、plume-end、night）。
- 測試更新：日夜兩種動作皆檢查關節及道具交接連續（1/120 s 最大 3.75），跪姿預備及過衝、回望過衝、夜晚掃射及點頭、終點面向塔、抬頭停留、鏡頭無剪接及首段只升。

## Actual validation results

2026-11-29（合併 `origin/main` `2e4cef84` 後的工作樹）。

- **GLB**（`npm test`）：`gen.glb` 24 nodes、2,712 tris、15 materials、114,100 bytes；`gen-set.glb` 10 nodes、1,176 tris、13 materials、54,204 bytes。兩者合共 3,888 tris、168,304 bytes。
- **FPS**：開發 Mac（Apple M6）、有頭 Google Chrome 158（真合成器及 vsync）、1920 × 1080、DPR 1、Vite dev 伺服器（非 build）。每段用新的瀏覽器，`?rotation&nopanel&hour=…` 載入，等 `cityRotation` 出現後再等 6 s，送出 Q05-A，之後每 1 s 讀一次 canvas `data-fps`（每 120 格更新一次）共 26 s。基準為同一流程但無 `genDemo`（塔的 headline 近鏡）；源的一段加 `genDemo=600`（載入 beat，自動送出延至 600 s 後，不會觸發）。腳本及原始輸出：`~/city2127-evidence/resident-gen/fps/`（`genfps.sh`、`genfps3.out`）。
  - 夜晚（hour 22）：基準塔近鏡 38–42 fps（24.3M tris、約 2,300 draw calls）；源 beat 期間 40–60 fps（beat 鏡頭約 18.1M tris、約 1,150 draw calls），beat 後回 hero 35–38 fps。
  - 日間（hour 12）：基準塔近鏡 31–41 fps，回 hero 後 23–26 fps；源 beat 期間 24–50 fps（約 18.1M tris、約 1,200 draw calls），回 hero 後 23–25 fps。日間兩段在同一時段都降至 23–26 fps，屬機器負載漂移，不代表 beat 本身的成本。
  - 結論：beat 未低於塔的基準；beat 鏡頭看見的三角形及 draw calls 比塔的 headline 近鏡少，故畫格率持平或較高。只為開發機數字，未在展場機器量度。
- 未跑 `npm run build`（owner 指示）。

## 仍不足

1. 夜晚仍偏亮：beat 期間曝光調低 28 % 後，路面及百葉轉為冷藍、頭燈光錐及光斑看得見，但塔的冰藍自發光令畫面仍遠不及夜晚目標圖的深色；再調暗會令臉部亮度超出日夜 15 % 的規則。
2. 角色及小孩仍是低多邊形塊面，手是連指手套，表情只靠口型；與目標圖的細緻卡通渲染差距最大。
3. 抬頭鏡頭：源在畫面左下、側臉可讀，玻璃芯及螺旋在上，但看不到金冠（要升起後才見）。他左方及前方近處有 bake 灌木，鏡頭只能放在右後方，構圖比目標圖緊。
4. 動作已有預備及過衝，但仍是逐關節插值，未做 resident-cinematic 的剪接、景深及燈光；走入一段偏快，轉身面向塔時腳步沒有動。
5. 移入鏡頭會在半途掠過裙座外緣（約 0.3 s 見到白色鰭片邊），不再穿過，但仍不算乾淨。
6. 時間：Q05-A 結果加 beat 後，hero 約在 30 s 才回來（headline 多停 17.1 s），與伺服器 13 s 閱讀時段、A/B 排程、iPad 畫面不一致；只屬 DEV。
7. 未做：`npm run build`（owner 指示）。FPS、計劃表單位列已補；change sheet 重新生成後內容不變（只有日期），故未提交。

## Next step

Owner 已驗收（2026-11-29）。正式接入投票流程屬另一項任務；Q05-C 志乃由另一討論串負責。
