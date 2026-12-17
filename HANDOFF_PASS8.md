# 交接：Odaiba 2027 Pass 8（日本道路交通設施及街道環境）

分支 `handoff/odaiba2027-pass8`，基於 `main` @ `6beec50b`（2026-12-17）。**WIP：未完成、未經 rex 驗收、不可合併至 main**（合併由 rex 決定）。
本文件讓另一台電腦的 Claude 不靠對話紀錄接手。先讀 `AGENTS.md`、`docs/CLOUD_HANDOFF.md`，再讀本文件。

## 1. 現況一句話

2027 台場的號誌、標誌、路燈及路邊設施已實作並接上城市（程式、配置資料、測試都在本分支）。三輪 12 視角渲染已完成，Node 及瀏覽器自動檢查全過。
中斷時正在跑 `npm run check` 的其餘測試鏈（見 §6）。

## 2. Pass 1～7（已在 main，本分支沿用，不要改動）

Pass 1～7 的成果全部已合併入 `main`，本分支未改其內容：

- 2027 整個城市模型（`asset/models/odaiba2027/`：`odaiba2027_fuji.glb`、`_core.glb`、`_mid.glb`、`_detail.glb`、`_props.glb`、`_trees.glb`、`_backdrop.glb`、`odaiba2027.blend`，Python 建模 `build_city.py`、`city_*.py`、`fuji27.py`，記錄 `DIMENSIONS.md`）。
- 道路網修復、廣場及停車場改善、高架軌道（ゆりかもめ）及天橋。
- 車流、停車、列車：commit `fd4e09c7`、`ec967030`。
- 樹木、樹籬、地被：commit `6beec50b`。
- 車流及行人的後續輪次在 PR #77 / #78（draft，另一條線，與本分支無關）。

詳細回合紀錄見 `asset/models/odaiba2027/DIMENSIONS.md`，以及 `agent-memory` 分支的 `CURRENT_STATE.md`（`node scripts/session.mjs read`）。

## 3. 必須保留的鎖定事項（組長 rex 指定）

- **富士電視台方向**：rex 2026-12-08 指示（DIMENSIONS.md「Round 12：Fuji 轉回框架方向」）。
  - `fuji27.TURN_DEG = 0.0`，2027 Fuji 與 2127 civic frame 正交，比例 1.35×（`civic()`）。
  - 真實建物相對該框架的 33.4° 偏差是**接受的藝術選擇**，不要「轉回真實街道方向」。
  - HAL223 Empty (−51, −59.8, 143) 不旋轉，開口 9.0 × 4.5 m。
- 保留：目前建築座標及尺寸、已修復道路網、前一輪廣場及停車場、高架軌道及天橋。
- **不新增人物及車輛**。號誌只改變燈色；`signals27.ts` 的 `stopLine()` 只為將來車流預留，未接上任何車。
- 不改 2127 未來城市、問卷、轉場動畫。
- 模型容量：載入的 fuji + core + mid GLB 約 58.7 MB，預算約 60 MB。**Pass 8 不新增任何 GLB**：全部程序生成，只加了一個 JSON（約 170 KB）。

## 4. Pass 8 做了甚麼（全部在本分支）

| 檔案 | 內容 |
|---|---|
| `src/jpStreetKit27.ts` | 共用零件及材質，詳見下方清單。 |
| `src/streetFurniture27.ts` | 讀配置，把每種零件畫成一個 InstancedMesh；所有獨特標誌面合併成一個 mesh；接上號誌控制器。 |
| `src/signals27.ts` | 每個路口一個控制器，詳見下方。 |
| `asset/models/odaiba2027/furniture27.json` | bake 產出的配置，詳見下方。 |
| `scripts/bake2027Furniture.mjs` | bake 主程式，流程見 §7。 |
| `scripts/street27Detect.mjs` | 純函式：從遮罩找斑馬線及停止線。 |
| `scripts/street27Layout.mjs` | 純函式：配置規則，詳見下方。 |
| `tests/streetFurniture27.test.ts` | Node 檢查，已加入 `package.json` 的 `npm test`。 |
| `tests/streetFurniture27.browser.mjs` | 瀏覽器網格檢查，需 dev server。 |
| 修改 `src/odaiba2027.ts` | 見下方。 |
| 修改 `src/main.ts` | `furniture2027?.update(now, camera)` 接在 `movers2027.update` 之後。 |
| 修改 `scripts/capture.mjs` | 支援 Windows Chrome：環境變數 `CITY2127_CHROME`，以 ANGLE d3d11 跑 GPU。 |
| 修改 `asset/models/LIBRARY.md`、`docs/PROJECT.md`、`package.json` | 登記新零件及新測試。 |

**`src/jpStreetKit27.ts` 的零件：**

- `JP_SIGNAL_VEHICLE`：橫式三燈 LED，從左起綠、黃、紅，附遮光罩及吊架。
- `JP_SIGNAL_ARROW`：右轉箭頭燈。
- `JP_SIGNAL_PEDESTRIAN`：上紅立人、下綠行人，附按鈕箱。
- 柱、臂、基座。
- 路燈四型：A `SINGLE`、B `DOUBLE`、C `WALKWAY`、D `GARDEN`。
- 標誌：藍色方面看板、綠色首都高看板、法定標誌、交差点名板、都營巴士站牌、周辺案内図。
- 路邊設施：`JP_GUARDRAIL`（橫斷防止柵）、`JP_BOLLARD`、巴士候車亭。
- 所有字由 Canvas 4096² atlas 以 IBM Plex Sans JP 繪製；燈色經 instanceColor 驅動 emissive，不用 PointLight。

**`src/streetFurniture27.ts` 的介面：**

- `update(t, camera)`：狀態變了才重寫顏色；也負責細部 LOD（相機高於 260 m 或很遠時隱藏柵欄、短柱、按鈕）。
- `night(dark)`：白天熄燈。
- `setStreetLights('auto' | 'on' | 'off')`：保留給夜間模式。
- 道路燈取代 GLB 的 LAMP27_ 簡模，並依位置歸類為 A、B、C、D 型。

**`src/signals27.ts`：**

- 每路口一個控制器：Intersection ID → plan，Signal ID → group，Approach（Lane）ID → stop line。
- 週期：綠 → 黃 3 s → 全紅 2 s → 另一方向綠；行人燈在同向車流結束前閃爍 5 s。
- 單點行人押ボタン路口有獨立 P 相位。
- 時間全部集中在 `SIGNAL_TIMING`。

**`furniture27.json` 的內容：**

- 9 個號誌路口：31 個車輛燈、110 個行人燈、68 支柱。
- 標誌：7 個方面看板（其中 1 個在 Hilton 雨棚下被剔除，現餘 6 個）、24 個速限＋駐停車禁止、3 個止まれ、78 個橫斷步道、10 個進入禁止。
- 2 座首都高門架、2 個入口看板、2 個巴士站（フジテレビ前、台場駅前）、46 段柵欄、37 支短柱。
- 燈具：52 盞貼地修正，33 盞剔除（在柏油上或在建物內）。

**`scripts/street27Layout.mjs` 的配置規則：**

- 左側通行。
- 車輛燈在遠側左角柱，臂伸過車道；隔着匝道時改放中央分隔島。
- 方面看板只用真實地名。
- 門架經網格探測，只放在開放的掘割段。

**`src/odaiba2027.ts` 的修改：**

- `loadRoot(site, ownLamps)`：完整城市的燈改由家具系統繪製，燈池保留。
- `loadCity2027()` 回傳 `furniture`，並把 `z27-street-furniture` 加入 2027 roots。
- 家具建立失敗時退回原 GLB 燈。

**資料來源：**

- 首都高看板內容依首都高官方及 Wikipedia：
  - 湾岸線 B / 空港中央・羽田方面
  - 東京港トンネル / 大井
  - 湾岸線 有明・浦安方面
  - 有明JCT 11 台場線 芝浦
  - 臨海副都心入口 B22
- 不寫距離（沒有可靠出處）。
- 丁目名、速限 40/30 是**估計**。

## 5. 測試結果（中斷前）

| 檢查 | 結果 |
|---|---|
| `npx tsc --noEmit -p .` | PASS |
| `node --experimental-strip-types tests/streetFurniture27.test.ts` | PASS，詳見下方。 |
| `node tests/streetFurniture27.browser.mjs`（需 dev server） | PASS，635 個零件，詳見下方。 |
| `npm run check` | **未完成**，詳見下方。 |
| 視覺驗收 | 三輪渲染已完成，詳見下方。 |

**Node 檢查**涵蓋 9 路口、141 燈頭、113 支柱，逐項包括：

- 燈頭朝向與車道方向
- 停止線 ↔ 燈頭對應
- 左側柱位
- 兩週期內無衝突綠燈，含行人與橫向車流
- 柱不在車道
- 標誌在道路旁
- 真實地名
- 門架只在掘割
- 路燈不穿高架、不在號誌柱上
- 合成遮罩偵測斑馬線

**瀏覽器檢查**（635 個零件）結果：

- 0 浮空、0 埋入
- 0 穿越建物、高架或天橋
- 0 腳在柏油上
- 0 臂撞結構

**`npm run check`** 停在第一個測試 `tests/assertGuard.test.ts`：Windows 上被殺的程序 `signal` 是 `null` 而不是 `'SIGKILL'`。這是平台差異，與 Pass 8 無關。其後的測試鏈及 `npm run build` 尚未在本機跑完，**下一台電腦（Mac）要先跑完整 `npm run check`**。

**視覺驗收**：證據 JPG 在原 Windows 機 `~/city2127-evidence/odaiba2027-pass8/`，依專案規則不放進 Git，可用 §7 重現。

- 12 視角 × 3 輪，含 r1、r2、r3 對照表及夜景。
- 修正過的問題：
  - 燈色 shader 的 `USE_COLOR` 錯誤
  - 首都高門架穿出草坪蓋
  - 門架板被樑遮住
  - 門架柱在車道上
  - DiverCity 內 24 盞燈
  - 18 盞海濱步道燈浮空
  - Hilton 雨棚下的方面看板

## 6. 上次中斷的位置

- 正在跑 `npm run check` 測試鏈（跳過 assertGuard 之後的部分），結果未知。
- 尚未做：重新打開瀏覽器給使用者檢查、用繁體中文向使用者總結 Pass 8。

## 7. 如何啟動及重現

```bash
git clone https://github.com/cc100053/city2127.git && cd city2127
git checkout handoff/odaiba2027-pass8
npm install
npm run dev            # http://127.0.0.1:5173/?hour=12 ；console 內 cityTimeJump(0,0) 切到 2027
```

**瀏覽器 API**（console 可用）：

- `cityTimeJump(0,0)`
- `cityClock(秒)`
- `cityPose([x,y,z],[tx,ty,tz],fov,near)`
- `cityScene`
- `cityRenderer`

**座標**：世界公尺，x 東、z 南；富士電視台約在 (5, 2)。

**本分支要用到的位置**（x, z）：

| 位置 | 座標 |
|---|---|
| 交差点名「台場二丁目」路口 I03 | (96, −136) |
| 台場駅前路口 I01 | (−195, 57) |
| 首都高門架：西行 | (258.9, −47.9) |
| 首都高門架：東行 | (223.1, −88.7) |

**重新 bake**（要 dev server 及 Chrome）：

```bash
CITY2127_CHROME="<chrome 路徑>" CITY2127_PLAYWRIGHT_PATH="<playwright-core/index.mjs>" node scripts/bake2027Furniture.mjs --cache=<暫存資料夾>
```

- 會渲染 252 張 0.15 m 道路遮罩，其中 153 張有道路。
- 之後做網格探測。
- 最後寫 `furniture27.json`。
- 遮罩快取在原機暫存資料夾，**沒有上傳**；第一次會重新渲染，約數分鐘。
- Mac 上不設 `CITY2127_CHROME` 即用 `/Applications/Google Chrome.app`。

**測試**：

```bash
node --experimental-strip-types tests/streetFurniture27.test.ts
node tests/streetFurniture27.browser.mjs
npm run check
```

`tests/streetFurniture27.browser.mjs` 需先 `npm run dev`；可設 `REPORT=<file>` 寫出報告。

## 8. 已知問題及未做項目

- **路口品質**：
  - I07、I08、I09（青海南部）配置較亂。
  - 富士電視台東側 (201, 22) 有 4 條平行斑馬線，但未設號誌。
  - 台場站附近 (−152, 20) 只有 2 條斑馬線。
- **路燈**：
  - B 型（中央分隔島雙臂）實際 0 盞：GLB 的中央島燈都在柏油上，已被剔除。
  - 路燈與行道樹樹冠的避讓未做。
- **未放置**（沒有可靠出處，或尚未實作）：
  - 駐車場 P 標誌：`streetFurniture27.ts` 有一行註解提到 `parkingSigns`，但該函式**不存在**，要補做或刪註解。
  - 計程車乘車處、自行車停放、一方通行、工事／管理用出入口。
  - 視線誘導標、排水溝、人孔。
- **LOD**：只有細部群組顯隱，沒有 BatchedMesh 或分級模型。
- **視覺**：視角 02（台場站路）及 04（日航入口）構圖仍弱，下輪重選。
- **待確認**：首都高看板文字需 rex 確認是否接受。
- **評審**：`agent-memory` 的 `CURRENT_STATE.md` 未更新（使用者只授權推送本分支）。下一台電腦接手後依 `docs/CLOUD_HANDOFF.md` 補記。

## 9. 下一步（依序）

1. `npm install`，再 `npm run check`（Mac 上 assertGuard 應通過）。修正任何失敗。
2. `npm run dev`，跑 `tests/streetFurniture27.browser.mjs`，確認 635 個零件仍全過。
3. 處理 §8：
   - 先補 P 標誌（或刪錯誤註解）。
   - 再整理 I07–I09。
   - 判斷富士東側路口是否應設號誌（查 Street View：フジテレビ前交差点）。
4. 重拍 12 視角（富士路口、台場站路、Hilton、日航、DiverCity、首都高看板、號誌近景、行人燈近景、路燈近景、駕駛視角 1.2 m、行人視角 1.7 m、空拍）。
5. 開瀏覽器給 rex 檢查，用繁體中文回報，等 rex 決定是否開 PR／合併。**不要自行合併 main，不要 force push。**
