# hologram-rollout — 全息轉鏡推展至全部 27 座

- Owner: rex
- Status: 已實作，待 rex 看圖驗收；真 iPad 未測試
- Branch: `feat/hologram-rollout`（worktree `.claude/worktrees/hologram-rollout`，rex 2026-12-08 指定用 worktree；只推送，不合併）
- Base commit: `4bf72e2159e2fd0a52446923f4bea9ded829eb70`；已併入 `origin/pivot/2027-2127` `2d7fe545`
- Last verified commit: `de9c4714`
- Remote availability: `origin/feat/hologram-rollout`

## 目標

rex 2026-12-08：line 外觀及無底座版通過，其餘 25 座照做。流程、手感常數及開關（`holo.on`）與樣本相同，見[樣本交接](guest-hologram-console.md)的任務 2。建築、比例、地塊、周邊、題目流程、過場及結尾均沒有改動。

## 完成的工作

- `survey/src/shared/hologram.ts`：27 行，每行是模型名稱、範圍、不輸出的材質，以及有需要時的左右限度。
- `scripts/bakeHologram.mjs`：只留建築，略去地面、低處植物、人、街具及效果。27 個檔案共約 12 MB；iPad 只載入該位觀眾的四座，每座 70–890 KB。
- `scripts/hologramRoom.mjs`（新）：在城市內量度轉動範圍有否被鄰近建築遮擋，鄰座的三個選項都計算在內。
- `holoView.ts`：全息圖繞自身中心轉動，闊身及高身的建築都不會出格。
- `opening/tourCamera.js`：只抽出 `wayPast` 供測試使用，鏡頭行為不變。

## 十座收窄了角度

其餘 17 座為左右各 35°。以下十座再轉下去，鄰近建築會擋住大屏。

| 建築 | 左 | 右 | 原因 |
| --- | --- | --- | --- |
| Q02-A | 18° | 15° | 岸邊燈柱及鄰近模型 |
| Q02-B | 35° | 2° | Q09-C 的飛船及層架 |
| Q03-A | 35° | 15° | 鄰近建築 |
| Q03-B、Q03-C | 35° | 22° | 鄰近建築 |
| Q05-A | 14° | 32° | Q06-B 的浮體及柱 |
| Q06-A | 30° | 35° | 鄰近建築 |
| Q06-C | 8° | 35° | Q01-A 的塔 |
| Q07-A | 25° | 32° | 鄰近建築 |
| Q08-C | 35° | 18° | 鄰近建築 |

## 新增或更改模型

改該行 → `npm run dev -- --port 5180` → `node --experimental-strip-types scripts/bakeHologram.mjs http://127.0.0.1:5180 Q05A`（`PARTS=1` 列出低處部件）→ 看圖 → `scripts/hologramRoom.mjs`（`--all` 量度整個 ±35°）→ `tests/hologram.test.ts` → 重新建置 survey。模型外形改動後若不重做，全息圖會與大屏不符。

## 實測

2026-12-08，檢查的提交為 `de9c4714`（已併入 pivot）；其後只有文件及圖片。

- 根目錄及 `survey/` 的 `npm test`、`npm run build`，以及 `git diff --check` 通過。`module-swap/` 沒有改動，未執行。
- 整段實跑：每個選項三位觀眾連續作答，九座都成為巡禮站，iPad 頁面及大屏同時運行。27 座全部解鎖並拖到兩邊，頁面錯誤 0。兩邊角度誤差 0.7–1.4°（RMS），延遲 140–170 毫秒，其中 140 毫秒是刻意的 `holo.lag`。A、B 兩組向右只拖到離限度約 1–3° 的位置，C 組到盡。
- C 組首次執行時，第二位觀眾的第一題有一次合成捏合沒有反應，測試因而停止；重跑沒有再出現，原因未查明。這一步屬於題目頁，本分支沒有改動。
- 鏡頭空間：`hologramRoom.mjs` 27 座通過（併入 pivot 前執行；併入的內容沒有改動城市模型或巡禮鏡頭）。
- 圖：[A](../../artifacts/hologram-rollout/option-A.jpg)、[B](../../artifacts/hologram-rollout/option-B.jpg)、[C](../../artifacts/hologram-rollout/option-C.jpg)（每座左、右兩個限度，大屏及 iPad）。影片及工具：`~/city2127-evidence/hologram-rollout/`。
- 4K（3840×2160，headless Chrome，每站各一次，FPS：不觸碰／轉盡範圍），轉動沒有令畫面變慢：

| A | B | C |
| --- | --- | --- |
| Q01-A：58.3／58.1 | Q01-B：38／38.8 | Q01-C：39.2／39.6 |
| Q02-A：47／48.6 | Q02-B：54.3／57 | Q02-C：38.7／39.3 |
| Q03-A：45.2／43.4 | Q03-B：47.1／46.5 | Q03-C：44.9／43.9 |
| Q04-A：40.8／41.3 | Q04-B：42.3／42.5 | Q04-C：41.7／41.3 |
| Q05-A：38.1／38.3 | Q05-B：40／39.8 | Q05-C：39.3／39.4 |
| Q06-A：46.9／45.8 | Q06-B：27.9／30.4 | Q06-C：48.1／49.4 |
| Q07-A：61.1／62.9 | Q07-B：43.5／43.6 | Q07-C：45／45.7 |
| Q08-A：51.4／51.7 | Q08-B：47.4／46.1 | Q08-C：53.6／54.1 |
| Q09-A：42.5／43.9 | Q09-B：46.4／46.2 | Q09-C：41.3／42.9 |

## 已知限制

- 真 iPad、Wi-Fi 及真手掌未測試；以上由同一部 Mac 的兩個瀏覽器以合成手勢完成。
- Q05-A 及 Q06-C 轉動時，細柱可能短暫橫過畫面。
- Q02-B、Q05-A、Q06-C 本身接近圓形，轉動時全息圖變化不大，主要看到大屏的背景在轉。
- 測試中的粗略屋頂格網不適用於 12 座（`MEASURED`），這些以 `hologramRoom.mjs` 的實測為準；CI 不會執行該量度。

## 下一步

rex 看圖及影片驗收，再以真 iPad 試轉。通過後才合併到 `pivot/2027-2127`。
