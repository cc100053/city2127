# 詳細 iPad 第 1 步：Q06-A 實機效能試驗

2026-12-17 建立。對應「city2127 detail iPad: design and build plan」第 1 步（先在 iPad 上試一個模型）。本頁只涵蓋量度工具與測法；詳細頁本身（第 2 步）未開工，展覽現行流程完全未改。

## 這一步要回答的問題

最弱的候選 iPad 能否單獨承載一座旋轉地塊模型（連機械動作、人物與地面）。通過標準（計劃所定）：

- 每秒 30 格以上；
- 載入約 5 秒內；
- 連續切換 4 個模型約 20 次不崩潰、物件數不持續增加。

結果用來決定哪一部 iPad 做詳細 iPad；此刻**尚未測得**，須由 rex 在真機上跑。

## 工具：`detail-perf.html`

- 頁面：[`detail-perf.html`](../../detail-perf.html)，程式：[`src/detailPerf.ts`](../../src/detailPerf.ts)。
- 只是開發頁，不屬任何 build input，展覽流程沒有任何檔案引用它。
- 它直接呼叫城市本身的載入器 `loadRotationLotModel`（[`src/rotationLotModels.ts`](../../src/rotationLotModels.ts)），所以量到的是真內容：同一個 GLB、同一次 bake、同一套機械動作與周邊，並非簡化樣本。
- 四個測試模型：Q06-A 回転する避難拠点（16 MB，最重）、Q08-C 螺旋の丘（14 MB）、Q04-C 円い床の住まい（8 MB）、Q06-B 浮かぶ公共施設（8 MB）。
- 建築站在一塊臨時圓形地面上（第 3 步才烤真正的地面）。手指拖曳轉動，兩指縮放。

### 網址參數

| 參數 | 預設 | 作用 |
| --- | --- | --- |
| `model` | `Q06A` | 開頁即載入的模型（`Q06A`／`Q08C`／`Q04C`／`Q06B`） |
| `rounds` | `20` | 切換試驗的圈數；判定洩漏需 3 圈以上 |
| `mode` | `dispose` | `dispose` 每次切換都釋放再重載（最壞情況）；`keep` 四個全部留在記憶體，只開關顯示 |
| `dpr` | `2` | 像素比上限 |
| `shadows` | 開 | `shadows=off` 關閉陰影 |

### 畫面上的按鈕

- 四個模型名：載入該模型，並記下「最初の絵まで」的秒數。
- **20秒 旋回計測**：固定的自動鏡頭（10 秒繞一圈、5 秒推近至 30 %、5 秒拉遠），所以兩部 iPad 比的是同一段動作。報平均 fps、最差一格與 1 % 低位。畫面上另外分開顯示「動き」與「描画」的每格毫秒，不合格時可分辨是 CPU（人物、機械）還是 GPU。
- **切り替え試験**：按 `rounds` 圈循環四個模型，每次記下耗時與 renderer 的形狀／貼圖數。判定只比較**同一個模型自己**的第二次與最後一次，並且在 `keep` 模式下跳過第一圈（那時四個還在陸續載入，數字本來就會升）。
- **方式**：即場切換 `dispose`／`keep`。
- **結果をコピー**：把整份 JSON（機種、DPR、各模型載入時間、各次旋回結果、切換試驗明細）放進畫面下方可選取的方框，並出現「保存」下載連結；在安全來源下同時複製到剪貼簿。展場用純 http，`navigator.clipboard` 不存在，所以一定要用方框或「保存」。

## 在 iPad 上怎樣跑

1. Mac 上啟動開發伺服器，並開放給區域網：

```bash
npm run dev -- --host 0.0.0.0 --port 5173
```

2. 查 Mac 的區域網位址：

```bash
ipconfig getifaddr en0
```

3. iPad 連上同一個 Wi-Fi（展場是 Archer C55，見[展場網絡](lan-guest-stations.md#現行網絡設定2026-12-08)），Safari 開 `http://<Mac 位址>:5173/detail-perf.html`。純 http 即可，這頁不用鏡頭，不需要憑證。
4. 量**冷**載入：每次測之前在 Safari 清一次網站資料，或用私密視窗，否則量到的是快取。
5. 按次序做：
   - 開頁載入 Q06-A，記下「最初の絵まで」。
   - 按 **20秒 旋回計測**，記平均 fps、最差一格。
   - 四個模型逐個重複上面兩項。
   - 按 **方式** 選 `dispose`，再按 **切り替え試験**（20 圈，約 10–20 分鐘），看最後一行的判語。
   - 把 `mode=keep` 再跑一次 20 圈，比較切換耗時。
   - 按 **結果をコピー**，把 JSON 貼回來。
6. 測試期間把 iPad 的自動鎖定設為「永不」，否則 20 圈的切換試驗會中途熄屏。
7. 真正的記憶體（MB）要用 Mac 的 Safari 網頁檢閱器：iPad 設定 → Safari → 進階 → 網頁檢閱器開啟，用線接上 Mac，Safari → 開發 → 該 iPad → 選此頁 → Timelines → Memory，在切換試驗期間看曲線是否持續上升。頁面本身**量不到** MB：Safari 沒有 `performance.memory`，畫面上的「形狀／画像」只能證明 GPU 物件有沒有洩漏，不是記憶體用量。頁面另外把 `window.detailPerf`（report、scene、renderer）開放給檢閱器使用。

## 桌面預跑（2026-12-17）

在 Mac 的 Chromium 開發預覽內（前景視窗、DPR 1、約 1024×768）跑過，確認工具本身運作。Mac 的數字**不能**代替 iPad：

- Q06-A 載入成功；殼體（`MOVING` 節點）持續轉動；人物是 instanced（`q06a-walkers`、`q06a-seated`、`surround-people`），抽樣 `instanceMatrix` 2.5 秒確認會走動；臨時地面在模型之下。
- 20 秒旋回：平均 60 fps、最差一格 18 ms、動き 0.1 ms／描画 1.1–2.1 ms。
- `dispose` 10 圈（40 次切換）：每次 200–250 ms；每個模型自己的形狀數每圈相同（Q06-A 132、Q08-C 140、Q04-C 77、Q06-B 223），貼圖數不變；JS 堆在 170–395 MB 之間鋸齒波動（GC），沒有單向增長。
- `keep` 3 圈：每次切換 16–34 ms，四個全載後形狀數固定 569。
- 沒有 console 錯誤。

## 給第 2 步的發現

1. **切換成本差一個數量級。** 桌面上 `dispose` 每次切換約 200–250 毫秒，`keep`（四個全留）約 16–34 毫秒。訪客只有四座，詳細頁應該一次載入四個、之後只開關顯示；`dispose` 只在 iPad 記憶體不夠時才需要。真機數字出來後再定。
2. **動作註冊本來沒有取消的方法，本 PR 補上了。** [`src/rotationMotion.ts`](../../src/rotationMotion.ts) 的 `running` 只進不出：`startRotationMotion`／`addRotationMotion` 註冊之後無法移除，而每筆都抓住整棵模型樹，所以反覆載入釋放會把每一座都留在堆上。新增的 `stopRotationMotion(root)` 移除該 root 及其子孫註冊的動作，本頁在釋放前呼叫。這是純新增，城市從不卸載地塊，現有流程沒有任何呼叫者。
3. **Q06-A 的人物不是來自 `terraceLife`。** `TERRACE_SPOTS` 沒有 `q11a-rotating-shell-shelter`；它的人物與廣場來自 `q06aReadyGround`（[`src/q06aGround.ts`](../../src/q06aGround.ts)），而那段只在 lot 已搬遷時加入。換言之「載入一個 lot 就連人一併帶來」對 Q06-A 成立，但來源與計劃所寫的不同；第 3 步逐座補地面時要逐座核對。

## 未做

- 真機測試本身（rex）。
- 詳細 iPad 選型（第 1 步結果出來才定）。
- 第 2 步之後的一切（詳細頁、佇列、地面、角度按鈕、2127年の暮らし 文案、主 iPad 指示）。
