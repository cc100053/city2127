# Fuji TV 2127 · B3 R10 全城與展覽旅程

接續 [R9 #54](https://github.com/cc100053/city2127/pull/54) `9c8e540c`。rex 已驗收 R9 光影，R10 只加測試和證據。B3 仍由開發參數 `?fuji=vertical` 選用。未更改展覽預設、2027、鏡位或旅程時間，未合併。

## 飛出與回望

![日間飛出](../../artifacts/fuji-vertical/r10/flight-12-sheet.jpg)

![夜間飛出](../../artifacts/fuji-vertical/r10/flight-22-sheet.jpg)

- 範例旅程在 22.4 秒過窗。用 A-fast 從 21.9 秒看到 31.4 秒。約 28.9 秒從下方向上看見球底，30.4 秒最易同時看清銀球和兩翼。人物、四顆光球和軌道會先後經過視線。原版 ridePose 的 4.7 至 5 秒回望對應 A-fast 過窗後約 6.15 至 6.54 秒。
- 用 `npm run clip -- fuji-vertical/r10/flight-12 --range=21.9,31.4 --fps=2 --size=640x360 --sound '--query=fuji=vertical&quality=low&nobuild&hour=12'`，夜景改名及時段為 22。選項為 Q01A、Q05B、Q07C、Q09A。略過作答列印，採用原有 6 秒停留。每段含首尾共 20 格，逐格固定旅程和城市時間，聲軌 1。MP4 及 JSON 在 Git 外。
- 影片取自範例頁。另以 [瀏覽器測試](../../tests/fujiVertical.browser.mjs) 驗證大屏幕頁面。執行 `npm run dev` 後在另一終端執行 `node --experimental-strip-types tests/fujiVertical.browser.mjs`。使用和擷取工具相同的 Playwright 設定。

## 年代、窗面與路線

- 獨立 `/opening/?arrival&fuji=vertical` 的子頁載入 B3。2.5 秒相機 X 為 −59.502 m，2.75 秒穿過窗面 [−50.999, 144.4, 59.83]，4 秒落位 [−42.399, 142.1, 59.03]。
- 大屏幕 `/opening/?screen&timejump&fuji=vertical` 用頁面自己的 `openingLiveAt` 和 `openingLiveStage` 逐段驅動。A-fast 飛入第 5.2、8 秒及飛出過窗前 0.1 秒只有 2027 Fuji。過窗後 8 秒及全城主鏡只見 B3。結尾和返回待機後，2027 Fuji 恢復顯示，B3 的所有網格均離開相機圖層。測試核對兩個年代各自的模型和圖層，沒有連接實體 iPad。
- 在開發模式封鎖 `src/fujiVertical.ts` 請求，原版 GLB 成功載入，場內只有一個 Fuji 根節點。[回退畫面](../../artifacts/fuji-vertical/r10/fallback.jpg)。可用瀏覽器測試的 `--fallback-only` 重驗。
- [模型測試](../../tests/fujiVertical.test.ts) 讓波前兩次通過合批後的 B3，檢查全部網格的年代圖層、透明深度、反射和發光材質復原。街道、軌道、空中路線各曲線取 1,501 點。的士路線最近 14.53 m，轉向包絡 11.72 m。A-fast 飛出相機、訪客和光球對受測實體的最小距離分別為 7.69、4.52、7.36 m。主鏡銀球可見樣本 2,012 / 2,477（81.2%）。

## 同機主鏡

`npm run capture`，800 × 450、DPR 1、`--hide-ui --settle=1`。網址 `/?hour=12&reviewTime=20&quality=low`，B3 加 `&fuji=vertical`，夜景改為 22。全城包含 Giant Ring R8。舊版立面 GLB 2,996,532 bytes。B3 執行時生成，無新增 GLB，合批後不含人物 76 個 mesh、430,296 個三角面。

| 畫面 | 全城繪製呼叫 | 全城三角面 | 導航至首幀開始（秒） | 三個間隔 FPS |
| --- | ---: | ---: | ---: | ---: |
| [原版日](../../artifacts/fuji-vertical/r10/classic-12.jpg) | 1,552 | 7,813,016 | 19.46 | 0.072 |
| [B3 日](../../artifacts/fuji-vertical/r10/b3-12.jpg) | 1,633 | 7,163,228 | 43.44 | 0.039 |
| [原版夜](../../artifacts/fuji-vertical/r10/classic-22.jpg) | 1,553 | 7,813,017 | 31.24 | 0.037 |
| [B3 夜](../../artifacts/fuji-vertical/r10/b3-22.jpg) | 1,634 | 7,163,229 | 47.25 | 0.043 |

兩個時段均少了 649,788 個三角面，多了 81 次繪製呼叫。全城日景的銀球與背後天際線較接近，夜景的暖窗更易辨認。

Linux Cloud、4 vCPU、Chromium SwiftShader、Three r180。臨時 Playwright 轉接器等台場載入後才繪製。全城取四幀的開始時間，以 3 除以首尾秒差，含首次編譯，未採用預設按 120 幀計算的畫布 FPS。影片和開場略過預熱及重複畫格，按指定時點渲染。錄影和測試同時使用 CPU，各次負載不同。這些短樣本無法判斷展場硬件的即時流暢度。

## 待驗收

- 請 rex 看兩段回望時，訪客、光球和軌道經過銀球的時機，以及全城夜景的銀球與右窗辨識度。R9 的左下商店和廣場踏燈仍以近鏡較清楚。
- 2 fps 只能判斷取景和時序，未驗證每一格的玻璃遮擋。展場需以目標解像度及實際品質設定驗證首次預熱、連續兩輪旅程、iPad 連線及即時幀率。切換展覽預設和合併待另行決定。
