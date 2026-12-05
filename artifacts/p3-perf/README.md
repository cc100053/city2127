# P3 效能基線（時間跳躍）

由 `node scripts/perfBaseline.mjs <輸出.json> [--size=1920x1080] [--headed]` 生成（需先開 `npm run dev -- --port 5180`）。每個狀態量度一格的 renderer.info（陰影圖、AO 預處理及主場景所有 pass 合計）、GPU 記憶體物件數、JS heap，以及 6 秒 requestAnimationFrame 的幀時間。

`2026-12-05-macbook-m6.json`：開發機（Apple M6，ANGLE Metal），headless Chrome，1920×1080，`pivot/2027-2127`（已接入隊友四個 2027 場地）。只代表此機；FPS 受 60 Hz vsync 封頂，展場電腦須另行實測。

| 狀態 | draw calls／格 | 三角面／格（全部 pass） | FPS | p95 幀時間 |
| --- | --- | --- | --- | --- |
| 2027 主鏡 | 2,090 | 18.5 M | 50.6 | 33.4 ms |
| 2127 主鏡 | 4,141 | 28.7 M | 40.7 | 33.4 ms |
| 飛出 t=4（波前橫過） | 714 | 16.8 M | 60.1 | 16.7 ms |
| 飛出 t=7（軌道低飛） | 2,036 | 24.2 M | 60.1 | 16.8 ms |
| 飛出 t=11（爬升） | 2,598 | 25.3 M | 60.1 | 16.7 ms |

JS heap 約 0.96–0.98 GB；幾何 1,632–1,651、貼圖 93、shader program 212–214。隊友四個 2027 GLB 合共約 8.7 萬三角面，佔比極小；最重的是 2127 主鏡（draw calls 為 2027 的兩倍）。
