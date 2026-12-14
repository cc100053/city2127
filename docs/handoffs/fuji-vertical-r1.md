# Fuji TV 2127 · B3 R1 空間審閱

2026-12-14 · [草稿 #42](https://github.com/cc100053/city2127/pull/42) 以 main `88da065c` 為底，帶入 [#39](https://github.com/cc100053/city2127/pull/39) 的[五圖和計劃](fuji-vertical.md)。灰模 `d9a8c2fb`，窗後封板 `c3bad861`。只供 rex 判斷比例。未進 R2、未改展覽預設、未合併。

![B3 灰模斜視](../../artifacts/fuji-vertical/r1/study.jpg)

[00 指定圖](../../artifacts/fuji-vertical/targets/00-B3-master.jpg) · [正面](../../artifacts/fuji-vertical/r1/front.jpg) · [西面](../../artifacts/fuji-vertical/r1/side.jpg) · [俯視](../../artifacts/fuji-vertical/r1/plan.jpg) · [接駁艙剖面](../../artifacts/fuji-vertical/r1/section.jpg)

**先看右窗和兩翼。** 面海正視時左高右低。現有窗朝西，所以正面只看到短邊，整幅外窗在西面。比 00 更窄高，左棚較厚，右上部退得較深。主鏡能見球心，但右翼擋住右側球緣。建議先決定是否保留這個不對稱，或將右翼玻璃轉角延伸到正面。鏡頭及窗錨維持原位。

## 尺寸與淨空

[Three.js 灰模](../../src/fujiVertical.ts) 只做此地標的輪廓，重用 cityRig 的面材、合批和現有行人。世界原點 [0,0,0]，Y 向上，負 Z 向海，1 單位 1 m。球心經 civicAt 換算一次，球半徑乘一次 CIVIC.k。根節點無縮放。尚未輸出 GLB 或 blend，無檔案大小。下輪若改用本地座標匯出，須避免再套一次縮放。

| 部位 | 世界尺寸或量度（m） |
| --- | --- |
| 全棟包圍盒 | X −75 至 130.50，Y −0.20 至 207.89，Z 22 至 107.05。地台 198 × 84，頂面 0.40。 |
| 分翼 | 左、右最高點 207.89、193.89。內尖 X 28.95、−9.05，水平開口 38。 |
| 銀球 | 中心 [13.95,135,69.25]，直徑 75.60，頂 172.80，底 97.20。扣除球殼和艙門後，周圍灰模保守淨距 3.34。既有球頂泊位 Y 176.85。 |
| 接駁 | 圓站直徑 24，站面 Y 78。艙直徑 5、高 3.2，停站時頂 81.2。門底 96.95，可升 15.75。三者共 XZ [13.95,69.25]。兩側行人停於距軸 6，距艙邊 3.5，保留 2 m 頭部空間。 |
| HAL223 | 外層玻璃 48 × 20，錨 [−50.999,143,59.83]，法線 [−1,0,0]。淨口局部 X [−4.31,1.31]、Y [−2.24,5.99]，5.62 × 8.23。 |
| 空中的士 | 首版西翼包圍盒距航線約 5.67。收短 8、退後 6 後，全程最小 13.35。22 m 翼展機型轉向包絡半徑 11.72，餘約 1.64。 |
| 地面與外線 | 拱腳 b 至地台邊扣半徑餘 14.5。路、軌道、架空步道、環線飛行中心線至灰模包圍盒最小約 50.06、39.41、16.80、135.13。現版 Aqua City 已換廣場，原兩橋已撤。地台前緣仍要接實際鋪地。 |

[幾何測試](../../tests/fujiVertical.test.ts) 用未合批部件的世界包圍盒，管道對銀球另用三角面。每條道路及軌道取 1,501 點。的士循 dockMotion 取完整 40 秒，每秒 30 點，包含落位、轉向及離站。量度針對周邊建築，未驗起落架接觸。球、艙暫時靜止，對接鎖定和載客容量留待機械輪。底層圓台只標劇場範圍，未下沉。管道僅為交叉走向，未做車站、車輛及全程掃掠。花園、翼肋、室內和照明尚未細化。

## 鏡頭

`npm run dev` 後開 [/fuji-r1.html](../../fuji-r1.html) 切換視圖，`?view=front&clean` 隱藏導覽。城市用 `/?fuji=vertical&hour=12&reviewTime=20`，刪除 fuji 參數回到舊版。開場分別用 `/opening/?arrival&fuji=vertical` 和 `/opening/?screen&timejump&fuji=vertical`，自訂 city URL 時由該 URL 指定版本。

穿窗前後 26 m 內分段包住眼點通往四角的整個視錐，另以合批後的九條射線驗透明玻璃。進場 0–4 秒和飛出 0–6 秒各取 1,201 點。眼點距實體至少 6.77、7.18 m。Q01A–Q04A 樣本中，人物中心距實體至少 2.66 m，四光球扣半徑後至少 7.11 m。此項未涵蓋人物肢體及所有答案。主鏡及 ridePose 4.70、4.85、5.00 秒對球心的射線在 B3 最先碰到銀球，城市其他物件另看實拍。

- 獨立 arrival 走 hologram 路線。[2.25 秒](../../artifacts/fuji-vertical/r1/recess.jpg) · [2.75 秒過窗](../../artifacts/fuji-vertical/r1/through.jpg) · [3.2 秒](../../artifacts/fuji-vertical/r1/after.jpg) · [4 秒落位](../../artifacts/fuji-vertical/r1/land.jpg)。子頁回報 vertical，首個透明面 X −50.99900055。首版窗後見天空和球殼，已加背牆並重拍 2.25 秒。現有會場投影只覆蓋原淨口，大框內仍看到小矩形邊界，留待 R5 設計兩側夾層。
- 展覽用 [A-fast](../../opening/cameraV2.js)。子頁有 `rotation&nopanel&venue&jump=…&fuji=vertical` 且只有一個 vertical。入場看 [2027 的 4 秒](../../artifacts/fuji-vertical/r1/inside.jpg)，5.2 秒才過窗，8 秒落位。飛出以 journey 開始計 [6.15 秒](../../artifacts/fuji-vertical/r1/outbound.jpg) · [6.4 秒過窗](../../artifacts/fuji-vertical/r1/cross.jpg) · [7 秒](../../artifacts/fuji-vertical/r1/away.jpg)。穿越點量得 [−50.999,143,59.83]。A-fast 各取 1,201 點，進出眼點距離下限 6.77、8.00，人物中心 4.72，光球外緣 7.83 m。
- 回望要分清時間軸。A-fast 過窗後 [4.7 秒](../../artifacts/fuji-vertical/r1/look.jpg) 和 [5 秒](../../artifacts/fuji-vertical/r1/look5.jpg) 畫面仍向列車，球心在畫外。原 ridePose 的 4.7、5 秒節拍換成 A-fast 約 6.15、6.54 秒。沒有為了構圖改鏡頭。
- 強制中止載入 `src/fujiVertical.ts`，場景只出現一棟舊版主體（12 個子節點）。舊版玻璃 GLB 及其程序回退仍用原路徑。2027 資產、Giant Ring R8 及舊測試未改。
