# Fuji B3 R15.5 · 兩翼平台用途

跟進 rex 對 [R15](fuji-vertical-r15.md) 的意見，先處理兩翼平台看似空板、難以辨認用途的問題。沿用 B，展覽預設和飛行鏡路不變。以下左右按 match 鏡位。

## 左 Gemini 00，右 R15.5

![目標和實景](../../artifacts/fuji-vertical/r15-5/target.jpg)

## 左 R15，右 R15.5

![同鏡位中午](../../artifacts/fuji-vertical/r15-5/before-after.jpg)

兩翼共 14 個玻璃空間，包含取代舊櫥窗和封閉機房的部分。正面留 4 m 闊入口，玻璃轉入側牆，窗後留空間放櫃枱、座位及展品。較高的室內有夾層、欄杆和橫向遮陽板。外側欄杆跟隨左翼樓板的伸出幅度，保留接駁通道。

## 室內近鏡

左上候機廳、右上訊號展廊、左下新聞製作室、右下咖啡吧。顯示屏用抽象色帶表示資訊。沿用城市人物系統，加十個露台座位、兩個製作室工作位和四個站立訪客位置，出現人數隨時段變化。

![四個平台近鏡](../../artifacts/fuji-vertical/r15-5/interiors.jpg)

## 同鏡位比較

以下每組上排 R15，下排 R15.5。左至右為 12、18、22 時。中午可看樓板和退台，入夜可看室內的冷暖分區。全貌仍難辨認細小的器材，需配合近鏡判斷。

### 左翼 · 直播棚下方

地台咖啡吧往上依次是展廊、咖啡座、新聞製作室。空中的士後方設有候機廳和階梯座位，上一層在直播棚下方另設製作空間。

![lounges](../../artifacts/fuji-vertical/r15-5/lounges.jpg)

### 右翼 · 花園及觀景層

入口上方設展廊，低層有咖啡吧。保留四級花園與折返樓梯，最上級連接製作室。轉乘層加觀景階梯及訊號展廊，再上一層設咖啡吧。海側窗上方的小平台改成剪接室。

![galleries](../../artifacts/fuji-vertical/r15-5/galleries.jpg)

### 翼頂 · 退台製作室

左翼頂部兩塊深色封板換成玻璃製作室和退台咖啡座。上層入口前留出樹盆、花槽及雙人座。

![rooftop](../../artifacts/fuji-vertical/r15-5/rooftop.jpg)
![terraces](../../artifacts/fuji-vertical/r15-5/terraces.jpg)
![match](../../artifacts/fuji-vertical/r15-5/match.jpg)

## 重現與驗證

用 npm run dev 和 npm run capture，960 × 540，`/fuji-r9.html?shape=B&view=match&hour=12&t=20&clean`。全貌及分區可換 lounges、galleries、rooftop、terraces，時段另有 18 和 22。四張近鏡用 departures、exhibits、newsroom、coffee。全城預覽仍限開發模式加 `fujiShape=B`。

- 模型測試逐個門口檢查三條視線，從門外 2.5 m 至門內 6 m，並驗證人物落腳、座位、接駁車及的士淨空。
- B 合批後扣除接駁乘客共 78 個網格、488,750 個三角面，較 R15 多 90 面。無圓角的橫檔改用普通方盒，新增小屋頂用較少的圓角分段。
- 主鏡銀球可見 1,986 / 2,477（80.2%），較 R15 少 6 個樣本。A-fast 相機、訪客和光球最小淨空分別為 7.69、4.21、3.16 m。
- Cloud Chromium 略過預熱及重複繪製。獨立鏡位用固定時間，瀏覽器流程檢查場景狀態。未測展場幀率、預熱和實體 iPad。視覺待 rex 確認。

## 下一輪 polish

建議先用 match 和 lounges 檢查左翼下層的退台深度。目標圖在展廊和看台之間留出更多露天空間，現版幾層前緣仍接近。平台方向確認後再做 R16，調整玻璃透光、室內材質及銀球反射。
