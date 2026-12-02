# 九題選址與換模審閱交接

- Owner：cc100053
- 狀態：逐項審閱。Q06-A 位置已接受，Gemini 周邊 target 待屋主審閱。
- 分支：`codex/rotation-review-handoff`
- 起點：`origin/main` @ `1653bf620217057890af3ce7a6963c73a016c679`（2026-12-02）
- 現況來源：[九題矩陣](../QUESTION_ROTATION_PLAN.md) · [選址總圖](https://github.com/cc100053/city2127/blob/43ae1709/artifacts/rotation-masterplan/stage-1-plan.jpg) · [變化總覽](../../artifacts/change-review/index.html)

## 審閱清單

| 順序 | 項目 | 已定及現況 | 待決定與預覽 |
| --- | --- | --- | --- |
| 1 | Q06 防災 · 分岸 R2 | 2026-12-02 屋主接受 A 西南陸上位置。R2 在 `codex/q06-shore-access` @ `133fbe1e`，已接真問卷輪換，仍待整合。 | A 周邊街景先審 [Gemini target](#q06-a-周邊-target)。B 西岸浮台及升降橋未驗收，升降目前為靜態上站。C 沿用原島原橋，待確認。[A 現況](https://github.com/cc100053/city2127/blob/133fbe1e/artifacts/q06-shore-access/land-access.jpg) · [B 結果](https://github.com/cc100053/city2127/blob/133fbe1e/artifacts/q06-shore-access/C-to-B.jpg) · [C 結果](https://github.com/cc100053/city2127/blob/133fbe1e/artifacts/q06-shore-access/B-to-C.jpg) |
| 2 | Q01 交通站 | 三款站體以舊資產號 Q12 A／B／C 入庫；屋主已審 Blender 預覽及同意合併。Aqua City 接點 R1 在 `codex/q01-shore-interchange` @ `25501638`。 | 決定共用碼頭入口及三款正式落位，之後才接城市、車船動作、投票與字幕。[同鏡試位](https://github.com/cc100053/city2127/blob/25501638/artifacts/q01-shore-interchange/comparison.jpg) · [正式站體](q12-stations.md) |
| 3 | Q08 資源循環 | 南側腹地三款已入 main，A 暫用無冠光爐，B 素材銀行，C 螺旋土丘。 | 審地塊及三款近鏡，選 A 有冠或無冠，然後定居民交收與後勤入口。[三款日夜](../../artifacts/change-review/index.html#Q08) · [有冠](../../asset/models/q10a-solar-furnace/previews/q10a-crowned-ring-main.png) · [無冠](../../asset/models/q10a-solar-furnace/previews/q10a-nocrown-main.png) |
| 4 | Q04 西岸住宅 | 共用前庭及固定接駁已獲屋主同意整合（`c915d8d1`）。 | 逐款審 A 吊艙塔、B 空中獨戶村、C 共用樓層住宅的落位及近鏡。去台場站的步行線另待試位。[三款日夜](../../artifacts/change-review/index.html#Q04) · [前庭交接](q04-west-homes-forecourt.md) |
| 5 | Q03-B／C 共享出行 | A 已驗收。B 旋轉共享車庫集合住宅剛入庫（`1653bf62`）。C 樹冠車站及葉舟 v2 已入庫（`42631613`）。B／C 目前輪換仍為空置。 | 先看兩款資產，再定同一住宅地塊的入口、取還車和過街動線。[B 共享車庫](../../asset/models/q03b-carousel-garage/previews/q03b-main.png) · [C 車站及葉舟](../../asset/models/q03c-habune/previews/habune-v2-station-main.png) |
| 6 | Q09-A／B／C 活動設施 | A 會堂及開牆、配重和觀眾已上 main，留待視覺驗收。C 活動模組棚已驗收。 | 審 A 動作及近鏡。B 尚欠可重組大廳模型；C 泊位到棚架的模組搬運路線尚待試位。[A／C 日夜](../../artifacts/change-review/index.html#Q09) · [A 開場動作紀錄](rotation-wire-glbs.md) |
| 7 | Q07 東側辦公街區 | 新址、共用前庭及接駁已驗收並合併（`f786e6a3`），B 蛋艙塔模型已驗收。 | 建築深化時審 A 升降、C 吊運樓層及柱廊台階。[三款日夜](../../artifacts/q07-east-office/options.jpg) · [落位交接](q07-east-office-siting.md) |

- Q02-A／B 已驗收。Q02-C 沿用受電農園是 2026-12-01 已定決策，核融合接入另待屋主重開。[核融合資產](q02c-fusion-pulse.md)
- Q05 三款公園設施均已驗收。總規劃提出補通現有模擬行人路線，可另排道路任務。[公園交接](q05-park-cooling.md)
- 舊 Q07-B 取件塔及舊 Q09 放工設施屬已退役的題目。現行 Q09-C 如需研究送貨，可參考舊資產號 Q08-C 的[模組船草稿](https://github.com/cc100053/city2127/blob/e0f282ca/asset/models/ship-refs-2127/module-carrier.png)。

## Q06-A 周邊 target

屋主 2026-12-02 接受 R2 避難所位置。保留 A 前庭中心 X／Z `(−534, 334)`、104 米前庭、Q04 東平台與 6 米步道，保留旋轉外殼、環軌及固定庭院。由現有步行線帶出日常街景，讓居民平日可以沿途行、坐、停留，避難時可直接由 Q04 去入口。target 應清楚呈現連續鋪面、街樹或雨水花園、候停同街燈等設施的尺度與位置。維修與應急淨空沿環軌保留。[R2 測量及真問卷證據](https://github.com/cc100053/city2127/blob/133fbe1e/docs/handoffs/q06-shore-access.md#r2-現有模型接入輪換)

### Gemini 設計候選

![Q06-A 住宅至避難所日間街景 target](../../artifacts/rotation-siting-review/q06a-surroundings-gemini-target.jpg)

Gemini 以 R2 步行線全景和 A 近鏡作參考。由左至右是住宅旁的有蓋單車架、中段的遮蔭座位與植床，以及貼近現有避難所入口的鋪面集合前庭與導向牌。第二稿把集合點由海旁挪回步道末端的陸側入口。圖中的人物用作日常使用示意。[Gemini 構思及修訂](https://gemini.google.com/app/ba9db0a3a976784a) · [R2 原場景](https://github.com/cc100053/city2127/blob/133fbe1e/artifacts/q06-shore-access/land-access.jpg)

### 審閱及交接

屋主先確認三組設施的位置與密度。下一輪在 Q06 審閱工作樹根據 R2 場地實測落位，沿用現有鋪面及街道部件。以 R2 幾何定步道、門檻和環軌淨空，圖中鋪面及植床按實景調整。用原廣角同入口近鏡驗收，另核對夜間導向、A/B/C 換入換出和快照恢復。B／C 由屋主逐項決定。展覽機及實機 iPad 驗證在城市實作及整合階段進行。

## 查核紀錄

- 2026-12-02，本機主工作樹在乾淨的 `codex/q01-shore-interchange` @ `25501638`，與自身遠端一致。Fetch 後本機 `main` 只落後 29 個提交；新交接由 `origin/main` @ `1653bf62` 起獨立 worktree。
- 查核本地及遠端分支、工作樹、交接和屋主決定。最新 `main` 比盤點時新增 Q03-B 資產，清單已更新。Q06 分支在起點與自身遠端一致。
- 已目視核對 Gemini 修訂圖的三個使用點及入口方向，原圖為 1344 × 756。設計參考的鋪面、街具及植物尚未建入 3D 城市。
- 本輪查核交接中的相對連結、已發布 JPEG 和差異空白。城市實景、投票與裝置驗證沿用各現行候選的獨立交接。

## 2026-12-03 夜間選址審閱（第一階段：位置及比例）

分支 `claude/project-thread-4e46lp`，工作樹 `../city2127-siting`，由 `origin/main` @ `1653bf62` 併入 `codex/q06-shore-access` @ `9657a3a9`、本交接及總規劃文件。Q01 R1（`codex/q01-shore-interchange`）只屬 DEV 試位，與 Q06 在 `main.ts`、`loadOdaiba` 衝突，未併入。21 款頭條近鏡及東西總覽在 `~/city2127-evidence/siting/before/`（1600 × 900，12:00，DEV `?rotation&jump=`）。

### 比例

屋主早前把農場放大至 2×（`67e961bd`，約 129 × 130 m、高 68 m），本輪以此為「與鄰近建築相稱」的標準。尺寸為 GLB 頂點包絡，按城市實際縮放計。

| 題 | 模型（闊 × 深 × 高，m） | 鄰近參照 | 判斷 |
| --- | --- | --- | --- |
| Q02 | A 水棚田 65 × 65 × 36；B 灣花 170 × 142 × 48；C 農場 129 × 130 × 68 | 西岸約 60 m 塔、南緣低層街廓 15–20 m | 合理。A 在三款中最小，但位於海面，周圍無高樓壓尺度 |
| Q03 | A 抽屜住宅 49 × 26 × 30 | Fuji TV 一帶大型建築 | 合理 |
| Q04 | 三款約 80 × 80，高 61／51／35 | Q06-A 避難所約 95 m 直徑 | 合理 |
| Q05 | 三款約 50 × 50，高 80／23／33 | 公園周邊樹木及步道 | 合理（三款已驗收） |
| Q06 | A 核心約 95 m 直徑、高 68；B 浮台約 80 m；C 渦塔 283 × 280 × 131 | 西南住宅、海濱 | 合理；C 島 290 m 草地過空，屬周邊問題 |
| Q07 | 三款 50–56 × 34–38，高 41／36／79 | 西側一棟更大的白色辦公樓 | 合理 |
| Q08 | A 152 × 152 × 71；B 146 × 85 × 50；C 169 × 170 × 55 | 南側低層街廓 | 合理，屬區域設施尺度；地塊大片鋪面過空，屬周邊問題 |
| Q09 | A 會堂 47 × 39 × 32；C 模組棚 72 × 70 × 41 | 正後方農場 129 m 穹頂 | 合理；會堂在農場旁較小，但用途是小型發表會 |

結論：沒有需要縮放的明顯離群模型，本輪不改尺寸。真正令畫面不似城市的，是 Q06-C 島面、Q07 前庭、Q08 地塊的大片空地，列入第三階段（周邊）。

### 未落位模型

- **Q03-B 旋轉共享車庫**（48.6 × 44.3 × 25.1 m，含水池圓形前庭約 53 m 直徑）：現行抽屜住宅地塊的裝卸環道內淨空只有約 62 × 25 m（`drawerHousingAccess`，相對地塊中心 x ±31、z −9.4 至 +15.9），而北側接大道支路經過 x −20 至 −34。B 放不進現有環道，須把環道改為隨 A 出入的選項專屬設施，或另覓地塊。屬選址決定，未實作。
- **Q03-C 樹冠共享車站**（18 × 22 × 5 m）連兩部葉舟：選項為「地區共享交通樞紐＋公園轉用」，可放在同一地塊一角，其餘改作口袋公園。可在現有環道內落位，未實作。
- **Q01 三款車站**（`q12a/b/c`）：R1 碼頭入口仍待屋主審閱，按 `place-building` 須由屋主揀地塊，本輪不接線。

### Q06-A

R5／R6 綠化 S 形街道見 [Q06 交接 R6](q06-shore-access.md#r6-s-形走線q04-端棚架及夜間導光)。Q03-B 環道問題由協調於早上交屋主決定（環道只隨 A，或另覓地塊）；Q01 維持擱置。

## 2026-12-03 第二階段：功能動態

[rotationMotion.ts](../../src/rotationMotion.ts) 為 GLB 內已有命名活動件的模型加上說明用途的動作，以城市時鐘驅動（固定 `reviewTime` 的截圖可重現），reduced motion 時停在原姿態。活動件不併入靜態批次。

| 模型 | 動作 | 讀出的功能 |
| --- | --- | --- |
| Q02-A 水棚田 | 四個水車隨瀑布轉動 | 海水落差發電 |
| Q06-A 旋轉殼避難所 | 殼體、屋頂及台車沿環軌 ±15° 慢擺（90 s 一周期） | 殼體轉向風雨；擺幅保留頭條鏡看到露台 |
| Q06-B 浮動公共設施 | 浮體 ±0.22 m 慢升降、輕微側傾 | 隨潮浮起 |
| Q06-C 渦流發電站 | 34 台岸邊風機旋轉，白渦各層不同速捲動，雲盤慢轉 | 渦流發電 |
| Q07-A 張拉樓層 | 玻璃升降機 28 s 往返（地面 4 s、上行 10 s、頂層 4 s、下行 10 s） | 樓層靠外柱升降機連接 |
| Q08-A 太陽熔爐 | 熔爐火花旋轉、水池漣漪及霧慢轉 | 光熱處理廢物 |
| Q08-C 螺旋土丘 | 堆肥渠上的霧慢轉 | 分解成土 |

補強（協調審閱）：Q06-B 岸邊升降機每 20 s 往返海濱與橋面（`q06LiftMotion`），浮台起伏收至 ±0.12 m；Q08-A 熔爐球內加入每 4 s 呼吸的加法暖光核心，火花亮度隨之變化，遠鏡可讀。

驗證：關鍵幀截圖（`~/city2127-evidence/siting/motion/`）確認 Q07-A 及 Q06-B 升降機、Q06-C 風機葉角、Q06-A 殼體角度、Q08-A 光核隨時間改變。未做：Q08-B 素材銀行（機械臂為單一網格，無獨立關節）、Q04 三款、Q03-A 抽屜車、Q07-C 吊運樓層。這些需要在 Blender 拆分活動件後才可加動作。

## 2026-12-03 第三階段：周邊

第一階段的總覽中，最似「模型放在空地」的三處是 Q06-C 島面、Q08 地塊外圍及 Q07 前庭。本輪未用 Gemini target，沿用城市現有的樹種、鋪面及做法。

| 位置 | 改動 | 程式 |
| --- | --- | --- |
| Q06-C 渦流發電站島 | GLB 原有 34 棵樹，290 m 島面讀成一片草地。以模型自身三款樹的複製，在 r 104–134 m 外圍草地種成成片樹林，留林間空地，十字步道兩側各留 10 m。隨 C 出入 | `rotationLotModels.ts` `islandGrove` |
| Q08 南側資源循環地塊 | 地塊外 6 m 及 13 m 兩圈行道樹（約 9 m 一棵），四個軸向留出入口。三款共用，固定城市 | `siteSurrounds.ts` `q08RingTrees` |
| Q07 東側辦公前庭 | 平台鋪面由灰綠改暖淺石色；平台外 3.5 m 一圈行道樹（7.5 m 一棵），北面行人連接處留空 | `siteSurrounds.ts` `q07AvenueTrees`、`streetKit.ts` `officePaving` |

[前後對照](../../artifacts/rotation-siting-review/phase3-before-after.jpg)

### 仍弱

- Q08-B 素材銀行前方的大片扇形鋪面屬 GLB 本身，仍然空曠；要在模型內加樹池或座位，需改 GLB 或按其幾何另配。
- Q07 前庭近鏡下平台中部仍空；A 款張拉索落地點佔用前緣，未敢加街具。
- 道路及服務入口未新增：Q08 四個缺口只預留位置，未接真實道路。
- 三處均未生成 Gemini target，屬城市慣例做法，待屋主判斷是否要更高目標。

### 第三階段 R2：道路及基建（協調審閱後）

協調審閱 R1：「只加了樹和鋪面」，要求真實道路、基建、廣場生活及 Gemini target。Gemini 以各站頭條鏡生成 target（`~/city2127-evidence/siting/phase3-r2/gen/`，提示在 session scratchpad 的 `gemini/prompts.md`）：Q06-C 及 Q08-B 完成，Q07-A 三次都卡在載入中，沒有 target。全部構件在 [siteSurrounds.ts](../../src/siteSurrounds.ts) 的小型街具組（路燈、長椅、小亭、樹池、充電柱、無人機收貨台、候車亭、指示牌、穿梭巴士、市集攤位），以射線落在所在地面。

| 位置 | R2 |
| --- | --- |
| Q08 地塊（固定） | 半徑 101 m 環形街道：深色雙線路面、白色虛線、兩側路緣、外側綠色單車徑、外緣路燈、四部穿梭巴士。四條支路沿地塊軸線向外，射線探到第一個背景街廓即止，接 60 m T 字街；支路有路緣、行人路、斑馬線及路燈。東北側候車亭「資源循環広場前」。環內外兩圈行道樹。 |
| Q08-B 扇形廣場（只隨 B） | 樹池、長椅、低灌木花槽、兩個小亭、無人機收貨台、充電柱、指示牌、兩個候車亭、約 36 位居民。 |
| Q07 前庭（固定） | 外圍行道樹；前緣：咖啡亭及枱椅、長椅、指示牌、單車架、充電柱；後緣：無人機收貨台、樹池、長椅；行人連接處的接駁站。全部避開 A 款四個拉索錨點（平台 u ±16、v ±25）6 m，及 B／C 樓身範圍；13 位上班族。 |
| Q06-C 島（只隨 C） | r 70 及 r 123 兩條環島路連穿梭巴士；十字大道兩側路燈及長椅；四個接駁站；12 個市集攤位及野餐人群；島邊欄杆海堤。 |

[前後及 target 對照](../../artifacts/rotation-siting-review/phase3-r2-vs-target.jpg)

#### R2 仍弱

- Q07-A 沒有 Gemini target，只按提示文字落實。
- Q06-C：target 的渡輪碼頭及船未做（沿用原接岸橋）；島邊在 target 是加高的海堤，R2 只有欄杆；攤位及人群在頭條距離下偏細。
- Q08-B：target 的廣場家具比例被誇大，R2 用真實尺寸，在頭條距離下密度仍低於 target；支路末端的 T 字街只是一段鋪面，未接入背景街廓的地面街道著色。
- 穿梭巴士為靜止擺位，未沿路行駛。
