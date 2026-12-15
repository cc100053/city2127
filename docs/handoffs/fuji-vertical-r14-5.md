# Fuji B3 R14.5 · 五張目標與實景

以 [R14](fuji-vertical-r14.md) 的 B 為基準。**R15 先改翼頂和樓板收邊**。主鏡看得見大輪廓，近鏡卻看不出白色外殼如何分板、轉角和落在柱頭上。這些接點橫跨兩翼，日暮都能看見，毋須再改輪廓。

## 左 Gemini 目標，右 R14

視角按部位配對。目標 02 包含右窗和花園，實景用較廣的 terraces 看退台。目標 03 是整面長窗，實景 bay 是面海轉角窗，窗寬和透視不同。

![00 全貌](../../artifacts/fuji-vertical/r14-5/target-00.jpg)

00 · match 的頂翼側面和樓板邊緣近乎連續白帶。先沿弧線收邊，樓板按直線長度分段。

![01 銀球](../../artifacts/fuji-vertical/r14-5/target-01.jpg)

01 · globe 的銀板反光較平均，黑槽和赤道之間欠天空與鄰翼的倒影。留給 R16，保留現有開口。

![02 退台](../../artifacts/fuji-vertical/r14-5/target-02.jpg)

02 · terraces 可見樹冠集中在前排，柱頭與板底同色，分叉不明顯。加強斜撐與柱箍，保留樹盆和步道。

![03 海側窗](../../artifacts/fuji-vertical/r14-5/target-03.jpg)

03 · bay 兩側已有控制廊，幕牆仍缺對應樓層的橫框。限制在兩側，中央保留兩層通高。室內人物和工作場景留給 R17。

![04 夜景](../../artifacts/fuji-vertical/r14-5/target-04.jpg)

04 · match 夜間的暖光集中在銀球和入口，兩翼室內及退台下層暗。R16 先看玻璃透光，R19 再判斷需要補光的位置。

## 同鏡位由左至右 12、18、22 時

用 npm run capture，960 × 540，開啟 `/fuji-r9.html?view=match&shape=B&hour=12&t=20&clean`。以下每組上下兩行依次為圖說中的鏡位。新增 entry 和 blade 兩個透視鏡位。

![match 和 globe](../../artifacts/fuji-vertical/r14-5/match.jpg)
![studio 和 bay](../../artifacts/fuji-vertical/r14-5/studio.jpg)
![terraces 和 garden](../../artifacts/fuji-vertical/r14-5/terraces.jpg)
![stairs 和 entry](../../artifacts/fuji-vertical/r14-5/stairs.jpg)
![podium 和 blade](../../artifacts/fuji-vertical/r14-5/podium.jpg)

## 全城與 A-fast 回望

全城上日下夜，800 × 450。用 `/?fujiShape=B&quality=low&reviewTime=20&hour=12`，夜間改 22。城市遠鏡仍能辨認兩翼間的銀球，退台細節在這個距離難以分辨。

![全城日夜](../../artifacts/fuji-vertical/r14-5/city.jpg)

回望上日下夜，左 30.4 秒光球軌跡掠過赤道，右 30.9 秒軌道進入左邊前景。保留現有鏡路。

![回望日夜](../../artifacts/fuji-vertical/r14-5/flight.jpg)

以 Cloud Chromium 逐格擷取 R14 模型。回望用 `/opening/?timejump&capture&fresh&mute&answers=Q01A,Q05B,Q07C,Q09A&fuji=vertical&nobuild&quality=low&hour=12`，夜間改 22。子頁初始化前加 `fujiShape=B`，640 × 360，以 openingSeek 定位。全城直接取繪製完成的畫布，回望截取包含光球的完整頁面。

`node --experimental-strip-types tests/fujiVertical.browser.mjs` 驗證載入失敗回退、穿窗、時間波和返回 2027。沿用 Cloud 轉接方式，略過預熱和重複繪製，測試讀取場景狀態。這些結果不能推算展場幀率。
