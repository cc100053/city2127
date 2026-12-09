# 現行 handoffs

2026-12-09 整理，對齊 `pivot/2027-2127`（2027→2127 時空跳躍）。開新交接用 [TEMPLATE](TEMPLATE.md)。已結案、已取代同舊輪換流程的記錄見 [Archive](archive/README.md)；2026-12-09 一次歸檔 48 份（見該頁最後一節）。

## 現行：2027→2127 時空跳躍（pivot 分支）

| 交接 | 狀態及下一步 |
| --- | --- |
| [文件整理（本次）](docs-pivot-sync.md) | 全 repo 文件對齊 pivot；待 rex 同意後合入 pivot |
| [時空跳躍 pivot](pivot-2027-2127.md) | P0–P2、P4、結尾「時の波、還る」、4D 飛出 route C、全城 2027（P3，2026-12-09）及實機測試後調整（待機 ±30°、轉動全息圖延長停留、掃描診斷）均已入 pivot；下一步：2027 一側的行人及車輛，掃描在 iPad 實測後再改善 |
| [待機畫面](idle-screen.md) | 已完成（rex 2026-12-06 接受）；2026-12-09 預設擺幅改為 ±30°，職員手機可調 0–60° |
| [全城 2027](odaiba2027-city.md) · [Teleport](odaiba2027-teleport.md) · [2027 三個場地](odaiba2027-sites.md) | 隊友的 2027 模型；全城 GLB 已接入時空跳躍（rex 2026-12-09）。主鏡左方的直邊空草地及 2027 富士球體遮擋待 rex／隊友決定 |
| [觀眾角色、全息轉鏡樣本、手機控制台](guest-hologram-console.md) · [全息轉鏡 27 座](hologram-rollout.md) | 已入 pivot（2026-12-08）；揮手已移除（rex 2026-12-09）。真 iPad、職員手機經展場 router 未測 |
| [住民の窓（手勢）](hand-guest.md) | 握手確認取代捏合，已入 pivot（rex 2026-12-09）；真手的握拳門檻待實機校準 |
| [展場網絡（router、Mac mini、憑證）](lan-guest-stations.md#現行網絡設定2026-12-08) | Archer C55，LAN `192.168.50.x`，Mac mini 固定 `192.168.50.100`，憑證已簽發；真 iPad／手機經此 router 的測試未做 |
| [27 個模型周邊](surroundings-27.md) | Phase A、Phase B（24 座）及 Q03／Q07 街區接駁已入 pivot（rex 2026-12-09）；可還原的替換未揀選 |
| [城市生活（行人、車、船）](living-city-progress.md) | 第二輪已入 pivot（rex 2026-12-06 接受） |
| [4K 效能](perf-progress.md) | 第 1、2 步（場景 MSAA、AO 0.35）已入 pivot；其餘待內容凍結（rex 2026-12-05） |
| [顯示品質](render-quality.md) | `?quality=medium`／`low` 後備；展場機實測待做 |
| [HAL223 會場模型](venue-model.md) · [全息開場](holo-opening.md) · [Splat 開場](splat-opening.md) | 飛入的會場；真 iPad 同步待 rex 實測，Splat 為附加選項 |
| [大屏幕 UI](hero-ui-polish.md) | HUD、住民番号及明朝體標題已合併（`f7007e9e`），在 pivot；目視驗收未記錄 |

## 模型及城市背景（沿用，未結案）

以下工作在舊輪換流程時期開始，模型、地塊或背景仍在時空跳躍使用；各自的驗收缺口保留。

| 交接 | 狀態 |
| --- | --- |
| [Q07-A 糸で浮かぶ床（q06a）](q06a-tensegrity-floors.md) · [Q07-C 階を重ねたビル（q06c）](q06c-strata-tower.md) · [Q09-A 暦の会堂（q08a）](q08a-calendar-hall.md) | 模型交接，檔名為 12-01 題組遷移前的舊題號；模型已接入城市。交接內的執行時動態 TODO 未逐項核對 |
| [Q08-A 光と湯に変える塔（q10a）](q10a-solar-furnace.md) · [Q06-B 浮きの上の建物（q11b）](q11b-floating-civic.md) · [Q06-C 白い渦の発電所（q11c）](q11c-vortex-power-station.md) · [Q01 三站（q12）](q12-stations.md) | 模型交接（舊題號）；模型已接入城市，狀態行「未放置」為接入前的紀錄。放置及周邊見[歸檔的接入輪](archive/README.md#2026-12-09-歸檔時空跳躍-pivot-後整理)及 [surroundings-27](surroundings-27.md) |
| [Q11-C 人工龍捲風 R1](q11c-storm-vortex.md) | 舊版 Q06-C 候選，已由白渦發電所取代；是否歸檔待 rex 決定 |
| [Q02-A 水の棚田流動](q02a-water-threejs.md) | 條件式計劃，未開工 |
| [舊號 Q08-C 住宅塔](q08c-housing-tower.md) | 模型經 PR #11 合入 main，未放置，未採用於現行 Q09-C |
| [Fuji TV](fuji-civic-facade.md) · [直立環形巨構](ring-glb-pilot.md) · [階梯巨構立面](hull-facade.md) · [公共退台](hull-terraces.md) | 已入城市；展覽機目視驗收未記錄 |
| [空の環](hero-sky-ring.md) · [Sky Ring 近鏡](skyring-closeup-polish.md) · [Hero 霧光](hero-atmosphere.md) | 已入城市；整體目視驗收未記錄 |
| [道路盤點](road-audit.md) · [道路審查工具](road-audit-tools.md) · [道路修整](road-fix.md) · [街景填充](urban-fill.md) · [台場素材](odaiba-assets.md) | 待目視確認或採用決定 |
| [Chrome 截圖啟動](chrome-capture-startup.md) | 擷取遇到啟動問題時查閱 |

## 已退役（只作參考）

居民情景（葵、源、樹、詩乃、凪、湊）、每人一換的結果流程、13 秒結果時段、A／B 雙站及声の灯待機在時空跳躍不使用（rex 2026-12-04），相關交接已歸檔。展覽驗收以 [VALIDATION](../VALIDATION.md) 為準。
