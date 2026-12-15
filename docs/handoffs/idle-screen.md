# idle-screen — 大屏幕待機畫面（A 案，闊弧）

- Owner: rex (cc100053)（實作：Claude Code）
- Status: DONE — rex 2026-12-06 視覺驗收通過，已併入 `pivot/2027-2127`
- Branch: `claude/project-thread-6arnut`（由 `origin/pivot/2027-2127` 37921a43 開出；worktree `../city2127-idle`，rex 2026-12-06 批准）
- Base commit: `37921a43`
- Last verified commit: 見下面 validation
- Remote availability: `origin/claude/project-thread-6arnut`

## Goal and acceptance criteria

時空跳躍大屏幕（`/opening/?screen&timejump`，`tjlive` 模式）冇客人時唔好死寂。rex 2026-12-06 揀 A 案，細節交 Claude 決定，之後揀「闊弧」而唔係轉一整圈。

- 伺服器舞台返到 `city`（結尾完、或客人中途離開飛返之後）靜止 2027 主鏡 8 秒，然後開始。
- 鏡頭以主鏡目標（富士電視台）為軸左右擺 ±60°，一個來回 180 秒（峰值約 2.1°/s），距離收近最多 8 %、升高最多 30 米，週期錯開。
- **2026-12-09 實機測試後（rex）：** ±60° 擺幅過大，預設改為 ±30°（峰值約 1°/s）。職員手機「調整 → 待機画面」的「待機中の振れ幅」可調 0–60°（`idle.arc`，`survey/src/shared/showTuning.ts`）；大屏約 1.5 秒內緩和過渡，不會跳鏡。手機設定的值存於資料庫旁的 `console.json`，換資料庫時須重新設定；rex 定案後應把該值寫入預設。
- **2026-12-11（rex：the camera should not move too much right side; the rule is that we can always see the ball design of Fuji TV building）：** 以射線網格量度球體在畫面上被遮比例（以主鏡為 0°）：−30° 100 %、−20° 93 %、−10° 74 %、0° 43 %、+4° 34 %（畫面上只剩一條邊）、+8° 24 %、+10° 15 %。向右轉時，富士電視台自身塔樓會擋住球體，所以改為只向左擺：0° → −`idle.arc` → 0°（`wave`，起步無急停）。職員手機的擺幅只控制向左幾多，標籤改為「待機中の振れ幅（左へ °）」。同時加入兩項：A，擺動改以球體平面中心 `IDLE_PIVOT` (14, 135, 44) 為軸（原為主鏡目標），球體在畫面中位置不動；D，擺至左端時，球頂出現一點太陽反光（`src/sphereGlint.ts`，`cityGlint(k)`，sprite 放在太陽與鏡頭的半角方向，按日光減弱）。光線只會在鏡頭返回主鏡 7.5° 以內時轉暖（第一次向外擺時不會），避開左側海面的逆光。B（兩端升高鏡頭）不做：升高時鏡頭與目標一齊升，球體被遮的比例幾乎不變。證據：`~/city2127-evidence/idle-fuji/`（`idle-sweep-timelapse.mp4` 為 3 分鐘 ×15 縮時）。
- **2026-12-12 WP2（rex 批准規劃報告建議）：** 待機時 FOV 42 → 36、視線壓低（主鏡目標處約 14 米，即約 0.9° 俯角，`ZOOM_FOV`、`ZOOM_DROP`、`HERO_REACH`），隨 8 秒漸入期出現，客人開始後與擺動偏移一同在 `TAKEOVER`（1.9 秒）內還原，2127 主鏡不變。測試 `tests/idleOrbit.test.ts` 以投影檢查球體在擺動兩端及升高、收近極值時都完整在畫面內、位於狀態列以下。介面改為 S2「観測システム」（`opening/opening.js` `idleUiFrame`）：狀態列（台場 都市観測システム、記録 2027、時刻、端末 待機中／接続待ち）、左側數據欄（觀測對象、觀測高度，取自當前鏡頭；rex 2026-12-12 其後為簡潔刪去周回角、視野角）、掃描圈（按 live 時鐘轉動，錄影逐格一致）及標語面板。左上角年份（含結局倒數年份）已移除；rex 要求不顯示「来場者」及「次の行き先」。字體全系統改為 IBM Plex Sans JP／Mono（@fontsource 本地打包）。錄影輔助：`openingIdleAt(e)`。證據：`~/city2127-evidence/wp2/`。
- **2026-12-12 WP4（rex 批准規劃報告建議）：** 2027 夜景：天空加星及地平線暖光（`src/main.ts` 天空 shader `night`），窗戶按約 5.5×3.6 米分格各自明暗冷暖（`src/odaiba2027.ts` `roomByRoom`，日間不變），富士電視台球體夜間由下泛光（`floodlit`），街燈地面光池（`lampPools`），車輛頭尾燈光暈及路面頭燈光（`src/movers2027.ts`），百合海鷗號車廂燈加亮；灣景彩虹橋及主鏡地平線上的東京門大橋加燈串、塔腳泛光，對岸樓群夜間亮窗（`src/bayContext.ts` `bridgeLights`）。2127 結尾閘門期間自動晝夜循環，返回待機後回正午（`opening/gateLight.js`，測試在 `tests/idleOrbit.test.ts`；直播時刻邏輯只以單元測試覆蓋，未在真機跑完整旅程）。證據：`~/city2127-evidence/wp4/`。
- **2026-12-15 城市時鐘與 2027 日夜（rex 要求）：** S2 狀態列「時刻」改為顯示城市畫面的時間（`opening/idleOrbit.js` `clockText`，5 分鐘一格），不再是真實時間。待機加 2027 城市一日 `IDLE_DAY`／`DAY`＝三次擺動 216 秒：第一擺正午出、回主鏡附近 16.5 時並日落；第二擺夜景（沿用 WP4 2027 夜景，無新燈）；第三擺主鏡附近日出、正午出。光線只在主鏡附近（`WARM`）轉變，擺出去只會是正午或全夜，避開 2026-12-06 的海面反光。客人開始時光線在 `HOUR_BACK` 6 秒內回正午，夜晚向前經黎明（`gateLight.js` `homeOffset`），下午直接退回。舊版只會偏向下午，`opening.js` 的 `drift > .002` 改為絕對值。只以單元測試覆蓋，未在 4K 真機看過夜景擺動及陰影重繪幀率。審查後修正兩點：①天色過半轉暗（`IDLE_DUSK` 17.85 時，`daylight` < .5）後客人到場，光線一律向前經黎明，不再倒播日落（`homeOffset` 加 `dusk` 參數，結局閘門仍用 19 時）；②`idleHour` 改用單調三次插值（關鍵點斜率取兩側調和平均），夜間時鐘不再在 03:00 等關鍵點停頓。
- **2026-12-15 2027 日夜跟 2127 節奏（rex：取消 12:00 停頓，完全跟 2127 年的日夜轉換）：** `idleHour` 直接使用結局閘門的 `gateHour`（`gateLight.js` `GATE_DAY`），35 秒一日，包括 21 時停 4 秒，與 72 秒擺動各自運行。原先三擺 216 秒、只在主鏡附近轉光的 `IDLE_DAY`、`WARM` 及單調插值已刪除，所以擺出去時可能見到下午或早上的海面反光（rex 已知悉）。客人到場時回正午的做法不變（`IDLE_DUSK`）。
