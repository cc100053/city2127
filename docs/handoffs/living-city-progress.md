# living-city — 活的城市（街區 → 道路 → 移動物）進度檢查點

- Owner: rex（builder：本 thread；reviewer：coordinator）
- Branch: `living-city`（由 `origin/pivot/2027-2127` 94630dcf 開出；不觸 main，不觸 `/Users/fatboy/city2127-camera`）
- 額度窗口（rex 2026-12-05 提供，JST）：第一窗口至 **12-06 03:30**；其後重設 **03:30、08:30、13:30**；整項工作約 **18:30** 結束。每次重設前須 commit、樹乾淨、更新本檔。
- 階段次序（不可調換）：Step 1 盤點 → Phase 0 街區 → Phase 1 道路 → Phase 2 移動物及建築近鏡。

## 現時狀態

- 階段：Phase 0 街區修正中（reviewer round 1 缺陷清單 B1–B7，次序 B5 → B3 → B1 → B2、B6、B4、B7）。
- 已完成：街區規則 [BLOCK_PATTERN](../BLOCK_PATTERN.md)；B5、B3、B1、B2、B7。B6 待複查，B4 歸入 Phase 1。
- 下一步：reviewer round 2；無新缺陷則進入 Phase 1 道路（先正確重跑 road audit）。

## 效能基線（修改前，94630dcf，`scripts/perfBaseline.mjs`，1920×1080，Apple M6 headless Chrome）

| 狀態 | draw calls | 三角形 | FPS | p50 ms | p95 ms |
|---|---|---|---|---|---|
| 2027 hero | 1402 | 17.6 M | 53.4 | 16.7 | 33.3 |
| 2127 hero | 4165 | 28.7 M | 39.5 | 33.3 | 33.4 |
| ride t=7 | 2056 | 24.2 M | 60.1 | 16.7 | 16.8 |

原始數據：`~/city2127-evidence/living-city/r0/perf-before.json`。4K（3840×2160）基線待補。

Phase 0 修正後（0ae8d6c5 之後的工作樹，同一工具及解像度）：2127 hero 4164 draw calls、28.6 M 三角形、37.0 FPS、p50 33.3 ms、p95 33.4 ms；2027 hero 60.1 FPS；ride t=7 60.1 FPS。Frame time 的 p50、p95 與修改前相同（`perf-phase0.json`）。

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

## Reviewer round 2（2026-12-06 01:24）及未完成工作（WIP commit）

- 接受：B5、B3、B2、B7；B4 歸入 Phase 1。退回：B1（全部轉草地違反 ART.md「城市真實先於綠化」）、B6（要兩張低角度）、hero 四格對比、街區規則文件及目標圖路徑要明確交出。pivot 之後只在窗口 checkpoint 快進並通知 coordinator。
- B1 重做進行中（本 WIP commit，未跑 npm test）：`src/blockUses.ts` 按位置給空格用途（單軌 24 m 內 pod 停泊；hero 400 m 內球場、街市、pod 停泊、公園；以外中層街區、送貨場、pod 停泊、學校球場、街市；有樹叢的格為公園；不得三格同用途相連）。Backdrop 保留格（`fillReserved`）改為 pod 停泊、倉場、球場（`urbanFill.ts` `lowUse`）；shader 撤回草地廣場。
- 已知問題：district 223 格中 116 格放不下任何物件。原因統計（item 中心及四角射線）：WATER_MAIN 481、ownGround 243、megastructure 148、decks-tokyo-beach 83、street-footway 79、fuji-civic-chassis 145、landmark-forecourts 46、BUILDING_PADS 45、boulevard 構件約 130。即很多「空格」其實是 landmark 前地、行人路、水面或巨構。下一步：用途只給地面真正空着的格（先以格中心 9 點取樣判斷可用面積），物件縮細以填入切剩部分；`block` 因 lotOpen 失敗過多回落為 yard（73 格），要加用途輪換。DEV 變量 `window.cityBlocks` 存用途表，可畫分區圖。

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

## Phase 2 缺陷（已記錄，Phase 2 才修）

- P2-1 凍結人群：`q07-forecourt-residents`、`q08b-forecourt-residents`、`q08-streets-residents`、`q04c-residents`、`surround-people`、`hub-service-people`、`sky-ring-residents` 位置不動。
- P2-2 車流只在 U 街及 ④ 大道兩條路。
- P2-3 九題地段沒有任何車輛或步行者路線抵達。
- P2-4 單軌列車定速 12 m/s，從不停站。

## 假設記錄

- 以 `?rotation&nopanel&hour=12` 作審查場景（road audit 同一場景）；venue 的 2127 hero（`&venue&jump=…`）在效能量度中覆蓋。
- 額度窗口時間採用 rex 所給時間。
- B1：廣場格以中央草地表示用途，未加道具；道具組合留待各格功能確定後按第 2 節分配，避免三格同一套道具。
- `tests/megastructures.test.ts` 要求環橋步道穿過 plaza deck 中線時下方地板連續、頭頂淨空 2.2 m；廣場東側房間須讓出這條線。
