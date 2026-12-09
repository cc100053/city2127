# Q04 西岸住宅前庭外圍 R1

- Owner：cc100053
- 狀態：2026-12-02 屋主同意整合 R1
- 審閱分支：[`codex/q04-west-homes-forecourt`](https://github.com/cc100053/city2127/tree/codex/q04-west-homes-forecourt)
- 基準：`ea0b5f4272afb3ea984f70d4b523722cec0ef879`，[main CI 通過](https://github.com/cc100053/city2127/actions/runs/46758253552)
- 實作及回歸提交：`d1fd233e536be360e2634da000889a04a3a6d9b8`

## 起點

2026-12-02 fetch 成功。主工作樹在 Q01 審閱分支 `25501638e9ed39b00cd37a178d56bf6143b8a17a`，乾淨，與遠端相差 0／0。本機 `main` 較 `origin/main` 落後 6 個提交。Q04 由已驗證的 `origin/main` 在獨立工作樹開始，上輪 Q04 接駁提交 `e3a48fee` 已包含於基準。Q06 R2 審閱分支在 `133fbe1e`，獨立於 main。它的白天走線圖與屋主提供的構圖相同，本輪按圖左住宅的周邊著手。[Q04 固定接駁交接](rotation-new-lots.md#q04-固定接駁候選2026-12-01) · [Q06 R2 交接](https://github.com/cc100053/city2127/blob/133fbe1e/docs/handoffs/q06-shore-access.md#r2-現有模型接入輪換)

## 首輪場景

- 由西岸海濱經北側 6.2 m 支路到東平台。支路朝開放地的一側有三段淺色鋪面、圓端矮植床和街樹，植床之間留出草地開口。
- 9.2 m 闊共用東平台外側加一段 27 m 長、8.6 m 闊的鋪面，用矮植床過渡到鄰近庭院的開放地。住宅朝海的草地外緣有兩段較短的植床，與原有樹叢留出空地。
- 新景觀放在 [streetKit](../../../src/streetKit.ts) 的固定街道層，沿用現有石面、植床、灌木與街樹。A 吊艙塔、B 空中聚落、C 集會住宅的模型和前場接駁沿用原位。Q06-A 從平台南端離開，既有庭院保留。Q01 等模型就緒再處理。

## 桌面同鏡

日景在 12:00，場景時間鎖定 20 秒。每張原圖均為 1600 × 900、DPR 1，保留城市 HUD。對照圖左為原況，右為 R1。

- [海濱到東平台俯視](../../../artifacts/q04-west-homes-forecourt/overview.jpg) · [Q04-A 入口近鏡](../../../artifacts/q04-west-homes-forecourt/entrance.jpg)
- [Q04-A 與 Q06-A 原參考鏡位](../../../artifacts/q04-west-homes-forecourt/q06-interface.jpg)
- [B／C 入口](../../../artifacts/q04-west-homes-forecourt/variants.jpg) · [夜景俯視 21:00](../../../artifacts/q04-west-homes-forecourt/night.jpg)

## 實際驗證

- [實際地形回歸](../../../tests/odaiba.test.ts)用射線檢查新鋪面及植床與地形、固定設施、住宅包絡的關係，並核對原有海濱接駁、共用平台及三款模型的入口。新鋪面接支路與平台的測點高差均小於 2 cm。
- 暫存工作樹把 Q04 實作疊到 Q06 R2，驗證提交 `d06a2f2f391a80552bfb3c05865d53b219f190d2`。五條橫向取樣線由東平台鋪面一直測到避難所前場，平台與步道接縫小於 2 cm。新增淺色鋪面離 Q06-A 的 6 m 步道最近 4.76 m（以約每米的中心線樣點扣除 3 m 半寬估算）。聯合場景用於驗證，Q04 和 Q06 各有獨立審閱分支。
- 城市套件 `npm test`、`npm run build`、`git diff --check` 通過。Headless Chrome 三組同鏡前後照、B／C 日間近鏡及夜景共九張，已核對鏡位、選項、場景時鐘，頁面錯誤 0。
- Chrome 的 DEV 輪換逐格驗證 A→B、B→C、C→A。換場中兩款前場隨模型一起淡變，共用支路、東平台與景觀持續可見，材質透明度維持。三段的結果卡及浮標顯示現行選項字句。
- 原始影像、相同網址的 JSON、Chrome 輪換紀錄與聯合幾何輸出存於 `~/city2127-evidence/q04-west-homes-forecourt/`。展覽機、iPad 和場地網絡待實測。

## 整合（2026-12-02）

Fetch 後 `origin/main` 仍為 `ea0b5f42`，Q04 審閱端 `80d46815` 與遠端相差 0／0。[審閱分支 CI 通過](https://github.com/cc100053/city2127/actions/runs/46818258932)。由獨立工作樹以 `--no-ff` 合併至 `c915d8d1e94b7ced224a1ce5d6784837433633fc`，合併結果的場景、資產與測試檔對比審閱版本一致。

合併結果的城市 `npm test`、`npm run build` 及 `git diff --check` 皆通過。

同日用 Headless Chrome 1600 × 900、DPR 1 重跑 A→B→C→A，三段換場維持共用景觀可見，結果卡和浮標字句正確，頁面錯誤 0。變化總覽重用審閱版的 A／B／C 日景和日夜俯視，並由合併提交補拍 A／B／C 21:00 夜景。八格的選項、時間及檔案連結均已核對，擷取頁面錯誤 0。原圖、sidecar 同整合日誌見 `~/city2127-evidence/q04-west-homes-forecourt/main-sheet/`。[Q04 變化總覽](../../../artifacts/change-review/index.html#Q04)

## 下一步

在展覽機及實機 iPad 核對展演流程。
