# Fuji TV 2127 · B3 R9 日夜光影

接續未合併的 [R8 #53](https://github.com/cc100053/city2127/pull/53) `93025c93`。僅在開發模式啟用。展覽預設、2027、R8 行程及鏡位維持原樣。待 rex 視覺驗收。

## 同鏡比較

執行 `npm run dev`，開 [R9 檢視器](../../fuji-r9.html)，用 `/fuji-r9.html?view=study&hour=12&t=20`。下方可切換三個時段，保留播放位置。換鏡會保留時間。R4 至 R8 的舊連結會轉往 R9。加上 `&clean` 隱藏控制列。

| 時段 | 對照 | 觀察重點 |
| --- | --- | --- |
| [12:00](../../artifacts/fuji-vertical/r9/study-12.jpg) | [00](../../artifacts/fuji-vertical/targets/00-B3-master.jpg) | 銀殼反射天際線，縱槽和赤道分開。 |
| [18:00](../../artifacts/fuji-vertical/r9/study-18.jpg) | 黃昏 | 斜陽下，室內和翼底開始亮起。 |
| [22:00](../../artifacts/fuji-vertical/r9/study-22.jpg) | [04](../../artifacts/fuji-vertical/targets/04-night.jpg) | 左棚冷藍、右窗暖白。球皮保留暗面，暖光集中在環層。 |

![晚上十時全貌](../../artifacts/fuji-vertical/r9/study-22.jpg)

[主鏡角度](../../artifacts/fuji-vertical/r9/hero-22.jpg) · [銀球](../../artifacts/fuji-vertical/r9/globe-22.jpg) · [直播棚](../../artifacts/fuji-vertical/r9/studio-22.jpg) · [HAL223](../../artifacts/fuji-vertical/r9/forum-22.jpg) · [交通管](../../artifacts/fuji-vertical/r9/transit-22.jpg) · [花園](../../artifacts/fuji-vertical/r9/garden-22.jpg) · [廣場](../../artifacts/fuji-vertical/r9/plaza-22.jpg)

與 04 相比，全貌中的右窗偏側，左下商店較暗，廣場踏燈要在近鏡才容易分辨。主鏡角度可同時看清右窗和銀球。這輪沿用原來的造型和窗向。

## 實作與核對

- [分區材質](../../src/fujiLighting.ts) 沿用城市銀色反射貼圖。每棟有自己的材質，城市和檢視器均用 `1 - daylight(hour)` 調節反射和燈光。檢視器有獨立背景、方向光及半球光。城市沿用原有天空和後製。燈帶以自發光材質呈現，沒有新增動態光源。
- 玻璃合批後不投實心陰影。HAL223 的印紋獨立於城市共用材質，關閉深度寫入。上列固定角度能透過玻璃看見控制台、夾層、球內舞台和交叉管道。合批玻璃仍按物件排序，未逐面排序或遍歷所有鏡位。
- [模型測試](../../tests/fujiVertical.test.ts) 覆蓋合批材質、透明層、減少動態時的日夜變化、倒帶及模型之間互不影響。主鏡銀球可見樣本 2,012 / 2,477（81.2%）。合批後不含人物由 68 增至 76 個 mesh，維持 430,296 個三角面。
- 獨立圖用 `npm run capture`，Chromium、SwiftShader、1600 × 900、DPR 1、`--settle=0.5`。檔名對應 `view-hour`，全部用 `t=20&clean`。城市開 `/?fuji=vertical&hour=12&quality=low&reviewTime=20`，另測 18 和 22。未測展場幀率。
- 全城以臨時 Playwright 腳本等台場載入後讀取首幀，800 × 450。三次均載入 B3，艙底高 112 m。12、18、22 時的銀殼環境反射強度依次為 0.82、0.39、0.19，暖燈強度為 0.35、1.27、1.70。全城繪製呼叫分別為 1,617、1,618、1,618。
