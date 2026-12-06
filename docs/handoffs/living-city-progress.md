# living-city — 活的城市（街區 → 道路 → 移動物）進度檢查點

- Owner: rex（builder：本 thread；reviewer：coordinator）
- Branch: `living-city`（由 `origin/pivot/2027-2127` 94630dcf 開出；不觸 main，不觸 `/Users/fatboy/city2127-camera`）
- 額度窗口（rex 2026-12-05 提供，JST）：第一窗口至 **12-06 03:30**；其後重設 **03:30、08:30、13:30**；整項工作約 **18:30** 結束。每次重設前須 commit、樹乾淨、更新本檔。
- 階段次序（不可調換）：Step 1 盤點 → Phase 0 街區 → Phase 1 道路 → Phase 2 移動物及建築近鏡。

## 現時狀態

- 階段：全部完成。Phase 0、Phase 1、Phase 2 及特寫批次（CU-1..3）均已由 reviewer 接受。
- 已完成：街區規則 [BLOCK_PATTERN](../BLOCK_PATTERN.md)；B5、B3、B1、B2、B7。B4 歸入 Phase 1。
- 最終報告已交付（2026-12-06）：靜態對比圖及動態合輯置於 `~/city2127-evidence/living-city/report/`（`living-city-movers.mp4`，128 秒）。
- rex 決定（2026-12-06）：（1）特寫鏡頭距離及機構動作幅度暫不改動；（2）批准併入，pivot/2027-2127 已快進至 a02c21e5。main 未有改動。

## 效能基線（修改前，94630dcf，`scripts/perfBaseline.mjs`，1920×1080，Apple M6 headless Chrome）

| 狀態 | draw calls | 三角形 | FPS | p50 ms | p95 ms |
|---|---|---|---|---|---|
| 2027 hero | 1402 | 17.6 M | 53.4 | 16.7 | 33.3 |
| 2127 hero | 4165 | 28.7 M | 39.5 | 33.3 | 33.4 |
| ride t=7 | 2056 | 24.2 M | 60.1 | 16.7 | 16.8 |

原始數據：`~/city2127-evidence/living-city/r0/perf-before.json`。4K（3840×2160）基線待補。

Phase 0 修正後（0ae8d6c5 之後的工作樹，同一工具及解像度）：2127 hero 4164 draw calls、28.6 M 三角形、37.0 FPS、p50 33.3 ms、p95 33.4 ms；2027 hero 60.1 FPS；ride t=7 60.1 FPS。Frame time 的 p50、p95 與修改前相同（`perf-phase0.json`）。

Phase 1 修正後（f879dc85，同一工具及解像度）：2127 hero 4230 draw calls、29.0 M 三角形、39.5 FPS、p50 33.3 ms、p95 33.4 ms；2027 hero 60.1 FPS；ride t=7 60.1 FPS。Frame time 與修改前相同（`perf-phase1.json`）。

## Step 1 — 移動系統盤點（以程式碼及 runtime 探針為準）

探針：`?rotation&nopanel&hour=12`，載入 20 s 後取每個 InstancedMesh 可見數及 3 s 內移動數（工具在 scratchpad `fleetProbe.mjs`，結果 `~/city2127-evidence/living-city/r0/fleets-rotation.txt`）。

| 系統 | 位置 | 現況 | 互動 |
|---|---|---|---|
| 海濱步行者 `promenade-walkers`（120 + 16 轉乘） | `mobility.ts` walkerPose/passingLanes | 202 可見，199 移動；分組、讓路超越、停坐長椅、面海；速度依 party | 互相讓路；長椅對話；轉乘碼頭 |
| 門前步行者／送貨機械人／收件人 `doorway-walkers`、`delivery-robots` | `publishDoorways` | 13／2 可見，只在 z 126–217 數座 landmark 門前 | 機械人等收件人；落客乘客走向門口 |
| 過路行人＋燈號 `crossing-lights` | `CROSSINGS`（5 處，U 街及 ④ 大道） | 探針當刻 0 可見（按週期出現） | 車輛停讓、行人等待 |
| 街車／街 pod／大道 pod `street-cars`、`street-pods`、`boulevard-pods` | `stepTraffic` 跟車模型 | 25+25+10 可見；**只在 U 街及 ④ 大道兩條路**（x −255..248, z −365..296） | 跟車距離、剎車燈、讓過路人、落客灣 |
| 單軌列車 `guideway-pods` | `trainPose` 定速 12 m/s | 12 車廂可見 | 無（不停站） |
| 水上的士、渡輪、灣內巡航 `water-taxis` | `boatPoses` | 33 可見，全部移動；搖擺、尾浪 | 碼頭 dock（interchange） |
| 灣際穿梭 `bay-shuttles` | `shuttlePoses` | 12，遠景 | 無 |
| 空中的士／空中 pod `air-taxis`、`air-pods` | 環線＋兩個停泊 | 9＋9；停泊有 berth light | 停泊點 |
| 區域航線 `regional-air` | `skyPose` | 24，極遠景 | 無 |
| 建築內住民 `building-occupants` | `occupants.ts`（Fuji TV、屋頂） | 909 可見，123 移動 | 對話組、扶梯 |
| 廣場人群 `plaza-crowds` | 未查明來源 | 48 可見，36 移動 | 待查 |
| Q01 步行者 `q01-walkers` | `rotationMotion`/q01Station | 22 移動 | 車站 |
| 自動化灣無人機、hub 無人機 | automationBays / siteBuilders | 8／3 移動 | 無 |
| 16 個 `ROTATION_MOVERS` | `rotationMotion.ts` | 建築本身部件（升降機、旋轉、漂浮等） | 建築自身 |
| **靜止人物** | `q07-forecourt-residents` 25、`q08b-forecourt-residents` 36、`q08-streets-residents` 16、`q04c-residents` 30、`surround-people` 23、`hub-service-people` 15、`sky-ring-residents` 820、`resting-people` 57 | **位置 3 s 內全不動**（resting 有頭手動作；其餘待查有無 gait/social） | 無 —「等待即死」缺陷候選 |
| 遺留 Meter 程式 | `serviceDrones`、`plazaPose`、`pavilionFlight` 只由 `districtMeters.ts` 呼叫 | 凍結 tier 0 背景 | — |

要點：車流只覆蓋兩條路；九題輪換地段（x 至 665、z −480..450）全無車輛或步行者路線抵達，近鏡內人物多為靜止擺位。此為 Phase 2 及近鏡工作的規模來源。

## Phase 0 — 街區審查（初稿，待 reviewer）

街區系統（程式）：`URBAN_FILL`（layout.ts）以 ④ 大道為軸、district 內 44×40 m、街寬 8 m；district 外 backdrop 64×56 m、街寬 12 m；`planUrbanFill` 只在「整格皆為開放草地」時建街區（court/slab/tower/park/sports/farm，hero 400 m 內只出 park/sports/farm）；`groundMask.ts` 的 shader 把其餘地面一律鋪成方格街道與石板。

證據：`~/city2127-evidence/living-city/r0/`（hero、top-venue、top-district、四象限俯視、四斜角；`phase0-audit-sheet.jpg`）。

候選缺陷：

- B1 空白鋪面格：大量格子只有 shader 鋪面、無建築無綠化（NE 斜角前景、SW 斜角右半、Fuji TV 南面）。成因：`planUrbanFill` 拒絕格（近 lot、保留地、landmark）仍被 shader 畫成完整街格。
- B2 孤立樹島：圓形樹叢台座落在鋪面格中央，不跟格線、街邊或建築（`backdrop-grove`、`tree-planters`）。
- B3 兩套格網：district 44×40/8 m 與 backdrop 64×56/12 m 在 district 邊界相接處街道不對位。
- B4 舊斜路：灰色瀝青舊路（backdrop run／U 街延續）以不同角度斜穿方格並斷頭（NE 斜角左中）。
- B5 hero 中央大型空平台：Fuji TV 與海濱之間的 plaza deck 為大片無分格空地（obl-nw 中央）。
- B6 格線被單軌高架及 landmark 斜切成三角碎格，碎格無處理。
- B7 鋪面語言不一：模型化街道（street kit：陶瓷車道、行人路、燈）與 shader 畫街（同色、無高差、無街具）並存，後者讀作「地上的線」而非街道。

街區規則草稿（待目標圖確認後寫入 docs/ART.md）：一套格網（district 與 backdrop 同節距或整數倍）；每格必有用途（建築、公園、廣場、運動場、農園、交通）且邊界對齊格線；碎格（< 半格）併入鄰格或轉為口袋公園；樹木只在街邊行道樹帶或公園格內；hero 範圍保持低矮開放。

## Reviewer round 2（2026-12-06）

- 接受：B5、B3、B2、B7；B4 歸入 Phase 1。退回：B1（全部轉草地違反 ART.md「城市真實先於綠化」）、B6、hero 四格對比、規則文件及目標圖路徑。pivot 之後只在窗口 checkpoint 快進並通知 coordinator。
- B1 重做完成（window 2）：`src/blockUses.ts` 按位置給空格用途，規則見 [BLOCK_PATTERN §2](../BLOCK_PATTERN.md)。District 88 格空格：pod 停泊 31、球場 23、街市 17、送貨場 10、公園 7，全部放得下物件（公園以草地表示）。已佔用的格（水面、前地、行人路、巨構）不計作空格。Backdrop 保留格 13 格：倉場 5、pod 停泊 4、球場 4。
- 載入：原本每件物件以射線檢查，令場景完成延至 193 s；改為一次性 1 m 地面網格（`groundRaster`）後約 30 s。
- District 陸地草地比例 16.7 %（低於 20–25 % 範圍；空格轉為城市用途，按 reviewer 要求不再補草地）。
- 證據：`b1/b1-use-map.png`（分區圖）、`r2/hero-4panel.jpg`（hero 四格前後）、`r2/b6-guideway.png` 及 `r2/low2.png`（B6 低角度：單軌旁及 landmark 旁的切格）、`r2/r2-views.jpg`。
- 未處理：obl-ne 及 hero 左半遠處仍有空鋪面格，屬 `reserveBackdrop` 保留的 backdrop 格（仍直接略過），待 reviewer 決定是否納入。

## Reviewer round 3（2026-12-06）

- 決定一：B1 接受。District 陸地草地 16.7 % 可接受，不再補草地。
- 決定二：hero 左半顯示為空鋪面的 `reserveBackdrop` 保留格，須同樣給城市用途（倉場、pod 停泊、球場，不用草地）；obl-ne 遠處的可保持不變。併入 Phase 1。
- 處理：`odaibaScene.ts` 交給 `backdropFabric` 的保留範圍只剩 Q06 岸線及 Q01 碼頭，三個搬遷 lot（q02-fusion-south、south-cycle、q09-event）旁的格改由 `fillReserved` 分支給低用途。`urbanFill.ts` 的 `lowUse` 改為按四分之一格鋪設（每格四塊：pod 停泊加太陽能棚、倉棚或貨櫃、球場），被 lot 或巨構切去的部分只少放該塊，不再整格落空。Backdrop 用途格 13 → 38 格。
- 限制（須 reviewer 決定）：hero 左半最大的一片空鋪面，是 **q02-fusion-south lot 本身**（中心 (310, −390)，170 m 方格；hero 畫面約 x 0–360、y 590–690），在 Q02 未選 C 時整片空置。lot 方格內不放背景用途，以免與融合電廠重疊；若要處理，需按 lot 狀態顯示或隱藏的填充（屬輪換接線，未做）。
- 證據：`r3/hero-left-b.jpg`（上：round 2；下：本輪，同一 hero 鏡頭左半）。
- Reviewer 回覆（round 3 接受）：q02-fusion-south lot 方格須加按 lot 狀態顯示或隱藏的填充（低城市用途，例如倉場或 pod 停泊，不用草地）。**待辦**，排在 Phase 1 道路缺陷清單之後。

## Phase 1 — 道路缺陷清單（初稿，待 reviewer）

來源：`scripts/roadAudit.ts` 重跑（dede27bd，677 項：join-overlap 221、float 180、zfight 84、sunk 62、marking-stop 57、join-gap 33、join-step 27、footprint 10、coplanar 3）、`scripts/roadSweep.ts` 50 個 150 m 分區（`artifacts/road-audit/contact-sheet.jpg`）及 10 個定點鏡頭（`~/city2127-evidence/living-city/p1/p1-sheet.jpg`、`p1-sheet2.jpg`）。

| ID | 缺陷 | 位置／來源 | 證據 |
|---|---|---|---|
| R1 | ④ 東段延伸路（`BACKDROP_RUNS[0]`）是一塊灰色平板：無車道線、路緣、街燈、行道樹，接在有完整 street kit 的 ④ 大道之後，讀作未完成 | (265, −27) → Q08 環外緣 | `r-east-run-street`、`r-east-run-ring`、sweep C7 |
| R2 | ④ 東段在 Q08 環路外緣止住，沒有路口；環路是一圈封閉車道，任何道路都駛不進 | south-cycle 環 | `r-east-run-ring`、`r-ring-top` |
| R3 | ④ 西南段的迴車圈是灰色無標線的斷頭圓，農園步道支線亦是灰板；Q08 資源圈前地的「最後 10 m」沒有交代 | (−285, 322) → 迴車圈 | `r-sw-run-end` |
| R4 | (B4) ② guideway avenue 東北段與格網差約 4°，在 plate 邊斷頭，並斜切 q02-fusion-south lot 一角 | `roadRepair.ts` `BACKDROP_STREETS[0]` | `r0/obl-ne`、`r-b4-end2` |
| R5 | 西南舊測量道路束：ROAD_MAJOR／ROAD_SECONDARY 與 SIDEWALK_NETWORK 重疊 84 處、同高 z-fight 20 處，集中於 ④ 西南段起點 | (−270..−245, 355..385) | audit；靜態圖未見閃爍，須以短片確認 |
| R6 | 海濱步道 WATERFRONT_PROMENADE 低於地面 0.19 m（38 段）及自身重疊 z-fight 29 處 | x −600..40 海濱 | audit；待低角度短片確認 |

不列為缺陷：boulevard-ceramic（+0.58 m）及 boulevard-terraces（+1.04 m）的「float」180 項，是 ④ 大道抬高路面及梯台的設計高差，`r-boulevard-edge` 顯示有路緣及種植，讀作有意的抬高。`boulevard-bridge-lines` 的 marking-stop 28 項在 `r-bridge-lines` 未見斷線。
Reviewer：清單接受，次序照提議；R5、R6 先以短片確認，只修真正閃爍或看得見的；每項修正要 hero 及低角度前後對比。

| ID | 狀態 | 修正 | 證據 |
|---|---|---|---|
| R1 | 完成 | `siteSurrounds.ts` `backdropRunStreets`：三條 `BACKDROP_RUNS` 鋪上 Q08 街道套件的深色車道（與環路同材質）、白色邊線及車道虛線、18 m 的 ④ 東段加雙中線，路緣在行人路台階，兩側每 30 m 一盞街燈，其間樹坑種行道樹；西南迴車圈加路緣圈及中央樹島（R3 部分） | `p1/r12-before-after.jpg`（三組同鏡頭）、`p1/hero-r12-east.jpg`、`p1/hero-r12-sw.jpg` |
| R2 | 完成 | `ringRoad` 外路緣在四條 lot 軸（支路及 ④ 東段所在）各開 25 m 缺口，車道直接駛入環路；斑馬線及過路行人保留 | `p1/r12-before-after.jpg` 第一組 |
| R3 | 完成 | 迴車圈鋪深色車道（高於 run 原有灰圓，避免被蓋）、路緣圈、中央樹島；農園步道支線（半寬 ≤ 6 m）改鋪淺色步道、無標線，因其接的是行人步道而非車路。`roadRepair.ts` `onBackdropRun` 讓 backdrop 低用途不放在 run 及迴車圈上 | `p1/r3-circle-before-after.jpg`、`p1/r3r5-before-after.jpg` |
| R5 | 完成（範圍修正） | 低角度靜態圖未見 z-fight 閃爍；看得見的是農園步道起點一塊下沉 0.29 m 的舊 ROAD_MAJOR／ROAD_SECONDARY 碎片（灰色長方塊）。`repairRoads` 在農園步道帶起點 45 m 內不保留這些舊車路碎片，由 ④ 西南段及迴車圈取代 | `p1/r3r5-before-after.jpg`（中排低角度） |
| R6 | 完成（範圍修正） | 低角度未見 z-fight 閃爍；看得見的是 plaza deck 南面海濱轉角，2027 海岸的舊海堤及步道（COAST_REVETMENT、WATERFRONT_PROMENADE）以淺色板塊伸出水面，hero 亦見。`roadRepair.ts` `trimBendSlabs`：轉角 45 m 內、下方無地形的這兩種三角形移除，由兩邊 2127 海濱套件收邊 | `p1/r6-before-after.jpg`（低角度、俯視、hero 局部） |
| R4 | 不改（理由待 reviewer 確認） | 該段地面現時只是 ② 單軌高架下的淺色行人帶（SIDEWALK_NETWORK），不再是車路；角度跟隨不可移動的 Yurikamome 高架，終點在 plate 邊海堤，`r4-low` 讀作高架下步道。Hero 內大部分被環形塔遮住。若 reviewer 認為仍須處理，可在格網街口處加步道交接 | `p1/r4-before.jpg` |

**Q02 南 lot 空置填充（round 3 待辦，已完成）**：`urbanFill.ts` 在 `backdropFabric` 內另開一組 `q02c-vacant-fill`：q02-fusion-south lot 方格內的非公園格，鋪 pod 停泊（太陽能棚）或倉場（倉棚、貨櫃），不用草地；`lotRuntime.ts` 新增 `fusionVacancy` 淡變，Q02 選 C 時隨融合電廠淡入而淡出，其餘選項或未有輪換時顯示。證據：`p1/vacant-sheet.jpg` 下排（round 2 vs 本輪 hero 左半）、`p1/vacant-vs-fusion.jpg`（左：未選 C；右：`jump=Q02:C`，填充消失、電廠出現）。

Hero 鏡頭內 ④ 東段大部分被環形塔遮住，只見一窄條由灰轉深；主要改善在低角度及飛行鏡頭。

工具：sweep 的街景鏡頭在 A5、B4、C4、E3 被樹擋住，修正時改用定點鏡頭。

## Reviewer round 4（2026-12-06）

- Phase 1 接受，包括 R4 不改及 Q02 南 lot 填充。
- 更正：**不快進 `pivot/2027-2127`**。rex 指示 pivot 只在 owner 批准後合併，`living-city` 保持獨立分支直至 rex 同意。
- 不等窗口：即時開始 Phase 2；每次額度重設（03:30、08:30、13:30 JST）前 checkpoint。

## 缺陷記錄

證據根目錄：`~/city2127-evidence/living-city/`。同鏡頭前後對比圖：`b5/b5-before-after.jpg`、`b5/b5-hero-crop.jpg`、`b1/b1-before-after.jpg`、`b7/b7-before-after.jpg`。

| ID | 狀態 | 修正 | 證據 |
|---|---|---|---|
| B5 hero 中央空平台 | 完成 | `plazaDeck.ts` `eastDeckRooms`：兩條水道、兩列樹槽、16 m 遮蔭棚（中線讓出環橋步道）及兩排面向中線的座位、兩條由 U 街行人路上平台的街梯 | `b5/`（hero、low、street） |
| B1 空白鋪面格（district） | 完成 | `odaibaScene.ts` `paintDistrictGround`：fill 不能建造、又不屬 lot、plaza、concept lot、pod tower 前地、Q01 碼頭及水面的格，約 80 % 成為中央草地的廣場，其餘成為公園。District 陸地草地比例 19.8 % → 23.8 %（owner 範圍 20–25 %） | `b1/r3-*`、`b1-before-after.jpg` |
| B1 空白鋪面格（backdrop） | 完成 | `groundMask.ts` shader：非公園的 backdrop 格一律畫成中央草地廣場（鋪面邊 8、13 或 18 m，按格 hash）；已建格由 `backdropFabric` 的鋪面台座蓋住，所以只有空格顯示。陸上 lot 旁（size/2 + 8 m）及 `BACKDROP_PAVED` 範圍保持鋪面。曾試以格狀態紋理交 shader，畫面無變化，已撤回 | `b1/b1b2-before-after.jpg` |
| B2 孤立樹島 | 完成 | backdrop：`plantBackdropGrove` 只在公園格（`backdropParkAt`，與 shader 同一判斷）種樹叢，農園搬遷的樹叢保留。District：有梯台樹叢的格整格轉為公園，不再以圓形草地切斷街道；lot 旁保留原圓形草地。District 陸地草地比例 23.1 % | `b2/b2-before-after.jpg`、`b2/b2-district-before-after.jpg` |
| B7 畫街讀作地上的線 | 完成 | `groundMask.ts` shader：格網畫街無車行駛，改為行人徑，即淺色石板、橫向石縫、低對比邊帶，不畫中線、斑馬線及藍色縫線。有車的模型化街道不變 | `b7/before-low*`、`after-low*` |
| B3 兩套格網 | 完成 | backdrop 節距維持 64 × 56（Q08 街格跟隨此節距）。`groundMask.ts` shader：與 district 相距 12 m 內、`backdropFabric` 從不建造的 backdrop 格，連成沿 boundary avenue 的一條綠帶，錯位街口落在綠帶內，其街道以有路緣的步道穿過綠帶接上大道 | `b3/b3-before-after.jpg`（before 早於 B1、B7） |
| B6 三角碎格 | 待 reviewer 複查 | B1 已把不屬 lot 的未建格（包括被單軌及 landmark 切開的碎格）轉為草地或廣場；未另作處理 | `b2/r2-top-district` |
| B4 舊斜路 | 歸入 Phase 1 | 經 raycast 確認為 `BACKDROP_STREETS` 的 ② guideway avenue 東北段（`roadRepair.ts`，(260.7, −254.2) → (508.1, −404.9)），隨單軌高架走，與格網差約 4°，並在 plate 邊斷頭。單軌不可移動，屬道路終端及路口處理，Phase 1 處理 | `r0/obl-ne` |

## Phase 2 缺陷清單（2026-12-06 05:55 JST，待 reviewer 接受）

勘察：六個鏡位各錄 8 s 短片（不設 `reviewTime`，城市時鐘行走），首末兩幀相減，紅色標出 8 s 內有變化的像素。證據：`p2/p2-survey.jpg`、`p2/{q07,q08,west-homes,hub,east-run,skyring}.mp4` 及各自 `-first/-last.png`。

| 編號 | 缺陷 | 證據 | 擬修法 | 次序 |
|---|---|---|---|---|
| P2-1 | 地段近鏡人群全部凍結：`q07-forecourt-residents`（25 人）、`q08b-forecourt-residents`（36）、`q08-streets-residents`（16）、`q04c-residents`（30）、各地段 `surround-people`、`hub-service-people`、`sky-ring-residents`（820）在 8 s 內零像素變化 | q07、skyring 兩格人群無紅點 | `mobility.ts` 加共用 idle-life：約三成人以步態來回走 ≤ 2 m 短段，其餘以 `social` 轉頭及手勢；以城市時鐘驅動，套用於 `siteSurrounds.finish()` 及上列各組。不移動任何人的基點 | 1 |
| P2-5 | Phase 1 新鋪的 `BACKDROP_RUNS`（④ 東段、④ 西南段連迴車圈）無任何車輛 | east-run 整條雙線路 8 s 零變化 | 以現有 `streetCarPose` 及車輛模型加入兩條 run 的車流（農場步道 link 屬步行，不加車）；迴車圈以掉頭弧線接續 | 2 |
| P2-7 | Q08 南面單車環的單車徑沒有單車 | q08 格只有水面漣漪變化 | 以 `pedestrians` 的騎乘姿勢（seated gait）加一組沿環行走的單車人，重用場內單車架模型 | 3 |
| P2-4 | 單軌列車定速 12 m/s（`TRAIN_SPEED`），從不停站 | `mobility.ts` `trainPose` | 在站位前後加減速及約 20 s 停站；停站時間內保持兩軌列車不重疊（沿用現有 span 間距） | 4 |
| P2-2/P2-3 | 車流原只在 U 街及 ④ 大道；九題地段無路線抵達 | west-homes 格只有一輛車 | 由 P2-5（④ 兩段延伸至 Q02、Q08、Q09 一帶）及 P2-1（地段內步行）部分覆蓋；餘下地段入口步行者於近鏡工作時逐個補 | 5 |

reviewer 接受（2026-12-06 05:54 JST），附加要求：P2-1 須見到可讀的互動（二人至小組對話、使用 pod、kiosk、長椅），不可只是隨機抖動；居民享用或操作 2127 科技，從不維修；每地段以 hero 短片及近鏡短片審查。

### Phase 2 進度

| 編號 | 狀態 | 做法 | 證據（`p2/`） |
|---|---|---|---|
| P2-1 | 已實作，待審 | `mobility.ts` `crowdLife`：同層 3.2 m 內、面向不一者組成 2–4 人對話圈，面向圈心站 0.75–0.95 m，輪流發言（發言者手勢，其餘轉頭望向發言者）；同向者視作排隊或圍欄觀看，原地轉頭；其餘人先在原位使用面前之物（舉手數秒），再轉身向後走最多 1.6 m、環顧後返回。向後路線以膝及胸高射線檢查（包括由外向內，pod 殼內的人不會走出），不足 0.6 m 則原地不走。並排同向的步行者共用時間，一同出發。套用於 `siteSurrounds.finish()` 及 `lotSurroundings.placePeople()`，即 Q07、Q08、Q01、NE PARK、west homes、Q09 等地段全部擺位人物；`tests/mobility.test.ts` 檢查對話面向、排隊不動及不撞牆 | `p21-before-after.jpg`、`p21-{q07,q01,nepark,west}-close.mp4` 及 `-sheet.jpg` |
| P2-5 | 已實作，待審 | `siteSurrounds.ts` `backdropRunTraffic`：④ 東段兩線（出入各一，於 Q08 環前 12 m 淡出淡入）；④ 西南段一條環線，靠左出，順時針繞迴車圈（島在右）後返回；車距約 30 m 不規則，7–9 m/s；車型為 `mobility.ts` 新 `familyPodFleet`（Blender `car_pod`） | `p25-east-before-after.jpg`、`p25-sw-circle.mp4`、`-sheet.jpg` |
| P2-7 | 已實作，待審 | `ringCyclists`：七名騎單車者沿 Q08 環單車徑，與 shuttle 同向，3.8–5.4 m/s；單車為兩輪、車架、車把，騎者半坐、腳隨輪轉 | `p27-q08-cyclists.mp4`、`p27-zoom.png` |
| P2-4 | 已實作，待審 | `trainPose` 加 `stop`：每圈以 1 m/s² 減速入站、停 20 s、同率加速回 12 m/s；同軌各列車共用同一距離－時間曲線、按時間錯開，仍不追近。站位由 `trainStops` 取軌道最接近環境 STATIONS 區 (−278, 100) 之點，列車居中停於站內。`tests/mobility.test.ts` 檢查停站 20 s、不超速、不追近；舊 Meter 測試 `districtMeters.test.ts` 改為只數 t = 20 s 時可見的車廂（停站令部分車廂於軌道端外） | `p24-station-sheet.jpg`（城市時鐘 140–184 s，站台視角：駛近、停站、開出） |
| P2-1 續 | 已實作，待審 | Q08 環巴士：`stoppingShuttles` 四輛，每圈於「資源循環広場前」站減速停 10 s；`stopRiders` 四名候車者於停站時逐一走到車門上車，車開後新乘客沿行人路逐一到站候車、望向來車方向。sky-ring 820 人套用 `crowdLife`（不走動，因平台有開放邊緣；相鄰者對話，其餘環顧） | `p21-q08-boarding.mp4`、`-sheet.jpg`；`p21-skyring-before-after.jpg` |

舊 Meter 系統之 hub-service 人群屬 legacy（`districtMeters`），不在 rotation 場景出現，未處理。

不在本清單：hub 鏡位落入建築內部，需改鏡位重錄；建築近鏡缺陷於移動物完成後另列。

## Phase 2 建築近鏡缺陷清單（2026-12-06 07:20 JST，待 reviewer 接受）

勘察：27 個 headline 近鏡（`?rotation&jump=Qxx:y&shot=…`，不設 `reviewTime`）各錄 8 s，逐幀相減取聯集，紅色標出 8 s 內任何時刻有變化的像素。證據：`p2c/union-{1,2,3}.jpg`、`p2c/Qxxy.mp4`。

| 編號 | 缺陷 | 證據 | 擬修法 |
|---|---|---|---|
| CU-1 | 主建築本身零動作：Q07-B（floors）、Q09-B（reconfig hall）、Q03-C（garden eave） | `union-3` Q07B、Q09B；`union-1` Q03C | 不改已接受模型。加入可讀的居民活動：Q07-B 外露平台及圓形 pod 露台上有人使用（對話、坐、望景）；Q09-B 玻璃穹頂內可見活動（市集或工作坊人群、移動攤位）；Q03-C 簷下花園有居民打理自家盆栽或休息（按規則 7，是享用，非維修建築） |
| CU-2 | 既有機構動作在近鏡距離下幾乎看不到：Q04-B 樹幹內三個 cabin、Q08-C 霧、Q04-A 膠囊、Q08-A 火花 | `union-2` Q04A/B、`union-3` Q08A/C | 皆為 owner 已接受的動作。擬不改幅度，只在其周邊加可見的使用者（Q04-B 樹屋露台居民、Q08-C 坡道步行者）；若 reviewer 要放大動作，需 owner 再審，記為待決 |
| CU-3 | Q03-A 抽屜車廂 8 s 內只有一處變化 | `union-1` Q03A | 先錄完整週期確認是否只是週期長；若週期內有長時間全靜，再提交調整 |

其餘 19 個近鏡在 8 s 內有可見主建築動作或周邊人車動作。

reviewer 接受（2026-12-06 07:20 JST）：CU-1 加居民活動、不改模型；CU-2 只加可見使用者，動作幅度問題列入最終報告待 rex 決定；CU-3 先確認。

| 編號 | 狀態 | 做法 | 證據（`p2c/`） |
|---|---|---|---|
| CU-1、CU-2 | 已實作，待審 | 新 `src/terraceLife.ts`：五個模型（Q07-B 屋頂花園、Q09-B 穹頂內地面、Q03-C 簷下露台（不含 28 m 屋頂）、Q04-B 樹屋平台、Q08-C 螺旋坡台）各放 11–25 名居民，位置於模型自身座標系，以向下射線一次找出（平坦、上方無遮或只有玻璃、四周一人寬同高），錨點相距 ≥ 5 m，每錨 1–3 人；以 `crowdLife` 對話、使用面前之物或環顧，不走動（露台邊緣開放）。模型本身未改 | `cu-before-after.jpg`、`Q07B/Q09B/Q03C/Q04B/Q08C-after.mp4`、`zoom2.jpg` |
| CU-3 | 確認無需修改 | `rotationMotion.ts` Q03-A：48 s 循環，兩抽屜相隔半圈，升降 6–14 s、駛出駛回 17–32 s、回升 34–42 s；任何 8 s 窗口內至少一個抽屜或車在動，原 8 s 片只見一處變化屬取樣時段 | 程式時間表 |

限制（如實記錄）：headline 近鏡距建築 60–110 m，人物只有 2–3 像素，Q07-B、Q04-B、Q08-C 的居民在近鏡中只讀作細點；Q09-B 穹頂內及 Q03-C 放大鏡頭可讀。要在近鏡中讀到「誰在做甚麼」，只能放大既有機構動作或改近鏡鏡位，兩者均屬 owner 已接受的內容，列為待 rex 決定。

## 假設記錄

- 以 `?rotation&nopanel&hour=12` 作審查場景（road audit 同一場景）；venue 的 2127 hero（`&venue&jump=…`）在效能量度中覆蓋。
- 額度窗口時間採用 rex 所給時間。
- B1：廣場格以中央草地表示用途，未加道具；道具組合留待各格功能確定後按第 2 節分配，避免三格同一套道具。
- `tests/megastructures.test.ts` 要求環橋步道穿過 plaza deck 中線時下方地板連續、頭頂淨空 2.2 m；廣場東側房間須讓出這條線。

## 移動物第二輪（2026-12-06，rex 否決 P2-5 及 P2-1 後）

rex 意見：P2-5 新加的 pod 不守車道且太規律（同速、同距）；P2-1 的人只站着談話，不會移動。rex 批准計劃（同日）：在主 checkout 的 `living-city` 工作，完成後快進 `origin/pivot/2027-2127`；以 DEV 審查鏡頭判斷步行，正式近鏡距離不改；先車後人。

改動前量度（`?rotation&nopanel&hour=12`，20 s，`~/city2127-evidence/living-city/movers2/before-probe.txt`）：19 組人物無一人移動超過 3 m；backdrop pod 行駛於 ±4.5 m 虛線上（真正車道中心為 ±2.25、±6.75 m）；每條車道同速、車距固定；Q08 七名騎單車者同線不同速，互相穿過。

| 項目 | 實作 | 檢查 |
|---|---|---|
| 車流模型 | 新 `src/laneTraffic.ts`：每車自身巡航速度、車頭時距及緩慢起伏，IDM 跟車，彎道限速，雙線靠左行駛、遇慢車時切入內線超車後返回，路邊停車點（停 9–14 s）；首幀或跳時以 90 s 預演重現，審查截圖可重複 | `tests/laneTraffic.test.ts`：同線不重疊、速度及車距有差異、有超車、可重複、backdrop pod 只在車道中心、迴車圈 ≤ 5.2 m/s、停車點準確 |
| backdrop runs | `siteSurrounds.ts` `backdropRunLoops`／`runFlow`：東段兩向各兩線，西南段兩線匯入迴車圈單線，順時針，出圈後分回兩線；東段兩向各一停車點，三成半路過的路邊線 pod 停車，乘客下車沿行人路離開或步行上車 | 同上 |
| 樹叢 | `odaibaScene.ts`：backdrop 樹叢 plinth 不得落在 backdrop run 20 m 內（原有一座蓋住西南段左線） | 目視 |
| U 街、④ 大道 | `mobility.ts` `laneTravel`：每車在自身 slot 前後漂移（35–75 s 週期、±2.2 m/s、不超出與鄰車間距一半），車距時疏時密，次序及 ≥ 9 m 間距不變 | `tests/mobility.test.ts` 原有檢查全部通過 |
| Q08 單車 | 每人速度起伏；追上慢者時向內側偏出 1 m 超越 | 目視 |
| 人物 | 新 `src/walkLife.ts`：約半數人由自己位置步行 4–34 m 到另一人位置（路線於載入時以射線驗證：膝及胸高無障礙、線上無人、不經禁區、開放平台下方須有地板），停 3–9 s 與主人對話（主人轉頭回應）或環顧，再往下一站，最後原路返回；並排者結伴同行；無路線者改向 3–6 m 外的觀景點。套用於 `siteSurrounds.finish`、`lotSurroundings.placePeople`、`terraceLife` | `tests/walkLife.test.ts` |
| 露台 | Q04-B、Q08-C 居民原以模型座標放置，實際應以 lot root 座標，結果偏離模型約 600 m；`terraceLife(model, id, frame)` 修正 | 射線探針：19 人中 18 人腳下有地板 |
| sky ring | 約三成花園步道居民在相鄰兩個登乘廳之間往返散步（約 180 m 連續平台），去程靠內 0.3 m、回程靠外 | 探針：67 人 20 s 內移動 |
| Q08 斑馬線 | 每條軸線街一至三人：路邊等候左右望、過馬路、沿對面行人路前行、停留、返回再過馬路 | 目視 |

改動後量度（同一場景）：Q07 前庭 76 %、Q08-B 前庭 64 %、west lots 70 % 的人 20 s 內移動超過 3 m（原為 0）。露台：Q09-B 11/11、Q03-C 15/15、Q04-B 15/19、Q08-C 15/17、pod tower 天台 9/20 有路線（天台種植床阻擋其餘）。

限制：Q08 環巴士仍按固定時刻表（等距四輛），未改；hub-service-people、resting-people、plaza-crowds、Q08-A 觀眾維持原狀（座位或排隊性質）。近鏡距離及建築機構幅度未改。

證據：`~/city2127-evidence/living-city/movers2/`（`before/`、`after/` 九個審查鏡頭短片及四格對比圖、`clips.sh`、探針腳本）。
