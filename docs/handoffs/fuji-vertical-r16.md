# Fuji B3 R16 · 銀球反射與玻璃

rex 視覺審查。接續 [R15.6](fuji-vertical-r15-6.md) 的 `23ca001d`，與 PR #56 分支 `codex/fuji-b3-r11` 開工時一致，領先 main `7aa709e5` 十一個提交。沿用 B 的退台、樓梯和鏡路。展覽預設、原版及 A 的材質設定不變。

## Gemini 01、04 與 R16

左列為目標，右列為獨立檢視器的 globe 中午和 match 夜景。目標夜景的兩翼輪廓更亮，劇場內層亦較豐富。現版仍保留一點集中的白色高光。

![目標與實景](../../artifacts/fuji-vertical/r16/target.jpg)

## 銀球近鏡

左 R15.6，右 R16。上排中午，下排夜景。

![銀球日夜](../../artifacts/fuji-vertical/r16/silver.jpg)

- 原來每三列外殼就有一列用普通銀灰色，反射在板縫中斷。現在面板和骨架兩邊的收口共用一種合金，金屬度 0.94、粗糙度 0.17，保留分板縫和露出的支架。
- B 首次載入時在記憶體產生一張 512 × 256 浮點環境圖。上半部是海灣天空，兩側以窗格、簷邊及燈帶近似兩翼，下半部模擬平台暖色反光。反射隨視角移動，亮度跟城市時鐘變化。這張圖不會反映車輛、訪客的即時位置，沒有新增即時燈光或反射相機。
- 赤道單面玻璃的不透明度由 0.18 調至 0.36，讓窗帶連成一圈。兩翼雙面幕牆和欄杆共用不透明度 0.16 的玻璃。白色外緣改用較霧面的陶瓷，減低劇場樓層邊緣的橙光，加強冷色直播棚與暖色商店的對比。

## 日暮夜比較

各組上排 R15.6，下排 R16。左至右為 12、18、22 時。

![globe](../../artifacts/fuji-vertical/r16/globe.jpg)
![match](../../artifacts/fuji-vertical/r16/match.jpg)
![studio](../../artifacts/fuji-vertical/r16/studio.jpg)
![bay](../../artifacts/fuji-vertical/r16/bay.jpg)

## A-fast 回望

左 30.4 秒，右 30.9 秒。上排日間，下排夜間。光球掠過赤道，之後軌道進入前景，保留原有遮擋和鏡路。

![A-fast 日夜回望](../../artifacts/fuji-vertical/r16/flight.jpg)

## 重現及驗證

- 獨立檢視器用 npm run dev 和 npm run capture，1280 × 720。由 `/fuji-r9.html?shape=B&view=globe&hour=12&t=20&clean` 切換 view 和 hour。兩版共 24 張固定畫面，沒有頁面錯誤。
- 回望用 `/opening/?timejump&capture&fresh&mute&answers=Q01A,Q05B,Q07C,Q09A&fuji=vertical&nobuild&quality=low&hour=12`，夜間改 22。Cloud Chromium 在城市子頁載入前加 `fujiShape=B`，用 openingSeek 定位，800 × 450 擷取城市和光球兩層。略過預熱和重複繪製，未測展場幀率及實體 iPad。
- B 合批後扣除接駁乘客共 77 個網格，較 R15.6 少一個，三角面維持 480,442。主鏡銀球可見 1,986 / 2,477（80.2%）。模型測試檢查面板材質一致、反射圖共用、雙翼陶瓷與共用材質分離、玻璃日暮夜亮度和時間倒帶。
- 原版、A、B 模型測試及建置通過。瀏覽器流程在 Cloud 略過預熱及重複繪製，確認載入失敗回退、穿窗、時間波及返回 2027。A-fast 日夜回望另行繪製指定畫格。

## 下一輪 polish

R17 建議先做赤道劇場和左翼露台的人物互動。globe 日景仍見座席排列整齊，左翼斜梯的休息平台也較空。先看 house、flights 和 lounges 的近鏡，再用 match 和 A-fast 30.4 秒確認人物沒有遮住動線。待 rex 確認後另行開始。
