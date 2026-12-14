# Q04 住まい、Q06 嵐、Q08 ゴミ接線

- Owner: cc100053
- Status: READY_TO_MERGE（owner 2026-12-01 指示準備整合；待審閱項目見下文）
- Branch: `codex/rotation-new-lots`
- Base commit: `7330a09f39e8c09f66b192c0ffae290d84bcd62c`
- Last verified Q04 access implementation: `e3a48fee45701fc1ae98dd1326d634d004f26d0f`
- Previous verified model wiring: `0f2551c6948f8ba192ad64619d02c7bb762e8f49`
- Remote availability: `origin/codex/rotation-new-lots`（審閱分支）

## Session Git state

起始 checkout 為 `feat/rotation-wire-glbs` `c6b88f5f1dfd650d149eb337d21721115e0575e0`，工作樹乾淨，與自身 upstream 0／0，落後 `origin/main` 8 個 commit。2026-12-01 fetch 成功，從已遷移題組的 `origin/main` 開獨立 worktree。前一輪的 checkout 和分支保留。整合待 owner 審閱。

## 範圍與落位

沿用 2026-12-01 P 版九題文字及初始選項。此輪放置已匯出的九個模型，接上三秒交替淡變、各款近鏡、旅程著陸、探訪及結果字幕。座標按 X／Z，海水及高度以場景 Y 計。

| 題 | 地塊、中心 | 包絡與朝向 | 落位決策 |
| --- | --- | --- | --- |
| Q04 住まい | `west-homes` (−520, 184) | 直徑 86 m，朝東 | 西岸陸面，地形約 −0.35 至 −0.20 m。A 用較新的 v2 GLB，B 家屋以橋連起，C 約 90.9 萬三角形。 |
| Q06 嵐 | `storm-island` (−758, 531) | 直徑 290 m，入口朝東 | 西南沖。A 外緣 135 m，B 115 m，C 含綠地最大半徑約 142 m。B 使用輸出內的高潮姿態，水面對齊灣面。C 用 owner 指定 `q11c-vortex-power-station`。6 m 闊固定步道接岸，各款按外緣半徑接駁。 |
| Q08 ゴミ | `south-cycle` (240, 405) | 直徑 188 m，正面朝北 | 南側腹地。A 暫用現行無冠光爐，B 素材銀行，C 螺旋丘。B 最外廣場頂點距原點約 92.2 m。 |

84 × 70 m 住宅級地塊與 174 × 174 m 循環設施級地塊在市中心沒有合適空地。西岸近地有庭園、背景建築及樹叢；外圍探測以真實地形和航線找位置。陸上選址讓出背景程序化街廓和樹叢，保留現有已建地標及搬運路線。

## 實作

題組留在 version 2。城市接收首次輪換快照便載入當前模型，其後預載另外兩款。用現有 `LotFade`，不透明面合批，玻璃及煙雲分開排序。相同狀態由快照恢復，結果使用原選項以及一條變化效果句。Q04、Q06、Q08 飛入時越過主要地標，提早對準外圍地塊，浮標跟著鏡頭進場。DEV 面板播放被按下的選項。正式問卷仍用 server 決定保底探訪。

## 驗證（2026-12-01）

- 城市與 `survey/` 的 `npm test`、`npm run build`、`git diff --check` 通過。包含 `rotationCaptions`、各款模型 ID／地塊／近鏡、異步載入、過場、快照、舊模式、地形及船道淨空。
- Headless Chrome，1600 × 900，DPR 1。九款日夜近鏡共 18 張，無頁面錯誤。按時擷取三題 A→C 的真實 HTTP／WebSocket 結果。3.5 秒可見選項原文標題和浮標，10.5 秒模型落定並顯示效果句。Q04 C 實時日景近鏡短樣本 42.9 FPS。
- 雙站瀏覽器流程驗證答題草稿重載、Undo、轉場中重載、保底探訪、Q06 A→B、Q09 會堂、斷網復原、Q08 A→B 和 Q04 C→A 連續播放、減少動態、重設初始模型。A/B 顯示時段相隔 13,018 ms。尾段重載在 30 秒超時。以同一 reset run 獨立覆核通過，開頁 36.5 秒、重載 37.4 秒後確認三題 A，零頁面錯誤。瀏覽器測試冷載門檻對齊初次開頁的 90 秒。
- 證據在 `~/city2127-evidence/rotation-new-lots/` 的 `stills/`、`verified-live/`、`full-flow-final/` 和 `post-reset-reload/`。[日夜近鏡及字幕總覽](../../../artifacts/change-review/index.html)

## 待審閱

Q08 的固定道路與入口街景待地塊審閱。Q04 接駁見下方候選。模型使用已匯出姿態，舞台機制動畫及居民情景待後續輪次。展覽機 60 FPS、實機 iPad 和場地網絡待測。Q08 A 無冠版為本輪選用，待 owner 確認。

## Q04 固定接駁候選（2026-12-01）

由上輪交接 `1f36e913` 開始。Fetch 後，原審閱 worktree 乾淨，與 `origin/codex/rotation-new-lots` 為 0／0，較 `origin/main` 領先 2 個 commit。主 checkout 的另一工作分支乾淨並保留。此輪在臨時 worktree 驗證，候選發佈到原審閱分支，待 owner 驗收。

- 實地形確認西邊 `WATERFRONT_PROMENADE` 是可接的鋪面。由 (−592.8, 132) 接入，6.2 m 闊、約 137 m 長陶板支路繞過地塊北側，接東側闊 9.2 m、長 36.5 m 的共用平台。支路、平台及夜間導光屬街道層。程序化街廓和樹叢讓出接駁範圍。
- A 的斜向前場用短坡越過原廣場外緣，再對準東北向大堂。B 接到原有八米闊前場鋪面。C 由集會廣場接往升降機。三條前場隨各自住宅淡變。三個 headline 近鏡從陸側把前場和共用平台一併帶入畫面。
- 城市 `npm test`、`npm run build`、`git diff --check` 通過。逐段採樣真地形、海濱步道及三個 GLB 入口，核對接縫高度、導軌、行車與步行路線淨空。Headless Chrome 1600 × 900、DPR 1 實看 12:00／22:00 三款近鏡及日夜俯視。真問卷 HTTP／WebSocket 驗證 A→B，DEV 驗證 B→C、C→A。三段淡變中支路與平台保持可見，零頁面錯誤。展覽機及實機 iPad 待測。
- 原始證據在 `~/city2127-evidence/rotation-new-lots/q04-access/final/`。[Q04 日夜近鏡及路網俯視](../../../artifacts/change-review/index.html#Q04)

## 整合準備（2026-12-01）

Owner 指示準備 merge。Fetch 後分支較 `origin/main`（`7330a09f`）領先 4 個 commit、落後 0 個，可直接以 `--no-ff` 整合。於 `2f94977e` 重跑：城市 `npm test`（fail 0）、`npm run build`，`survey/` `npm test`、`npm run build`，`git diff --check origin/main...HEAD` 均通過。此輪未重跑瀏覽器流程。上文「待審閱」各項並入 main 後仍保留為後續審閱項目。
