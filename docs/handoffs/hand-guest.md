# 手部操作接入來賓頁（M2、M3、住民の窓）

- 負責：Claude（rex 指派，2026-11-23）
- 分支：`claude/hand-ui`（M2 → M3 → 住民の窓 Phase 1、2 與 iPad 實測修正）已於 2026-11-23 合併至 `main`（`4df3e093`）
- 前置：[手部追蹤 spike（M0、M1）](archive/hand-spike.md)

## 手部讀取穩定化（rex 2026-12-12）

分支 `claude/hand-steady`，由 `pivot/2027-2127` `d2d894db` 開出；draft PR，未合併（合併由 rex 決定）。

- 原因：rex 12-11 實地試用，身體不在鏡頭前、從側面伸手入鏡時，以及背景雜亂時，讀取不穩。
- 代碼推斷的成因（未實測）：`numHands: 1` 時 MediaPipe 追到一隻手（包括背景的人或誤認）就不再找別隻；張開度只用平面座標，手掌側向或手指指向鏡頭時，伸直的手指看似彎曲；手被畫面邊緣切開時，看不到的手指由模型猜，常像握拳；一個 33 ms 的雜訊結果加上 80 ms 確認時間已可觸發；張開手掌短暫失追時游標立即消失。
- 新檔 `survey/src/ui/hand/handSteady.ts`，`Grab`、`HandPointer` 每個結果讀一次設定；全部由員工手機「手の安定化」一組控制（`shared/showTuning.ts` `hand.*`），即時生效。`hand.on` 0 完全回到 12-12 的讀法（`STEADY_OFF`、`DETECT_OFF`）。
  - `hand.depth`（預設 1）：張開度改用 MediaPipe 的 3D world landmarks 計算（同一公式，門檻不變）；worker 現在一併傳回 `worldLandmarks`。
  - `hand.edge`（.01，0＝不判定）：手腕或指根（0、5、9、13、17）在畫面邊緣 1% 內或畫面外，即為「切開」：可移動游標，但不會開始或確認握手；`&fps` 顯示 `cut`。指尖出界只令該手指當作伸直（握拳時指尖貼近手掌，必在畫面內），所以手舉到頂排、指尖出畫面頂時仍可握（rex 12-12 第二輪）。
  - `hand.top`（.3，舊 .2）：手掌在畫面幾高時游標到螢幕頂；底部仍為 .8。頂排時手指留在畫面內。
  - `hand.frames`（3）：須連續三個結果都是握拳才確認（原本一個即可，只看時間）。
  - `hand.gap`（0.3 秒）：張開手掌短暫失追時保留游標（blind，長按不累積）；原本只在握手中保留。
  - `hand.minSize`（.025）：手掌長度（手腕至中指根）小於畫面高度 2.5% 的手不理會（遠處路人）；`&fps` 顯示 `size`。
  - `hand.hands`（1）：同時找的手數；2 時可避免被遠處的手佔住，但推論較重，須實機看 fps。
  - `hand.auto`（1）：手數 1 時，一見到細過 `hand.minSize` 的遠處手，自動轉 2 隻（客人的手會被搵返），3 秒無見到遠處手轉返 1；`&fps` 顯示 `hands`。只在出事時付出運算成本（`HandCount`）。
  - `hand.detect`／`hand.presence`／`hand.track`（皆 .5）：MediaPipe 信心門檻，經 `setOptions` 即時套用（worker 會等設定完成才推論下一格）。
  - `hand.smooth`（1）／`hand.beta`（.01）：游標的 One-Euro 平滑。
- 驗證：`survey/tests/handSteady.test.ts`（3D 張開度、切開的手、連續握拳次數、短暫失追、遠處小手、平滑可調）與既有 `handPointer`／`handPose`／`handGrab`／`handTargets` 測試在 Node 22 通過。完整 `npm test`、`npm run build` 由 PR 的 CI 執行（本機無 node_modules）。未在瀏覽器或 iPad 上跑過。
- 未驗證：真手、實體 iPad、3D world landmarks 在側面手勢下的實際數值、`hand.hands` 2 的推論負擔、`setOptions` 在 iPad GPU delegate 的耗時。
- 下一步：12-13 實機測試（PR 說明列出步驟）；不理想時先用員工手機逐項關閉，最後可 `hand.on` 0。

## 握手確認取代捏合（rex 2026-12-09）

分支 `claude/project-thread-rk9uuo`，由 `pivot/2027-2127` `f1bff5a5` 開出；rex 2026-12-09 批准後合入 `pivot/2027-2127`（`9205ff6c`），未入 main。下文各節的「捏合」「捏住」為改動前的紀錄。

- 原因：試用者不會做拇指與食指捏合。rex 決定完全取消捏合，提示用「にぎって選ぶ」，休止改為放低手或離開鏡頭。
- 判定在 `survey/src/ui/hand/handGrab.ts`（`Grab`），狀態為 `rest`、`open`、`closing`、`closed`。張開手掌滿 150 ms 才有控制權；由張開轉為握起，並保持約 80 ms，才算一次確認。未曾張開的拳頭、只伸食指、半握超過 600 ms，均不觸發。
- 張開度：食指，以及中指、無名指、尾指之中第二直的一隻，取兩者較大的「指尖至手腕 ÷ 中間關節至手腕」。高於 1.15 為張開，低於 1.0 為握起，因此不必握緊，一隻手指鬆開亦可。
- 游標由手指開始彎曲起停在之前所指的位置，直至再張開。握起途中手掌移動超過 0.6 個掌長，或低於鏡頭 y 0.92，即轉為休止而不觸發。
- 追蹤中斷 300 ms 內保留握手狀態，其間長按進度暫停，不會因中斷而確認；超過則須重新張開。
- 掃描只接受張開的手掌；巡禮中握起手時停止轉動。
- 可調：`&tune`「握拳確認」五項；`&fps` 顯示即時狀態與張開度。統計 `build` 為 `holo3-grab`，`pinch` 改為 `grab`。
- 沒有改動：`/hand-spike` 與 `/hand-mock` 為早期開發頁，仍用捏合。
- 驗證：`survey/` 的 `npm test`（含新增 `tests/handGrab.test.ts`）、`npm run build`、`git diff --check`；`npm run test:hand-browser` 連續兩次通過；另以 `SURVEY_TIMEJUMP=1` 合成手部走到巡禮，握手可按「次へ」，握起時停止轉動。截圖在 `~/city2127-evidence/grab-confirm/`。已驗證提交：`54cbee60`。
- 未驗證：真人的手及實體 iPad。門檻為依手部幾何所定的起始值，須實機校準。已知風險：手仍舉在卡片前而放鬆握起，會選中該卡；可在確認頁更改。
- 下一步：在實體 iPad 用真手校準門檻（`&tune&fps`）；展場使用前重新 build survey 並重啟伺服器。

## 目前狀態（2026-11-23）

`/guest?hand` 的住民登録、問題卡、確認、上望與 handoff 全部由「住民の窓」全息舞台繪製（各節見下）。rex 已在 iPad Air 完成第 1–5 頁實測與 15 分鐘連續測試，判定可用。

rex 的決定（2026-11-23）：
- 大螢幕結果卡不顯示人數比例；比例只在 iPad handoff 中手停留的聲音卡顯示（觸控時按住卡片）。
- handoff 閒置：有手時 8 秒（移動超過 40 px/s 重新計時），只用觸控時固定 20 秒；`resultEndsAt` 保護不變。
- 閱讀文字約為 mock 的 1.4 倍（`&tune`「文字比例」預設 1.4）。
- 卡片上的英文狀態字（BUILD、HOLO READY、LOCK、RECORDED、SHARE、IN USE、DERES）保留。
- 取消問題卡閱讀鎖後「須先移離卡片」的規則。

15 分鐘連續測試（2026-11-23 23:17–23:31 JST，iPad Air，build `2bec2f77`，`SURVEY_DEV_HAND=1`）：一次載入、完成 3 位來賓（3 筆提案、3 次手部登記）；描畫最低 58、中位數 60 fps，每 3 分鐘平均 59.9／60／59.8（無發熱降速跡象）；手部追蹤全程 worker-gpu，推論中位數 30 Hz、推論 p95 中位數 29 ms、最高 42 ms；worker 重開 0 次、無 `hand-error`；手遺失 97 次、捏合 65 次；2 筆 `hand-stall`（「1 秒無追蹤結果」）均發生在分頁關閉時、緊接 WebSocket 斷線，非使用中。

未驗證：兩站同時使用（地標停用、另一站顯示中的上望等待槽）只以單站測試；未以 WebKit 自動化測試（本機未安裝 Playwright WebKit），Safari 僅經 iPad 手動實測。

現行操作：[展覽規格](../EXHIBITION_SPEC.md#ipad住民の窓) · [HTTPS 啟動](../../survey/README.md#ipad住民の窓與手勢操作) · [驗收紀錄](../VALIDATION.md#ipad住民の窓實測與回歸)。

## M2 開發紀錄

`/guest?hand`（亦可 `/guest?station=A&hand`）由 `guestDebugView.ts` 延遲載入 `survey/src/ui/hand/handGuest.ts`；未加 `hand` 時頁面與既有 bundle 行為不變，觸控流程不變，伺服器業務邏輯未改。

- 追蹤：沿用 `hand/handTracker.ts`（worker-gpu，`numHands: 1`，既有後備路徑）與 `hand/handPointer.ts`。
- 目標：`#app` 內可用的 `button`、`label.guest-choice`、`.guest-review-row`（整列即「変更」）。以 `elementFromPoint` 命中，未命中時磁吸至 56 px 內最近目標。停留 1.0 秒（游標外環顯示進度）或捏合即 `.click()`；選項卡點擊其中的 radio，使既有 change 處理器記錄草稿。
- 啟用規則（`hand/handTargets.ts` 的 `TargetGate`）：觸發後所有目標冷卻 600 ms，觸發的目標須離開後才重新啟用；畫面（`data-screen` + 標題）改變時，游標下第一個目標同樣須先離開，避免新畫面的按鈕自動觸發。
- 自動前進（僅手部模式，`AutoAdvance`）：手選選項後顯示 0.8 秒確認條，再以 `requestSubmit()` 送出問題表單（與「次へ」同一路徑，最後一題進入確認畫面）。「前の質問へ」照常可用。
- 歡迎畫面：未見手時提示「画面に手をかざしてください」，見到手後提示對準「はじめる」並使其發光；手在畫面中每秒呼叫一次 `resetIdleTimer`。
- 確認畫面：答案列成為 2x2 大卡片（卡片本身即「変更」目標），送出按鈕加大。
- 失敗：非安全來源、相機權限、模型或 worker 全部失敗時，維持觸控並顯示一行狀態「手の操作は利用できません。画面をタッチして操作してください。」；`visibilitychange` 時停止／重啟相機。
- 樣式：`hand/handGuest.css`，只作用於 `.guest--hand`／`.hand-layer`；沿用 graphite 主題，僅放大目標、壓縮外框留白（iPad 橫向 1180x746 不需捲動），加上游標、停留環與角落手部骨架指示。
- 開發統計：每 10 秒 POST 至 `/api/dev/hand-spike-log`（`kind: "hand-guest"`、`build: "m2"`、目前 `screen`）；端點回 404（未設 `SURVEY_DEV_HAND=1`）後停止。
- DEV-ONLY：`&dev-hand` 以 `window.__handDev.hold(x, y, pinch)`／`release()` 輸入合成手部，取代相機（只由網址參數啟用，同 `dev-auto` 的作法）。

## 驗證（2026-11-23，Mac）

- `survey/`：`npm test`（含新增 `tests/handTargets.test.ts`）、`npm run build`、`git diff --check` 通過。
- `npm run test:hand-browser`（`tests/handGuest.browser.mjs`，使用既有 Playwright，`CITY2127_PLAYWRIGHT_PATH`）：自行啟動輪換題組（`questions.rotation.v1.json`）與暫存 DB 的伺服器，確認未加 `hand` 時不載入手部層，再以合成手部完成 歡迎 → 四題（兩題停留、兩題捏合）→ 確認 → 送出 → 結果，記錄 1 筆提案，無頁面錯誤。截圖存於 `artifacts/hand-m2/`（未提交）。
- 未驗證：iPad Safari 上的實際相機操作、真實手部的磁吸與捏合手感。

### M2 當時嘅下一步

rex 於 iPad 開啟 `https://<Mac LAN IP>:8443/guest?station=A&hand` 完成數輪真實操作；依手感調整停留時間、磁吸半徑與自動前進延遲。全息風格屬 M3。

## M3 版面模擬（分支 `claude/hand-m3`，僅設計審閱）

- rex 決定：只以捏合選擇（指向僅預覽，無停留選擇）；張開手掌或手放低、離開範圍時游標隱藏且無法觸發，只有伸出食指才顯示游標；上方約三成為純文字區；每題出現後鎖定 1.5 秒供閱讀；選擇後短暫顯示「A を選択しました」約 0.6 秒即自動前進（rex 2026-11-23：取消「やり直す」，1.5 秒內來不及操作；要改答案用「前の質問へ」或確認畫面）；保留確認畫面（4 張答案卡 + 大送出）；送出後以向上箭頭與光束引導觀看上方大螢幕（iPad 位於大螢幕下方 20–30 cm），隨後減光；歡迎畫面改為「住民登録」（張開手掌掃描約 1.5 秒 → 捏合登錄 → 住民番号）；沿用 graphite 配色，全息風格延後；觸控保留為後備；大螢幕「新住民」提示另立任務。
- `/hand-mock`（`survey/handmock.html`、`src/ui/handMock.ts`、`src/ui/handMock.css`）：DEV-ONLY 靜態版面，僅在 `SURVEY_DEV_HAND=1` 時提供；`?s=<畫面>` 切換、`?shot` 隱藏切換列、左右鍵切換。畫面：welcome-idle、welcome-scanning、welcome-pinch、registered、question、question-hover、picked、review、submitted-look-up、dimmed。
- 截圖（1180x746、未提交）：`artifacts/hand-m3-mock/01-…10-*.png` 與 `contact-sheet.png`。

## M3 實作（分支 `claude/hand-m3`）

M2 的停留選擇、磁吸半徑 56 px 與 0.8 秒自動前進已由下列行為取代；`/guest` 未加 `hand` 時不變，伺服器業務邏輯未改。

- 只以捏合選擇：`TargetGate` 以無限停留時間使用，指向只會預覽（卡片浮起、「つまんで選ぶ」），捏合才 `.click()`；冷卻 600 ms，磁吸 48 px。
- 休止狀態（`hand/handPose.ts`）：初版以伸食指為控制，已由 M3b 改為張開手掌（見下）；`PoseFilter` 150 ms 遲滯。
- 版面（`hand/handGuest.css`）：全螢幕；上方文字區（進度點、題目、背景）無任何目標；下方 3 張大選項卡（A/B/C 圓標）；「前の質問へ」為左緣窄條；「次へ」隱藏。每題出現後 `ReadLock` 鎖定 1.5 秒並顯示「読み終わると選べます」。
- 選擇：捏合後卡片金色閃爍 0.5 秒，再以表單 `requestSubmit()` 前進（最後一題進入確認）；不設取消窗口，修改用「前の質問へ」或確認卡。
- 確認：2x2 答案卡（捏合 = 該題「変更」）與大「この声を街へ届ける・つまんで送信」。
- 歡迎「住民登録」（`Registration`）：手掌輪廓與掃描環；張開手掌約 1.5 秒填滿（短暫中斷 250 ms 內保留，否則回退）→「つまんで登録」捏合 →「住民登録完了」與住民番号（頁面 `cityGuestCount` + 1，僅顯示）1.5 秒 → 點擊既有「はじめる」。手離開 4 秒則重來。「手の形は保存しません」；右下「タッチで始める」。
- 送出後：頁面進入 `result`（即既有 `displayWaitMs` 排程的大螢幕播放開始）時顯示上望畫面（頂緣光、光束、上行箭頭、「上の画面をご覧ください」「あなたの声が街へ」），4 秒後減光直到既有 handoff；handoff 的「空の環を見る」等按鈕為大卡。計時與租約邏輯未改。
- 開發統計：`build: "m3"`，含 `screen`、`pose`、`registered`。DEV 掛鉤：`__handDev.hold(x, y, { pose: 'point' | 'palm' | 'rest', pinch })`。

### M3 驗證（2026-11-23，Mac）

- `survey/`：`npm test`（含新增 `tests/handPose.test.ts`：姿勢分類、遲滯、只捏合啟用、閱讀鎖、住民登録狀態機）、`npm run build`、`git diff --check` 通過。
- `npm run test:hand-browser`：手掌掃描 → 捏合登錄 → 四題捏合（每題先驗證閱讀鎖內捏合無效；第一題驗證張開手掌無游標、指向 2.5 秒只預覽不選）→ 確認 → 送出 → 上望 → 減光 → handoff，記錄 1 筆提案，無頁面錯誤；連續通過。
- 截圖：`artifacts/hand-m3/01-…11-*.png` 與 `contact-sheet.png`（未提交）。
- 未驗證：iPad Safari 上真實手部的姿勢判定（不同手型、手背／側面角度）、手掌掃描與捏合的手感。

### M3b：手掌控制（rex 2026-11-23）

- 理由：登錄用手掌，之後改為伸食指再捏不連貫；改為「張開手掌 = 控制，拇指與食指捏合 = 選擇」。版面細修延後，由 rex 之後處理。
- `classifyPose`：中指、無名指、尾指至少兩指伸直為 `palm`（控制，不要求食指，因捏合時食指會彎曲）；握拳、手掌中心低於攝影機 y 0.85、或無手為 `rest`。
- 游標錨點改為手掌中心（食指與中指 MCP 的中點，`HandPointer({ anchor: 'palm' })`），捏合時不跳動；仍取 100 ms 前位置凍結。
- 狀態提示「手のひらで操作中」／「休止中 — 手のひらを向けると操作」；第一題標題下加「手を下ろすと休止」。只捏合選擇、閱讀鎖與住民登録流程不變（登錄時同一手掌直接捏合）。
- 驗證：`npm test`（`handPose` 測試改為手掌／握拳／放低／捏合中彎曲食指）、`npm run build`、`git diff --check` 通過；`npm run test:hand-browser` 連續兩次通過（握拳與捏合不登錄、握拳與放低無游標、手掌 2.5 秒只預覽）。

## 住民の窓 production（Phase 1：第 1、2 頁，分支 `claude/hand-ui`）

基於 `claude/hand-m3` 並合併 `origin/main`。`/guest` 未加 `hand` 時行為不變（瀏覽器測試確認不載入手部層、舞台與卡片圖片）。

- 架構：`guestDebugView.ts` 仍擁有流程、伺服器呼叫與計時；新增 `?hand` 專用的檢視掛鉤（`page()`、選項 change、人數事件後通知），型別見 `hand/ui/types.ts`。全息介面一律經頁面既有控制項操作（點擊 `はじめる`、隱藏 radio、`form.requestSubmit()`、`前の質問へ`、`続ける`）。
- 舞台 `hand/ui/stage.ts`：1180x820 設計畫布等比縮放置中（1180x746 時左右留黑邊）；背景、資料欄、HUD、游標、場膜與全頁唯一 rAF（文件隱藏時暫停）。每幀只寫 transform／opacity；版面座標於換畫面時以 offset 取得並快取。歡迎與問題畫面由舞台繪製，`#app` 隱藏（Phase 2 起確認、上望、handoff 亦由舞台繪製，見下）。發生需「新しい予約で草稿を続ける」的錯誤時改回頁面 DOM。
- 第 1 頁 `page1Register.ts`、`scan.ts`：張開手掌任意位置集氣 4 秒（24 格機械收緊、全畫面向光環收縮、城市數據吸入最多 44 粒、生體讀數），鎖定 150 ms 琥珀色，三層場膜釋放 700 ms 後才接受捏合 → 住民番号（`cityGuestCount + 1`，僅顯示）→ 1.5 秒後點擊 `はじめる`。光環內骨架為鏡像的 MediaPipe 21 點（未見手時不顯示）。準備捏合時手離開 4 秒重來；「タッチで始める」保留。
- 第 2 頁 `page2Question.ts`：卡片砌出（夾爪 → 連線 → 逐層列印＋文字解碼 → 字母）兼作 1 秒閱讀鎖；鎖後即可預覽（rex 2026-11-23 取消「須先移離卡片一次」）；停留時掃描線由線框揭示圖片；捏合 → 鎖定 → 場膜 → 晶片飛入 HUD 進度格 → 表單前進。揭示用兩層相反 translate，不用 clip-path；不使用動畫 filter。
- 卡片圖：`scripts/buildHandCards.mjs`（macOS `sips` + Homebrew `cwebp`）由參考圖產生 `hand/assets/<題>-<選項>.webp`（已烘焙灰階、對比與青色漸層）與 `-wire.webp`（Sobel 線框），輸出已提交。27 張（2026-12-07，暫用至負責人提供圖片）由 12-06 巡禮站日間截圖（`~/city2127-evidence/change-review-pivot/after/`）裁成 4:3 並以 gamma 對齊同一平均亮度後產生；頁面只顯示圖片中間約一半寬度，下半部被文字遮蓋，裁切時主體須置於上半部中央，總覽見 `~/city2127-evidence/demo-audit/cards/ipad-27.jpg`（實際頁面）。其中八張（Q01-A、Q02-C、Q03-B、Q03-C、Q05-A、Q07-A、Q07-C、Q09-C）其後按鏡頭第 4 輪的新取景重做，見 `artifacts/camera-ref/r4/cards-8.jpg`。缺圖的選項仍使用藍圖線稿。伺服器加入 `.webp` MIME。
- 調整：`&tune` 顯示面板，值存於 localStorage `handUiTune`；第 1 頁鍵名加 `reg` 前綴；第 3–5 頁鍵已列入預設表但尚未使用。`&fps` 顯示描畫 fps、p95 幀時間與推論頻率。
- 字型：專案未自帶字型，使用系統後備（Hiragino、Menlo），不依賴網路。

### Phase 1 驗證（2026-11-23，Mac）

- `survey/`：`npm test`（新增 `tests/handScan.test.ts`）、`npm run build`、`git diff --check` 通過。
- `npm run test:hand-browser` 連續兩次通過：握拳與掃描中捏合不登錄 → 4 秒掃描、鎖定、釋放 → 捏合登錄 → 四題（每題閱讀鎖內捏合無效；第一題驗證移離規則、握拳無游標、停留只預覽）→ M3 確認 → 送出 → 上望 → 減光 → handoff，記錄 1 筆提案，無頁面錯誤。
- headless Chromium（Mac，1180x820，DPR 2）rAF 幀時間 p95：第 1 頁掃描 16.7 ms、第 2 頁砌出 16.7 ms、選擇與晶片飛行 16.8 ms（最大 33.4 ms）。此數據不代表 iPad。
- 截圖：`survey/artifacts/hand-ui/p1-*.png`、`p2-*.png` 與 `contact-sheet.png`（未提交；截圖時延長鎖定與晶片時間）。
- 未驗證：iPad Safari 上的真實手部、效能與觸控。

### 下一步

rex 於 iPad 測試第 1、2 頁；之後 Phase 2 實作第 3–5 頁（確認、上望、handoff）。
- 手部模式下，復原的草稿若伺服器回 `session_not_found`（重設或新的展示 run）且無待確認送出，即清除草稿回到住民登録；原因是手在畫面中會持續重設閒置計時，舊草稿無法自行結束（rex iPad 測試時因此進不到住民登録）。未加 `hand` 時行為不變。瀏覽器測試以舊草稿開頁驗證。

## 住民の窓 production（Phase 2：第 3–5 頁）

`welcome` 至 `handoff` 全部由舞台繪製；只有 `abandoned` 與需「新しい予約で草稿を続ける」的錯誤改回頁面 DOM（M3 外觀）。M3 上望覆蓋層已移除。檢視掛鉤新增 `review`、`result`（`resultReadyAt`／`resultEndsAt`、序號、各答案的人數比例）、`exploring`、`othersExploring`；動作新增「変更」、送出、`explore`、`はじめる画面へ`，仍經頁面既有按鈕執行。共用卡片砌出、反向消散（de-res）、捏住保持計量與數據晶片移至 `hand/ui/cards.ts`（第 2 頁亦改用）。

- 第 3 頁 `page3Review.ts`：HUD 四格晶片逐一落下展開為四張細長卡（B2）；捏一下卡片 → 晶片飛回該格（格清空）→ 開啟該題（顯示「変更中」與「前回の答え」）→ 重選後回到確認頁，只有改過的卡重新落下砌出（C v2）。「この声を街へ届ける」捏住保持 0.8 秒（10 格機械填充、後段震動、放手倒退；D2），鎖定後四卡化為晶片合併成數據包（E），再呼叫頁面送出；送出失敗回到確認頁並顯示訊息。
- 第 4 頁 `page4LookUp.ts`：數據包於 `resultReadyAt` 前停在頂部「ORBIT HOLD」槽並倒數（A1，即 `displayWaitMs`），之後沿光柱射上頂邊（B2）；2.5 秒後畫面調暗至 15%（C1）；「受信 → 反映中 → 完了」三格與表示時間依頁面實際的 `resultReadyAt`／`resultEndsAt` 推進（D2），結束前完成鎖定與淡出，由頁面計時器進入 handoff。
- 第 5 頁 `page5Handoff.ts`：「次の方へどうぞ。」與「暮らしの声 #N」；四張聲音卡落下後蓋「記録済み」印章。人數比例只在手停留的卡上顯示（印章收起、卡浮起、數字遞增），離開 0.4 秒後數字亂碼收回印章；手指觸控時按住卡片顯示。投票未達門檻顯示「まだ集まり始めたところです」。兩張地標線框卡（空の環／軌道エレベーター）手掌停留開機，捏住保持 0.8 秒呼叫 `explore`；另一站使用中則停用並顯示提示。導覽中顯示光柱、調暗與與大螢幕同步的三段字幕（2 秒飛行後每段 4 秒循環），「戻る」單次捏合。「はじめる画面へ」捏住保持。底部閒置倒數：有手時 8 秒，手移動超過 40 px/s 即重新計時；只用觸控時固定 20 秒。結束時卡片反向消散、HUD 清空、數據碎片收入第 1 頁光環位置，再呼叫頁面 `nextGuest`。手部模式下頁面不再排程 20 秒 handoff 計時（由舞台倒數取代）；`resultEndsAt` 保護不變。
- 大螢幕：結果卡不再顯示人數比例（`src/surveyAtmosphere.ts`，rex 2026-11-23）；`residentResult` 的資料不變，主畫面其他位置未顯示該比例。
- 修正：舞台的頁面圖層原本攔截觸控，第 1 頁「タッチで始める」按不到；改為只有目標接收觸控。iPad 上目前執行的舊版本仍有此問題，待重新建置。
- 與 mock 的差異：地標卡內的動態點改為合成圖層動畫（不用 SVG 動畫）；送出／導覽的光弧閃光、地標停用狀態以透明度代替 filter；de-res 以兩層位移代替 clip-path；第 4 頁等待文字不指名另一站（頁面不知道正在顯示哪一站）；重新載入時若正在導覽，預設顯示空の環的字幕。卡片上的英文狀態字（BUILD、HOLO READY、LOCK、RECORDED 等）照 mock 保留，待 rex 決定是否改日文。

### Phase 2 驗證（2026-11-23，Mac）

- 依 rex 指示未執行 `npm run build`，iPad 伺服器仍為 Phase 1 版本；瀏覽器測試改以 `vite build --outDir <暫存目錄>` 加 `SURVEY_STATIC_DIR` 執行，不影響 `survey/dist`。
- 根目錄與 `survey/`：`npm test`、型別檢查、`git diff --check` 通過。
- `npm run test:hand-browser` 連續兩次通過：住民登録 → 四題 → 確認（落卡、編輯第 2 題並改答、短捏不送出、捏住送出）→ 上望（光柱、調暗）→ handoff（只有停留的卡顯示比例、換卡後前一張收回、捏住地標導覽、戻る 返回）→ 閒置 8 秒消散回到住民登録；記錄 1 筆提案，無頁面錯誤。
- headless Chromium（Mac，DPR 2）rAF 幀時間 p95：第 3 頁落卡 16.7 ms、送出合併 16.8 ms、第 4 頁 16.7 ms、第 5 頁砌出與比例 16.8 ms、消散 16.8 ms。不代表 iPad。
- 截圖：`survey/artifacts/hand-ui/flow/10-…17-*.png` 與 `contact-sheet-pages3-5.png`（未提交）。
- 未驗證：iPad 上的第 3–5 頁、兩站同時使用時的地標停用（僅以單站測試）。

## iPad 實測後修正（2026-11-23 晚）

rex 於 iPad 走完第 1–5 頁：整體可以，但途中一至兩次凍結、無法操作，之後自行恢復。依每 10 秒統計（`data/hand-spike.jsonl`）：22:36:43 頁面重新載入後，worker 首次推論超過 2 秒（GPU 預熱與舞台建構同時進行），追蹤器判定 worker 停頓並改用主執行緒推論，描畫由 57 降至 8 fps、推論降至 0 Hz，直到再次重新載入。另一段（22:34–22:36，住民登録）為手部追蹤反覆遺失（2 分鐘內 handLost +43），屬鏡頭取景問題，非程式凍結。

- 追蹤器（`hand/handTracker.ts`）：首個結果最多等待 8 秒，之後在途影格超過 2 秒才算停頓；來賓頁使用 `path: 'worker'` 與 `workerRestarts: 2`：停頓或崩潰時重新建立 worker（最多兩次，連續正常 30 秒後額度恢復），用盡後 `onFailed` 轉為純觸控並顯示既有提示，不再改用主執行緒推論（`/hand-spike` 的 auto 路徑保留後備）。
- 停頓追蹤（僅 `SURVEY_DEV_HAND=1`，同既有統計端點）：iPad 保留最近 30 秒、每 100 ms 一筆的狀態（畫面、頁面狀態、原始與過濾後姿勢、是否見到手、捏合比例、游標、追蹤模式、在途影格時間、距上次結果時間、最長 rAF 幀），於 rAF 停頓超過 500 ms（延後 1 秒送出）、追蹤器超過 1 秒無結果、見到手但休止超過 5 秒、頁面 busy 超過 4 秒時，以 `kind: "hand-stall"` 立即送出（15 秒內最多一次）；頁面載入與追蹤模式變更以 `kind: "hand-event"` 立即回報；伺服器將 WebSocket 連線與斷線以 `kind: "ws"` 寫入同一 jsonl。端點本文上限 256 KB（其他 API 仍為 16 KB）。
- 文字（約 1 米觀看）：只放大需閱讀的文字，約 1.3–1.5 倍（題目 48 px、選項 28 px、確認卡答案 22 px、比例數字 40 px、說明 20–22 px、提示 15–18 px、按鈕 32 px），裝飾性數據字不變；確認卡與聲音卡改為文字優先。`&tune` 新增「文字比例」（`textScale`，1.0–1.8，預設 1.4＝上述大小；1.0 約等於 mock 原尺寸）。
- 驗證：`npm test`、型別檢查、`git diff --check` 通過；`test:hand-browser` 通過（以暫存目錄建置，未執行 `npm run build`）；本機以 `SURVEY_DEV_HAND=1` 確認 `hand-event`、`ws` 紀錄與 rAF 停頓觸發的 `hand-stall`（含 30 秒環形資料）。截圖 `survey/artifacts/hand-ui/text14/`（1180x746，未提交）。iPad 伺服器仍為前一版，待 rex 指示再建置。

### 送出後上望／handoff 不顯示（2026-11-23 22:57 iPad 實測）

- 原因：第 4 頁結束時以 `fill: 'forwards'` 把頁面根元素淡出到透明，而各頁根元素在來賓之間重複使用；下一位來賓再進入上望頁時，該淡出仍然生效，上望頁整頁透明（handoff 頁會在重建時取消動畫，所以只有第二位起的上望頁受影響；iPad 記錄的畫面流程 result → handoff → welcome 正常，僅舞台不可見）。headless Chromium 以兩位來賓可重現。
- 修正：上望頁掛載與卸載時取消根元素上殘留的動畫。瀏覽器測試新增第二位來賓（觸控開始、四題、捏住送出），檢查上望與 handoff 文字實際可見（累計不透明度 > 0.5 且在視窗內）；舊版建置會在此失敗。
- 防止再卡住：舞台頁面在更新或每幀出錯時，記錄 `kind: "hand-error"`（含 stack，僅 `SURVEY_DEV_HAND=1`），本位來賓改用頁面原本的 M3 畫面完成（handoff 保留 20 秒自動返回），下一位的 welcome 重新使用舞台；視窗層級的錯誤與未處理的 Promise 拒絕亦記錄。DEV 掛鉤 `__handDev.failStage()` 供測試。
- 題目分行改用不依賴 regex lookbehind 的寫法（舊版 Safari 相容）。

### 第二隻手及一直捏住（2026-12-07 示範審查第 3 輪，合成手部）

- 追蹤器只跟一隻手，可能跳到另一隻（第二隻手、旁人的手）。之前若跳到的手正捏住，會選中第一隻手指着的選項；現在 300 ms 內位移超過畫面 0.2 即視為另一隻手，游標重新開始，須先張開再捏才有效（`HandPointer`，`tests/handPointer.test.ts`）。同一隻手短暫斷追蹤後仍可繼續捏住送出。
- 掃描時已捏住而一直不放，會停在「つまんで登録」；現在該畫面出現約 1 秒後，仍捏住亦會登録。
- 無需改動：畫面四邊及四角捏合不會誤選；直向及中途轉向可完成並送出（畫面上下留黑）；在送出鍵上快速連捏不會送出，正常捏住只送一次。
- 未驗證：實體 iPad 鏡頭下兩隻手的實際跳動。證據 `~/city2127-evidence/demo-audit/r3-edges/`、`r3-edges-fix/`。
