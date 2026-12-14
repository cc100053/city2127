# 台場 2027 居民造型預覽

在專案根目錄執行 `npm run dev`，前往 [/review2027/](/review2027/)。按上方按鈕切換角度，左右拖曳可同時旋轉六組人物。海濱步道沿用 Resident Studio 的示意場景（e068bce4），方便比較遠景輪廓。

- `cast.js` 沿用 `src/guestResident.ts` 海風頭部及比例。六款成人加一款小朋友，家庭組合在 `view.js` 排位。人物以公尺為單位，面向 +Z。
- `node --experimental-strip-types review2027/check.mjs` 檢查五種步幅下的身高和鞋底接地。

## 城市試行

在開發伺服器前往 [/review2027/city.html](/review2027/city.html)。按「全景」「商場」「海濱」「親子」「跑步」切換鏡頭，拖曳旋轉，滾輪縮放，按「暫停」可逐處檢查。加上 `?still` 隱藏按鈕並停在第 8 秒。此頁載入展覽相同的三份台場 GLB 及 `createMovers2027`，使用獨立鏡頭、日光及簡化海面。正式大屏幕沿用展覽鏡頭、時鐘及時空切換。

- `src/movers2027.ts` 將地圖上跨樓層的行人路線拆開。海濱公園圓環依照 `marine_site.py` 的中心及甲板高度分道。
- `src/residents2027.ts` 在載入時取樣八個步態。每款近遠各一批，85 米外使用簡化網格。親子共用位置、步速及縮放。
- `node --experimental-strip-types tests/movers2027.test.ts` 檢查路面覆蓋、六款分布、前後跳時和遠近切換。路面抽查的容差為兩米，沒有逐幀檢查全城每一對行人是否碰撞。
