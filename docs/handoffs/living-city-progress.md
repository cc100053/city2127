# living-city — 活的城市（街區 → 道路 → 移動物）進度檢查點

- Owner: rex（builder：本 thread；reviewer：coordinator）
- Branch: `living-city`（由 `origin/pivot/2027-2127` 94630dcf 開出；不觸 main，不觸 `/Users/fatboy/city2127-camera`）
- 額度窗口（rex 2026-12-05 提供，JST）：第一窗口至 **12-06 03:30**；其後重設 **03:30、08:30、13:30**；整項工作約 **18:30** 結束。每次重設前須 commit、樹乾淨、更新本檔。
- 階段次序（不可調換）：Step 1 盤點 → Phase 0 街區 → Phase 1 道路 → Phase 2 移動物及建築近鏡。

## 現時狀態

- 階段：Step 1 完成；Phase 0 審查完成初稿，**待 reviewer 缺陷清單**（無清單不修）。
- 下一步：收 reviewer 清單 → 取 Gemini 目標圖（Claude in Chrome；不可用則記錄並用文字目標）→ 寫街區規則文件 → 按清單修正 hero 範圍街區。

## 效能基線（修改前，94630dcf，`scripts/perfBaseline.mjs`，1920×1080，Apple M6 headless Chrome）

| 狀態 | draw calls | 三角形 | FPS | p50 ms | p95 ms |
|---|---|---|---|---|---|
| 2027 hero | 1402 | 17.6 M | 53.4 | 16.7 | 33.3 |
| 2127 hero | 4165 | 28.7 M | 39.5 | 33.3 | 33.4 |
| ride t=7 | 2056 | 24.2 M | 60.1 | 16.7 | 16.8 |

原始數據：`~/city2127-evidence/living-city/r0/perf-before.json`。4K（3840×2160）基線待補。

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

## 缺陷記錄

| ID | 狀態 | 修正 commit | 證據 |
|---|---|---|---|
| — | 待 reviewer | — | — |

## 假設記錄

- 以 `?rotation&nopanel&hour=12` 作審查場景（road audit 同一場景）；venue 的 2127 hero（`&venue&jump=…`）在效能量度中覆蓋。
- 額度窗口時間採用 rex 所給時間。
