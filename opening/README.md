# 會場開場 demo（掃描／全息）

> **2026-12-09 注記：** `opening/` 現時亦是展覽大屏幕的主頁：`/opening/?screen&timejump`（2027→2127 時空跳躍：待機、飛入 HAL223、4D 飛出、巡禮、結尾），由 `opening.js`、`idleOrbit.js`、`tourCamera.js` 驅動，啟動見 [README](../README.md)，參數盤點見 [VALIDATION](../docs/VALIDATION.md#啟動模式及-url-參數盤點)。下文是早期的獨立會場開場示範（掃描／全息），不屬展覽流程。

獨立示範頁，未接入正式展示流程。設定上房間位於 2127 年富士電視大樓（Fuji civic building）之內，窗口即大樓外牆的一扇窗。全息版時間軸如下，掃描版預設 11.5 秒落在 hero。

| 時間 | 畫面 |
| --- | --- |
| 0–1.2 s | 觀眾自己的視角：望向攤位 |
| 1.2–3.2 s | 離開攤位，同時升高；全息版從 HAL223 向右離開，沿走道繞過內柱 |
| 2.6–7 s | 滑向窗口。由真窗首次入鏡起，已可望見 2127 城市。窗柱同窗台按實際位置由畫面邊掠過 |
| 7–8.45 s | 穿窗後沿外牆斜移約一格半，同時回望。窗口再入鏡嗰刻已可望返全息會場 |
| 8.45–8.95 s | 從近處望返出口、窗內一角同鄰窗，鏡頭繼續橫移 |
| 8.95–12.5 s | 拉開見城市，穿梭機在中景朝海灣方向橫過，再落在既有 hero（`HERO_SETTLED_POSITION`） |

## 運行

```sh
npm run dev -- --port 5180          # 必須是 DEV：城市頁的 cityPose 只在 DEV 提供
open 'http://127.0.0.1:5180/opening/?room=holo'
```

- 城市以 iframe 載入 `/?hour=11`（`?city=/?hour=17` 可改），房間畫布疊在上方；兩層共用同一個鏡頭姿態。
- 開啟 `/opening/` 會先試掃描版。`?room=holo` 直接用全息版，由 HAL223 前出發，7 秒穿過富士模型西翼的一格幕牆玻璃，12.5 秒落在 hero。
- Splat 由 [Spark 2.4](https://sparkjs.dev/)（MIT，`vendor/spark.module.js`）渲染，展示機不需連網。
- 範例掃描（Spark 官方公開範例 `painted_bedroom.spz`）放在 `opening/samples/`，該資料夾不入 Git；新機器需自行下載：
  `mkdir -p opening/samples && curl -o opening/samples/painted_bedroom.spz https://storage.googleapis.com/forge-dev-public/painted_bedroom.spz`

## 最快流程

見 skill [`venue-opening`](../.agents/skills/venue-opening/SKILL.md)：由觀眾位開始掃描 → 按 **M** 在俯視圖點選方向與窗兩端 → `node opening/record.mjs` 輸出 MP4（約 5 分鐘）。

## 換成會場掃描

1. Scaniverse 匯出 `.spz`（或 `.ply`），放入 `opening/samples/`，以 `?splat=./samples/<檔名>` 開啟；或在對位面板選檔／直接拖放到畫面。
2. 按 **A** 開對位面板，「自由視點」中拖動畫面找到窗口：
   - **スキャン補正**：先令天花板朝上（多數 .spz 需要 回転 X = 180）。
   - **窓**：調中心 X/Y/Z、外向き（窗口法線方向）、幅／高さ，直至水色框貼合窗口、橙色箭頭指向窗外。
   - **カメラ経路**：開始距離、橫移、開始時背向窗口的角度。
   - **富士ビルの窓**：窗口在富士大樓外牆的方位（-90 = 西面）、高度、橫位置；飛出距離、上升、轉身方向、飛行秒數。窗口位置以射線打在大樓模型上求得；找不到大樓時退回 hero 後方的浮空窗口。
3. 時間軸滑桿可逐格預覽；Space 重播。
4. 「書き出し」下載 `alignment.json`，放入 `opening/` 即成為預設值（瀏覽器 localStorage 亦會記住；`?fresh` 忽略之）。

## 會場預設（富士電視台 22F Forum）

`?preset=venue` 讀取 `alignment.venue.json`：由 HAL223／225 之間的走廊（距窗牆約 9.5 m）望向攤位，轉身 180°，升至約 2.2 m 越過攤位與人頭，滑行至一格 4 m 寬、樓底高的玻璃窗並穿出。7 秒準時穿窗，與房間大小無關。到場後只需在面板對準窗格位置（窓 X/Y/Z、外向き）及起點（横ずれ）。

## 手機掃描的清理

- `scan.maxScale`／`scan.pruneNear`：手機掃描常帶有大量超大背景 splat，鏡頭一接近就會遮蓋整個畫面，而 SplatEdit 只按中心點判斷，窗口挖空刪不到它們。窗口平面前 `pruneNear` 米內、尺寸超過 `maxScale` 米的 splat，會隨玻璃一同淡出。rex 家中掃描用 0.3 m／2.2 m。
- `hole.corridor`（面板「手前の浮遊除去」）：與玻璃同步，清除窗前若干米空氣中的浮點（窗簾、晾衣物、鬼影）。
- `path.route`（M 模式「経路」）：起點到窗口之間的通過點，鏡頭沿平滑曲線滑行；最後約 2 m 一律對準窗軸。
- `hole.backdrop`：房間與城市之間的底色幕，掃描未覆蓋的破洞顯示此色，城市只在窗口矩形內出現，直至鏡頭到達玻璃。
- `?preset=rex-home`：rex 家中綵排掃描的對位（露台門位於約 0.7 m 寬的凹位）。

## 全息會場與後備

`holoRoom.js` 按 22F Forum 平面圖及相片建立合批線框、深度遮擋及燈具實例。HAL223 保留琥珀色牌。全息房出口對準富士西翼植栽露台下嘅原生玻璃。室內畫布按每條視線與窗面嘅交點露出城市，房內幾何照常遮擋。由外面望入，[holoPortal.ts](holoPortal.ts) 用同一姿態拍同一個會場，把畫面放喺實窗嘅玻璃內面，再由城市嘅正常深度測試處理窗柱、窗台同外牆遮擋。兩邊窗景跟住鏡頭視差，一直保留到窗口自然離開視野、畀遮擋或者縮細。穿梭機重用城市有翼計程機，由城市 iframe 建立。正常播放同逐格 seek 共用同一個鏡頭及穿梭機時間軸。

播放期間按 **H** 或右下角「スキャン／ホロ」切換。移動滑鼠時按鈕出現，靜止 3 秒後收起。時間會繼續走。穿窗前用最多 0.5 秒過渡到另一個房間同所用的城市窗位。穿窗後沿當次的城市飛行落在 hero。由全息版第一次切去掃描版時，會在背景載入掃描。

掃描讀取失敗或逾時（預設 20 秒）會自動播放全息版。城市頁缺少 `cityPose` 或房間畫布遺失 WebGL context 時會略過開場。掃描對位面板仍可用於城市未準備好的情況。

錄影同檢查：

```sh
node opening/record.mjs ~/city2127-evidence/holo-opening/r5.mp4 '?room=holo'
node --experimental-strip-types opening/check.mjs
```

回歸需要上述公開掃描範例。錄影在動畫前後各加 0.5／2.5 秒定格，因此由 MP4 抽動畫時間點時加 0.5 秒。

## 實體會場（風格試做）

`?room=holo&solid` 以 Blender 生成的 22F 實體模型（[venue-22f-forum](../asset/models/venue-22f-forum/build_venue.py)）取代線框，目前只建 HAL223 附近。載入失敗時照播全息版。進度見 [venue-model 交接](../docs/handoffs/venue-model.md)。

## 城市主鏡進 HAL223

開啟 `http://127.0.0.1:5180/opening/?arrival` 試播獨立轉場。全程一個連續鏡頭，經 R5 出城嗰格富士西翼實窗入會場，無剪接：

| 時間 | 畫面 |
| --- | --- |
| 0–0.5 s | 城市主鏡停住。窗格保持平常玻璃窗景（rex 2026-12-02 取消青色光場、光圈、幕牆光環同光暈） |
| 0.5–2.75 s | 指數式推近（窗格以穩定速率放大），由主鏡視線轉向窗格法線。光環沿同一行幕牆嘅直框向兩邊擴散；窗內一直係會場 |
| 2.75 s | 以約 21 m/s 穿過玻璃，速度連續。全息掃描由窗口向室內推進 |
| 2.75–4 s | 越過 HAL227／225 背板（最小淨空 0.86 m），同時降到人眼高度。HAL223 喺越過背板時亮起，4 秒靜止喺 R5 開場鏡位（64°） |
| 4–5 s | 停住，掃描完成到南牆；之後可直接接 R5 嘅 0.6 秒 |

按 Space 重播，可加 `&loop` 自動重播。錄影沿用 `node opening/record.mjs <out.mp4> '?arrival'`。鏡頭及光場時間軸在 [holoCamera.js](holoCamera.js) 嘅 `holoArrivalShot`／`holoArrivalReveal`，窗格光場同幕牆光環在 [holoPortal.ts](holoPortal.ts)。

## 大屏（`?screen`）

`/opening/?screen&survey=ws://127.0.0.1:8787/ws` 係展覽大屏宿主頁：全息＋實體會場，城市 iframe 載入 `/?survey…&venue`。survey 伺服器需設 `SURVEY_VENUE=1`，佢會廣播 `screen-stage`；頁面跟住狀態播 `?arrival`：有人開始作答就飛入 HAL223 停住，送出就沿 R5 室內路線帶住光點出窗，光點交俾城市投票光，鏡頭直接降落結果特寫再交返城市（送出後約 5.2 秒開始結果），預約過期倒飛返城市（4 秒），其他時間城市自己控制鏡頭。規則同時間見 [venue-model 交接](../docs/handoffs/venue-model.md)。

加 `&dev` 會出 DEV 測試面板（[screenPanel.js](screenPanel.js)）：A／B／單站嘅開始、送信、終了、地標，同埋現時狀態同計時。面板經 Vite proxy `/survey-api` 打 survey API，用 `SURVEY_HTTP=http://127.0.0.1:8788 npm run dev` 指去 survey 伺服器（預設 8787）。送信跳過 iPad，直接用揀咗嘅選項字母（或隨機）。

## 參數

`?loop`：落地 3 秒後重播。`?capture`：不自動播放，供 `openingSeek(t)` 逐格錄影。`?dpr=1`：降低房間畫布解像度。
