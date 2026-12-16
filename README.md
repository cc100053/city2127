# Mind craft― 選択の積み重ねでつくる都市 ―

**語言 / Languages / 言語：** [繁體中文](README.md) · [English](README.en.md) · [日本語](README.ja.md)

以台場為舞台的展覽作品：大屏幕平時是 **2027 年**的台場。觀眾在 iPad 掃描手掌後，鏡頭飛入富士電視台會場（HAL223），觀眾回答九題中的四題；送出後鏡頭飛出窗口，「時の波」把城市變成 **2127 年**，逐座巡禮觀眾所選的四個建築，最後波浪收回、城市回到 2027，等候下一位。本文件為展覽啟動指南（`pivot/2027-2127` 分支現況，2026-12-09）；作品內容及規格見[文件索引](docs/README.md)。

## 一位觀眾的流程（約 110–130 秒）

| 階段 | 大屏幕 | iPad（`/guest?hand`） |
| --- | --- | --- |
| 待機 | 2027 主鏡靜止 8 秒，之後以富士電視台球體為軸向左慢擺，預設 30°，不轉到主鏡右邊，以免塔樓遮住球體（180 秒一個來回；職員手機「調整 → 待機画面」可調 0–60°），底部「手のひらを、かざしてください。」 | 住民登録（掃描手掌或「タッチで始める」） |
| 飛入 | 由主鏡飛入富士電視台窗口，落在 HAL223 會場 | 四題（抽作答數最少的四題） |
| 飛出（4D） | 穿過窗口，追列車、穿過大環、掠過空の環，時の波由富士電視台擴散，2027 逐像素變成 2127 | 「上の画面をご覧ください」 |
| 巡禮 | 四條光柱，按畫面左至右逐座近鏡；每站 10 秒（「次へ」最快 6 秒），觀眾轉動全息圖時延長（最後一次轉動後至少 5 秒，每站最長 20 秒） | 每站一頁：選項原文、效果句、轉鏡；6 秒後可「次へ」 |
| 結尾「時の波、還る」 | 飛回主鏡，波浪收回富士電視台，年份倒數至 2027，四條光柱降為光束後淡出（9 秒） | 結び：四張聲音卡，手停留的一張顯示同選比例 |
| 下一位 | 旅程完結前其他觀眾不能開始；完結後回到待機 | 開始頁先以鎖顯示前一位旅程進度，完結後開放 |

其餘五題顯示本 run 的多數票選項（同票或無票用題目初始選項）。

- **手勢：** 張開手掌移動游標，把手握起即選擇（「にぎって選ぶ」）；放低手或手離開鏡頭即休止。全程亦可觸控。
- **觀眾角色：** 掃描時 iPad 讀取上衣顏色、髮型、眼鏡等外觀，大屏幕上一個同樣打扮的角色隨鏡頭飛行，在第一座落地後混入住民。職員可在手機更正或停用（`guest.on`）。
- **全息轉鏡：** 巡禮每站約 3 秒後，在 iPad 拖動建築的全息圖，大屏鏡頭隨之繞建築轉動（`holo.on` 可停用）。

## 事前準備

- 展覽電腦（展場為 Mac mini，3840×2160；亦可用 Windows）：Git、Node.js **24 或以上**、支援 WebGL 2 的桌面 Chrome。
- iPad：一部，與展覽電腦連接同一個可信 LAN，並已安裝及信任 HTTPS 憑證（mkcert 的 `rootCA.pem`，須在 iPadOS「憑證信任設定」啟用完整信任）。
- 首次安裝或 lockfile 更新後，在 repo 根目錄執行 `npm ci`，並在 `survey/` 執行 `npm ci` 及 `npm run fetch:hand-model`（未下載手勢模型時 iPad 只能觸控）。憑證及私鑰放在 `survey/data/tls/`，詳見 [survey 指引](survey/README.md#ipad住民の窓與手勢操作)。

## 1. 啟動兩個伺服器

兩個 terminal 視窗在展覽期間均須保持開啟。城市必須以 Vite（`npm run dev`）提供：大屏幕頁使用城市的開發掛鈎，沒有 production build 的展示路徑。

**Terminal 1 — 問卷伺服器**（API、WebSocket、Guest／Admin 頁面及 SQLite 資料）

Mac：

```sh
cd survey
npm run build
SURVEY_HOST=0.0.0.0 \
  SURVEY_TIMEJUMP=1 \
  SURVEY_TLS_CERT=data/tls/ipad.pem \
  SURVEY_TLS_KEY=data/tls/ipad-key.pem \
  npm run server
```

Windows PowerShell：

```powershell
Set-Location survey
npm run build
$env:SURVEY_HOST='0.0.0.0'
$env:SURVEY_TIMEJUMP='1'
$env:SURVEY_TLS_CERT='data/tls/ipad.pem'
$env:SURVEY_TLS_KEY='data/tls/ipad-key.pem'
npm run server
```

`SURVEY_TIMEJUMP=1` 啟用時空跳躍展覽：只有一個 iPad 站（拒絕 `?station=A／B`）、自動使用九題輪換題組（`SURVEY_QUESTIONS` 可留空）及會場飛入飛出。啟動後 terminal 會列出 `LAN Guest:` iPad 網址。

**Terminal 2 — 3D 城市**（在 repo 根目錄執行）

```sh
npm run dev -- --port 5173
```

**Mac 一鍵啟動（展場 Mac mini）：** 在 Finder 雙擊 repo 根目錄的 `start-mac.command`（或在 terminal 執行 `./start-mac.command`）。它會檢查 Node 24、在依賴缺少或過時時執行 `npm ci`、建置 survey，在同一視窗背景啟動上述兩個伺服器（記錄存於 `~/city2127-evidence/logs/`），然後先以預設瀏覽器開 Admin，最後（令佢係最前面嘅視窗）以獨立 Chrome profile 用 kiosk 模式開大屏幕 `/opening/?screen&timejump`（完整畫質）：冇分頁、網址列、選單列或 Dock（按 Cmd+Q 關閉；上次啟動留低未關嘅大屏幕會先關再重開）。大屏幕只喺佢係最前面嘅視窗時先有聲，切去其他 app、視窗或桌面（Space）就靜音。如果大屏幕係第二個顯示器、職員用 Mac 本身個屏操作，喺 console 將「大画面が前面の時だけ音を出す」設為 0 就一直有聲。`survey/data/tls/` 有憑證時以 LAN／HTTPS 模式啟動，並檢查本機 IP 是否為展場的 `192.168.50.100`，以及憑證是否涵蓋該 IP。終端最後列出大屏幕、Admin、iPad 及職員手機的網址。按 Ctrl+C 或關閉視窗即停止兩個伺服器。選項：`--windowed`（Chrome 普通全螢幕，macOS 會保留工具列）、`--medium`／`--low`（降低畫質）、`--rehearsal`（彩排：使用 `~/city2127-evidence/rehearsal-<日期>/` 的臨時資料庫，不影響展覽數據，PIN 另行產生，並開啟 iPad 掃描的診斷記錄）、`--no-browser`、`--no-admin`、`--local`，例如 `./start-mac.command --medium`。

**Windows 一鍵啟動：** 在 repo 根目錄雙擊 `start-windows.cmd`。它會使用 Node 24（PATH 上有較舊 Node 時改用 nvm 的版本）、在依賴缺少或過時時執行 `npm ci`、在兩個獨立視窗以時空跳躍模式啟動上述兩個伺服器，然後以獨立 Chrome profile 加 `--force_high_performance_gpu` 開啟大屏幕 `/opening/?screen&timejump&quality=low`，令雙顯卡手提電腦使用獨立顯卡，並以預設瀏覽器開 Admin。`survey/data/tls/` 有憑證時以 LAN／HTTPS 模式啟動並列出 iPad 網址，否則只限本機。選項：`-Full`（完整畫質）、`-Medium`（`&quality=medium`）、`-Kiosk`（全螢幕）、`-NoBrowser`（只起伺服器）、`-NoAdmin`（不開 Admin）、`-Local`（有憑證亦只限本機），例如 `.\start-windows.cmd -Full -Kiosk`。Windows 上準備 iPad：`winget install FiloSottile.mkcert`、`mkcert -install`，再在 `survey/` 執行 `mkcert -cert-file data/tls/ipad.pem -key-file data/tls/ipad-key.pem <LAN IP> localhost 127.0.0.1`（LAN IP 改變須重新簽發；用 iPhone 熱點時電腦會取得 `172.20.10.2`–`172.20.10.14`，可把 13 個 IP 一次寫入同一張憑證）；把 `%LOCALAPPDATA%\mkcert\rootCA.pem`（切勿傳 `rootCA-key.pem`）裝到 iPad 並啟用信任；Windows 防火牆允許 TCP 8443、8787 入站（以管理員執行 `New-NetFirewallRule -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8443,8787 -RemoteAddress LocalSubnet`）。若資料庫目前的 run 仍是舊四題版，要先在 Admin 重設城市，觀眾才可以開始。

**展場網絡（2026-12-08 設定）：** 專用 router TP-Link Archer C55（管理頁 `http://192.168.50.1`，網段 `192.168.50.x`）。Mac mini 只連該 router 的 5GHz Wi-Fi，DHCP 預約固定為 `192.168.50.100`，因此 iPad 網址為 `https://192.168.50.100:8443/guest?hand`；HTTPS 憑證已涵蓋該 IP。Mac mini 須取消其他 Wi-Fi 的「自動加入」，否則會取得另一個 IP。Wi-Fi 名稱及密碼不寫入 Repo。詳見[網絡交接](docs/handoffs/lan-guest-stations.md#現行網絡設定2026-12-08)。

## 2. 各裝置開啟的網址

| 裝置 | 網址 | 用途 |
| --- | --- | --- |
| 大屏幕（展覽電腦） | `http://127.0.0.1:5173/opening/?screen&timejump` | 2027 待機、會場飛入、4D 飛出、2127 巡禮、結尾 |
| iPad | `https://<展覽電腦 LAN IP>:8443/guest?hand`（展場：`192.168.50.100`） | 觀眾答題（手勢及觸控；移除 `hand` 為純觸控介面） |
| iPad（掃描診斷，只供職員） | `https://<展覽電腦 LAN IP>:8443/guest?hand&scandebug` | 左上角顯示鏡頭畫面、分色圖及讀取結果（服色、髮型、眼鏡），不儲存、不上傳；彩排時用 |
| 工作人員（展覽電腦） | `http://127.0.0.1:8787/admin` | 狀態、重設、撤銷、晝夜設定；只限本機開啟 |
| 工作人員（手機） | `/admin` 上的 QR code，再輸入該頁的 PIN | 即時狀態、返回待機、跳過建築、由頭播放、功能開關及調校、晝夜、撤銷提案、重設城市及全部資料；手機須連同一個 Wi-Fi，斷線不影響展覽 |
| 監察（可選） | `http://127.0.0.1:8787/monitor` | 以文字檢查狀態及事件 |

畫質：展場 Mac mini 以 4K 預設（完整）畫質運行（rex 2026-12-05）。GPU 較弱時大屏幕網址加 `&quality=medium`（細小物件不投影、AO 較輕）或 `&quality=low`（無 MSAA、AO 及陰影）；`&scale=0.5`–`1` 可降低內部解析度。同一部 iPad 不要同時開啟多個頁面。

## 3. 現場操作

- **輪替：** 前一位觀眾的旅程（約 1 分半）完結並回到 2027 主鏡前，iPad 開始頁顯示鎖及旅程進度；完結後自動開放，毋須工作人員操作。觀眾中途離開時，iPad 閒置 75 秒（60 秒警告、再 15 秒）後自動作廢未送出的問卷並回到住民登録，大屏幕即時飛回 2027；關閉分頁約 10 秒後、iPad 睡眠或離線 90 秒後亦會釋放；下一位亦可直接在 iPad 開始（最新的開始取代未完成的問卷）。Admin「未完了の体験を終了」亦可即時中止。
- **鎖定 iPad（引導使用模式）：** 頁面已擋住返回手勢，但展覽時仍應開啟 iPadOS「引導使用模式」（Guided Access），防止觀眾按主畫面、切換 App 或拉出控制中心：
  1. 「設定」→「輔助使用」→「引導使用模式」開啟，在「密碼設定」設定密碼（工作人員保管），並把「顯示自動鎖定」設為「永不」。
  2. 在 Safari（或已加入主畫面的網頁 App）開啟 `/guest?hand`，連按三下側邊（或主畫面）按鈕，在「選項」關閉「睡眠／喚醒按鈕」及「音量按鈕」，按「開始」。
  3. 結束時連按三下側邊按鈕並輸入密碼。
- **Admin：** 「直前の提案を取り消す」只可在下一位開始前撤銷最後一份提案，大屏幕即時回到 2027；「昼／夜／自動」固定大屏幕時間或恢復晝夜循環。City reset 保留總人數，full reset 歸零但保留歷史。
- **資料：** SQLite 存於 `survey/data/survey.sqlite`，重新啟動會沿用累積的票數（多數票及同選比例）。由舊題組轉用輪換題組時，須先在 Admin 重設城市。
- **更新程式後：** 重新執行 Terminal 1 的 build 及啟動指令，然後重新整理大屏幕、iPad 及 Admin。
- **更改伺服器 port（例如 8790）：** 大屏幕網址加 `&survey=ws://127.0.0.1:8790/ws`。

## 本機試玩（不用 iPad）

Terminal 1 在 `survey/` 執行 `npm run build`，再執行 `SURVEY_TIMEJUMP=1 npm run server`；Terminal 2 與上文相同。然後開啟 `http://127.0.0.1:5173/opening/?screen&timejump` 觀看，並在另一個視窗開 `http://127.0.0.1:8787/guest`（觸控）或 `/guest?hand` 答題。

**毋須伺服器的預覽（DEV）：**

- `http://127.0.0.1:5173/opening/?timejump&answers=Q01A,Q05B,Q07C,Q09A`：一位觀眾的完整旅程樣片（`dwell=` 每站秒數，最多 8；`answer=` 會場作答秒數；`nofilter` 關閉 2027 灰階）。
- `http://127.0.0.1:5173/?rotation`：左上角「モデルシーン · DEV」面板逐一播放九題各選項（舊輪換結果流程，用於檢查模型）。鏡頭可用鍵盤飛行：W／S 前後、A／D 左右、E 或 Space 上升、Q 或 C 下降，按住 Shift 加速四倍。
- 其他 URL 參數及測試指令見 [VALIDATION](docs/VALIDATION.md#啟動模式及-url-參數盤點)。

## 延伸文件

- [展覽規格](docs/EXHIBITION_SPEC.md) · [驗收指引](docs/VALIDATION.md) · [時空跳躍交接](docs/handoffs/pivot-2027-2127.md)
- 開發者及 AI agent：[AGENTS.md](AGENTS.md) · [程式結構](docs/PROJECT.md) · [文件索引](docs/README.md) · DEV 自動作答見 [survey 指引](survey/README.md)
- 舊流程（每人換一座、A／B 雙站、`/opening/?screen` 不加 `timejump`）仍可啟動，但已非展覽版本；`module-swap/` 為保留的 v1 示範。
