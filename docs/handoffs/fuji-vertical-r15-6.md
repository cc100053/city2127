# Fuji B3 R15.6 · 雙翼退台花園與斜梯

rex 視覺審查，接續 [R15.5](fuji-vertical-r15-5.md) 的 `519cb1b1`。分支 `codex/fuji-b3-r11` 起點與 PR #56 一致，當時領先 main `7aa709e5` 十個提交。只調整 B，展覽預設及飛行鏡路不變。左右以 match 鏡位為準。

## 目標與實景

左列為 Gemini 00、02，右列為 R15.6 的 match 和 garden。下排比較花園層次，兩個鏡位角度不同。目標的植栽帶更連續，現版仍能看出獨立樹盆。

![全貌與花園對照](../../artifacts/fuji-vertical/r15-6/target.jpg)

## 左 R15.5，右 R15.6

![全貌](../../artifacts/fuji-vertical/r15-6/match.jpg)

左翼展廊、咖啡座及新聞製作室三塊樓板的前緣由同一線改成逐層退後 13 m。製作室往後移 7 m，外緣新增樹群和花槽。兩道 3.6 m 闊的斜梯反向連接三層，每道跨高 22 m，分八段，中間有七個休息平台。梯頂從玻璃欄杆開口轉入步道。

![左翼](../../artifacts/fuji-vertical/r15-6/lounges.jpg)

右翼四級花園由每級退後 8 m 改成 10、10、11 m。中間兩層各從相反一側收窄 4 m，讓咖啡座與樹群左右錯開，避開地界及升降機。保留原有三道折返梯、接駁閘口和上層製作室。下方咖啡吧所在樓板向海伸出 9 m。

![右翼](../../artifacts/fuji-vertical/r15-6/galleries.jpg)

## 樓梯和使用空間

上排左翼斜梯、右翼花園梯，下排新聞製作室及露天咖啡座。新增 flights 檢視角度，newsroom 和 cafe 跟隨新位置。

![樓梯與座位](../../artifacts/fuji-vertical/r15-6/details.jpg)

## 日暮夜

由上至下為 match、lounges 和 galleries。左至右為 12、18、22 時。

![全貌和雙翼日暮夜](../../artifacts/fuji-vertical/r15-6/hours.jpg)

## 重現與驗證

以 npm run dev 和 npm run capture 在 Cloud Chromium 擷取 1280 × 720 固定畫面。使用 `/fuji-r9.html?shape=B&view=match&hour=12&t=20&clean`，替換 view 和 hour。近鏡用 flights、stairs、newsroom、cafe，花園用 garden。全城開發模式加 `fujiShape=B`。

- 模型測試檢查實際樓板前緣及橫向錯位，逐級檢查踏面承托、高差、方向、梯頂和梯腳。另驗證欄杆、樹冠、訪客、門口、升降機及空中的士淨空。
- 主鏡銀球可見 1,986 / 2,477（80.2%）。A-fast 相機、訪客及光球最小淨空分別為 7.69、4.21、3.16 m，與 R15.5 一致。
- 扣除接駁乘客後仍為 78 個網格。下層樹冠沿用較輕的葉簇網格，細小圓柱和樓板底部倒角減少分段，合計 480,442 個三角面，較 R15.5 少 8,308 面。
- 瀏覽器通過載入失敗回退、穿窗、時間波和返回 2027。測試在開場子頁指定 B，略過預熱和重複繪製以檢查場景狀態。未量度展場幀率或測試實體 iPad。

## 下一輪 polish

先由 rex 審閱兩翼錯落及梯段比例。確認後建議 R16 對照 Gemini 01、04，優先改善銀球反射，以 globe、match 日暮夜及 A-fast 30.4 秒回望確認高光和輪廓。
