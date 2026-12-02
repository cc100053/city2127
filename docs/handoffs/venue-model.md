# venue-model — 實體 22F 會場模型（開場打磨）

- Owner: rex
- Status: IN_PROGRESS（第二輪全廳待 rex 驗收）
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

## 下一步

rex 睇第二輪；之後設計「實體 → 全息」溶解及效果，最後按實物相建 HAL223。
