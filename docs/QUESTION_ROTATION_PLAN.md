# 抽題輪換計劃 — 2026-12-01 設問表接入城市

現行輪換模型、地塊及待辦。[展覽規格](EXHIBITION_SPEC.md#抽題輪換唯一現行版本)記錄產品規則，[題組 JSON](../survey/src/survey/questions.rotation.v1.json)記錄展覽文案同初始配置。2026-12-01 遷移至 owner 的九題設問表（`2127_設問まとめ_9問`，不在 Git；題組 version 2，iPad 用 P 版文字，[交接](handoffs/question-set-migration.md)）：九題上線，27 個選項之中 21 個有模型；至 2026-12-03 增至 26 個（新增 Q01 三站、Q03-B、Q09-B 及新版 Q09-C），只欠 Q03-C；2026-12-04 Q03-B、Q09-B 及新版 Q09-C 接入城市（[交接](handoffs/q03b-q09b-placement.md)）。初始選項同題目文案仍標示為暫定。

[實作及驗證交接](handoffs/question-rotation.md) · [原始 rollout、決策及模擬](history/QUESTION_ROTATION_PLAN_2026-11-24.md)

本文件只保留第 2 節（生成器讀取其總表）。程式註解所引的 1.x、2.1、2.2、2.6、3.1–3.7、4.x–6.x 等編號，以及 RESIDENT_COPY 的舊註記，均以 [2026-11-24 快照](history/QUESTION_ROTATION_PLAN_2026-11-24.md)及 [RESIDENT_COPY 快照](history/RESIDENT_COPY_2026-11-24.md)為準；現行產品規則見[展覽規格](EXHIBITION_SPEC.md#抽題輪換唯一現行版本)。

## 2. 總表：題目 × 模型 × 地塊

狀態：**驗收**＝owner 已接受；**已建**＝模型存在但未驗收或未放置；**無**＝未有模型。地塊方式：**同地輪換**＝三個模型共用一塊地；**各有地塊**＝每個模型有自己的地塊，未輪到時顯示空置態。

| 題 | 參數 | 選項 A | 選項 B | 選項 C | 地塊方式與位置 | 三態齊全 |
| --- | --- | --- | --- | --- | --- | --- |
| Q01 | 移動の時間の使い方 | 空のポッドが発着する塔の駅 `q12a-sky-port-tower-2127`（2026-12-02 建築本體連空中艙） | 船が建物の中まで入る水の駅 `q12b-water-station-2127`（連水上的士） | 海の下の列車が上がってくる駅 `q12c-sea-ramp-station-2127`（列車用 `train-2127`，不在站的 GLB 內，R2 由 `q01Train` 載入並沿 `q12c_train_path.json` 運行） | 同地輪換 `east-bay-station`，灣東岸 DECKS 北角：三站共用車站碼頭 `Q01_QUAY`（岸線中心 (10, −476)，碼頭面 1.8 m，向內陸 94 m、沿岸 60 m），船道及斜坡向西（−X）出灣（owner 2026-12-03 選定，R1 向北移 6 m 避開共享光環，[交接](handoffs/q01-station-siting.md)） | 是，R1 已接入並經 owner 接受（2026-12-03）；R2 乘物運行及運河水位亦已接受（[交接](handoffs/q01-station-motion.md)）；AUTO HUB 凍結於 0 人機協作作固定背景，不隨 Q01 變化 |
| Q02 | 技術受容性 | 水の棚田 `q02a-hydro-terrace`（驗收，已接 Q02-A） | 蓮花受電 `bay-flower-receiver`（驗收，已接 Q02-B；連岸邊機房平台） | 受電テラス農園 `rectenna-farm-canopy`（驗收；設問表 C 為核融合 `q02c-fusion-pulse-2127`，owner 2026-12-01 暫不更換） | 各有地塊：西岸海面 (−375, −170)／南部公園西岸外海，花中心 (−712, 300)，機房平台接西岸步道（owner 2026-11-18，`feat/bay-flower-placement` 的選址交接）／南緣陸地 `FARM_CENTRE` (−152, 408) | 城市已接（`lotRuntime`，2026-11-19）；A、C 空置態 owner 2026-11-19 接受（A 整島收起、C 無農園），離場與出場同時淡出淡入；近鏡及旅程著陸已做（2.5），owner 2026-11-19 接受；C 的選項文字（核融合）與農園模型不符，待核融合模型接入 |
| Q03 | 共有志向 | 車抽屜住宅 `drawer-housing-2127`（驗收，已接 Q03-A） | 縁側の車の集合住宅 `q03b-engawa-car-housing-2127`（2026-12-04 接入，近鏡 `q03:engawa`） | 光る軒の庭の集合住宅（無；2026-12-03 設計已定，建模中：建築不放車，沿街木簷一段亮起，城市的白色 `car_pod` 駛來；庭園在接入輪做） | 同地輪換，`DRAWER_HOUSING` (−104, 81)，49 × 31 m 含前場（`LOTS['drawer-housing']`） | 城市已接 A（`lotRuntime` `setQ03`，2026-11-19）及 B（2026-12-04：與住宅同原點、`yaw` π，正面向環道前直路；60 秒循環兩架蛋車輪流經環道及支路出入，`src/engawaHousing.ts`；行人路、斑馬線、菜園、單車及包裹櫃隨模型淡入）；C 未有模型，暫為空置（模型 3 秒淡出，暖米色環道及接大道支路保留），A／B 出入飛各自近鏡，離開而留空時飛離開模型的近鏡；新模型由 owner 另行製作，不屬本任務；空置態 owner 2026-11-19 接受。隊友草稿 `q03b-carousel-garage`（回轉車庫）、`q03c-canopy-car-station`（街角車站）及 `q03c-habune` 不用於輪換（owner 2026-12-03 改按 12-01 方案重做 B、C） |
| Q04 | 人との距離（暮らしの単位） | 一人用の部屋の塔 `q04a-suspended-pod-tower`（v2 GLB） | 空中の一戸建ての村 `q04b-sky-village` | 五枚の円い床の住まい `q04c-shared-floor-residence` | 西岸陸地 `west-homes` (−520, 184)，直徑 86 m，同地輪換。固定支路連海濱步道與東側入口平台 | 城市三態已接。前庭外圍 R1 於 2026-12-02 獲屋主同意整合，建築及各款近鏡待審閱 |
| Q05 | 環境調整志向 | 逆向冷氣機 `q05a-reverse-ac-2127`（R2 2026-11-27 owner 驗收，放於 NE PARK） | 呼吸巨葉 `q05b-breathing-leaf-2127`（B-R6 2026-11-28 owner 驗收，放於 NE PARK） | 雪雲噴泉 `q05c-snow-cloud-2127`（C-R3 2026-11-28 owner 驗收，放於 NE PARK） | 同地輪換，NE PARK `changeSites.ne` (−210, −135)，以其為中心的 48 × 48 m（`LOTS['ne-park']`；2026-11-26 在 owner 授權下選定，R2 按 owner「playground expand a little」由 40 m 擴大） | 城市已接 A（`lotRuntime` `setQ05`，2026-11-26）、B（2026-11-27）及 C（2026-11-28）：三者各自取代 NE 公園及其下共享庭園 1，四態共用常駐公園周邊 `q05-park-surround-2127`；塔出入飛 `q05:tower`、巨葉出入飛 `q05:leaf`、雪雲出入飛 `q05:cloud` 近鏡（互換時飛向新出現者） |
| Q06 | 自然の力の受け入れ度 | 殻を回す避難拠点 `q11a-rotating-shell-shelter` | 浮きの上の建物 `q11b-floating-civic` | 白い渦の発電所 `q11c-vortex-power-station`（owner 指定） | A 西南陸側 `q06-land-refuge` (−534, 334)；B 西岸 `q06-floating-civic` (−651, 416)；C 西南沖 `storm-island` (−758, 531)，保留 6 m 闊原橋 | 三態及各自接駁已在分支接入輪換。A 位置已驗收，R4 連續街面、遮蔭休憩及入口集合前庭待審。B／C 待審 |
| Q07 | 資源循環志向 | 糸で浮かぶ床のビル `q06a-tensegrity-floors-2127`（建築本體） | 蛋艙塔 `pod-frame-tower-2127`（建築 R4 已驗收） | 階を重ねたビル `q06c-strata-tower-2127`（建築本體） | 東側辦公街區 `POD_TOWER` (295, −109)，三款共用 62 × 55 m 前庭及 6 m 寬步道，由大道 ④ 東延段北側行人路接入 | 三態已接（`lotRuntime.setQ07`），前庭持續顯示，近鏡 `q07:floors`／`q07:tower`／`q07:strata`。新址及接駁[已驗收](handoffs/q07-east-office-siting.md)（2026-12-02） |
| Q08 | 使い終わった物の行き先 | 光と湯に変える塔 `q10a-solar-furnace-nocrown`（暫用無冠版） | 素材の銀行 `q10b-material-bank` | 螺旋の丘 `q10c-spiral-soil-hill` | 南側腹地 `south-cycle` (240, 405)，直徑 188 m，同地輪換 | 城市三態已接。建築、地塊及近鏡待 owner 審閱 |
| Q09 | 計画・柔軟性 | 暦の会堂 `q08a-calendar-hall-2127`（2026-12-01 接入，建築本體） | 中の床と壁が組み替わる大広間 `q08b-reconfigurable-hall-2127`（2026-12-04 接入，近鏡 `q09:reconfig`） | 飛行船で届く部屋を差し込む棚 `q08c-module-shelf-2127`（2026-12-04 接入，取代舊活動模組棚 `event-shelf-2127`，近鏡 `q09:shelf`） | 同地輪換，SW 南岸 `changeSites.sw` (−100, 297) | 三款模型均接入（A 2026-12-01，B、C 2026-12-04；`lotRuntime` `setQ08`）。任一輪換選項都令舊活動模組棚（SW Meter 地點）收起；換款時離開的模型先淡出，到達的模型在 1.5 秒後開始 3 秒淡入（`Q09_STAGGER`，共 4.5 秒），然後由到達時刻起播放自己的機關：A 牆身放下成客席（`src/calendarHall.ts`）；B 地板逐排升成階梯客席、欄杆升起、兩道房間牆滑到今日尺寸，停留後收回平地，64 秒循環；C 飛行船（約 61 m 高）以絞車把房間吊到前排，叉臂伸出、房間滑入鎖定、吊鈎收回，之後同一房間抽出吊回船上，72 秒循環（`src/swEventHalls.ts`）。B、C 周邊（`src/swEventSurroundings.ts`，貼合地塊東高西低約 1.2 m 的地面）：B 北門排隊前庭、東側佈景搬入口、南面咖啡平台；C 拱廊外圍步道、北面前庭、南面攤檔及望向飛行船的廣場。飛行船與 `airLoop` 最近仍有約 105 m（垂直），不與空中航線衝突。C 的選項文字已改為「飛行船で運んでもらって」（題組；設問表 PDF 不在 Git） |

**現時三態齊全：Q01、Q02、Q04、Q05、Q06、Q07、Q08、Q09。** 2026-12-01 題組遷移：舊 Q06（家具）改為 Q07（古いオフィスビル），舊 Q08（休日）改為 Q09（催し）；舊 Q01（委任度）、Q04（プライバシー）、Q07（日用品）、Q09（自由な午後）退役；Q01、Q04、Q06、Q08 換成設問表新題，新 Q04、Q06、Q08 的九款模型接入及選址記錄見[交接](handoffs/rotation-new-lots.md)。Asset 資料夾、模型 ID 及證據資料夾沿用舊編號（如 `q06a-…`、`q08a-…`、`q06-access`）。

### 不在新題組內的現有資產

| 資產 | 處理建議 |
| --- | --- |
| SE 塔與 pod（urbanConcentration，時子） | 輪換中固定為 mixed 背景。**可讓位**（owner 2026-11-19）：新模型選址需要空間時可撤走或取代 |
| SW COMMONS 私人小庭／開放廣場（publicSharing −1／+1） | SW 地塊改屬 Q09 後退場 |
| AUTO HUB（NW focal）、NW 11 個服務灣、SE／SW district 舞台 | 不再隨題變化，各自固定為 mixed 街景；AUTO HUB 自 2026-12-01 起不屬任何題目（舊 Q01 委任度退役），設問表擬日後以 Q01 乗り物の駅取代 |
| 水庭、旋轉儲能環、核能島、小型離岸受電翼 | 暫不處理（owner 2026-11-19），維持現狀；**可讓位**：新模型選址需要空間時可撤走或取代。輪換 run 中本來不出現（題組無能源題）。SURVEY_V2 沒有對應選項（Q02 不含核能） |
| 住宅 M／P／U（固定背景 A） | P 維持背景；U 於 2026-11-19 自城市撤走，舊址曾放 Q07 蛋艙塔；M 同日撤走（擠在 NE PARK 及蛋艙塔近鏡內，原地留草地）；代碼留作 DEV 研究；分別作 Q07-A、Q05-B、Q07-C 的設計參考 |
| 空の環、フジテレビ、軌道升降機 | 不隨投票，維持現狀 |

**可讓位**＝不再受保護的舊資產：新模型選址（`place-building` 第 3 步）撞到它時，可提出撤走或取代，仍須 owner 在該輪確認。

### 居民對應

葵 → Q02-C（農園），凪 → 舊活動模組棚（DEV 場景；2026-12-04 起 Q09-C 改為飛行船棚，凪場景暫不隨輪換顯示），源 → Q05-A（冷房塔），樹 → Q05-B（巨葉），志乃 → Q05-C（雪雲噴水）。湊（AUTO HUB）及時子（SE）隨所屬地點轉為背景，暫無題目（2026-12-01）。

## 仍待處理

- Q03-C 尚待建模及接入；凪的居民場景需改到新版 Q09-C 飛行船棚（另行處理）。Q01 三站 R1、R2 均已接受並合併。Q02-C 核融合接入仍待 owner 決定。
- 各題起始選項、最少樣本門檻同展覽題目、設施及結果文案待 owner 最終確認。
- 新模型接入時核對進出場、相機、旅程著陸、固定道路同入口，再更新變化總覽。實機同雙站覆蓋見 [VALIDATION](VALIDATION.md)。
- 輪換模型須連同結果字幕一併完成（owner 2026-11-28）：大屏幕於投票光點著陸時在結果卡標題、於鏡頭飛入時在浮動標籤顯示來賓所選選項原文（`featuredAnswer`），建成後只顯示一句效果文案。字幕未依此模式寫好、`tests/rotationCaptions.test.ts` 未通過者，該模型不算完成；步驟見 `place-building` 技能「Wire the result caption」。
- 逐件確認退役能源部件去留。構想地處理無可見變化又無可探訪模型嘅結果，詳見 [展覽規格](EXHIBITION_SPEC.md#抽題輪換唯一現行版本)。
