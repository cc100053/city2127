# integration-hardening — 12 月 20 日檢查點的整合硬化

- Owner: rex
- Status: DONE（矩陣第一輪完成，D1 已修正並經覆核；等 rex 決定是否合入 pivot）
- Branch: `claude/project-thread-bhejg7`
- Base commit: `09ca49f7a7fd9908ccafd4cdc750704aeec6be7f`（pivot/2027-2127 tip，2026-12-10T18:30Z fetch；rex 簡報所寫的 c7f18a92 已非 tip）
- Last verified commit: 本分支 D1 修正 commit（見 git log）；矩陣在未 commit 的同一改動上執行
- Remote availability: origin/claude/project-thread-bhejg7

## Session Git state

- Session starting branch and HEAD: `claude/project-thread-0u02fg` @ c0b6631f（tour-shots 執行緒的分支；該執行緒完成並停止伺服器後才切換）
- Last fetched origin/main commit: c196702b（2026-12-10）；pivot 比 main 多 297 個 commit
- Local changes present at session start: tour-shots 的四個檔案，由其執行緒自行 commit（d45db523），本任務未觸及
- Upstream integration status: NOT INTEGRATED（未合入 pivot；main 不合入）
- Pending Git conflicts or synchronization blockers: NONE。tour-shots 批次未在 pivot，矩陣不包括它們。

## Goal and acceptance criteria

rex 2026-12-10：不做 4K 效能、soak 及凍結報告。目標是令完整旅程（2027 待機 → 掌掃 → 四題 → 2127 → 巡禮 → 閘門手勢 → 返回 2027）可以連續重複，無須職員救場，並找出及修正或防護每一處停頓。只修有名的缺陷：P0 優先，其後 P1；P2 只列出。改動只限防護措施，不改畫面行為。

## 旅程地圖（以程式為準）

| 階段 | 伺服器 | 大屏 | iPad | 計時 |
|---|---|---|---|---|
| 待機 | stage `city` | 2027 主鏡闊弧、CTA | 住民登録 | — |
| 開始 | `POST /api/proposal-sessions`：檢查鎖（`lockUntil`）、結束舊預約、抽最少人答四題、預約 5 分鐘 | `fly-in` → `venue` | question | 靜默 90 秒、關分頁 10 秒、閒置 60 秒警告 + 15 秒（只在 question／review） |
| 作答 | `pick` → `answer-pick` | 2027 地塊印全息（answerBuild） | question／review，每 2 秒讀 session | 同上；預約上限 5 分鐘 |
| 送出 | `POST /api/proposals` → `journey.start` | stage `journey` | submitting（斷網重送約 10 秒）→ result | — |
| 出發 | `journeyPlan`：6.4 + 18 + 2.2 秒 | 出窗、ride、波 | 上望 | 固定 |
| 巡禮 ×4 | `next`／`turn`（hold）／`orbit` | tourCamera、全息轉鏡 | page6Tour | 每站 4–8 秒，轉動時最多 20 秒 |
| 閘門 | `release`／`pan` | 飛回 2127 主鏡 3 秒，等握拳 | page7 手勢 | 8 秒；iPad 4 秒不見手即放行；拖動最多 15 秒；職員「2027へ還す」 |
| 結尾 | — | 波返回 6 秒 | 四張卡 | 8 秒閒置回開始頁；phase `over` → 開始頁 |
| 下一位 | 旅程結束、無預約 → `forget()` 清 cues 及 picks | clearPicks | 開始頁 | 鎖至 `endMs` |

伺服器的旅程只是開始時間與停留的純函數，一定會結束，最壞約 191 秒。

## 缺陷

| ID | 嚴重度 | 內容 | 狀態 |
|---|---|---|---|
| D1 | P1 | survey 伺服器重啟或 socket 中斷時，大屏收到自身合成的 `city` stage，旅程中途切回 2027 主鏡約 1–2 秒（伺服器長時間不在則一直停在 2027，觀眾的 iPad 仍在巡禮）。證據：`cells/socketBlip`（修正前 batch4 截圖 05–07）。 | **已修正**：`opening/screenStage.js` 把合成事件標記為 `lost`；`opening/opening.js` 在旅程中收到 `lost` 時繼續按自己的時鐘播放，到計劃終點仍未重連才回 2027。重跑 `socketBlip`、`serverDownLong`、`happyA` 均通過。 |
| D2 | P1（限制） | 大屏在旅程中重載需要約 66 秒（本機 headless，`quality=low`）先重新連線，期間觀眾只見載入畫面，會錯過餘下旅程；之後在正確時刻接回，系統亦乾淨復原。證據：`screenReloadTour`、`screenReloadRide`。 | 未修（開機時間屬效能範圍，不在今晚範圍）。列入實機清單：在 Mac mini 4K 量度重載時間。**2026-12-11 跟進（分支 `claude/screen-rejoin-fast`，待 rex 審閱）：** 原因主要是開機預熱 `warmJourney`：全程時間表約 276 幀，即場另畫 27 個模型約 456 幀，headless 幀率低時佔大半。現在開機時先問伺服器（`opening/screenRejoin.js`），旅程進行中只以該觀眾的選項預熱全程及其四個近鏡（約 284 幀），預熱幀數減約六成。未在瀏覽器量度，須重跑 `screenReloadTour`、`screenReloadRide` 及實機 Cmd+R。其餘模型改為在大屏待機（`city`）或觀眾作答（`venue`）時於畫面外預熱（`src/quietWarm.ts`：編譯其著色器並上載材質，每幀約 3 毫秒，旅程中不做）；觀眾每選一項，該模型即排到最前。次序按「最可能先上畫面」：先是重載那位觀眾四題的其餘選項（其投票可能改變最多票選項，下一程會直接在飛行中出現），再是下一位觀眾大概會抽到的題目（伺服器抽最少人答的四題，運作中大致順題號輪轉）。正常即場開機亦改為同樣做法（rex 2026-12-11 同意）：載入畫面只等旅程效果的預熱，27 個模型於揭開後在畫面外預熱；旅程開始時若該觀眾的模型仍有未暖完的，在送出那一刻即時補完（會場畫面上一幀較長），不讓飛行途中停頓。`&warm` 保留舊開機方式作比較。剩餘風險：送出時補完的那一幀可見；未在瀏覽器量度開機時間、預熱所需時間及作答時是否掉幀。 |
| P2-1 | P2 | 大屏開機的 `prepareTour`、`cityTimeJumpRideReady`、`loadGuest`、`warmJourney` 等 await 無逾時；資源出錯時會 reject 並被接住，但如果某個請求永遠不回應，veil 會一直停留。本機伺服器上未能重現。 | 只列出 |
| P2-2 | P2 | 有人一直把手放在鏡頭前時，閒置計時不斷重設，只剩 5 分鐘預約作上限；作答超過 5 分鐘時，iPad 會靜靜回到開始頁，沒有任何提示。 | 只列出 |
| P2-3 | P2 | answer-build 只有頁面參數 `&nobuild` 作開關，要重載大屏（約 66 秒）；guest／holo 可以在職員手機即時關閉。 | 只列出 |
| P2-4 | P2 | 「同一答案兩次」不能完全重現：伺服器每位抽最少人答的四題，連續兩位不會抽到同一組題目。測試以相同的選項位置代替。 | 只列出 |

矩陣未發現 P0（停頓、重設失敗、需職員救場或狀態殘留）。

## 排練矩陣（2026-12-10，本機 headless Chrome、scratch DB、合成手）

層別：S＝伺服器 API／console；B＝大屏瀏覽器；I＝iPad 瀏覽器（合成手）。全部格均同時用到 S＋B＋I，手勢由合成手執行；標示「API」者以 `/api/tour` 或 console 指令代替。真手、真 iPad 及場地網絡未測。

| 格 | 情境 | 結果 |
|---|---|---|
| happyA、sameTwice、cov1–4 | 完整旅程；同一選項位置連續兩次；每題依次 A、B、C | 通過；27 個選項全部行過（`coverage.json`） |
| cov2 | 次へ（API）、閘門拖動後握拳 | 通過 |
| gateEarly、gateTwice | 回程飛行中握拳（被略過，8 秒後自動放行）；握兩次（只放行一次） | 通過 |
| walkQ0、walkQ2、walkReview | 掌掃後、Q2 後、review 時離開 | 通過：約 59 秒警告，約 79 秒回 2027 及開始頁 |
| （各 happy 格） | 巡禮及閘門時離開 | 通過：自動前進；閘門 4 秒無手即放行 |
| ipadOfflineQ | 作答時 iPad 斷網 | 通過：92.6 秒後大屏回 2027；重連後 iPad 回開始頁 |
| ipadOfflineTour、ipadOfflineGate | 巡禮斷網 20 秒；閘門斷網 14 秒 | 通過：旅程繼續；閘門由伺服器 8 秒放行 |
| ipadReloadQ／Ride／Tour／Gate | 各階段重載 iPad | 通過：草稿保留；旅程中接回同一頁 |
| screenReloadTour、screenReloadRide | 旅程中重載大屏 | 系統復原；D2 |
| socketBlip、serverRestartTour、serverDownLong | 伺服器重啟；停 75 秒 | 修正後通過（D1） |
| serverRestartQ | 作答時伺服器重啟 | 通過 |
| consoleIdle、consoleRestartSkip（API） | 職員回 2027、skip、restart | 通過：2.2 秒內回 2027 及開始頁 |
| phoneClosed | 職員手機頁面中途關閉 | 通過 |
| scanNoCamera、scanNonsense2 | 無相機畫面；亂數據 look | 通過：一般住民／清理後的 cues |
| rapid、startDuringJourney | 兩位連續；旅程中另一隻手開始 | 通過：上一位無殘留；鎖住直至旅程結束 |
| switchesOff、switchesOffMid、noBuild | guest.on／holo.on 開始前及中途關閉；`&nobuild` | 通過，旅程完整 |

註：batch1–2 中閘門秒數由排練程式在動作後量度，數字偏大（例如 15.3 秒實為伺服器 8 秒放行）。其後改為由時間線計算；放行與否不受影響。`screenOffline` 的 Playwright 離線模擬沒有切斷現有 WebSocket，故不作證據，改用 `socketBlip`。

## 停用開關驗證

- `guest.on`、`holo.on`：在職員手機即時設 0，可以在開始前或巡禮中途切換，旅程照常完成（`switchesOff`、`switchesOffMid`）。
- answer-build：大屏 `&nobuild` 通過（`noBuild`）。
- 職員 console：`SURVEY_CONSOLE=0` 由 `survey/tests/console.test.ts` 覆蓋，本輪未實跑；手機中途關閉不影響旅程（`phoneClosed`）。
- 閘門手勢及掃描沒有開關，但兩者都有自動後備：閘門 4 秒無手或 8 秒後放行；掃描失敗時用一般住民。

## 實機排練清單（rex，12 月 20 日前）

1. Mac mini 以 `start-mac.command` 在 4K 開機，量度大屏由開啟至 2027 待機的時間；在巡禮中按 Cmd+R，量度接回的時間（D2）。
2. 真 iPad 經場地 Wi-Fi，用真手完整行三位：掌掃、四題、握住送出、轉全息、閘門左右移動及握拳。
3. 走開測試：Q2 後離開，計時應約 60 秒出警告，約 75–80 秒回 2027。
4. iPad 鎖屏或關 Wi-Fi 90 秒，大屏應自行回 2027；再開，iPad 應回開始頁。
5. 巡禮中把 iPad 斷網 20 秒再接上，iPad 應接回同一站。
6. 在 survey 終端機 Ctrl+C 後重開伺服器（巡禮中）：大屏不應閃回 2027（D1）。
7. 職員手機：回 2027、skip、restart、2027へ還す、guest／holo 開關各一次。
8. 閘門：不做手勢（8 秒）、拿走手（4 秒）、握兩次。
9. 一個人站在鏡頭前不作答，確認 5 分鐘上限的情況是否可以接受（P2-2）。

## Completed work

- `opening/screenStage.js`、`opening/opening.js`：D1 修正（見上）。
- `scripts/rehearsal/`：排練程式（`rig.mjs`、`cells.mjs`、`run.mjs`、README）。

## Actual validation results

- Verification status: PASSED（覆核者獨立重跑）
- 根目錄 `npm test`、`npm run build`、`git diff --check`：PASS（2026-12-10）。survey、module-swap 無改動。
- 矩陣：36 格。修正後未通過的只有三格：`screenReloadTour` 及 `screenReloadRide` 屬 D2，`serverDownLong` 的錯誤只是伺服器不在時預期出現的 WebSocket 拒絕連線訊息。證據在 `~/city2127-evidence/integration-hardening/cells/<格>/`。
- 環境：macOS 本機、headless Chrome、大屏 1280×720 `quality=low`、iPad 1180×820。

- 覆核：另一個 session 以 commit e44956a3 的 `scripts/rehearsal` 獨立重跑 `socketBlip serverDownLong happyA walkQ2 ipadReloadTour`，五格全部通過，並逐張檢查截圖：斷線期間大屏留在 2127，伺服器停 75 秒時，大屏播完閘門後回到 2027。證據在 `~/city2127-evidence/rehearsal-review/cells/`。

## Next expected step

1. rex 確認後才把本分支合入 pivot（pivot 慣例：只在 rex 同意後合入）。
2. rex 按實機清單排練。
