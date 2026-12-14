# Fuji TV 2127 · B3 R8 全棟動態

接續未合併的 [R7 #51](https://github.com/cc100053/city2127/pull/51) `9749453e`，實作 `d6199d9c`。只在 DEV 的 `?fuji=vertical` 啟用，展覽預設和 2027 維持原樣。待 rex 審閱。

![銀球開艙](../../artifacts/fuji-vertical/r8/dock-10.5.jpg)

## 重播與定格

執行 `npm run dev`，開 [R8 檢視器](../../fuji-r8.html)。用 `/fuji-r8.html?view=transit&t=0&play` 從頭看，按「重播」回到起點。滑桿可以倒帶，換鏡保留秒數，`&clean` 隱藏介面。R4 至 R7 連結沿用。系統要求減少動態時，檢視器停在起點或指定的 `t`，只接受手動播放。城市內的 B3 機械和人物路徑停在起點，其他城市活動沿用原有設定。

| 秒 | 畫面 | 觀察重點 |
| --- | --- | --- |
| 0、10 | [雙管起點](../../artifacts/fuji-vertical/r8/transit-0.jpg) · [交會](../../artifacts/fuji-vertical/r8/transit-10.jpg) | 前管、後管、東升降機、西升降機依次停靠。各行駛 15 秒、停站 5 秒。 |
| 2 | [圓站登乘](../../artifacts/fuji-vertical/r8/board-2.jpg) | 六人由西面進艙。銀球浮幅上下各 18 cm，劇場、月台和觀眾一同升降。 |
| 9 | [直播棚](../../artifacts/fuji-vertical/r8/studio-9.jpg) | 波形牆分三組循序發光，兩台攝影機的指示燈交替變亮。磁環另有獨立光週期。 |
| 10.5 | [球底](../../artifacts/fuji-vertical/r8/dock-10.5.jpg) | 銀球在第 6 至 34 秒鎖定，涵蓋接駁艙升降和球頂航班停靠。 |
| 15 | [泊位](../../artifacts/fuji-vertical/r8/apron-15.jpg) | 側翼飛行器垂直升高 3.2 m，向海移出 19 m，懸停後循原路退回。 |
| 18 | [球內月台](../../artifacts/fuji-vertical/r8/landing-18.jpg) | 東閘開啟，六人步出。20 秒後轉身回程，40 秒回到圓站。 |

## 驗證

[模型測試](../../tests/fujiVertical.test.ts) 每 0.1 秒檢查一輪停靠及球體位移，另驗合批後正反向跳時、重播、減少動態和飛行器升空及平移包絡。沿用 R7 車身掃掠，銀球淨空保守下限 3.06 m。飛行器只驗 Fuji 周邊固定結構，未模擬全城航班調度。

主鏡銀球可見樣本 2,012 / 2,477（81.2%）。合批後不含人物由 57 增至 68 個 mesh，維持 430,296 個三角面。沿用原有資產。居民沿城市時間連續行走，機械每 40 秒循環。

獨立鏡位用 `npm run capture`，1440 × 810、DPR 1、`--settle=0.4`，檔名對應 `view` 和 `t`。短片用獨立檢視器逐幀擷取，800 × 450、10 fps、關閉陰影、無聲。鏡位依次為 board、transit、dock、apron、landing、studio、ride、transit、board，切點為 5、9、12、16、23、26、31、36 秒。專案的 `npm run clip` 綁定展覽旅程，這次以臨時 Playwright 腳本控制模型時間，影片留在 Git 外。

[正午全景](../../artifacts/fuji-vertical/r8/day.jpg) · [晚上十時全景](../../artifacts/fuji-vertical/r8/night.jpg)

城市用 `/?fuji=vertical&hour=12&reviewTime=20&quality=low`，夜景改為 `hour=22`。Linux Chromium、SwiftShader、960 × 540、DPR 1。臨時設定在台場載入完成後擷取一幀，略過 120 幀等待。兩次接駁艙地板均在 112 m。整城首幀日夜分別為 1,609 和 1,610 次繪製呼叫。九張截圖均無頁面錯誤。未測展場幀率。
