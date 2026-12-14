# Fuji TV 2127 · B3 R6 空中花園與海濱圓劇場

2026-12-14 · 接續 [R5 #49](https://github.com/cc100053/city2127/pull/49) 的 `6fd19f83`，建模 `019891b3`。只在 DEV 的 `?fuji=vertical` 啟用，展覽預設及 2027 不變。待 rex 審閱。

![四層退台、玻璃欄杆和折返樓梯](../../artifacts/fuji-vertical/r6/garden.jpg)

[02 目標](../../artifacts/fuji-vertical/targets/02-garden.jpg) · [R5 全貌](../../artifacts/fuji-vertical/r5/study.jpg) · [R6 全貌](../../artifacts/fuji-vertical/r6/study.jpg) · [兩翼下半部](../../artifacts/fuji-vertical/r6/terraces.jpg)

## 從花園走到廣場

啟動 `npm run dev`，開 [fuji-r6.html](../../fuji-r6.html)，用 `?view=garden&clean` 隱藏介面。R4 和 R5 舊入口保留鏡位及時間參數。獨立檢視器展示滿座，城市按時段調節人數。

- 西翼四層花園標高 48.40、55.73、63.07、70.40 m，逐層退入 8 m。[三道樓梯](../../artifacts/fuji-vertical/r6/stairs.jpg) 左右交替，每道闊 3.6 m，44 級分成 15、14、15，級高約 16.7 cm、踏深 35 cm，中間兩處各留 1.8 m 休息平台。末級接下層樓面。玻璃欄杆高 1.2 m，沿樓梯開口轉折。
- [樹下咖啡座](../../artifacts/fuji-vertical/r6/cafe.jpg) 和廣場共用 26 張雙人桌。兩翼及廣場合共 72 棵樹、60 個長花槽。沿用[模型庫](../../asset/models/LIBRARY.md) 的 cafe_set、facet_tree 造型和 pedestrians 人物，按 E1 讓居民聊天、看表演和鼓掌。
- [海濱圓劇場](../../artifacts/fuji-vertical/r6/plaza.jpg) 在現有地坪上抬高看台，避免下挖後被城市地面遮住。半徑 7 m 的木台高出廣場 12 cm。[四組弧形看台](../../artifacts/fuji-vertical/r6/seats.jpg) 各有三排座位，之間留四條平路。海旁入口有闊 5 m、長 6 m 的斜道，銜接 40 cm 高差。
- 100 個坐位包括咖啡座 52 人和觀眾 48 人，另有台上兩人、樓梯平台六人及十條步行路線。居民在平台停留或沿樓面步行，未做逐級上落動畫。

![舞台、座面及觀眾落腳位置](../../artifacts/fuji-vertical/r6/seats.jpg)

## 驗證與成本

- [幾何測試](../../tests/fujiVertical.test.ts) 檢查 108 個固定人位的支承面、座高和淨空。十條步行路線各取 41 點，每點查中間和兩側，共 1,230 次。另查樓梯踏面及兩端落點、欄杆接點、桌椅及花槽底部和樹冠上方淨空。這些是模型取樣，未做工程驗算。
- 保留 401 次接駁艙取樣。A-fast 飛出及進場眼點最小距離為 7.69 和 6.23 m。只計 Fuji 本體，主鏡銀球可見樣本維持 2,055 / 2,477（83.0%），翼口在 1920 × 1080 為 63.4 px。R6 沒有改動 opening 鏡頭，未重錄大屏流程。
- 合批後不含人物，R5 的 34 個 mesh、242,414 個三角面增至 39 個 mesh、391,884 個三角面。沒有新增 GLB。

## 城市日夜對照

[正午全景](../../artifacts/fuji-vertical/r6/day.jpg) · [晚上十時全景](../../artifacts/fuji-vertical/r6/night.jpg) · [正午花園](../../artifacts/fuji-vertical/r6/bay.jpg) · [晚上十時花園](../../artifacts/fuji-vertical/r6/bay-night.jpg)

用 `npm run capture`，獨立鏡位 1440 × 810，城市 960 × 540、DPR 1、`--hide-ui --settle=1`。城市網址為 `/?fuji=vertical&hour=12&reviewTime=20&quality=low`，夜景改用 `hour=22`。花園加 `&shot=free&pose=-104,80,-53,-49,60,36&fov=32`。

雲端以臨時 Playwright 設定啟動 Linux Chromium 及 SwiftShader。城市載入台場後定格首幀，略過 120 幀等待。只供靜態構圖比較，未驗證展場幀率。設定沒有寫入產品。
