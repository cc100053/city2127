# CITY2127｜秋葉原 LED 採購清單

**[互動 3D 接線教學](CITY2127_LED_WIRING.html)**：下載後雙擊，用 Chrome 或 Edge 開啟，不用連網。共 24 步，由認識零件到貼上背板，適合完全沒有經驗的人。內容在 [led-guide](led-guide/net.js) 修改，再執行 `node docs/led-guide/build.mjs` 重新打包；打包前會自動核對接線。

**[五頁 A4 接線手冊（PDF）](CITY2127_LED_WIRING.pdf)** · [列印用 HTML 原稿](CITY2127_LED_WIRING_PRINT.html)（用瀏覽器橫向打印，並開啟背景圖形）。

落單前先睇第 4 頁逐件核對。第 1–3 頁有雙端供電圖、9 個 DIANN 線夾逐孔接法同 SN74HCT245N 腳位，第 5 頁有試機記錄。GPIO16 只係例子，先查實際 ESP32 板號。

**2026-12-31 燈帶已到貨。** 箭嘴由 A 端（DIN）指向 B 端。A 端三腳插係插孔款：綠＝訊號、紅＝+5V、黑＝GND。兩端都有散開嘅紅黑電源線，雙端供電接法不變。B 端只接紅黑電源線，唔接訊號。

**未經通電驗收。** 先確認單口 5V 供電宣告、浪湧、轉插載流及保險絲保護配合。兩端正極經燈帶相通，拔一片保險絲仍可能帶電。改線前拔走兩路 USB，量度確認已無電壓。

2026-12-30（日本時間）核對。**Amazon ¥3,590 ＋ 門市 ¥1,080 ＝ ¥4,670**。建議多買兩片後備保險絲，合計 **¥4,750**，餘 ¥250。按購物車普通免運及門市沿用網上標價計，未計交通費、工具或額外耗材。未落單、未留貨。

## 2027 年 1 月 5 日或 6 日行程

建議 11:00 起行，三間都在東京都千代田区外神田同一街段。[從 JR 秋葉原駅電気街口步行，依次經三間舖](https://www.google.com/maps/dir/?api=1&origin=秋葉原駅電気街口&waypoints=秋月電子通商秋葉原店%7C千石電商秋葉原本店&destination=東京都千代田区外神田1-8-7神林ビル&travelmode=walking)。以下為通常營業時間。出發前睇各店公告，尤其先問第 3 站有冇齊三款貨。網店有貨唔保證門市有貨。

### 1 · [秋月電子通商 秋葉原店](https://akizukidenshi.com/catalog/pages/akiba.aspx)　¥120

[東京都千代田区外神田1-8-3 野水ビル 1F](https://www.google.com/maps/search/?api=1&query=秋月電子通商秋葉原店) · 11:00–18:00 · [年初公告](https://akizukidenshi.com/catalog/pages/news.aspx)

- [ ] **10番 C段**　[108424 ルビコン WXA 電解コンデンサー 1000μF 10V](https://akizukidenshi.com/catalog/g/g108424/) ×1粒　¥20（查價時店內70粒）
- [ ] **35番 2段目**　[104064 積層セラミックコンデンサー 0.1μF 50V X7R 2.54mm](https://akizukidenshi.com/catalog/g/g104064/) ×1包10粒　¥100（店內102包）

### 2 · [千石電商 秋葉原本店](https://www.sengoku.co.jp/shop_01.html)　¥360

[東京都千代田区外神田1-8-6](https://www.google.com/maps/search/?api=1&query=千石電商秋葉原本店) · 11:00–19:00 · 03-3253-4411。兩款都列秋葉原為庫存據點，未公布件數。

- [ ] **B1F**　[Texas Instruments SN74HCT245N（DIP-20）](https://www.sengoku.co.jp/mod/sgk_cart/detail.php?code=EEHD-5EXH) ×1粒　¥210。認清 **HCT**。
- [ ] **2F**　[カモン 5525-5521 DC 異径変換アダプタ](https://www.sengoku.co.jp/mod/sgk_cart/detail.php?code=EEHD-5CMK) ×1個　¥150。**內徑 2.5mm メス → 2.1mm オス**，外徑同為 5.5mm，方向唔好買反。

### 3 · [akibaLED ピカリ館](https://www.akiba-led.jp/page/3)　¥600（連後備 ¥680）

[東京都千代田区外神田1-8-7 神林ビル103](https://www.google.com/maps/search/?api=1&query=akibaLEDピカリ館) · 10:30–19:00 · 03-6206-8555。[年末年始公告](https://www.akiba-led.jp/) 列 12/29–1/4 休假。以下散裝網店有貨，門市未確認。

- [ ] [6266 プッシュ式DCジャックコネクター](https://www.akiba-led.jp/product/1060) ×1個　¥250。5.5×2.1mm，中心正，連續 3–4A。
- [ ] [6442 平型ヒューズホルダー 防滴キャップ付き](https://www.akiba-led.jp/product/1553) ×2個　¥135 × 2 ＝ ¥270。連 AWG14 線。
- [ ] [6151 PEC BFAT 平型ヒューズ 2A 灰色](https://www.akiba-led.jp/product/1557) ×2片　¥40 × 2 ＝ ¥80。選 **平型・バラ販売**，避開ミニ平型、低背、玻璃管。
- [ ] 可選同款 2A 多買2片後備（共4片），加 ¥80。毋須買秋月 JL801 座或千石 3662 管狀保險絲。

### 順路補買｜價錢及存貨未查，未計入上面合計

- [ ] **3-pin JST-SM 帶線插頭，公針款** ×1條。用嚟對插燈帶 A 端嘅插孔款三腳插，只用對住綠線嗰條。已有配對線就唔使買。試燈可暫用麵包板公頭跳線插綠線嗰格。
- [ ] 可選 **10kΩ 電阻** ×1粒。由 SN74HCT245N 2 腳拉到 GND，減少開機亂閃。

**畀店員睇（已包兩片後備）**

> 商品番号6266を1個、6442を2個、6151の平型ヒューズ（2A）をバラで4個、秋葉原の店頭で購入したいのですが、在庫はありますか？

## Amazon 日本購物車｜四款各一份

截圖顯示含稅 ¥3,590，各項可選 2027/1/1 免費配送，以結帳畫面為準。¥5,000 進度條係 dポイント 活動，唔使為免運湊單。

| 商品直連 | 核對款式 | 金額 |
| --- | --- | ---: |
| [JSER USB-C 電源線](https://www.amazon.co.jp/dp/B0H714ML3T) | 1m、內置 5.1kΩ、固定 5V、最大 3A、DC 5.5×2.5mm 公頭 | ¥1,257 |
| [DIANN Lever Wire Connectors](https://www.amazon.co.jp/dp/B0FRF2SFLR) | 一入二出，28–12 AWG，10個裝 | ¥599 |
| [エーモン 3464 配線コード](https://www.amazon.co.jp/dp/B09FL71KF3) | AVS 0.75sq，黑色單芯共 6m，正極兩頭都要標紅 | ¥455 |
| [ALITOVE WS2812B](https://www.amazon.co.jp/dp/B01MZYZF6Q) | DC 5V、黑 PCB、非防水、5m 150粒，兩端有電源及地線，3-pin JST-SM | ¥1,279 |

## 出發前點算及試燈

- 預算假設已有 ESP32、USB 數據線、麵包板、跳線、330–470Ω 電阻、紅色標記、剝線工具及萬用錶。JST-SM 配對線見上面「順路補買」。
- 65 吋背板倒 U 形約 4.38m，保留完整 5m。兩角鬆彎，唔硬摺。WLED 設 150 粒，按位置關掉多餘燈珠。Mac mini 控制 ESP32，ESP32 獨立 USB 供電，與燈帶共地，兩路 5V 唔互接。SN74HCT245N 用燈帶側 5V，0.1μF 近 IC，訊號經電阻入 DIN。
- MOMAX UM23 單獨用 C1 或 C2 → JSER → 5525-5521 → 6266。未接燈先量 5V 及中心正極。確認供電端電流宣告及 1000μF 上電浪湧兼容性，5.1kΩ 本身唔保證 3A。正負各用獨立端子，同一電源分兩路到燈帶兩端，各正極近分線處各一個保險絲座。主電流唔經麵包板或 ESP32。
- **採購定案，供電仍待實測。** 2A 保險絲要按支路電流、線材、接頭及電源保護特性驗證。先低亮度試，確認供電後 WLED 初試估算限流 2,000mA、亮度最高 60/255。軟件限流不能代替硬件保護。檢查冷啟動、最亮場景、壓降、接頭溫度，再做全時段測試。[WLED 配線指引](https://kno.wled.ge/advanced/wiring/)
