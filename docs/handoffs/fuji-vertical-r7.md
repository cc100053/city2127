# Fuji TV 2127 · B3 R7 透明交通管與空中泊位

2026-12-14 · 接續 [R6 #50](https://github.com/cc100053/city2127/pull/50) 的 `69a7d99d`，模型及測試 `17f4c238`。只在 DEV 的 `?fuji=vertical` 啟用，展覽預設與 2027 不變。待 rex 審閱。

![前後管線及兩側升降機](../../artifacts/fuji-vertical/r7/transit.jpg)

[00 目標](../../artifacts/fuji-vertical/targets/00-B3-master.jpg) · [02 轉乘細節](../../artifacts/fuji-vertical/targets/02-garden.jpg) · [R6 全貌](../../artifacts/fuji-vertical/r6/study.jpg) · [R7 全貌](../../artifacts/fuji-vertical/r7/study.jpg) · [正面](../../artifacts/fuji-vertical/r7/front.jpg)

## 由花園出發

啟動 `npm run dev`，開 [fuji-r7.html](../../fuji-r7.html)，選「交通管」「轉乘站」「空中泊位」。用 `?view=transit&clean` 隱藏介面。R4 至 R6 網址保留鏡位和時間參數。播放鍵控制原有銀球接駁艙，新增的列車、升降機及飛行器以靜態位置展示。分站停靠、重播和減少動態接入列入 R8。

- 海側管道由西翼花園 55.73 m 層通往東翼 101.40 m 層，後管由東翼 48.40 m 層通往西翼 101.40 m 層。兩線中心相隔 13 m，管徑 5.30 m。銀色接環沿曲線法面排列，下緣雙軌跟隨坡度。
- [轉乘站](../../artifacts/fuji-vertical/r7/interchange.jpg) 的四座月台各有頂棚、燈帶、長椅及側面通道。下站在原有花園欄杆開口，移開花槽。兩側玻璃升降機分別走 45.67 m 和 53 m。
- [空中泊位](../../artifacts/fuji-vertical/r7/apron.jpg) 設在東翼直播棚下方，接上層平台。沿用城市的 22 m 翼展 Air Taxi，機頭朝海。未改球頂航線。

## 幾何驗證與成本

[測試](../../tests/fujiVertical.test.ts) 從車身子件量出外框，向外加 6 cm，沿兩條管線和兩座升降機每隔最多 10 cm 取樣。把附近結構的三角面轉到車身座標檢查，另查四條路徑的掃掠範圍互不重疊。初版列車出站抬頭時車尾擦月台，兩端各增加 3.3 m 直段後通過。泊位另驗機身支承及抬升 25 cm 後向海離開平台的空間。範圍限 Fuji 模型，未模擬全城航班調度。

- 銀球最小淨空 3.24 m。主鏡銀球可見樣本由 R6 的 2,055 / 2,477（83.0%）降至 2,012 / 2,477（81.2%）。翼口在 1920 × 1080 維持 63.4 px。A-fast 飛出及進場眼點最小距離為 7.69 和 6.23 m。
- [交通模型](../../src/fujiTransit.ts) 與建築共用靜態合批，四部車各保留可定位的獨立群組。合批後不含人物，39 個 mesh 增至 57 個，391,884 個三角面增至 430,296 個。沒有新增 GLB。

## 城市日夜對照

[正午全景](../../artifacts/fuji-vertical/r7/day.jpg) · [晚上十時全景](../../artifacts/fuji-vertical/r7/night.jpg) · [正午雙管](../../artifacts/fuji-vertical/r7/bay.jpg) · [晚上十時雙管](../../artifacts/fuji-vertical/r7/bay-night.jpg)

用 `npm run capture`，獨立鏡位 1440 × 810，城市 960 × 540、DPR 1、`--hide-ui --settle=1`。城市網址為 `/?fuji=vertical&hour=12&reviewTime=20&quality=low`，夜景改用 `hour=22`。近鏡加 `&shot=free&pose=-26,96,-98,15,76,42&fov=32`。全景包含 Giant Ring R8。

雲端以臨時 Playwright 設定使用 Linux Chromium 和 SwiftShader。城市載入台場後擷取首幀，略過 120 幀等待。只供靜態構圖比較，未測展場幀率。設定沒有寫入產品。
