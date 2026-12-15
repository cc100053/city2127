# Fuji B3 R13 · 銀球與室內

沿用 [R12 B](fuji-vertical-r12.md) 的雙翼、中庭及轉乘站。獨立頁預設 B，展覽仍用原版 B3。下列四組比較均為左 R12、右 R13，上排中午、下排晚上十時。

## 銀球

兩道黑槽由 15° 收至 6.6°，兩側補上銀色弧板。橫肋和斜撐跟隨新開口收窄。球徑維持 75.6 m。

![銀球日夜比較](../../artifacts/fuji-vertical/r13/globe.jpg)

玻璃不透明度由 29% 降至 18%。赤道兩層樓板邊緣加木飾和暖光，木色椅背襯托觀眾。舞台換上淺色台面，外圈保留青光，內圈用暖光框住兩位主持。

![赤道劇場日夜比較](../../artifacts/fuji-vertical/r13/theatre.jpg)

## 兩翼室內

右窗移走中央直框，兩側各留上下兩層控制廊。天花燈槽、扶手和廊板向內延伸 8 m。背牆在轉角前收口，從側面仍可望入 HAL223 夾層。中央九條測試視線穿過玻璃，到第一個實體表面均超過 8 m。

![右窗日夜比較](../../artifacts/fuji-vertical/r13/bay.jpg)

左棚換成冷藍背板，波形單條寬度由 0.78 m 減至 0.46 m，高度縮至六成。保留導播席、主播台和攝影機。

![直播棚日夜比較](../../artifacts/fuji-vertical/r13/studio.jpg)

## 全貌與場內

![上排全貌，下排場內，左日右夜](../../artifacts/fuji-vertical/r13/study.jpg)

## 全城與回望

![全城上日下夜](../../artifacts/fuji-vertical/r13/city.jpg)

30.4 秒有光球軌跡掠過赤道，30.9 秒前景軌道進入左側。保留原有鏡路。

![A-fast 上日下夜，左 30.4 秒右 30.9 秒](../../artifacts/fuji-vertical/r13/flight.jpg)

## 重現與限制

- 啟動 `npm run dev`，開啟 `/fuji-r9.html?view=globe&shape=B&hour=12&t=20&clean`。另看 theatre、bay、studio、match 和 house。960 × 540，夜間改 22。bay 是本輪新增鏡位。
- `node --experimental-strip-types tests/fujiVertical.test.ts B`。主鏡銀球可見 1,992 / 2,477（80.4%）。A-fast 相機、訪客、光球最小淨空分別為 7.69、4.21、3.16 m。的士最近 15.58 m，轉向包絡 11.72 m。
- B 合批後扣除接駁乘客為 77 個網格、482,908 個三角面，較 R12 增加 1 個網格和 5,428 個三角面。遠鏡看不到個別座席，夜間下層走廊仍較暗。未測展場幀率、預熱或實體 iPad。

全城用 `npm run capture` 擷取 `/?fujiShape=B&quality=low&reviewTime=20&hour=12`，800 × 450。回望用 `npm run clip -- r13/flight-12 --range=30.4,30.9 --fps=2 --size=640x360 '--query=fuji=vertical&quality=low&nobuild&hour=12'`，夜景改 22。沿用 [R11](fuji-vertical-r11.md) 的 Cloud Chromium 轉接方式，子頁載入前設 fujiShape=B，略過預熱與重複繪製。瀏覽器測試檢查場景狀態，影片只取兩格，不能推算連續播放效能。
