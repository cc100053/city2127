# Fuji B3 R12 · 入口、中庭及轉乘

rex 已選 [R11 B](fuji-vertical-r11.md)。獨立檢視器預設改為 B，可切回原版或 A。全城的展覽預設仍是 main 的 B3，開發模式用 `fujiShape=B` 查看本輪。保留 R11 的雙翼、海側窗和銀球，沿用原有鏡路及 2027。

![上排全貌，下排入口。左日右夜](../../artifacts/fuji-vertical/r12/study.jpg)

## 由海側走入中庭

兩側大堂有內退的門扇、側牆、雨篷下照明和直向窗框。兩道弧形階梯由標高 0.4 m 接到 11 m 基座屋頂，每側 64 級，每 16 級設平台。梯側窗帶沿斜邊上升。中央保留原有地面入口，穿過環形步道進入舞台。

左為 R11 B，右為 R12，上日下夜。面海一側保留三排，後半加至六排。舞台及四條放射通道維持原有標高，最後排座面高於廣場 2.88 m。沿外圈移開盆栽，讓步道從座席背後繞過。

![中庭前後比較](../../artifacts/fuji-vertical/r12/plaza.jpg)

![舞台及後排座席](../../artifacts/fuji-vertical/r12/seats.jpg)

## 轉乘站

兩條管道共四個站口。套環標出車廂入口，頂蓋接到露台，玻璃側廊與地面導引線連接原來的月台。接駁維持 40 秒。左為 R11 B，右為 R12。

![轉乘前後比較](../../artifacts/fuji-vertical/r12/interchange.jpg)

## 全城與回望

![全城日夜](../../artifacts/fuji-vertical/r12/city.jpg)

![A-fast 回望，上日下夜，左 30.4 秒右 30.9 秒](../../artifacts/fuji-vertical/r12/flight.jpg)

## 重現和限制

- 執行 `npm run dev`。獨立頁 `/fuji-r9.html?view=podium&shape=B&hour=12&t=20&clean`，另看 match、plaza、seats 和 interchange。960 × 540，夜景改用 22。全城 `/?fujiShape=B&quality=low&reviewTime=20&hour=12`，800 × 450。
- 沿用 R11 的 Chromium 轉接器和擷取方法。瀏覽器測試及回望在子頁啟動前加入 fujiShape=B。逐格取景略過預熱與重複畫格，不代表實機效能。未接實體 iPad。
- 模型測試 `node --experimental-strip-types tests/fujiVertical.test.ts B` 檢查兩梯逐級高度、淨空、扶手落點、步道及車廂掃掠。的士最小距離 15.58 m，轉向包絡 11.72 m。A-fast 相機、訪客和光球最小距離為 7.69、4.21 和 3.16 m。主鏡銀球可見 1,992 / 2,477（80.4%），R11 B 為 80.7%。
- 仍待改善的是海側窗的室內縱深、銀球黑槽和入夜後的地面反光。本輪沒有改動整體寬高比。
- R12 B 合批後不含乘客為 76 個網格、477,480 個三角面。直邊門窗改用方盒，較首版 R12 減少 15,552 個三角面。全城、回望及瀏覽器測試在最後微調樹盆、梯頂平台及門窗幾何之前完成。微調後重拍入口、中庭和全貌，另跑 A、B 模型測試及主專案建置。
