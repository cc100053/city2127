# holo-opening — 全息線框會場（開場後備版本）

- Owner: rex
- Status: IN_PROGRESS（R1 實作及驗證完成，等 rex 驗收畫面）
- Branch: `claude/project-thread-nwsf0j`（worktree `../city2127-holo-opening`）
- Base commit: `66e2efa0f252db56677aee35ee4e4691b394b610`（origin/main）
- Last verified commit: `4a9e88069f6ecb395738f2b5472461c7f291d836`（R1 實作及 iframe 卸載修正）
- Remote availability: `origin/claude/project-thread-nwsf0j`，包含 R1 實作及本交接

## Session Git state

- 規劃 session 起點：主 checkout 在 `feat/q05b-breathing-leaf`（`1a6f1245`，乾淨），屬另一工作，未改動。
- 已 fetch origin/main：`66e2efa0`（2026-11-30）。
- 規劃提交 `99eb0d70f0b37ead6ec0d5d8059d9cb454fb0bf4` 包含本文件及 `holo-opening-route.jpg`。
- 實作 session（2026-12-01）：指定 worktree 乾淨，HEAD 同遠端分支無分歧（0／0）。再次 fetch 時 origin/main 仍為 `66e2efa0`。主 checkout 保留原有工作。
- 上游整合：等 rex 驗收 R1。衝突：無。

## 目標

`opening/` 開場目前完全依賴會場的 Gaussian-splat 掃描，掃描失敗便直接略過開場。本任務新增一個**不依賴掃描**的後備房間：以程序方式建模的富士電視台 22F Forum，採用全息藍圖線框風格（配色與 iPad 住民の窓一致）。鏡頭路線、7 s 穿窗及落地 hero 的時間軸與掃描版本相同；現場可以一個按鍵即時切換「掃描版／全息版」。

驗收標準：

1. `?room=holo` 不需要任何 `.spz` 檔，即可完整播放 0–11.5 s，穿出窗格 A 並落在 hero。
2. 播放途中按 **H**（或按畫面右下角的「スキャン／ホロ」按鈕）可即時切換兩個版本，時間 `t` 不重置，鏡頭不跳動。
3. 掃描讀取失敗或逾時時，自動改用全息版，不再略過開場。缺少 `cityPose` 及 WebGL context 遺失兩種情況，仍沿用現有的略過處理。
4. 鏡頭沿 rex 所畫的路線飛行（見下文「路線」），與柱、攤位之間保持至少 0.8 m 的距離。
5. 開發機上全息版本身的 FPS 不低於掃描版（只報告實測數字）。
6. 錄製 `?room=holo` 的 MP4，並製作 0/1.2/3/5/6/7/8/11 s 的 contact sheet，交 rex 驗收。視覺驗收只由 rex 決定。

## 參考資料

- 平面圖：`~/city2127-evidence/holo-opening/photos/MS2027_ブースレイアウト.pdf`（22F フォーラム，HAL 攤位編號）。
- 會場相片 6 張：`~/city2127-evidence/holo-opening/photos/`（原檔在 `~/Downloads/OneDrive_1_2026-11-30/`）。各相片內容：
  - `…184410`：沿長廳望去；左邊是雲石牆加門，牆上為有孔玻璃；右邊是大柱及多層窗牆。
  - `…184441` / `…184451`：大柱的方形開口、23F/24F 的走廊條帶、燈架網格。
  - `…184445`：燈架近景（2-A … 6-C 標籤）、有孔玻璃牆、地氈白條。
  - `…184448`：盡頭牆，有上層開口及白色捲簾。
  - `…184453`：窗牆正面，可見三層玻璃及直框、橫框，窗外是彩虹橋及東京天際線。
- rex 標註的路線：[`holo-opening-route.jpg`](holo-opening-route.jpg)，原檔為 `~/city2127-evidence/holo-opening/route-rex.png`，以黑色箭嘴標示。
- 程式碼：`opening/opening.js`，重點為 `roomShot`、`route`、`cityShot`、`renderAt`、`placeBackdrop`、`skip` 及 Start 區段；另見 `opening/README.md`、`.agents/skills/venue-opening/SKILL.md`、`opening/alignment.venue.json`。
- 全息配色：`survey/src/ui/hand/ui/holo.css`（`--ink #0f1415`、`--teal #7fd6c4`、`--tech #dff3ff`、`--amber #e8b874`、底色 `#070b0c`）。

## 定位（由平面圖量度；比例由尺寸鏈 8500/4300 求得，誤差約 ±0.5 m）

方位：平面圖上方是窗牆（北，望向彩虹橋），下方是倉庫及電梯核心，有孔玻璃加雲石牆在這一邊。全廳長約 51 m，深約 17.3 m（尺寸鏈為 3700 + 1100 + 11700 …）。

**動手前，請先以較高解像度重新渲染 PDF 的尺寸鏈，並核對下列數字。**

坐標系沿用 `opening.js` 的 window-local 米制：原點為出口孔中心，`-Z` 為窗外，`+Z` 為室內，`+X` 為東（觀眾面向窗時的右手方向），`+Y` 為上。

| 項目 | 估計位置 |
| --- | --- |
| 窗牆玻璃面 | z = 0 |
| 外柱列（貼窗牆）及內柱列 | 內柱列在 z ≈ 4.3–4.8。兩列共用同一 X 柱網，柱約 1.2 m 見方 |
| 柱網 X（柱中心，相對於窗格 A 的直線） | −32.8, −24.3, −20.0, −11.5, −7.1, **+1.4**, +5.75, +14.3（交替 8.5 m / 4.3 m 柱距） |
| 觀眾位：HAL225 與 HAL223 之間的走廊，面向 HAL223（南） | x ≈ 0，z ≈ 8.5–8.8 |
| 窗格 A：觀眾正前方，在 −7.1 與 +1.4 兩柱之間那個 8.5 m 開間的東端 | 見下文「出口孔」 |
| 第一排攤位：HAL224/225/226/227 背對背 | z ≈ 5–6.5 |
| 貼窗攤位：HAL460/461 | z ≈ 0.3–1.2 |
| 西端牆（三組雙門） | x ≈ −37 |
| 東端牆／控室側 | x ≈ +15 |
| 南牆／南排攤位 | z ≈ 17.5 |

### 出口孔（rex 已確認：窗格 A，兩格玻璃，中間直框隨玻璃溶去）

- 每格玻璃約 1.4 m 闊（8.5 m 開間扣除柱後分為六格）。出口孔取兩格，闊約 2.8 m。
- 柱中心在 +1.4，柱面約在 +0.8。孔中心若放在 x = 0 會碰柱，請**取不碰柱的、最接近 x = 0 的兩格**，孔中心估計約為 x ≈ −0.8。之後以此點為 window-local 原點，並把其他坐標一併平移。
- 高度：HAL461 貼在窗前，鏡頭最後 2 m 會降到孔中心高度。因此孔中心不能沿用掃描版的「約 1.3 m 高」，而要放在地台以上約 **2.4 m**，孔高約 2.0 m（地台以上 1.4–3.4 m）。孔底仍須低於 23F 走廊條帶。
- 全息版的 `cfg` 建議值：地台 y = −2.4，`window.width 2.8`、`height 2.0`，`path.eye −0.9`（即人眼 1.5 m）、`fly −0.1`（2.3 m），`look 180`、`pitch −12`。

### 路線（rex 2026-11-30，黑色箭嘴）

鏡頭先**向右轉並向右（東）橫移**，離開觀眾位後沿 HAL225/227 那排攤位的東側向北飛，經過內柱列，最後切入窗格 A。可直接寫成 `path.route` 的 waypoints（window-local，`[x, z]`）：

- 起點 `side 0, dist 8.6`
- `[+2.3, 8.4]`：向右一步
- `[+3.3, 6.0]`、`[+3.3, 4.5]`：沿 4.3 m 開間的空走道北上，內柱（約 +0.8…+2.0）在左手邊掠過，保持 ≥ 0.8 m 距離
- `[+2.0, 2.6]`：在窗前 3.7 m 的走廊帶內斜向左切。`route()` 會忽略 z < 1.9 的點，最後一段由它自動對準窗軸

注意：

- rex 箭嘴的尖端畫在窗格 A 右邊約 3.5 m，即 4.3 m 開間那一格，但 rex 的文字說明是「直去 A 嗰個窗格」。本計劃以文字為準，終點為 A。若 rex 其實想穿 4.3 m 開間那格，只需把原點東移約 3.5 m，並刪去最後一個 waypoint。
- 開場第一秒望向 HAL223（`look 180`）。轉身時，`roomShot` 會令鏡頭沿曲線方向望去，因此先望右、再望北，正好就是「向右轉一下先」。時間軸不變。
- 實作後，在 M 模式或以俯視截圖檢查曲線，確認沒有穿過柱或攤位。

## 建模（新檔 `opening/holoRoom.js`，匯出 `buildHoloRoom(cfg)` → `THREE.Group`）

全部使用 `LineSegments` 合併幾何，燈具用 instancing，總數控制在約一萬條線以內。另加一層「隱藏線」深度面：以同一組幾何建立 `colorWrite:false` 的 mesh，先寫入深度，使柱及攤位遮住後方的線，避免整個場景看起來像 X 光片。細節按鏡頭時間分配：

1. **0–1.2 s，最精細**：HAL223 攤位。枱約 1.8 × 0.6 × 0.7 m，背板約 2.1 m 高（估計值），攤位號牌用 CanvasTexture sprite 寫「HAL223」，以 amber 色突出。鄰近的 HAL220/222/219 用 teal 色。
2. **轉身及升高**：
   - 大柱：每根柱有兩個方形開口，參考相片 `…184441`。
   - 23F/24F 走廊條帶：位於外柱列與內柱列之間，約為地台以上 4.5–5.5 m 及 8–9 m。
   - 燈架網格：沿長廳方向為第 2–10 行，橫向為 A/B/C 三列，掛在約 8–9 m 高。每組包括一條約 3 m 的橫架、上方欄杆、4 支吊桿及 6–8 盞小圓筒燈（instanced），並附「4-B」之類的 sprite 標籤。
   - 天花：高約 12 m（估計值，rex 未提供實數），由弧形白色板條組成，每約 1.2 m 一條橫向線，帶輕微下垂的弧度。
3. **滑行**：
   - 三層窗牆：每層有直框，第一層加約 1 m 高的橫框，層與層之間為深色條帶。
   - 出口孔所在的兩格玻璃畫 amber 色框，玻璃本身用很淡的 teal 面。
   - 地氈白條：成組的橫線，方向指向窗牆，作為「跑道」。
   - 其他攤位：按平面圖上約 70 個 HAL 位置，畫成簡化盒（枱加背板）。
4. **其餘部分從簡**：
   - 南牆：下半為約 4 m 高的雲石牆，加門框；上半至天花為有孔玻璃，用點陣（`Points`）表示。
   - 兩端盡頭牆：只畫輪廓、門及上層開口。
5. **窗外**（rex 確認）：在窗外約 300–2000 m 處，以線框畫出彩虹橋（兩座主塔、懸索、雙層橋面）及東京天際線的輪廓。滑行期間（與 `hole` 同步）溶去，換成 iframe 中的 2127 城市。

### 全息外觀

- 線色：主結構用 teal `#7fd6c4`，近處高光用 `#dff3ff`，HAL223 及出口窗格用 amber `#e8b874`。
- 用 `AdditiveBlending`。透明度隨距離遞減，可用 `fog` 或在 shader 中按深度處理，越遠越淡。
- 背景沿用現有的 `#backdrop`：全息模式下顏色改為 `#070b0c`。backdrop 只在窗口矩形內透出城市，所以線框之間不會看見城市。
- 開頭 0–0.6 s 有一道掃描波：以觀眾位為圓心，半徑由 0 擴至約 40 m，線條逐步出現。用 uniform 控制，不需重建幾何。
- 不使用後期 bloom，保持輕量。如果 rex 想要光暈，另開一輪處理。

## 接入 `opening.js`（盡量少改）

- **全息版有自己固定的 `cfg`**：可以是 `opening/alignment.holo.json` 或程式內常數。它不讀 localStorage、`alignment.json` 或 marks，因此壞掉的掃描對位不會影響它。`roomShot`/`cityShot`/`route()` 本身不改。
- **切換**：
  - 狀態 `roomMode = 'scan' | 'holo'`，初始值取自 `?room=`，否則為 `scan`。
  - 切換時交換 `cfg.window` 及 `cfg.path`，並清除 `routeCache`，重新呼叫 `placeWindowInCity()`。同時切換 splat 與全息 group 的 `visible`，並更新 backdrop 顏色。
  - `t` 保持不變。兩個版本的出口窗格在城市中都對應同一個富士大樓窗位（`cfg.city` 共用），所以穿窗後的鏡頭完全一致。穿窗前若兩個版本路線不同，切換時會跳一次，這是可以接受的，但必須在 README 寫明。
- **全息版的「開孔」**：`setHole` 現時只控制 Spark。需要加一個分支：全息模式下令出口兩格玻璃面、它們的直框及窗外天際線，按 `(1 - open)` 淡出。
- **掃描失敗**：在 Start 區段中，`splatResult.status === 'rejected'` 改為切換到全息版並播放，log 寫「スキャンなし：ホロで再生」。
- **UI**：
  - 按 **H** 切換。另在右下角加一個細按鈕「スキャン／ホロ」，滑鼠移動時才顯示，靜止 3 秒後隱藏。
  - 所有文字用日文，align 面板的狀態列同時顯示目前模式。
- `record.mjs` 加 `?room=holo` 選項，或直接把 URL 傳入 `record.mjs`。

## 範圍

- 會修改的檔案：
  - 新增 `opening/holoRoom.js`
  - 小改 `opening/opening.js`、`opening/index.html`
  - 新增 `opening/alignment.holo.json`（如採用 JSON 方式）
  - 更新 `opening/README.md`、`.agents/skills/venue-opening/SKILL.md`，以及本 handoff
- 不在範圍內：
  - 接入正式展示流程
  - 修改城市頁
  - 新增依賴
  - 修改 Spark 掃描版的行為（掃描版除切換功能外應保持不變）

## 驗證

- `opening/` 是 DEV 頁面，必須用 `npm run dev -- --port 5180` 在本 worktree 開啟 `http://127.0.0.1:5180/opening/?room=holo`。
- `node opening/record.mjs ~/city2127-evidence/holo-opening/r1.mp4 '?room=holo'`，再用 ffmpeg 製作 contact sheet，取 0、1.2、3、5、6、7、8、11 s。
- 用 `?splat=./samples/painted_bedroom.spz` 開啟，播放途中按 H 兩次，確認畫面不跳動、沒有錯誤。
- 用 `?splat=./samples/none.spz` 確認會自動改用全息版。
- 交付前執行 root 的 `npm test` 及 `git diff --check`。rex 要求**不要執行 `npm run build`**，除非 rex 主動要求。

## 已知問題／估計值

- 天花高度（約 12 m）、攤位尺寸、柱開口位置及走廊條帶高度，全部由相片估計。rex 若取得實數，再更新本文件。
- 柱網由像素量度，誤差約 ±0.5 m。路線與柱的距離須在實作後以俯視圖確認。

## 規則

- 使用 worktree，不另外 clone；完成後執行 `git worktree remove` 及 `git worktree prune`。
- 不准使用 sed。
- 回覆 rex 時用廣東話。
- push 只推本分支。合併到 main 前，須由 rex 驗收畫面。

## R1 實作（2026-12-01）

- PDF 第 1 頁以 5300 px 重渲染。圖上可讀 8.5 m／4.3 m 淨開間、47.2 m 長向尺寸鏈及 17.298 m 深度。柱中心按方形柱腳量度，局部 X 座標為 −33、−23.35、−20.15、−10.6、−7.4、2.2、5.4、14.95 m，內柱列 Z 為 4.28 m。起點移至 `[0.8, 8.6]`，保留 HAL223 前的觀眾位。實作途經 `[2.65, 8.4] → [3.8, 6] → [3.8, 4.4] → [3.8, 3.25] → [2, 2.5]`，越過 HAL461 後穿窗格 A。
- [holoRoom.js](../../opening/holoRoom.js) 直接生成 70 個攤位及會場結構。窗格遮罩、內柱及攤位深度面配合城市 iframe。掃描波、玻璃及現代天際線都由原來時間軸控制。場景按相片及指定座標繪製，展覽攤位和燈架用線框幾何直接合批。
- [opening.js](../../opening/opening.js) 以兩組對位共用一個城市窗位。穿窗前切換會用最多 0.5 秒平滑接上另一條室內路線。穿窗後延續當次城市飛行。直接開全息不會請求掃描檔或掃描對位。首次按 H 要等所選掃描載入。
- 此頁是獨立 DEV 示範，以 `cityPose` 運作。

## 實際驗證

- Root `npm test`、`git diff --check` 及 `git diff --check origin/main...HEAD` 通過。按 rex 要求跳過本機 `npm run build`。
- `node --experimental-strip-types opening/check.mjs` 通過。直接全息開場零掃描／對位請求。H 和右下按鈕維持播放時間；按鈕靜止後隱藏。覆蓋掃描缺檔、掃描逾時、WebGL context 遺失及缺少 `cityPose`。掃描逾時及城市逾時以瀏覽器攔截縮短等待。WebGL 遺失測試同時移除 iframe 的 `cityPose`，驗證卸載時的保護。
- 以 1 ms 間隔取樣鏡頭路線，對柱及攤位的最小三維淨空為 **0.916 m**。7 秒時距窗口原點 0.014 m，11.5 秒回到既定 hero 位置及視線。場景有 8,193 條合批線段，燈具另作實例。
- Mac 桌面 1600 × 900、DPR 1，Headless Chrome 158 / ANGLE Metal（Apple M6）。城市 iframe 運作期間量度 0.5–6.8 s 的 rAF 幀率，兩輪全息 **60.00／60.00 FPS**，公開掃描 `painted_bedroom.spz` **59.37／59.52 FPS**。
- `~/city2127-evidence/holo-opening/r1.mp4`，H.264、1600 × 900、30 fps，436 幀，含片頭 0.5 秒及片尾 2.5 秒定格，共 14.53 秒。`r1-contact-sheet.jpg` 取動畫時間 0／1.2／3／5／6／7／8／11 秒。0 秒為掃描波開始前的暗場。`r1-route.jpg` 為使用實際幾何和取樣曲線的俯視圖。`r1.json` 記錄來源和時間。影片以 `3acf933d` 擷取；之後的修正處理城市 iframe 卸載時的鏡頭與 HUD 存取。
- 現場實際樓高、布展後攤位尺寸及 rex 的畫面驗收待確認。

## 下一步

rex 驗收 R1 錄影及八格畫面。工序同證據留喺指定 worktree 同本分支，驗收後再決定修訂或整合。
