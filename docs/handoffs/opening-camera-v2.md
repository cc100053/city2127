# Opening Camera V2 · DEV 試片

- Owner rex，2026-12-13。獨立 worktree 9206，分支 `codex/opening-camera-v2`。只供選版，未經 rex 批准不合併。沒有建立排程。
- 開工為乾淨 detached HEAD `d7e001b770be6bc9c9ea88d93d8e15798b3e95bf`，亦為回退點。fetch 後對 origin/codex/opening-animation-polish 0/0，對 origin/main `c196702b216907f3ebf5998a9704d458efb70349` 領先 396、落後 0。無衝突。沿用[上一輪](opening-animation-polish.md) 已驗證的 df0047b6 模型，基線片在 ~/city2127-evidence/opening-polish/models/sequence.mp4。
- 實作與錄片版本 `5abe4bb64d7bbdb86c21b988d9f482552a631b6d`。復原原版可直接移除 cameraV2 或開啟上面基線。未改聲音檔、GLB、道路、問答、四站或 survey 時鐘。

## 播放

本機 ~/city2127-evidence/opening-camera-v2/ 的 review.html 可同步比較、選段及切換版本。ABC.mp4 左至右 A、B、C，使用 A 音軌。A.mp4、B.mp4、C.mp4 及各自的 -sheet.jpg、.json 由 record-clip 產生。影片與原始證據不入 Git。

```sh
npm run dev -- --port 5296
# /opening/?timejump&answers=Q01A,Q05B,Q07C,Q09A&cameraV2=A
# 以下錄片指令會自行開關 Vite
npm run clip -- opening-camera-v2/repeat/A --range=0,69.399 --sound --max-mb=54 --answers=Q01A,Q05B,Q07C,Q09A --query=cameraV2=A
```

把 A 改成 B 或 C。只限 DEV 無 screen 的 timejump 樣片。使用 openingSegments().hero[1] 作排他終點，改答案時間請重新讀取。原版按[開場審閱](../OPENING_REVIEW.md) 保留。三版共用正午、城市時鐘及四個答案。

| 秒 | 內容 |
| --- | --- |
| 0–2、2–9.5 | 2027 待機與海灣空鏡，從北面看銀球，繞西翼進窗。樣片自動開始，展覽掌掃觸發保持原狀。 |
| 9.5–13、13–37.8 | 由攤位上方降至 HAL223。答題保持原來 24.8 秒。 |
| 37.8–44.2 | 四色光球領路，共用 S 彎，提早轉向窗外。 |
| 44.2–47.7 | 出窗先見 2027，角色約 44.62 秒開始飛行。45.95 秒波半徑開始增加，約 47 秒越過鏡頭。 |
| 47.7–52、52–55.8 | 由列車左後並行後上升，沿銀球轉向環身。 |
| 55.8–60.2 | 斜望環身，對軸減速再穿圓心。 |
| 60.2–67.2、67.2–69.4 | 沿海灣拉遠，65.2、65.6、66、66.4 秒落標，接回 hero 漂移。69.4 秒首站起步不入片。 |

## 實作與選版

[取景](../../opening/cameraV2.js)以單調分段三次插值分別控制位置與視線，保留 holoCamera 的玻璃、室內下降和出口通道。opening.js 只為樣片增加 7 秒入場與 5 秒 ride。列車、飛船、角色、光球跟 rideBeat，光球彈簧與拖尾取同一路徑。時間波另延遲出發，標記、聲音事件及後段起點跟新時鐘。聲音沿用原版素材與連續環境音曲線，未為三條路線重新烘焙逐物件掠過聲。

- 首選 A。追車時高於軌面 8 m，保留車身與遠方環身，抬頭接銀球較平衡。
- B 高於軌面 3.6 m，最近車窗，傾角最高 7°，車身佔畫面較多。
- C 高於軌面 20 m，入場更高，適合看岸線、高架及百年城市相對位置。
- 共用通道仍會短暫看到 HAL227 背板和近窗白柱。銀球段的視線由列車移向球體再交給巨環，並非全程鎖定球心。保留現有模型供選版後評估。

## 驗證

- 測試檔 tests/timeJump.test.ts 以 60 Hz 量度三版，鏡頭至最近列車車廂中心分別約 15.7、8.8、31.3 m。這是中心距離。時間波單調向外，一次越過鏡頭。光球在玻璃處世界位置差小於 0.000001 m，四粒到達各自落點。
- 120 Hz 取樣視線單位向量夾角，不計 roll。原版 48–51 秒累計 273.8°、峰值 120.4°/s。新片穿環後 60.2–63.2 秒為 102.1°、48.6°/s。入場峰值 50.6°/s，室內 74.7°/s，部分轉向高於 20–40°/s 起始建議。
- Chrome 實景 finalA/B/C 各 55 個位置及 finalRaysA/rays.json，為提交前同份程式。fuji/core/mid 子物件 2/4/4。城市路徑每 0.06–0.08 秒一段，三版各 826 次雙向合計射線均無命中。按數個代表時刻取可見網格，略過波殼、角色、專用交通及波後舊城。未覆蓋動態物件全時段或鏡頭體積。室內另看實拍及玻璃兩邊 pose。

- 乾淨 5abe4bb6 的三版 clip 各 1600×900、H.264 30 fps 2,082 格，末格 69.3667 秒。ffprobe 影像 69.400 秒、AAC 69.397 秒，43 個 cue，音量平均 −25.6 dB，無 page error。ABC.mp4 同格數。Chrome 在播放器第 50 秒逐個切換並跳至最後一段成功。
- 重新逐版跑 soloA、soloB、soloC，均見角色 44.60 秒隱藏、44.64 秒顯示，末格四標記 opacity 皆為 1。soloX 無效值仍為 57.4 秒。live 使用本機 survey 8536、Vite 5296，`?screen&timejump&cameraV2=B` 仍見掌掃提示，模擬 fly-in 在 2.75 秒到玻璃、4 秒到 HAL223，兩點都無角色。guest 用 `?hand&noscan` 顯示觸控後備，未驗實機掌掃。兩個伺服器已停止。

### 本機畫面間隔

macOS 無頭 Chrome，960×540。停止錄影後每次開一版，固定鏡位略過 6 格，再取 45 個 requestAnimationFrame 間隔，中位數／P95（ms）。背景有 Node 測試。這些數字只描述該次固定畫面，未驗收連續播放或展場 4K。

| 秒 | A | B | C |
| --- | --- | --- | --- |
| 9.5 | 16.7/17.5 | 16.6/17.7 | 16.6/17.4 |
| 43 | 16.7/17.2 | 16.7/17.4 | 16.7/17.0 |
| 46 | 16.9/18.4 | 17.7/20.3 | 16.8/17.3 |
| 50 | 16.6/17.6 | 16.7/18.4 | 17.0/20.9 |
| 54 | 17.9/20.4 | 20.4/23.9 | 16.5/18.5 |
| 60 | 16.8/21.0 | 16.4/18.5 | 16.7/17.7 |
| 65 | 19.5/23.2 | 17.5/20.6 | 20.6/26.8 |
| 68 | 22.9/27.0 | 21.9/26.0 | 24.6/28.9 |

## 交接

- 2026-12-13 完成實作與本機驗證。root npm test、npm run build、git diff --check 通過。npm test 初次受沙箱 localhost EPERM 影響，編碼期間一次 assertGuard 自測超時，錄片後完整重跑通過。survey 只為本機驗證 build，未改程式。Vite 保留大型 chunk 及 Spark source map 提示，npm ci 報告 root 1 項、survey 2 項高嚴重性依賴告警，未調整依賴。
- 工作分支 origin/codex/opening-camera-v2，實作 5abe4bb6，後續僅同步文件。下一步由 rex 看三版選定運鏡，再決定白柱等近鏡問題及展場時鐘。未合併。
