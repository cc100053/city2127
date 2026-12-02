# venue-model — 實體 22F 會場模型（開場打磨）

- Owner: rex
- Status: IN_PROGRESS（第七輪：回望改實體房；下一步穿窗效果）
- Branch: `claude/project-thread-4buep3`（worktree `../city2127-venue-model`）
- Base commit: `ea0b5f42`（origin/main）

## 目標

rex（2026-12-02）決定以實體 3D 會場取代 Gaussian splat 作主開場；splat 保留為 H 鍵的附加選項。R5 由簡單全息風格升級為更具視覺衝擊的開場。第一步只做房間模型：風格化寫實並加入未來元素，先做 HAL223 附近的攤位及牆身，由 rex 確認風格後再決定下一步。效果建議（光暈、開機掃描、全息面、窗光、穿窗爆發）留待模型風格確定後再做。

## 第一輪（2026-12-02）

- `asset/models/venue-22f-forum/build_venue.py`：Blender 5.2.2 headless 生成 `.blend` 及 `.glb`（8,382 三角面，2.3 MB；地氈、雲石、有孔玻璃三張程序貼圖已嵌入）。座標沿用 `opening/holoRoom.js` 的 window-local 米制及佈局，範圍為 x −21…14.5、內柱列至南牆。
- `opening/venueRoom.js`：載入 GLB，加北面窗光、天空補光及燈架射燈（HAL223 最亮），攤位號牌及 HAL223 文字以 CanvasTexture 繪製。
- `opening/opening.js`：`?room=holo&solid` 以實體房取代線框；載入失敗時保留全息版。實體房開啟時使用 Neutral tone mapping、陰影及 UnrealBloom 後期。
- 已知限制：光暈會寫入 alpha，近窗時可能令城市略為發白（只影響 `?solid`）；全息版、窗及窗牆、燈架、西／東端牆未建；`opening/check.mjs` 未跑（未改預設路徑）。
- 驗證：root `npm test` 通過；`?room=holo` 0.6 s 回歸畫面與 main 相同。證據在 `~/city2127-evidence/venue-model/r1/`（`r1-style-sheet.jpg`：左上全息、右上實體、下方廣角）。

## rex 對第一輪的意見（2026-12-02）

發光線太光；質感（地氈、雲石、有孔玻璃）好。HAL223 攤位會由 rex 到場影實物相再建模，屬最後一項工作，之前保持通用攤位。

## 第二輪（2026-12-02）

- 模型擴展至全廳（x −33.6…15.55，窗牆至南牆）：三層窗牆（天色發光玻璃、深色直框及橫框，富士出口窗格留空）、出口窗框、窗邊柱、23F/24F 走廊樓板（玻璃欄河），2–10 行 × A/B/C 燈架（每組七盞燈），兩端淺灰牆（三組雙門、上層開口），全部攤位（貼窗一排背板 1.3 m）。20,332 三角面，3.2 MB。
- 發光線改幼、亮度約降至三分一；光暈強度 0.6→0.3。攤位只保留背板頂一條青色光線。
- 光暈只加在顏色，不寫入 alpha，出口窗格內的城市不再變暗。
- 燈光：北面窗光（4096 陰影）、天空補光、燈架射燈照兩排攤位面。
- 已知限制：7 秒後由外面回望時，窗內仍是全息線框（`holoPortal.ts` 在城市 iframe 內另建全息房），待決定溶解設計後處理；靠近窗框時大片平面欠細節。
- 證據：`~/city2127-evidence/venue-model/r2/r2-sheet.jpg`（0.6／3／4／5.6 s 及兩張廣角）。

## 第三輪：未來感樣板（2026-12-02）

rex 要求先加強會場未來感，可先做一小部分。樣板只限 x −8.5…9（HAL223 附近），其餘保持第二輪：

- 攤位（HAL223 除外）：磨砂玻璃背板配幼白框、浮在背板上方的號牌、無腳懸浮枱面（枱底一條暗光縫、地面矮座反光）。
- 綠化柱：內柱兩個方孔加種植槽，柱腳房間一側加圓角花槽。
- 地氈光徑：觀眾由 HAL223 前往出口窗格的路線，以短光段嵌入地氈。
- 44,966 三角面，4.2 MB。證據：`~/city2127-evidence/venue-model/r3/r3-sample.jpg`。

## 第四輪：光徑三個模式（2026-12-02）

rex：不要綠化柱；光徑要改，提供三個有高級感的模式。綠化柱已刪除；光徑由 Blender 移到 `opening/venueRoom.js`，沿 holoCamera 路線以 Catmull-Rom 曲線生成，用 `?path=1|2|3|4` 切換：

1. 金屬嵌條：兩條 1.6 cm 香檳金屬條，相距 7 cm，不自發光，只反射射燈。
2. 光縫：一條 2 cm 連續白色光縫，每 4 秒有一道光脈沖向窗口。
3. 柔光帶：1.1 m 闊、邊緣柔和的暖白光帶，越近窗越淡。

4. 藍色光條（rex 要求加試；再要求保留光脈流動、加粗）：6 cm 深電藍光條，光脈每 4 秒流向窗口，兩邊地氈有 0.8 m 淡藍光暈（`r4-blue.jpg`、`blue-pulse.mp4`）。`openingLook` 加可選時間參數，對位 gizmo 只在 `?align` 顯示。

模型 27,096 三角面，3.6 MB。證據：`~/city2127-evidence/venue-model/r4/r4-paths.jpg`（每行一個模式：俯望路線、人眼高度）。

## 第五輪：誇張風格化樣板（2026-12-02）

rex 揀藍色光條（加粗、保留光脈），`?path=4` 改為預設；並要求裝飾及部件的風格化再誇張。樣板區（x −8.5…9）改為：

- 攤位：2.5 m 高白色拱頂背板（頂角半徑 0.8 m），內嵌拱形磨砂玻璃及圓角顯示屏；藥丸形號牌浮在拱頂上方 0.2 m；膠囊形枱面浮於 0.82 m，枱底光縫及橢圓矮座。
- 內柱：兩道圓角白色「領口」，底面有光縫。
- 燈架：樣板區三行燈架改為 1.4 m 半徑懸浮光環燈（白環加內側光帶，三條吊索）。
- 51,792 三角面，5.0 MB。證據：`~/city2127-evidence/venue-model/r5/r5-bold.jpg`（右下為上一版對照）。

## 第六輪：誇張風格推廣至全廳（2026-12-02）

rex 接受第五輪樣板並要求推廣。全廳攤位（HAL223 除外）改為拱頂背板、浮牌及膠囊枱，貼窗一排拱頂 1.45 m；全部內柱加領口；全部燈架改為光環燈，燈架編號牌刪除。拱角及光環減面後為 83,880 三角面，6.9 MB。路線 6.2／6.7／6.95 s 逐格檢查未見穿模（拱頂及浮牌比全息版背板高，`check.mjs` 的淨空仍以全息障礙物計算，未覆蓋實體模型；`?arrival` 未重新檢查）。證據：`~/city2127-evidence/venue-model/r6/r6-hall.jpg`。

## 第七輪：實體會場到底，回望改用實體房（2026-12-02）

rex 問溶解的用途後決定：不做「實體 → 全息」溶解，實體會場保持到底；全息版只作模型載入失敗時的後備。7 秒出窗後回望窗內的畫面，`?solid` 時改為實體會場：`src/main.ts` 的 `cityOpeningPortal` 在城市 iframe 內載入 `venueRoom.js`（燈光陰影關閉以節省城市畫面），`holoPortal.ts` 接受 `room` 取代全息房。新增 `opening/venueRoom.d.ts`。`tsc --noEmit` 通過。證據：`~/city2127-evidence/venue-model/r7/sheet.jpg`（7.53／7.75／8.7／9.3 s）。

## 第八輪：穿窗效果（方向 2，2026-12-02）

rex 在三個方案（玻璃藍色波紋、藍帶繞窗框再拖出城市、過曝白閃）中選擇方案 2：

- 室內（`opening/venueRoom.js`，只限 `?path=4`）：藍帶路線延伸至出口窗格腳（相機穿窗線 x = 0）；4.55–4.95 s 每 4 秒的循環光脈淡出，4.95–6.15 s 一道較亮的出發光脈跑完全程，之後路線保持亮起；6.15–6.85 s 光由窗腳分兩邊沿窗框（內縮 0.12 m、室內 z 0.16）爬到頂部會合；10.8–12.2 s 淡出。
- 室外（`opening/holoPortal.ts`，城市 iframe，只限 `?solid`）：城市本身的窗柱、窗台及窗頂外 0.8 m 一圈藍框（室內框被城市窗柱遮住，所以室外另畫）；藍色光尾由窗腳下 1.2 m 筆直射出，再以一條長弧落到 hero 鏡頭下方 4 m，6.85 s 起射出、7.9 s 到達，之後每 1.4 秒一道光脈向外流動，10.8–12.2 s 淡出。光尾點列由 `opening.js` 的 `exitTrail()` 計算後傳入 `cityOpeningPortal`。
- 已知限制：室內光脈及窗框光圈在鏡頭接近窗口時大多在畫面外（窗格 5.6 × 8.2 m，比視野大），主要效果在 6.9 s 起的射出及 8.2–9.4 s 回望；光尾在 hero 前段很幼。`?arrival` 及 `openingLook` 預設時間不受影響（時間均早於 4.5 s）。
- 驗證：`tsc --noEmit` 通過；root `npm test` 通過；未跑 build（按指示）。證據：`~/city2127-evidence/venue-model/r8/sheet.jpg`（6.6–11.0 s 十二格）、`window-cross.mp4`（全段）、`window-cross-5.5-11.5.mp4`（穿窗片段）。

### rex 對第八輪的意見及修改（2026-12-02）

rex：藍光不用飛出城市，因為之後來賓的選擇光點會一同飛出城市。已刪除城市光尾（`exitTrail()` 及 `buildTrail`），`cityOpeningPortal` 改傳 `exitFrame: true`，`holoPortal.ts` 只保留窗外藍框（`buildExitFrame`，6.85 s 起亮、每 1.4 秒一道光脈、10.8–12.2 s 淡出）。室內出發光脈及窗框光圈不變。`tsc --noEmit` 通過。證據：`~/city2127-evidence/venue-model/r9/sheet.jpg`（6.9／7.2／8.4／9.4 s）。

## 第九輪：選擇光點出窗入城（示範版，2026-12-02）

rex 同意以下做法（只作開場示範，結果固定為 Q05 NE PARK，未接問卷；接線另開任務）。新增 `opening/voteLights.js`（及 `.d.ts`），室內畫布與城市 iframe 以同一函數 `voteLightState(t, lot)` 由時間計算位置（window-local 米制）：

- **起點（供 HAL223 枱任務沿用）**：`VOTE_TABLET = { x: 1.2, y: −1.585, z: 10.82 }`（window-local，地面 y −2.4），即來賓面向 HAL223 時枱面左前角示範 iPad 的屏幕。`venueRoom.js` 的 `voteTablet()` 為臨時 iPad（傾斜角與全息版相同），0.6–1 s 屏幕亮起，1.3 s 一下閃亮。rex 之後的 HAL223 枱（雙 iPad，左前及右前）應把左邊 iPad 屏幕放在此點，或改 `VOTE_TABLET`。
- **室內**（`opening.js` 房間畫布，7 s 前）：1 s 起四粒光每隔 0.12 s 由屏幕升起，1.75–3 s 轉到鏡頭路線前方 0.9 s 的位置（左右各 0.42 m 散開），之後一直在鏡頭前飄，約 6.1 s 先出窗。結果題一粒較大、綠色（`VOTE_DEMO.color`，環境軸色），其餘三粒暖白（`#fff1d6`，與投票旅程一致）。
- **城市**（`holoPortal.ts`，7 s 起）：三粒白光 7.4–8.2 s 上升淡出；綠光 7.1 s 起沿弧線飛向 NE PARK（−210, 0, −135），11.5 s 落地，掃描環 1 秒內擴大，之後留一盞燈籠及淡綠光柱至片尾。城市日景太亮，城市部分改用一般混合（`daylight`）；GTAO 預通道會把精靈畫成黑方塊，已加入 `main.ts` 的排除列表（`openingPortal.voteLights`）。
- 已知限制：綠光在 8.4–10.4 s 的大部分飛行在畫面外，只在出窗前後及 hero 落地可見；hero 鏡頭中落地點細小（約畫面右下中部）。
- 驗證：`tsc --noEmit`、root `npm test` 通過；未跑 build。證據：`~/city2127-evidence/venue-model/r10/sheet.jpg`、`sheet2.jpg`、`vote-lights.mp4`（全段）、`vote-lights-1280.mp4`。

## 下一步

待 rex 評選擇光點示範（大小、亮度、落地是否要更顯眼）；之後 HAL223 枱按 rex 概念圖重建（另一任務，沿用 `VOTE_TABLET`）；正式接線另開任務。
