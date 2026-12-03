# Q03-B 旋轉共享車庫地塊交接

- Owner：cc100053
- 狀態：已接線，待屋主審閱；未合併 main
- 分支：`claude/project-thread-tr8l36`（由 `origin/main` @ `ff4850b2` 開出）
- 模型：`asset/models/q03b-carousel-garage`（地台直徑 52.6 m，高 23.5 m）

## 屋主決定

2026-12-03：車庫直徑約 53 m，放不進 Q03-A 抽屜住宅環道（淨深約 25 m），所以 A 保留環道，B 另有地塊，做法同 Q02。三個候選地塊（西岸草地、東南角、南面背景街廓）以真模型擺位截圖比較後，屋主選 ① 西岸草地。

## 選址依據

- 全城 `SCAN_LOT=54,54` 只得東南角 (229, 239) 判為 CLEAR；西岸草地在 district 邊界外，按外圍地塊規則（`tests/odaiba.test.ts` 新地塊檢查）驗：半徑內全部取樣落在開放地面，最近路線 99 m。
- Hilton 西面草地試過，會碰共享庭院（court2）及水上車位，不採用。
- 截圖：`~/city2127-evidence/q03b-lot/candidates.jpg`（三候選平面及斜角）。

## 改動

| 範圍 | 內容 |
| --- | --- |
| 地塊 | `layout.Q03B_GARAGE` (−475, 100)，yaw 0；`LOTS['q03b-garage']` 53 m。入口橋向南對 Q04 共用支路，側面乘車道向東 |
| 載入 | `main.ts` 隱藏載入 GLB，玻璃分件、不透明網格合批，命名 `q03b-carousel-garage` |
| 輪換 | `LotRuntime.setQ03`：A 顯示住宅；B 住宅淡出（環道保留）、車庫淡入；C 兩者收起；version4 不受影響 |
| 結果卡 | `Q03_RESULTS.B` 地點「西岸の回る共有車庫」；`q03Result` B 進場及離場句；`q03Swap` 新增 `garage`、`changes`；`ROTATION_VISITS.Q03.B` |
| 鏡頭 | `q03:garage` 由東南 (−415, 38, 165) 望 (−475, 10, 100)；B 進場或 B→C 飛此鏡，B→A 飛 `q03:housing` |
| 投票旅程 | `voteJourney.Q03_OWN_LOTS`：B 落車庫地塊 |
| 題組 | `questions.rotation.v1.json` Q03-B `modelId` `q03b-carousel-garage`、`lotId` `q03b-garage` |

## 驗證

- 根目錄 `npm test` 通過；`survey/` `npm test` 通過；`git diff --check` 通過。按協調安排未跑 `npm run build`。
- DEV `?rotation` headless Chrome 1600 × 900：近鏡日 12:00／夜 21:00，實時 A→B 換入後 3.5 s（標題及浮標為選項原文）及 10.5 s（效果句），page error 0，`data-lots` 與選項相符。證據 `~/city2127-evidence/q03b-lot/r1/`。
- 變化總覽 Q03 三款日夜實時重拍並重新生成。
- 未測：真問卷 WebSocket、FPS、展覽機、iPad。

## 仍弱

- 入口橋止於地台邊，未接上南面 Q04 支路（相距約 20 m）；側面乘車道向東伸入草地，未接路。
- 車庫旋轉環台及車輛為靜態（GLB 已合批）；動作要另行處理。
- 近鏡中車庫屋頂右端接近結果卡左緣。
- hero 鏡頭看不見此地塊。

## 下一步

屋主審閱近鏡及結果。之後可做：入口及乘車道接路、環台旋轉動作；Q03-C 車站接線（現有 A 地塊）。
