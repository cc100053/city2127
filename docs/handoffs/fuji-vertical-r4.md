# Fuji TV 2127 · B3 R4 雙磁環與接駁艙

2026-12-14 · 由 [R3 #47](https://github.com/cc100053/city2127/pull/47) 的 `bc06330` 延續。模型及動作 `f63e5ac`，之後調整球內檢視鏡位。只在 DEV 啟用，保留展覽預設、2027、原路線和窗錨。待 rex 審閱。

![接駁艙和球底艙門](../../artifacts/fuji-vertical/r4/dock.jpg)

[01 參考](../../artifacts/fuji-vertical/targets/01-sphere.jpg) · [R3 全貌](../../artifacts/fuji-vertical/r3/study.jpg) · [R4 全貌](../../artifacts/fuji-vertical/r4/study.jpg) · [銀球及兩翼](../../artifacts/fuji-vertical/r4/globe.jpg) · [磁環正面](../../artifacts/fuji-vertical/r4/magnet.jpg)

## 從圓站到球內劇場

採用場景原則 E1。六人從天橋圓站同乘一艘透明艙，穿過球底抵達下層環廊，從另一側下艙。以 [glass_lift 和 pedestrians](../../asset/models/LIBRARY.md) 為出發點，配合圓形開口改成無井道的磁浮設定。乘客沿用城市人物系統。球體固定，沒有吊索、支架、固定接橋或光柱。

啟動 `npm run dev`，開 [fuji-r4.html](../../fuji-r4.html)。按播放或拖曳時間軸，讀數為艙內地板的世界高度。用 `?view=dock&t=10.4&clean` 逐秒檢查。時間以城市時鐘為準，減少動態時城市將艙停在下站。檢視器預設暫停，可手動重播。

| 秒 | 動作 | 檢視器 view |
| --- | --- | --- |
| 0–4 | 兩列乘客從西門登乘 | [station](../../artifacts/fuji-vertical/r4/station.jpg)、[board](../../artifacts/fuji-vertical/r4/board.jpg) |
| 4–6 | 西門關閉，停定一秒 | board |
| 6–15 | 上升 33.83 m。球底雙扇在 7–9 秒打開，13–15 秒收合 | [ride](../../artifacts/fuji-vertical/r4/ride.jpg)、[dock](../../artifacts/fuji-vertical/r4/dock.jpg)、[section](../../artifacts/fuji-vertical/r4/section.jpg) |
| 15–20 | 停定後東門和月台閘同步開啟，六人下艙轉身 | [landing](../../artifacts/fuji-vertical/r4/landing.jpg) |
| 20–40 | 同一批乘客回乘，降回圓站並離艙，銜接下一週期 | 反向檢查以上視角 |

![往返每秒一格，從左至右](../../artifacts/fuji-vertical/r4/sequence.jpg)

獨立檢視器以滑桿逐幀取樣，1280 × 720、24 fps、960 幀。依序在 5.7、9.4、10.9、13.5 秒切換登乘、升降、艙門、剖面和到站，回程倒序。剖面及磁環檢視使用近裁切，城市不裁切。現階段是固定六人往返的機械示範，球體微浮、磁環動畫及其餘交通排程留待後續輪次。

## 尺寸與驗證

- [雙磁環和圓站](../../src/fujiStation.ts) 分別以球心軸和天橋中心定位。兩側各有兩道發光環與 24 塊分段金屬件。為露出西磁環，收回會場內側牆面及樓板，保留 HAL223 外窗與偏心淨口。兩側 48 條取樣射線首先命中發光面。
- [接駁艙](../../src/fujiLift.ts) 直徑 5 m、高 3.2 m。下站艙內地板 Y 78.17，球底 Y 97.2，上站 Y 112。艙門環口半徑 3 m，月台內緣半徑 2.56 m。上站在艙離開前先關閘。兩個高度都由同一時鐘控制，乘客位置逐幀由絕對時間求得。
- [幾何測試](../../tests/fujiVertical.test.ts) 每 0.1 秒查一次，共 401 次。檢查六個人物實例的位置、落腳面、1.95 m 頭頂空間、相互距離、艙門及閘門時序。17 條向上射線驗完整通道，兩側另在三個高度橫向驗證開關。覆蓋合批後的動作、重播及減少動態模式。這是模型淨空檢查，未作工程或載重驗證。
- 主鏡理想球投影的可見樣本由 R3 的 2,009 增至 2,085 / 2,477（81.1% → 84.2%），只計 Fuji 本體遮擋。翼口投影維持 63.4 px（1920 × 1080），靜態塔體及周圍構件至球殼的保守餘量 4.78 m，球頂的士餘量 2.82 m。A-fast 飛出、進場眼點最少 8.00、7.10 m。
- 不含人物的合批模型由 R3 的 11 個 mesh、209,630 面，增至 32 個 mesh、239,826 面，當中 13 個 mesh 屬靜態部分。沒有新增 GLB。

## 城市同鏡

[日景](../../artifacts/fuji-vertical/r4/day.jpg) · [夜景](../../artifacts/fuji-vertical/r4/night.jpg) · [飛出回望](../../artifacts/fuji-vertical/r4/flight-sheet.jpg)

使用 `npm run capture -- --size=960x540 --settle=1 --hide-ui`，網址 `/?fuji=vertical&hour=12&reviewTime=20&quality=low`，夜景改 22。macOS Chrome 158、Three.js r180、DPR 1。日／夜分別 2,009／2,010 次繪製、7,953,289／7,953,290 面。截圖時 9.8／14.1 FPS，同機並行測試及錄影，只作短樣本。未測展覽機。

飛出回望用 `npm run clip -- r4/flight --range=21.9,30.4 --fps=4 --size=960x540 '--query=fuji=vertical&quality=low&nobuild'`，35 幀。主鏡下接駁艙很小，部分角度有前方交通管遮擋，近鏡以獨立檢視器為準。
