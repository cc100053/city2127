# 輪換模型活動件拆分及功能動態（Task 2）交接

- Owner：cc100053
- 狀態：完成，待屋主審閱；協調負責合併
- 分支：`claude/project-thread-c5z02e`（工作樹 `../city2127-motion-split`）
- 起點：`claude/project-thread-4e46lp` @ `7e6a7e83`（[九題選址夜間工作](nine-question-siting-night.md)）
- 最後驗證提交：見本交接所在提交

## Session Git state

- 開始時主檢出在 `codex/q01-shore-interchange` @ `25501638`，乾淨；另一工作樹 `../city2127-siting` 屬其他 thread，未動。
- `git fetch --prune origin` 成功；`origin/claude/project-thread-4e46lp` = `7e6a7e83`，本分支由此開出，未併 `main`。

## 目標

Task 1 列出五組需要先在 Blender 拆分活動件才能加功能動作的模型：Q08-B 機械臂、Q04 三款、Q03-A 抽屜車、Q07-C 吊運樓層。逐款拆出活動件、重新匯出 GLB，再以同一套 `src/rotationMotion.ts`（城市時鐘驅動，減少動態時停於原姿勢，活動件不入靜態批次）加上說明建築功能的動作，並由觀眾主鏡（頭條鏡）驗證。

## 改動

| 模型 | 拆分 | 動作 |
| --- | --- | --- |
| Q03-A 抽屜住宅 `drawer-housing-2127` | 無建模腳本：新 `split_drawers.py` 直接改 `.blend`，把兩個外伸抽屜（殼、頂部伸縮軌、滑靴、編碼器）歸入 `q03a_drawer_0/1`，車歸入其下 `q03a_car_0/1`，再匯出。節點、網格、材質、三角形數與舊 GLB 相同；少量曲線生成的細件（欄杆柱、車燈）分割法線縫線頂點較少。 | 48 秒循環，兩抽屜相差半個循環：抽屜沿立面桅杆降到街面，車駛出約 6 m 落到前庭，停一會再駛回，抽屜升回原層。`main.ts` 原本整棟入批次，現已接上 `movingMeshes`／`startRotationMotion`。 |
| Q04-A 吊艙塔 `q04a-suspended-pod-tower` | 建模腳本把合併的 `LIFT_CAPSULES` 改為空節點，下面 14 個 `LIFT_CAPSULE_nn` 共用一個網格；隨機數次序保持，重建後只有此節點不同，`check_glb.py` 零失敗。 | 14 條玻璃管內的單人艙在大堂與頂冠之間往返，兩端停留，各管錯開。 |
| Q04-B 空中村 `q04b-sky-village` | 已有獨立 `LIFT_CABIN_1..3`，毋須拆分。 | 三個廂同一井道，故各管一段（低、中、樹冠），永不相遇，各自週期往返。 |
| Q04-C 共享樓層 `q04c-shared-floor-residence` | 已有 `LIFT_CAR_1/2`，但升降機在封閉井道內、門向樓層中央，頭條鏡看不到，所以不動它。 | 改以住民表現功能：新 `q04cResidents`（`siteSurrounds.ts`），每層 6 人沿開放樓層前半（餐桌一側）來回步行，速度各異。 |
| Q07-C 疊層塔 `q06c-strata-tower-2127` | 建模時已有 `q06c_lift` 群組（樓板、吊索、無人機、旋翼、導航燈、角燈），毋須拆分。 | 70 秒循環：四架吊運無人機由塔後 60 m、高 80 m 帶新樓板飛入，越過屋頂降到接合柱上（落位時角燈閃），停留，再升起飛回；旋翼常轉，導航燈飛行時慢閃、落位前快閃。 |
| Q08-B 素材銀行 `q10b-material-bank` | 建模腳本把成形室兩支機械臂分出 `FORMING_ARM_0/1`（原點在底座軸；0 號臂夾住下一塊座板），橋上台車分出 `BRIDGE_CART`（長椅為其子節點），並匯出路線點 `BRIDGE_TRACK_nn`。總頂點數不變；`check_glb.py` 只改找台車的節點，結果與舊版相同。 | 0 號臂在座板料架與夾具之間擺動，1 號臂扶穩框架；台車把完成的長椅沿玻璃橋送到升降塔，長椅滑入塔內降到街面，台車空車回程，交接台再放下一張。 |

另更新 [`asset/models/LIBRARY.md`](../../asset/models/LIBRARY.md) 對應各行，及 `rotationMotion.ts` 開頭清單。

## 驗證

- 根目錄 `npm test`：通過（EXIT=0）；`tsc --noEmit` 無錯。按今晚協調安排未跑 `npm run build`。
- `check_glb.py`：Q04-A、Q08-B 重新匯入零失敗；Q03-A 以重新匯入比對節點、網格、材質及三角形數，與舊 GLB 相同。
- 每款以頭條鏡在不同 `reviewTime` 截圖（`?rotation&nopanel&hour=12&jump=Qnn:X&shot=…&reviewTime=t`），存 `~/city2127-evidence/motion-split/`（`before/` 改動前；`r1/` 關鍵幀及 `*-strip.jpg` 拼接條；Q08-B 另有隱藏資訊面板的 `q08b-clean-*`）。只驗證桌面 Chrome 1200×700 無頭截圖，未量度展場機 FPS。

## 仍弱

- Q03-A：最清楚，頭條鏡可見抽屜下降、車駛出。少量曲線細件分割法線頂點較少，肉眼未見分別。
- Q04-A：單人艙在玻璃管內升降，但外層吊艙遮住大部分核心，頭條鏡只見細微變化；要更易讀，需加亮艙身或改鏡位。
- Q04-B：三個升降廂在玻璃井道內可見移動。
- Q04-C：住民在五層開放樓層可見走動；人沿弧線直行，未避開餐桌，亦未坐下。
- Q07-C：無人機帶樓板飛入、落位可讀；循環為一來一回（樓板落位後再被吊走），飛入初段無人機貼近畫面頂邊。
- Q08-B：成形室及玻璃橋在標準頭條鏡被右側資訊面板遮住；隱藏面板後台車可見移動，但只有數個像素，機械臂在此距離不可辨。門架臂未拆分。需要鏡位或面板位置配合才算可讀。

## 留給屋主

- 各款動作的節奏、幅度是否合適，以頭條鏡看。
