# Fuji B3 R20 · 最終整合：B 成為展覽預設

接續 [R19](fuji-vertical-r19.md)。#56（R11–R19）已合併到 main `595795ad`。rex 2026-12-15 選擇把 B 設為展覽預設。

## 改動

- `src/odaibaScene.ts`：2127 富士大樓預設 B。`?fujiShape=original` 退回 R10 原版 B3，展覽建置亦有效。A 只限開發模式。`?fuji=classic` 不變。
- `opening/opening.js`：`/opening/` 轉交 `fujiShape` 給城市頁。之前沒有轉交，opening 內加 `fujiShape=B` 不會生效。

## 對照 Gemini 目標

由左至右為目標、原版、B。由上至下為 00 全貌 12 時、04 夜景 22 時、01 銀球 18 時、02 花園（B 的左右翼平台）、03 海側窗（B 的日夜）。

![目標對照](../../artifacts/fuji-vertical/r20/targets.jpg)

## 全城：A-fast 回望及 hero

左原版，右 B。由上至下為 30.4 秒、30.9 秒、42 秒 hero。800 × 450，`quality=low`。

![12 時](../../artifacts/fuji-vertical/r20/city-12.jpg)

![22 時](../../artifacts/fuji-vertical/r20/city-22.jpg)

## 效能（Mac mini M6，4K，headed，ANGLE Metal）

`scripts/perfBaseline.mjs --size=3840x2160 --headed`，B 用 `fujiShape=B` 的臨時副本。數據在 Mac 的 `~/city2127-evidence/r20/`。

| 狀態 | 原版 FPS | B FPS | 三角形 | draw calls |
| --- | --- | --- | --- | --- |
| 2027 hero | 60 | 60 | 1.914 M（相同） | 351（相同） |
| 2127 hero | 40.1 | 40.9 | 12.28 → 12.34 M | 3615 → 3600 |
| ride 4 s | 47.3 | 46.1 | 10.36 → 10.43 M | 1479 → 1470 |
| ride 7 s | 50.7 | 50.1 | 10.24 → 10.40 M | 1494 → 1496 |
| ride 11 s | 60 | 60 | 7.74 → 7.75 M | 960 → 932 |

兩形差距在量度波動之內。第 2、3 輪兩形同樣下跌，當時背景有另一個 Chrome 佔用約 40% CPU。B 多 7 張貼圖、3 個 shader program。載入到 `cityTimeJump` 出現兩形同為 1.6–1.7 秒（Vite 已暖）。

## 驗收

- 通過：`npm test`、`tsc`、B 模型測試、docsGuard；全城載入、穿窗、A-fast、hero 無頁面錯誤（Cloud Chromium 逐格）。
- 待改：全城內 B 的銀球偏暗、偏啡。日間 30.4 秒可見固定環境圖的下半（廣場啡色）佔滿球面，與目標 01 的亮銀不同。獨立檢視器影響較小。
- 未驗：實體 iPad、展場 4K 電視、完整 journey 預熱時間（cloud 軟件渲染約 7.6 分鐘，不能代表展機）。
