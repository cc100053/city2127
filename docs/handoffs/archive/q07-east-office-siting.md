# Q07 — 東側辦公街區選址與接駁

- Owner: cc100053
- 狀態：R1 已驗收（owner 2026-12-02：「merge main, what's next」）
- 分支：`codex/q07-east-office-siting`
- 基準：`bc172cdff9adf9eda5f27d3923723ce2439a1ecc`
- 已驗證實作：`616fa2cfae1e9dd4ff9e3b04a2635ff7478e9a2f`。
- 審閱遠端：`origin/codex/q07-east-office-siting` @ `b4f0f50ef5c29d7139b64635a617abfcb0b9d9af`。

## 開始狀態

2026-12-01 由乾淨的 `codex/rotation-masterplan-siting` 開始，HEAD `43ae1709d303cef084f0b7912faba31847c5c416`。Fetch 成功，第一步分支與自身遠端、`main` 與 `origin/main` 都是 0／0。按已核實的 `origin/main` 開出 Q07 分支，第一步留在獨立審閱分支。[第一步交接](https://github.com/cc100053/city2127/blob/43ae1709d303cef084f0b7912faba31847c5c416/docs/handoffs/rotation-masterplan.md) · [選址總圖](https://github.com/cc100053/city2127/blob/43ae1709d303cef084f0b7912faba31847c5c416/artifacts/rotation-masterplan/stage-1-plan.jpg) · [灰模](https://github.com/cc100053/city2127/blob/43ae1709d303cef084f0b7912faba31847c5c416/artifacts/rotation-masterplan/stage-1-blockouts.jpg)

## R1 審閱範圍

| 項目 | 結果 |
| --- | --- |
| 位置 | 大道 ④ 東延段北側 (295, −109)，三款前向沿垂直大道的軸線朝東南。 |
| 足跡 | 前庭 62 × 55 m，跨核心細緻區的東界約 6 m。保留四個低花槽及內外兩組導光。就前庭與接駁的實際足跡調整兩區程序化樓塊、地面及種植的預留。 |
| 步道 | 6 m 闊，約 11.1 m 長，由 −0.18 m 坡至 +0.148 m（約 2.95%）。位於 (317.49, −77.63) 的中心線末段接 +0.14 m 的既有行人路，台面高差 8 mm。 |
| 舊址 | 住宅 U 舊址的兩段塔入口鋪面撤下；保留原陶板支路及並行步道接 Q05 公園西南側。 |
| 輪換 | 同一 `pod-tower` lotId，原三份 GLB 同一時間只顯示一款落定模型，前庭、坡道及導光由固定街道層繪製。縮放及動作資產沿用已接版本。 |
| 旅程、近鏡與字幕 | 投票光點、掃描環及燈籠隨地塊移至新址，三個結果鏡由行人路一側觀看。結果卡標題與浮標沿用訪客的選項原文，地點及換入效果指向東側辦公街區。 |

三份生產用 GLB 以原尺寸讀取全部有效網格頂點。下表寬度平行大道，深度向街，數字四捨五入到 0.01 m；頂高為放置後的場景 Y。所用既有資產列在[模型庫](../../../asset/models/LIBRARY.md)；場地採用 [street kit](../../../src/streetKit.ts) 現有坡面、鋪磚、花槽和導光。

| 選項 | 資產 | 在新址寬 × 深 | 頂高 | 模型入口 |
| --- | --- | --- | --- | --- |
| A | `q06a-tensegrity-floors-2127` | 33.60 × 52.32 m | 40.59 m | +X 升降機落客盤，離前庭面 5 mm。升降車仍在資產的靜態停靠層。 |
| B | `pod-frame-tower-2127` | 55.76 × 37.88 m | 35.36 m | −Z 一對門罩，原 GLB 地台前邊比前庭高 20 mm。 |
| C | `q06c-strata-tower-2127` | 50.00 × 37.00 m | 78.84 m | +Z 柱廊，保留原 GLB 兩級台階，第一級約 15 cm。頂高包括停靠中的吊運組件。 |

## 實際驗證

- 2026-12-01 至 02。Root `npm test`、`npm run build`、`git diff --check` 通過；另外單獨跑過字幕、輪換配置、地塊及投票旅程測試。Vite build 保留現有 chunk 大小提示。

- 以街道修復後的環境取樣。前庭每 2 m 探測的地形為 −0.35 m，樣本頂面均為地形。Yurikamome 導軌最近離中心約 134 m。區域飛行線近中心的採樣點為 167.75 m 高。Sky Ring 承腳由地面至 85 m 的中心線樣本，離地塊中心最少 171.51 m。新增回歸覆蓋近地和空中線路、巨構足跡及三款 GLB 門檻。
- Chrome（開發 Mac，DPR 1）：3200 × 1800 三款日／夜結果及前庭俯視／入口圖。三款日／夜各完成一次 C→A→B→C；每次落定只顯示所選模型，固定前庭全程可見。已重建[變化總覽](../../../artifacts/change-review/index.html#Q07)及六張 Q07 主圖。
- 真實暫存問卷（HTTP 提交、WebSocket 展示，1600 × 900，DPR 1）：B→C，3.5 秒卡面和浮標顯示同一份選項原文，10.5 秒顯示新址效果句。重載直接保留 C，Undo 回到 B，兩次都返回常態卡，固定前庭仍可見。以上 14 張 sidecar 均無頁面錯誤。首輪遠景飛入的浮標曾短暫出框；現用三個外圍鏡頭的提早瞄準和越頂弧線，另有 3.4 秒到落定的取樣回歸檢查。
- 開發 Mac 的有畫面 Chrome 主鏡，1920 × 1080、DPR 1。載入後最後四個 120-frame 讀數日景 60.0–60.4 FPS，夜景 60.0–60.7 FPS；本輪沒有舊址同機對照。展覽機及 iPad 待測。
- [日夜三款](../../../artifacts/q07-east-office/options.jpg) · [前庭及柱廊](../../../artifacts/q07-east-office/access.jpg) · [真實投票](../../../artifacts/q07-east-office/vote.jpg)。原始畫面及 JSON sidecar 存於 `~/city2127-evidence/q07-east-office/r1/`。

## 整合驗證

- Main 合併提交為 `f786e6a3c539c8541dcfcf2c5186fa7436849086`。
- 2026-12-02。以 `main` 上的 `7bb42ac34fb7b4296d89ed5b3e6330b98f2ff296` 合併，保留同期的居民模型更新。重新生成變化總覽，六張既有 Q07 審閱圖保留。
- 整合工作樹通過 root `npm test`、`npm run build` 和 `git diff --check`。重新以本地暫存問卷及 Chrome 1600 × 900 驗證 B→C。以城市顯示新一票為起點，3.5 秒畫面有選項原文及浮標，10.5 秒顯示效果句。重載顯示 C，Undo 返回 B，無頁面錯誤。證據見 `~/city2127-evidence/q07-east-office/integrated/real/`。

## 下一步

先做 Q01 Aqua City 對出既有碼頭的共用入口（`INTERCHANGE.shore`，−94、−243）。保留海濱步道的直行線，核對 A 空中落客、B 水面船泊位和 C 岸側下沉入口的接點，拍第一輪城市審閱圖。之後做 Q06-A 西南陸上避難所和 Q06-B 西岸浮動設施的分岸接駁，Q06-C 保留原來接岸線。Q07-A、C 的動態和 C 柱廊原生台階留作另行審閱。
