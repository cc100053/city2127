# venue-model — 實體 22F 會場模型（開場打磨）

- Owner: rex
- Status: IN_PROGRESS（HAL223 R3：真 iPad 與模型同步，待 rex 實測）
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

### rex 對第九輪的意見及修改（2026-12-02）

rex：四粒光的動作要更動態，不要一齊浮起一齊移動，可加前後距離或速度差異。`voteLights.js` 改為每粒光各自一組參數（`LIGHTS`）：升起時間（1.0／1.05／1.18／1.32 s）、升起長度及懸浮高度各異，懸浮時在 iPad 上方各自繞小圈；轉往路線的時間各異（1.6–2 s 起，1–1.5 s）；跟隨時領先鏡頭的時間各自以正弦擺動（例如 1.25 ± 0.4 s、0.7 ± 0.3 s），因此會落後、追上及互相穿插；左右及上下亦各自擺動。三粒白光淡出時各向不同方向飄走。結果光離線飛往地塊的起點改由 `follow(0, 7.1)` 計算，保持連續。證據：`~/city2127-evidence/venue-model/r11/sheet.jpg`（1.2–7.6 s）、`vote-lights-dynamic.mp4`、`vote-lights-dynamic-0-9s.mp4`。已知限制：轉往路線期間（約 2–2.5 s）有光點在鏡頭很近處掠過，畫面上會變成大光團。

## HAL223 展台（第一輪，2026-12-02）

rex 提供概念圖（W1980 × D700 × H900 枱、65 吋顯示屏、W1980 × H200 字幕條、全高 2100），確認：枱面只放左右兩部 iPad；Station A 在左（來賓面向攤位時），B 在右；「送出時大屏切入會場」留待之後另開任務。本輪在獨立 worktree（`../city2127-hal223`，分支 `claude/project-thread-48l83r`，由 `claude/project-thread-4buep3` 開出）完成。

- `build_venue.py`：`hal223_table()` 取代 HAL223 的通用攤位。槍灰機身、光面黑枱面、前緣及兩端青色光邊；正面有六角燈板、藍色及橙色光條、青色斜紋、右側通風模組及腳部警示斜紋；後牆 2.1 m，內嵌面板加青色外框；65 吋顯示屏（1445 × 833，連腳頂高 933 mm）；兩支青色光柱（暗色柱帽、綠色狀態燈）；角柱；頂部 W1980 × H200 字幕條；兩個 iPad 支架（43° 傾角，`TABLET_*` 常數）。新增 `hal_*` 材質九種。85,748 三角面，7.0 MB。
- `opening/venueRoom.js`：`hal223Dressing()` 以 CanvasTexture 畫字幕（主標題及 rex 概念圖上的副標）、機身「HAL223」名牌，顯示屏貼 hero 截圖（`asset/models/venue-22f-forum/hal223-monitor.jpg`，現時城市主畫面）。`hal223Tablets()` 取代臨時 iPad：A（左）、B（右）各有機身、屏幕及屏幕外一圈光框（待機白色呼吸）；A 沿用 0.6–1 s 亮屏、1.3 s 閃亮。HAL223 原有的琥珀號牌及兩行文字已移除。（2026-12-12 WP5：iPad 只留中間一部，屏幕改為大屏即時畫面、iPad 屏幕跟進度，見 [pivot handoff](pivot-2027-2127.md#收尾修正-wp5會場2026-12-12主-checkoutrex-准許推送至-pivot)。）
- `opening/voteLights.js`：`VOTE_TABLET` 改為左 iPad 屏幕中心 `{ x: 1.2, y: −1.404, z: 10.86 }`（枱面 0.9 m 高，比舊位高 8.5 cm）。
- 驗證：`tsc --noEmit`、root `npm test` 通過；未跑 build。證據：`~/city2127-evidence/venue-model/hal223-r1/sheet.jpg`（來賓視角 0 s、正面、機身、iPad、側面、斜角）。
- rex「加多少少燈光」：`hal223Dressing()` 加一盞冷白柔光頂燈（來賓頭頂後方 4.2 m 高，照枱及後牆）及枱前地氈一團青色反光（點光源）；iPad 屏幕待機亮度及光框呼吸亮度提高。證據：`hal223-r2/before-after.jpg`（左舊右新）。
- 已知限制：iPad 在 0 s 的來賓視角中仍細小；顯示屏截圖含城市頁的英文 UI；光柱及光邊亮度沿用概念圖霓虹風格，比會場其他光線亮。

## HAL223 iPad 光框狀態（R2，2026-12-02）

rex 接受加燈後的展台。`opening/venueRoom.js` 的 `hal223Tablets()` 改為狀態系統（`PHASES`）：

- 待機 `idle`：白色光框呼吸；作答 `answering`：青色 `#38d6ff`，屏幕亮起；送出 `sent`：藍色 `#2f6bff` 並一下增亮，屏幕白閃；結果 `result`：0.8 s 內由藍轉為結果顏色（示範用 `VOTE_DEMO.color` 綠色）。光框外加一圈柔光（加色混合，交由光暈後期擴散）。
- 送出後：0–0.45 s 一點光沿光框跑一圈；0.4–0.85 s 一道藍光由 iPad 支架腳沿枱面跑到顯示屏腳；0.8–1.5 s 顯示屏外框閃藍，畫面蓋一層藍色。兩台 3 秒內先後送出時，兩道光在顯示屏腳相遇，外框及畫面閃得更亮更白。
- 事件格式 `{ A: [[phase, at, colour?], ...], B }`：開場用示範時間軸（`?hal=both` 兩台同時送出、`?hal=idle` 全待機，預設 A 作答 → 0.55 s 送出 → 2 s 結果，B 待機）；R3 經 `room.userData.hal223.push(station, phase, at, colour)` 推入即時事件。
- 驗證：`tsc --noEmit` 通過。證據：`~/city2127-evidence/venue-model/hal223-r3/sheet-a.jpg`（預設）、`sheet-both.jpg`（兩台），0.3–2.6 s 九格。
- 已知限制：枱面光道在來賓視角較淡；`openingLook` 逐格圖不含選擇光點（只在播放時畫）。

## HAL223 未來感 pad 及送出光粒子（R2b，2026-12-02）

rex 評 R2「唔明顯」，要求 polish，可改成未來感 pad，並用 Gemini 出目標圖。目標圖（`~/city2127-evidence/venue-model/hal223-r4/gen/`，提示詞 `prompts.md`）：A＝浮空玻璃 pad、光環、枱面光團；B＝送出時藍色光粒子流沿枱面流到顯示屏腳，再沿兩邊框爬上，成個框發藍光。rex 接受，並要求 pad 斜向面向觀眾（之後做手勢操控）。

- `build_venue.py`：iPad 支架改為兩個橢圓深色金屬底座（拉絲金屬邊），光環由 three.js 畫；刪除 `slab_zy`、`TABLET_TILT`、`TABLET_H`。86,004 三角面，7.1 MB。
- `opening/venueRoom.js` `hal223Tablets()`：圓角玻璃 pad 傾斜 50° 面向來賓，浮於底座上方並輕微上下浮動；屏幕畫住民の窓 問題頁輪廓（CanvasTexture）；pad 四邊光環＋外圍柔光、底座外一圈橢圓光環、枱面光團，全部跟狀態色（`PHASES`）。送出：光點沿 pad 邊跑一圈（0.45 s），之後每台 320 粒光粒子（`THREE.Points`，加色）由 pad 下緣經枱面流向顯示屏腳，再分左右兩邊沿框爬上（`STREAM`，約 0.2–1.9 s），顯示屏外框及畫面隨之發藍（`FRAME`）。兩台同時送出時框更亮更白。
- `opening/voteLights.js`：`VOTE_TABLET` 改為左 pad 中心 `{ x: 1.2, y: −1.367, z: 10.86 }`。
- 驗證：`tsc --noEmit`、root `npm test` 通過；未跑 build。證據：`~/city2127-evidence/venue-model/hal223-r5/sheet-a.jpg`、`sheet-both.jpg`（0.3–3 s）、`a-guest.jpg`（開場 0 s）、`send-both.mp4`（0–3.5 s）。
- 已知限制：枱面上的粒子流部分被顯示屏腳擋住；粒子為柔和光點，未有拖尾。

### rex 對 R2b 的意見及修改（2026-12-02）

rex：粒子移動太急、太簡陋，要跟目標圖有粒子及流動感；粒子應該升起後帶鏡頭出窗外的真實城市，而不是送上顯示屏。已刪除枱面光道、顯示屏外框閃光及藍色畫面層。

- 送出後粒子由 pad 玻璃面各點升起（0.6 s 內陸續離開），繞住正在升起的四粒選擇光點旋轉（各自半徑、轉速、方向、閃爍），逐漸收窄成拖尾，跟住光點沿鏡頭路線飛向出口窗格；顏色由送出藍漸變成各光點顏色（結果題綠、其餘暖白），6.4–7.2 s 淡出，之後由城市內的光點繼續。每粒光點 96 粒細火花加 20 粒柔光點（兩組 `THREE.Points`）。B 送出時（`?hal=both`）自己升起一團粒子並在 2.5 s 內散去。
- 粒子只在顏色加光、不改 alpha（`CustomBlending`）：普通加色混合會寫入 alpha，令窗口挖空處（城市畫面）出現黑點。
- 證據：`~/city2127-evidence/venue-model/hal223-r6/opening-0-7.6s.mp4`、`sheet.jpg`（0.8–6.5 s）。
- 已知限制：粒子位置由示範時間軸的 `voteLightState(t)` 計算，R3 即時事件需要把光點時間對齊送出時間；轉往路線期間（約 2–2.8 s）光點在鏡頭很近處掠過，仍會成大光團。

## HAL223 真 iPad 同步（R3，2026-12-02）

範圍（建議方案 1，待 rex 確認）：伺服器站台狀態事件、真 iPad 發光框、開場頁接收事件；「送出時大屏切入會場」不在此輪。分支 `claude/project-thread-xayzlo`（worktree `../city2127-hal223-sync`，由本 HAL223 分支 `4a131144` 開出）。

- 共用（`survey/src/shared/stationPhase.ts`）：狀態 `idle`／`answering`／`sent`／`result`，顏色 `PHASE_COLORS`（與 `venueRoom.js` 的 `PHASES` 相同）；結果色 `resultColor(outcome)` 即大屏結果光點顏色（換模型時為地塊軸色、Q02 為能源色，其餘為中性 `#fff1d6`），非 Meter 數值。root `tests/stationPhase.test.ts` 以 `rotationFlights` 逐題逐選項核對。
- 伺服器：`stationPhases(ctx)` 由 A/B 站台 session 推算：預約中＝作答，已提交＝送出，至 `resultAt`（該提案的大屏播放時間，最少送出後 `SENT_HOLD_MS` 1.5 秒）轉為結果；session 結束、租約到期、Undo 或重設後為待機。狀態改變時廣播 `{ type: 'station-phases', stations: { A, B } }`（請求後及每秒站台計時器，只在有變化時發出）；新連線時若有站台忙碌即補發一次。單站（無 `stationId`）不會觸發。`monitorDebugView` 已忽略此事件；root `surveyView`、module-swap 原本已忽略未知類型。
- 真 iPad（`survey/src/ui/hand/stationFrame.ts`，只限 `?hand`）：由頁面本身的畫面推算狀態，不需連線：歡迎＝待機白色呼吸，開始、問題及確認＝作答青色，提交及等待＝送出藍色並有一點光沿框跑圈，結果及交接＝結果色（`HandView.result.color`）。固定覆蓋層、不接受觸控；呼吸只動 opacity，跑圈光為遮罩內旋轉的圖層（transform），轉色時 border 及 box-shadow 過渡一次。單站模式（無 `station`）亦顯示發光框，但模型 pad 不會亮。送出至少保持 1.5 秒藍色，與伺服器 `resultAt` 一致。
- 模型（`opening/stationSync.js`、`venueRoom.js`）：`/opening/?room=holo&solid&survey`（或 `survey=ws://host:port/ws`）連接 survey 伺服器，把事件轉為 pad 事件（`hal223.set(station, list)`），pad 用自己的時鐘（`hal223.clock()`），開場停在來賓視角，按 Space 才播放。即時模式下兩台 pad 送出時都用「自己升起再散去」的粒子，不跟示範時間軸的選擇光點（出窗屬另一任務）。
- 驗證：survey `npm test`（新增 `tests/stationPhases.test.ts`：作答、送出→結果時間、顏色、Undo、租約到期、連線補發、只廣播一次）、root `npm test`、兩個套件 `tsc --noEmit` 通過；iPad 發光框以靜態頁在瀏覽器檢查四個狀態；即時開場頁以臨時 survey 伺服器（輪換題組、暫存資料庫）及 Vite 實測：待機兩台白、A 開始作答轉青、送出藍色並升起粒子、結果轉為結果色（該次 Q01 換模型，無地塊，故為中性色）、B 開始作答右邊轉青。證據：`~/city2127-evidence/venue-model/hal223-r7/sheet.jpg`。未跑 build，未在真 iPad 上實測；展覽伺服器及真 iPad 需重新 build survey 並重啟伺服器才會生效（由 rex 決定）。
- 已知限制：開場播放完畢後畫布隱藏，pad 不再顯示（重新載入頁面即回到來賓視角）；iPad 由提交直接跳到結果（未經 `submitting` 畫面）時不會顯示送出藍色；來賓在交接頁觀看地標超過結果租約（大屏播放後 18 秒）時，伺服器結束 session，pad 先轉待機而 iPad 仍顯示結果色；送出期間 iPad 幀率（大圖層旋轉加遮罩）未在真機以 `&fps` 量度。

## 大屏飛入／飛出會場（第一輪：狀態機及大屏頁，2026-12-02）

rex 確認方案（2026-12-02）：大屏改用正式宿主頁（會場畫布在上，城市 iframe `/?survey&venue` 在下）；時間可以加長，效果優先；R3 分支先合併入 main（已合併，`ecce2f4b`）；單站亦飛入；飛入途中送出則整段飛入播完再飛出；預約過期逆向飛返城市；所有投票光由 HAL223 窗口出發；地標由伺服器及 iPad 兩邊把關。分支 `claude/project-thread-ehw8xc`（worktree `../city2127-screen-flight`）。

- 狀態機（`survey/src/shared/screenStage.ts`，純函數）：`city`、`fly-in`、`venue`、`fly-out`、`result`、`landmark`、`fly-back`；優先次序 結果 > 地標 > 會場 > 城市。時間：飛入 4 秒（＝`ARRIVAL_LAND`）、飛出 3 秒、飛返 4 秒、結果特寫返回 hero 2 秒（＝`resultTimeline` `FLY_OUT`），由 root `tests/screenFlight.test.ts` 釘住。
- 伺服器（`screenService.ts`，記憶體內，與地標持有人相同）：`SURVEY_VENUE=1` 時，大屏在會場（或飛入中）送出的結果，`displayAt` 推後至飛出完成（會場：送出後 3 秒；飛入中：飛入完 + 3 秒），13 秒閱讀時間不變；排隊結果不加時間。狀態改變時廣播 `{ type: 'screen-stage', stage, elapsedMs, resultInMs?, exploreOpen }`（相對時間，不需共用時鐘），新連線即補發。未設 `SURVEY_VENUE` 時結果時間與以前相同，亦不廣播。
- 地標規則（只在 `SURVEY_VENUE=1` 生效）：大屏須在城市（或已在地標）；另一站台作答中（未送出的預約）或有結果播放／排隊時不可開地標。伺服器回 `explore_busy`；`exploreOpen` 列出現時可開地標的站台（`A`／`B`／`single`），iPad 觸控版及 `?hand` 版只在自己站台在列時顯示地標按鈕／卡（正在觀看地標者仍可轉換或按戻る）。另一站台已送出、在看結果或交接頁不算忙碌。
- 城市（`main.ts`）：`?venue` 在正式 build 亦提供 `cityPose`、`cityOpeningPortal`、`cityOpeningExterior` 及新的 `cityRelease()`（交還鏡頭予 hero／結果／地標）；其他 DEV 掛鉤不變。`voteJourney.ts` 投票光起點改為 HAL223 出口窗（`HAL223_WINDOW`＝`FUJI_EXIT.point`，向外 3 m），所有結果適用。`surveyView` 靜默略過 `station-phases`／`screen-stage`。
- 大屏頁 `/opening/?screen`（可加 `&survey=ws://host:port/ws`）：自動用全息＋實體會場及即時 pad，城市 iframe 載入 `/?survey…&venue`；`screenStage.js` 接收事件，`renderScreen()` 把狀態對應到 `?arrival` 時間軸：飛入順播、會場停在 4 秒、飛出及飛返倒播（飛出在結果開始前 150 ms 完成並 `cityRelease()`）；其他狀態隱藏會場畫布，城市鏡頭自理。斷線當城市處理。
- 驗證：survey `npm test`（新增 `tests/screenStage.test.ts`：狀態機、會場送出延後、飛入中送出、地標規則、HTTP／WebSocket 由飛入至飛返、單站飛入及送出延後）、root `npm test`（新增 `tests/screenFlight.test.ts`）、兩個套件 `tsc --noEmit` 通過；未跑 build。以暫存 survey 伺服器（輪換題組、`SURVEY_VENUE=1`）及 Vite 用無頭 Chrome 實測：城市 → A 開始 → 飛入 HAL223 → 送出（`displayWaitMs` 2998）→ 倒飛出窗返 hero → 結果。證據：`~/city2127-evidence/screen-flight/r1/sheet.jpg`（`r1b` 為修正後重跑，啟動時會場畫布隱藏）。main 合併後 CI（含 build）通過；本分支未跑 build。未量度 FPS；iPad 隱藏地標未在瀏覽器實測。
- 已知限制：飛出仍是入場鏡頭倒播，pad 光點未帶鏡頭出窗（視覺輪次）；飛入由 hero 起步，若城市待機鏡頭正在 attract 移動會跳回 hero；`/opening/` 未加入 production build 輸入（現時經 Vite dev 伺服器運行，加入時需驗證 build，包括頂層 await）；展覽伺服器需設 `SURVEY_VENUE=1`、重新 build survey 及重啟（由 rex 決定）；單站 pad 不亮（只有飛入）。

### DEV 測試面板及 build（2026-12-02）

rex 要求 build 及可直接玩的 dev panel。root 及 survey `npm run build` 通過（`b0af8f66` 加面板前）。`/opening/?screen&dev` 加左上角面板（`opening/screenPanel.js`），經 `vite.config.ts` 的 `/survey-api` proxy（`SURVEY_HTTP`，預設 `http://127.0.0.1:8787`）操作 A／B／單站開始、送信（選項字母或隨機）、終了、地標及戻す，並顯示狀態、計時及事件紀錄；地標按鈕跟 `exploreOpen` 啟用。以無頭 Chrome 實測：開始 → 飛入 → 会場で待機 → 送信（3.0 秒後結果）→ 飛出 → 結果 → 城市。證據：`~/city2127-evidence/screen-flight/panel/`。

### rex 意見：飛入不要綠色光場（2026-12-02）

rex：飛入大致可以，但入窗前不要先由一塊綠色光場打開窗口，要由原本場景直接飛入窗口。`holoArrivalReveal` 改為不亮光場、不開光圈、不跑幕牆光環、無光暈及冷色框（`holoPortal.ts` 新增 `rim` 參數，預設 1，抵達時為 0）；窗格由第一格起已是平常的玻璃窗景（會場），室內掃描範圍照舊。`?arrival` 預覽及大屏飛入同時生效。證據：`~/city2127-evidence/screen-flight/r2/sheet.jpg`（0–4 s）。

### rex 意見：飛出用原有 R5 出場鏡頭（2026-12-02）

rex：飛出及飛入路線本來不同，飛出要用已做好的 R5 出場鏡頭。大屏 `fly-out` 改為播 `renderAt(t)`（`holoRoomShot` → 7 秒穿窗 → `holoCityFlight` 貼牆斜移、回望、拉遠），由入場落點 `ARRIVAL_ROOM_TIME`（0.6 s）播至 hero（12.5 s），按結果開始前 150 ms 結束拉伸時間；室內四粒選擇光點由 pad 升起帶鏡頭出窗。`FLY_OUT_MS` 由 3 秒改為 11.9 秒（`tests/screenFlight.test.ts` 釘住 = `CROSS_WINDOW + HOLO_FLY − ARRIVAL_ROOM_TIME`），即會場送出後約 12 秒才開始播結果；排隊結果不變。飛返城市仍為入場倒播。實測 `displayWaitMs` 11899。證據：`~/city2127-evidence/screen-flight/r3/sheet.jpg`（會場、飛出 1–12.5 s、結果）。已知限制：選擇光點沿用示範時間軸（由 A pad 升起、飛往示範地塊 NE PARK），B 送出時亦由 A pad 起；落到 hero 後城市投票光再由 HAL223 窗口射出一次。

### 飛出重設計：一鏡到底飛去結果（方案 A，2026-12-02）

rex 要求以導演角度重新設計飛出，並恢復 HAL223 版本的粒子流動感。提案比較「返 hero」與「直接飛去結果」，rex 選 A（直接飛去結果、不回望），路線先用通用路線，待 27 個模型齊全後再逐個地塊檢查及調整路線。分支 `claude/project-thread-kamfo1`（worktree `../city2127-flight-redesign`，由 `claude/project-thread-ehw8xc` 開出）。

- 時間：送出後播 R5 室內路線（入場落點 0.6 s 起），結果光點於 `JOURNEY_AT`（5.82 s，`voteLights.js` 由光點位置計算）穿過玻璃，此刻即結果播放時間：`FLY_OUT_MS` 改為 5.22 秒，城市投票光由 HAL223 窗口射出（只此一次），室內光點在玻璃處淡出交接。鏡頭 7 s 穿窗後以 `holoResultFlight`（`holoCamera.js`）升離 Fuji、沿結果特寫自身視線降落，於結果開始後 `CLOSE_UP_MS` 4.62 秒（＝`shotTimeline().hold`，投票光加 fly-in）停在特寫位置並 `cityRelease()`，城市 headline camera 由此接手，13 秒閱讀時間、iPad 結果時間及字幕時間不變。送出至建築開始變化約 10 秒（舊版約 17 秒）。
- 光點及粒子：大屏由 `city-state-updated` 的 `latestProposal` 得知送出站台（無 `stationId` 時用 A）及結果色（`resultColor`；visit 為中性色）。室內四粒光點由該站台的 pad 升起（`VOTE_PADS`），pad 粒子經 `hal223.flight()` 改跟同一飛行時鐘，恢復繞光點旋轉、收窄成拖尾、帶鏡頭出窗的效果；另一台在飛出期間送出時仍是自己升起再散去。門戶（城市側）的示範光點在大屏模式關閉。
- 城市：`?venue` 時 `cityPose` 不再取消 headline camera，`cityRelease()` 在結果進行中不跳回 hero，新增 `cityResultShot()`（`HeadlineCamera.goal`）；結果開始時不清除宿主鏡頭。投票光點離鏡頭 3–14 m 內淡入，避免穿窗時點精靈蓋滿畫面。宿主頁：鏡頭在窗平面後方但離窗 40 m 以上時不再顯示會場畫布（飛往 Fuji 以東地塊時曾出現全黑格）。
- 驗證：root `npm test`、root 及 survey `tsc --noEmit`、survey `npm test` 通過；未跑 build。以暫存 survey 伺服器（輪換題組、`SURVEY_VENUE=1`、port 8797）及 Vite（5187）用無頭 Chrome 實測：A 送出 → Q02 水之棚田塔特寫（`~/city2127-evidence/screen-flight/r4/sheet.jpg`）；B 送出 → 光點由右 pad 升起，至概念地塊（`r4b`，該次 8.8 s 一格全黑，已修正）；B 送出 → 海之花（`r4c`，修正後）。未量度 FPS；修正後未再測概念地塊一例。
- 已知限制：通用路線未逐地塊檢查碰撞；單站 pad 粒子由 A 升起但光框不亮。

#### 未來感飛行效果（rex 揀 1、2、3，2026-12-02）

- `holoCamera.js` `resultFlightFx(t, options)`：純函數，按穿窗後的飛行進度規劃效果（`RESULT_FX`）。(1) 擦身 air taxi：進度 0.16 時在鏡頭視線前 26 m、略高處由右至左橫過（55 m/s），鏡頭隨之輕微震一下；(2) 無人機群：48 架停在路線進度 0.36 附近（略低於路線），鏡頭接近時向外散開並側傾；(3) 鏡頭按轉向速率側傾（最多 0.3 rad，交接前回零），高速時有速度光紋。
- `opening/flightFx.ts`（城市 iframe 內建立，`main.ts` `cityOpeningFlightFx`）：重用城市的 `wingedAirTaxiParts`（加光尾及翼尖燈）與 `quadFleet`；速度光紋為 `LineSegments`，在鏡頭周圍循環。`cityPose` 新增 `up` 參數（側傾），`cityRelease()` 會還原。
- 通用路線最高點加 45 m 餘量（`RESULT_CLEAR`），否則飛往 Fuji 以東地塊時會穿過 Fuji 及周邊結構（`r5b` 截圖）。投票光點近鏡淡入範圍改為 10–90 m，穿窗時大光球不再蓋住畫面。
- 驗證：root `npm test`、`tsc --noEmit` 通過；暫存伺服器實測 `~/city2127-evidence/screen-flight/r5`（Q03 共享住宅）、`r5c`（Q04 西面住宅）、`r5d`（Q05 NE PARK，B 台）。
- 已知限制：無人機在夜景中主要以深色旋翼環可見；效果位置未逐地塊檢查。

#### rex 第二輪修正（2026-12-02）

rex：(1) 飛入一進室內光暗突然變化；(2) 光點一出窗就消失，要見到佢哋飛向落點，鏡頭最好跟住光點飛；(3) 飛去某地塊時直接穿過富士大廈。

- (1) 原因：穿窗前畫面是城市 iframe 內的會場副本（無陰影、不同色調），穿窗一刻換成會場畫布（中性色調映射及光暈），亮度一格內跳變。改為穿窗前 0.3 秒（`ENTER_FADE`）讓會場畫布由透明溶入（`drawShot` 的 `outside`）；穿窗後城市只有 Fuji 本身的室內，故溶接必須在穿窗前完成。證據 `r6-enter`（舊）、`r6-enter-c`（新），2.4–3.0 s。
- (2) 出窗後的四粒光點改由宿主規劃、在城市場景畫（`resultFlightPlan` / `resultFlightLights`，`flightFx.ts` 的光點精靈及拖尾）：結果光點沿弧線飛向地塊並於結果開始後 `LIGHT_LAND_MS` 3.78 秒落地，其餘三粒分開淡出；鏡頭在 7 s 穿窗後沿同一弧線追住結果光點（落後 1.18 s，略高 3 m，不低於落點／特寫高度加 15 m），光點落地前 0.9 s 起移向特寫位置，於 `CLOSE_UP_MS` 交接。城市的投票光（`VoteJourney.playRotation` 的 `venue` 選項）在大屏飛出時隱藏，但同一時刻落地，掃描環及燈籠照舊；`cityResultSite()` 提供落點。光點精靈離鏡頭 4–18 m 內淡入，免得穿窗時蓋住鏡頭。前一輪的近鏡淡入（`VoteJourney` 10–90 m）已移除。
- (3) 弧線改為 Catmull-Rom 航點：出窗、升至巡航高度、越過 Fuji（地面投影落在 Fuji 範圍時，巡航高度至少為 Fuji 頂加 35 m，並維持至越過其遠邊）、再降落。`cityFujiBounds()` 提供 `fuji-civic-chassis` 包圍盒，規劃時抽樣光點及鏡頭位置，不足則逐次升高 15 m。`tests/screenFlight.test.ts` 檢查東面地塊的光點及鏡頭全程不入 Fuji 範圍，及鏡頭由玻璃出發、停在特寫。
- 驗證：root `npm test`、survey `npm test`、兩套件 `tsc --noEmit` 通過；暫存伺服器實測 `r6a`（Q07 東面、越過 Fuji）、`r6b`（Q02，光點拖尾跟鏡頭）、`r6c`（Q04 西面住宅，光點落地及掃描環）。
- 已知限制：往東地塊時鏡頭爬升階段貼近 Fuji 上部外牆（未入模）；包圍盒只計 Fuji，其他高樓未檢查（待 27 個模型齊全後逐地塊檢查）。

#### rex 第三輪修正（2026-12-02）

rex：(1) 光點出窗時有一刻消失，鏡頭追上後才再見到；(2) 追光點時拖尾有時變黑。分支 `claude/project-thread-a0ccvi`（worktree `../city2127-flight-fix`，由 `claude/project-thread-kamfo1` 開出）。

- (1) 原因有二：城市光點在 `JOURNEY_AT` 後 0.5 秒才淡入，且離鏡頭 4–18 m 內再淡出，而室內光點同時在玻璃處淡出，約 5.95–6.3 s 兩邊皆不可見；之後光點已飛離鏡頭視線（鏡頭 7 s 穿窗後才轉向光點）。改為：城市由 `JOURNEY_AT − HANDOFF_LEAD`（0.3 s）起，按室內光點的位置、大小及亮度接手（`voteLights.js` `voteLightHandoff`，城市亮度＝1 − `glassFade`），於 `HANDOFF` 0.6 秒內移到規劃弧線（`resultFlightLights` 的 `handoff` 參數）；近鏡淡出縮至 0.4–1.2 m，光點最大 0.12 rad（免得交接時變成大光斑）。鏡頭在室內已轉向光點（`lookWeight`：`JOURNEY_AT` + 0.1 s 至穿窗後 0.3 s，`resultFlightRoomAim`），穿窗後沿用同一權重，故光點全程在畫面內。
- (2) 原因：城市的 GTAOPass 繪深度／法線時會隱藏 Points 及 Lines，但 Sprite 會以不透明方塊畫入，其遮蔽把光暈壓暗。`flightFx.ts` 的光點改為一組 `Points`（自訂 shader，逐點大小及顏色，與 `voteJourney.ts` 的光球同理）。
- 驗證：root `npm test`、`tsc --noEmit`、`git diff --check` 通過；暫存 survey 伺服器（輪換題組、`SURVEY_VENUE=1`）及 Vite 以無頭 Chrome 截幀：`~/city2127-evidence/screen-flight/r7a`（修正前半：交接後近鏡光斑及光點飛出畫面）、`r7b`（修正後，5.1–9.2 s 每約 0.15 s 一格，光點全程可見、拖尾無變黑）。未量度 FPS；只測 A 台一例。

待做（rex 排序）：(3) 切換建築時卡頓後模型閃現：先查是否效能問題，再打磨 A→B transition。

## 下一步

- 大屏飛出：rex 評審方案 A 及飛行效果（1–3）；27 個模型齊全後逐地塊檢查飛行路線及效果位置。
- 展覽啟動流程已接駁（2026-12-02 合併入 main）：README 三語及 `start-windows` 以 `SURVEY_VENUE=1` 啟動問卷伺服器，大屏幕開 `/opening/?screen`（`quality` 傳入城市 iframe）；按 README 流程以暫存伺服器實測城市 → 飛入 → 會場 → 送出 → 飛出 → 結果（`~/city2127-evidence/screen-flight/wire`）。`/opening/` 仍經 Vite dev server 提供，production build 未包含。
