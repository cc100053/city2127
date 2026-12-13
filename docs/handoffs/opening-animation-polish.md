# 開場動畫打磨

2026-12-13 rex 已批准將本分支 d7e001b7 隨 A-fast 一併整合。見[正式開場交接](opening-camera-v2.md)。以下為原紀錄。

- Owner rex，2026-12-13，專用 worktree 36a1，分支 `codex/opening-animation-polish`。未經批准不合併。
- 02:30 JST 開工 `7bae4a2a-58c4-4ec4-8f93-f1b62e511e0f`。按 07:30:31 重置校準，07:31 `124461ad-3592-4ca5-a255-48c79651fd9a`，12:31 `0a06436c-288f-45df-adfe-80f89a719cc4`。
- 第一窗口。草稿 `f16c90ad` clean detached，fetch 後比 origin/pivot/2027-2127 落後 2、領先 0。實際 base 及回退點 `6247f3707a4aa2c8f48ce83b17b6298c7d501606`，包含 [pivot](pivot-2027-2127.md) 已驗證 `718fab52` 及 cold-start。新分支起點與 pivot 0/0。回退可直接選用該 base，不改寫共享歷史。
- 真景閘門通過。Chrome 的 cityScene 在 openingSeek(0) 找到 z27-city-fuji/core/mid，子物件數 2/4/4。見本機 ~/city2127-evidence/opening-polish/before/0.json。src/main.ts 在 loadCity2027 成功後才調用 fullCity。
- 範圍按 [review](../OPENING_REVIEW.md)，相機 #37、音效 #39、周邊與道路 #35 #23、時序及 27 座模型凍結。截點取 openingSegments().hero[1]，不含首站移動。

## 第一窗口完成，待 rex 驗收

- `a58eacd6` 基線記錄，`d5e0dd1b` 已驗證實作。R1–R3、獨立審閱及另開 Chrome 確認輪完成。root npm test、npm run build、git diff --check 通過。Vite 提示有大於 500 kB 的 chunk。npm ci 報告一項高嚴重性依賴問題，未改依賴。survey 只作本機實測，build 成功，未改 source。
- 本機證據 `~/city2127-evidence/opening-polish/review.html` 與 `final/sequence.mp4`。ffprobe 驗證 H.264 1600×900、30 fps、1,722 格與 AAC 均長 57.400 秒。抽查首尾及七個中間畫面，音軌有訊號。定稿 43 個 cue，排除 57.4 秒巡禮起點。錄影與待機、掌掃預覽無 page error。Vite 5279、survey 8529 已停止。
- 下一步由 rex 審閱工作分支。未合併。12 秒取景微差、原路線遮擋、實機與 4K 限制見 review。第一窗口已完成，餘下兩個提醒不再需要。

## 模型跟進 · 2026-12-13

- 收到 rex 指出 34 秒閃爍及 42 秒穿球。開始時 `ba1ca08a` 和遠端工作分支一致，較 pivot 領先 3、落後 0。回退本輪可在工作分支 revert `df0047b6`，保留上輪成果。
- 已驗證 `df0047b6`。改 22F 場館生成器、Blend、GLB、標牌和 2127 富士大樓共用結構，故其他可見該大樓的鏡位亦會顯示新托座。未改巡禮、相機、時序、聲音、道路或 27 座選項模型。R4 找出的空位錯牌已由 R5 修正，獨立覆核通過。
- root npm test、npm run build、git diff --check 通過，保留 Vite 大型 chunk 提示。實測及 47 項 Blender 警告見 [review](../OPENING_REVIEW.md)。逐格檢查 34.0 至 35.6 秒前的 48 格窗頂，未再見原閃紋。錄影 1,722 格，H.264 和 AAC 均 57.400 秒，43 個 cue，無 page error。5279、5280 已停止。
- 本機 `~/city2127-evidence/opening-polish/models/` 內 sequence.mp4 為新版，window-comparison.mp4 與 sphere-comparison.mp4 左舊右新。下一步由 rex 驗收。未合併。
