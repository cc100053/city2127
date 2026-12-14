# Fuji TV 2127 · B3 R3 銀球劇場

2026-12-14 · 從 [R2 #43](https://github.com/cc100053/city2127/pull/43) 的 `45b6561` 延續，已同步 main `a086090`。模型、觀眾及測試見 `250fcc5`。沿用 DEV 選項，展覽預設、2027 和正式鏡頭不變。待 rex 審閱。

![銀球正面](../../artifacts/fuji-vertical/r3/globe.jpg)

[01 目標](../../artifacts/fuji-vertical/targets/01-sphere.jpg) · [R2 全貌](../../artifacts/fuji-vertical/r2/study.jpg) · [R3 全貌](../../artifacts/fuji-vertical/r3/study.jpg) · [主鏡方向](../../artifacts/fuji-vertical/r3/hero.jpg) · [球底剖面](../../artifacts/fuji-vertical/r3/section.jpg)

## 從外面看到甚麼

[球體生成器](../../src/fujiTheatre.ts) 沿用世界米制球心和 75.6 m 直徑，銀殼分成 24 個經向區間，兩條縱槽露出橫肋與斜撐。赤道玻璃由球心下 7 m 至上 9 m，下層另留 3 m 高的環窗。玻璃跟隨球面，單面透明，不寫入深度。原有灰模磁環和接駁艙保留。

![隔窗看舞台](../../artifacts/fuji-vertical/r3/theatre.jpg)

三排階梯觀眾席環繞直徑 18 m 的舞台。兩位主持人在發光波形前交談。128 個觀眾位置、上下層 48 個交談位置和四條弧形步道交給城市共用人物系統，出席人數隨時段和人流變化。波形是固定佈景。

![場內](../../artifacts/fuji-vertical/r3/house.jpg)

## 檢查與重播

- 執行 `npm run dev`，到 [fuji-r3.html](https://github.com/cc100053/city2127/blob/bc06330604aa073d444dd65a8fbde1d938bf713f/fuji-r3.html) 切換視角。獨立檢視器以正午、時間 20 秒和 crowd 1 定格。可用 `?view=globe&clean`、`?view=theatre&clean` 和 `?view=house&clean` 檢查球殼、窗帶與場內。
- [幾何測試](../../tests/fujiVertical.test.ts) 從海灣方向穿過玻璃，檢查到座位上方的視線和至少 10 m 深的舞台。沿步道向下查樓板。從球頂泊位向下命中球冠。球底以半徑 3 m 的環口取代封板，從接駁艙中心及半徑 2.5 m 的 16 個周邊點向上探至球底以上 3.2 m。完整艙門與登乘行程留到 R4。
- R2 和 R3 的主鏡理想球投影都有 2,009 / 2,477 個樣本不受其他 Fuji 構件遮擋（81.1%）。翼口水平間距 63.4 px（1920 × 1080）。這項量度不計全城遮擋或玻璃透光。右窗仍擋着部分球緣。球頂的士轉向包絡外餘 2.82 m。
- 合批樓體由 R2 的 6 個 mesh、155,330 面變為 11 個 mesh、209,630 面，不含共用人物。沒有新增 GLB。
- [日景](../../artifacts/fuji-vertical/r3/day.jpg) 和 [夜景](../../artifacts/fuji-vertical/r3/night.jpg) 使用 `npm run capture -- --size=960x540 --settle=1 --hide-ui`，網址 `/?fuji=vertical&hour=12&reviewTime=20&quality=low`，夜景改 22。macOS Chrome 158、Three.js r180、DPR 1。日／夜分別 1,978／1,979 次繪製、7,915,741／7,915,742 面，截圖時讀數 14.1／13.6 FPS。同期在跑其他檢查，只作本機短樣本。未測展覽機。
- 飛出至回望使用 `npm run clip -- r3/flight --range=21.9,30.4 --fps=8 --size=960x540 '--query=fuji=vertical&quality=low&nobuild'`。共 69 幀，依展覽時鐘逐幀擷取，沒有量度即時播放幀率。回望時彩色光球會短暫遮住劇場。遠景只能辨認窗帶，人物細節請看近鏡。

![穿窗回望](../../artifacts/fuji-vertical/r3/flight-sheet.jpg)
