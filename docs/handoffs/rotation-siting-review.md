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
