# lan-guest-stations — 展場網絡及 iPad LAN 接駁（原為兩部 iPad Guest A／B）

- Owner: cc100053（軟件細修：Claude Code session）
- Status: IN_PROGRESS — 展覽 router 及 Mac mini 固定 IP 已設定（2026-12-08，見[現行網絡設定](#現行網絡設定2026-12-08)）；真 iPad／手機經此 router 的測試未做
- Branch: `feat/lan-guest-stations`
- Base commit: `4edf90a97fde8ce0396cf1a637503ebb708aa3a0`
- Last verified commit: `a96b61c59bf4dfbb2da9504ab7a7044214b2d904`（本機 checks＋branch CI PASS）；之後只有本交接 metadata
- Remote availability: `origin/feat/lan-guest-stations`；以 `--no-ff` 整合入 `main`
- GitHub Issue (optional): NONE

## Session Git state

- Session starting branch and HEAD: 乾淨 `main` `4edf90a97fde8ce0396cf1a637503ebb708aa3a0`。
- Last fetched origin/main commit: 同上，2026-10-04 fetch 成功，divergence 0/0。
- Local changes present at session start: NONE。
- Upstream integration status: NOT NEEDED。
- Pending Git conflicts or synchronization blockers: NONE。

## Goal and acceptance criteria

使用者 2026-10-04 決定：兩部 iPad 用 Safari 經專用 LAN 開 `/guest?station=A`／`B`，City 留喺 Mac mini 經 HDMI 出 65 吋屏，取代 [P5](archive/resident-experience-p5.md) 早前「主機直接輸出畫面到 iPad」方案。LAN A/B 模式早已實作及測試（[雙站](archive/two-guest-devices.md)）；本任務只做現場需要嘅細修同設定步驟。完成條件：P5 D0 喺真 router／iPad 通過並留證。

## 現行網絡設定（2026-12-08）

以本節為準。下文的 A／B 雙站、網線接駁及 `192.168.0.215` 屬舊流程或屋企測試網絡的紀錄；時空跳躍只用一部 iPad，並拒絕 `?station=A/B`。

| 項目 | 設定 |
| --- | --- |
| 展覽主機 | Mac mini M6（rex 2026-12-08）；Windows 手提電腦為後備 |
| Router | 專用 TP-Link Archer C55，管理頁 `http://192.168.50.1` |
| 網段 | `192.168.50.0/24`，DHCP `.100`–`.199` |
| Mac mini | 以 router 的 5GHz Wi-Fi 連線，不插網線（rex 2026-12-08）；DHCP 預約 `192.168.50.100` |
| HTTPS 憑證 | Mac mini 的 `survey/data/tls/ipad.pem`（不入 Git），涵蓋 `192.168.50.100`，有效至 2029-03-08 |
| iPad | `https://192.168.50.100:8443/guest?hand` |
| 職員手機 | `https://192.168.50.100:8443/console`（QR code 及 PIN 在主機的 `/admin`） |

Repo 為公開，Wi-Fi 名稱、密碼及 MAC 位址不寫入文件。

**上游接線：** 屋企或會場的網線接 router 的 WAN 口。更換上游網線不會改變 `192.168.50.x` 網段及預約。

**保持固定 IP 的條件：**

- macOS 的私人 Wi-Fi 位址按網絡名稱而異。預約綁定 5GHz 網絡的「固定」私人位址，因此 Mac mini 必須連 5GHz 網絡；連到 2.4GHz 網絡會取得另一個 IP。
- 在 Mac mini 取消 2.4GHz 網絡及屋企 Wi-Fi 的「自動加入」，只保留 5GHz 網絡。
- 不要「忘記」該 5GHz 網絡或更改其私人位址設定。如 MAC 位址有變，或改用網線，須在 router 的「DHCP → アドレス予約」更新預約。

**iPad 信任憑證：** 將 Mac mini 的 `~/Library/Application Support/mkcert/rootCA.pem` 傳到 iPad 安裝，再於「憑證信任設定」啟用完整信任。切勿傳送同一資料夾的 `rootCA-key.pem`。Windows 後備機用另一個 mkcert CA，須另行信任。啟動指令見 [survey README](../../survey/README.md#ipad住民の窓與手勢操作)。

**已核對（2026-12-08，於屋企，router 的 WAN 接屋企 router）：**

- Mac mini 連 5GHz 網絡取得 `192.168.50.100`，重新連線後相同，並可上網。
- 以 scratch 資料庫在 8453 port 啟動伺服器：由 Mac mini 本機經 `192.168.50.100` 開 `/guest?hand`、`/console` 及 `/hand/hand_landmarker.task` 均為 200，憑證驗證通過。測試後已停止伺服器。
- 手勢模型原本不在 Mac mini，已用 `npm run fetch:hand-model` 下載（7,819,105 bytes）。
- 開關 Wi-Fi 時，Mac mini 曾自動連到 2.4GHz 網絡，其後一次連到屋企 Wi-Fi。取消兩者的「自動加入」後，自動重連 5GHz 網絡仍待核對。

**未做：** 真 iPad 及手機經此 router 連線；Windows 後備機的預約（擬用 `192.168.50.101`）及涵蓋該 IP 的憑證；會場上游網絡（登入頁、裝置登記、網段衝突）及現場 Wi-Fi 穩定性。

## 「住民の窓」手勢版（2026-11-24）

以下 HTTP 設定適用於普通觸控 Guest。要用 iPad 前鏡頭，照 [HTTPS 啟動指引](../../survey/README.md#ipad住民の窓與手勢操作) 配置同一部 survey server。每部 iPad 信任憑證並允許相機後，分別開 `https://<主機 IP>:8443/guest?station=A&hand` 同 `https://<主機 IP>:8443/guest?station=B&hand`。單站 iPad Air 已實測，兩部 iPad 同時操作仍待驗收。現有 HTTP A/B 證據記錄喺下方。

## Architecture（舊雙站方案；現行接線見上）

```
專用 Wi-Fi router（WPA2，唔接場館公共網）
 ├─ 網線 ─ Mac mini（固定 IP）
 │          ├─ survey server  0.0.0.0:8787   ← iPad A／B
 │          ├─ Vite City      127.0.0.1:5173 ← 本機，HDMI 主屏
 │          └─ Admin          localhost only（server 已限 loopback）
 ├─ Wi-Fi ─ iPad A  /guest?station=A
 └─ Wi-Fi ─ iPad B  /guest?station=B
```

LAN 冇 guest 身分驗證，所以只用自己控制嘅 router；場館 Wi-Fi 常有 client isolation，iPad 會連唔到主機。

## In-scope files and dependencies

- `survey/src/server/server.ts`：`lanGuestUrls()`；server 綁 `0.0.0.0` 時印出每個外部 IPv4 嘅 A／B 網址，loopback 時唔印。
- `survey/guest.html`：標題由舊「2127 渋谷」改為「2127 お台場の暮らし」；加 `apple-mobile-web-app-capable`／`apple-mobile-web-app-title`，加入主畫面後全螢幕開。
- `survey/src/ui/debug.css`：`touch-action: manipulation`（防雙擊放大）及 `-webkit-text-size-adjust`。Guest／Admin／Monitor 共用，對桌面冇影響。
- `survey/tests/twoStations.test.ts`：`lanGuestUrls` 檢查。
- 文件：README 三語、本交接、[handoff 索引](README.md)、[P5](archive/resident-experience-p5.md) D0 及步驟1。
- 不做：LAN 認證（專用 router 隔離）、開機自動啟動、新依賴／服務、Vite 對外。

## 現場設定步驟（舊雙站方案，未執行）

### L0 router 及固定 IP（cc100053）
1. 準備專用旅行 router（唔需要上網），5GHz、固定 channel、WPA2 密碼。
2. Mac mini 用網線接 router；router 設 DHCP reservation 固定 IP（例：`192.168.8.10`）。
3. 記錄 router 型號、兩部 iPad 型號／尺寸／iPadOS 版本入 P5 裝置表。

### L2 Mac mini
1. `cd survey && npm ci && npm run build`。
2. 展覽：`SURVEY_HOST=0.0.0.0 SURVEY_DB_PATH=<展覽DB> npm run server`；彩排一律用另一個 scratch `SURVEY_DB_PATH`。
3. 第一次啟動 macOS 防火牆問「允許 node 接收連線」→ 允許。
4. Terminal 會印 `LAN Guest: http://<IP>:8787/guest?station=A`／`B`；IP 要等於 L0 固定 IP。
5. Root：`npm run dev -- --port 5173`（保持 loopback），City 開 `http://127.0.0.1:5173/?survey` 全螢幕放 HDMI 屏。Admin 開 `http://127.0.0.1:8787/admin`。
6. 系統設定：唔瞓機、唔鎖屏、暫停自動更新。

### L3 每部 iPad
1. 只連展覽 router，忘記其他 Wi-Fi。
2. Safari 開 terminal 印出嘅網址（A 機用 `station=A`，B 機用 `station=B`），確認頁頂顯示正確「ステーション A／B」。
3. 分享 →「加入主畫面」，由主畫面圖示開（全螢幕）。主畫面 app 同 Safari 分開儲存草稿，之後只用主畫面圖示。
4. 自動鎖定：永不；固定亮度；開專注模式擋通知。
5. 開 Guided Access（輔助使用 → 引導使用模式），鎖喺 Guest app，停用硬件按鈕。
6. 機身及支架貼「A」「B」標籤。

### L4 驗收
按 [P5](archive/resident-experience-p5.md) D0–D9 執行；呢次係第一次喺真 iPad Safari 測（P2–P4 證據全部係 Chrome）。重點：兩站同時提交、iPad 瞓機／熄 Wi-Fi／router 斷電後草稿保留及同 ID 重試、server 重啟後自動恢復。

## Completed work

上列三個 survey 細修、測試及文件同步。PROJECT／EXHIBITION_SPEC 無需改：模組責任、資料流及產品契約不變，只係 server 多印 log、Guest 頁 meta／CSS。

## Actual validation results

- Verification status: PARTIAL — 軟件 PASS；router／iPad NOT RUN。
- Date and checked tree: 2026-10-04，`feat/lan-guest-stations` commit 前工作樹（base 上述 + 本任務差異）。
- `survey`：`npm test` PASS（含新 `PASS: LAN Guest A/B URLs.`）、`npm run build` PASS、`git diff --check` PASS。Root 冇改動，未重跑。
- 本機 LAN smoke（scratch SQLite，port 8791，`SURVEY_HOST=0.0.0.0`）：terminal 印出 `LAN Guest: http://192.168.0.215:8791/guest?station=A／B`；經 LAN IP 取 Guest 頁標題「2127 お台場の暮らし」及 apple meta 正確；經 LAN IP 取 `/api/admin/current-run` 403，經 loopback 200。
- 內置 browser（Chromium）以 LAN IP 開 `station=A`，viewport 1180×820：頁面渲染「ステーション A」，computed `touch-action: manipulation`。唔代表 iPad Safari／觸控已測。
- Branch CI [37172173768](https://github.com/cc100053/city2127/actions/runs/37172173768) PASS on `a96b61c`。整合後 main CI 結果喺發布回覆提供，唔預先宣稱。
- Hardware／Safari／Wi-Fi 中斷／長跑：NOT RUN。

- 2026-10-04 單機現場試（main `2fdb1f9`）：L0 用現有 TP-Link Archer AX3000（fw 1.1.3）；Mac Wi-Fi 私人地址設「固定」，使用者自行喺 router 設 DHCP 預約 `192.168.0.215`（我未能睇到 router 設定核實）。一部輸入裝置經 LAN 完成 station A 一份提案，scratch DB 1 份提交、無重複。B／雙機／瞓機 NOT RUN：暫時只有一部裝置，使用者決定延後。

### 2026-11-24 固定 IP 設定紀錄

- 喺現有測試網絡嘅 TP-Link Archer AX3000（管理地址 `192.168.0.1`）新增 DHCP 位址保留，將 Mac 當時連線用嘅 Wi-Fi MAC 綁定到 `192.168.0.215`。已核對 Mac 當時嘅 DHCP 租約同已啟用嘅路由器條目。重連後重新取址同場館網絡仍待測試。
- 路由器設定截圖存喺 `~/city2127-evidence/lan-guest-stations/2026-11-24/dhcp-reservation.jpg`。
- 呢個網絡嘅 A 站網址係 `https://192.168.0.215:8443/guest?station=A&hand`，B 站係 `https://192.168.0.215:8443/guest?station=B&hand`。仍需配置涵蓋 `192.168.0.215` 嘅 HTTPS 憑證、啟動問卷伺服器，再用兩部 iPad 驗證。場館若用另一部路由器或改用網線，按實際連線介面重做 L0，再按實際 IP 設定 HTTPS。

## Known issues and blockers

- Router 已備妥並設定；真 iPad 及手機經此 router 的測試未做。
- Wi-Fi 干擾：5GHz 固定 channel；最壞情況 iPad 用 USB-C Ethernet 轉接。
- iPad Safari 背景／瞓機後 WebSocket 及 HTTP 重試只喺 Chrome 驗過。

## Important decisions

- 2026-10-04 使用者選 LAN 方案（取代主機直接輸出畫面到 iPad）。
- 2026-12-08 rex：展場用 Mac mini，Windows 作後備；Mac mini 用 Wi-Fi，不插網線。
- City 及 Vite 保持 loopback；只有 survey server 對 LAN 開放。

## Next expected step

1. 在 Mac mini 取消 2.4GHz 網絡及屋企 Wi-Fi 的「自動加入」，核對重連後仍為 `192.168.50.100`。
2. 以 scratch 資料庫啟動時空跳躍伺服器，用真 iPad 及手機測試 `/guest?hand` 及 `/console`。
3. 設定 Windows 後備機的預約及憑證，並演練一次切換。
