# 台場 2027 居民造型預覽

在專案根目錄執行 `npm run dev`，前往 [/review2027/](/review2027/)。按上方按鈕切換角度，左右拖曳可同時旋轉六組人物。海濱步道沿用 Resident Studio 的示意場景（e068bce4），方便比較遠景輪廓。

- `cast.js` 沿用 `src/guestResident.ts` 海風頭部及比例。六款成人加一款小朋友，家庭組合在 `view.js` 排位。人物以公尺為單位，面向 +Z。
- `node --experimental-strip-types review2027/check.mjs` 檢查五種步幅下的身高和鞋底接地。
- 這一版只供造型評審，展示固定姿勢。正式城市的人群、路線、動畫與效能設定維持原狀。
