# 會場開場 demo（掃描／全息）

獨立示範頁，未接入正式展示流程。設定上房間位於 2127 年富士電視大樓（Fuji civic building）之內，窗口即大樓外牆的一扇窗。約 11.5 秒：

| 時間 | 畫面 |
| --- | --- |
| 0–1.2 s | 觀眾自己的視角：望向攤位 |
| 1.2–3.2 s | 離開攤位，同時升高；全息版從 HAL223 向右離開，沿走道繞過內柱 |
| 2.6–7 s | 一程滑行至窗口；全息版約 4.5 秒帶出琥珀色窗格 A，玻璃同牆外景物逐步溶去 |
| 7–8.3 s | 鏡頭穿過窗框。全息版沿富士大樓立面斜向拉開，通勤穿梭機從中景橫過 |
| 8.3–11.5 s | 全息版回望同一扇窗，22F 導視指向琥珀色雙格同相鄰窗格，之後收窄畫角。兩版均落在 hero 位置（`HERO_SETTLED_POSITION`） |

## 運行

```sh
npm run dev -- --port 5180          # 必須是 DEV：城市頁的 cityPose 只在 DEV 提供
open 'http://127.0.0.1:5180/opening/?room=holo'
```

- 城市以 iframe 載入 `/?hour=11`（`?city=/?hour=17` 可改），房間畫布疊在上方；兩層共用同一個鏡頭姿態。
- 開啟 `/opening/` 會先試掃描版。`?room=holo` 直接用全息版，由 HAL223 前出發，7 秒穿過窗格 A 的兩格玻璃，11.5 秒落在 hero。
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

`holoRoom.js` 按 22F Forum 平面圖及會場相片建立合批線框、深度遮擋及燈具實例。HAL223 和窗格 A 用 amber 標示，轉身後會見到三層窗牆同窗外的彩虹橋。彩虹橋、天際線、玻璃及中間直框隨窗格開啟淡出，外框保留到穿窗。`holoCamera.js` 分別編排滑行路線、視線同室外畫角，正常播放同逐格 seek 共用同一組鏡頭函數。確認富士窗位後，城市 iframe 將 `holoExterior.ts` 嘅穿梭機同導視安裝到同一個窗格坐標。穿梭機重用城市有翼計程機；導視同窗格會受城巿幾何遮擋。兩個提示依當次全息飛行時間軸順序出場。

播放期間按 **H** 或右下角「スキャン／ホロ」可切換。移動滑鼠會顯示按鈕，靜止 3 秒會收起。播放時間會繼續走。兩條室內路線不同，穿窗前切換時鏡頭會用最多 0.5 秒過渡到另一條路線；穿窗後沿當次的城市飛行路線落在 hero。由全息版第一次切去掃描版時，會在背景載入掃描。

掃描讀取失敗或逾時（預設 20 秒）會自動播放全息版。城市頁缺少 `cityPose` 或房間畫布遺失 WebGL context 時會略過開場。掃描對位面板仍可用於城市未準備好的情況。

錄影同檢查：

```sh
node opening/record.mjs ~/city2127-evidence/holo-opening/r3.mp4 '?room=holo'
node --experimental-strip-types opening/check.mjs
```

回歸需要上述公開掃描範例。錄影在動畫前後各加 0.5／2.5 秒定格，因此由 MP4 抽動畫時間點時加 0.5 秒。

## 參數

`?loop`：落地 3 秒後重播。`?capture`：不自動播放，供 `openingSeek(t)` 逐格錄影。`?dpr=1`：降低房間畫布解像度。
