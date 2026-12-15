# Fuji B3 R17 · 劇場、露台與候車人群

rex 視覺審查。接續 [R16](fuji-vertical-r16.md) 的 `e80f66dc`，開工時與 [PR #56](https://github.com/cc100053/city2127/pull/56) 分支一致，領先 main `7aa709e5` 十二個提交。只改 B，沿用展覽預設、鏡位、接駁和升降時間。

## 赤道劇場與左翼斜梯

左 R16，右 R17。上排中午，下排夜間。

- 劇場每段 18 席，四種入座安排逐排錯開，123 位觀眾之中有些微側身向同伴。四條放射通道留空。台上兩人訪談加入第三位來賓，沿用城市的輪流發言、視線和手勢。
- 左翼兩道斜梯分別有兩組和三組人停低傾談，站在休息平台近海一側。人物細小，放大 flights 較易分辨。

![劇場](../../artifacts/fuji-vertical/r17/house.jpg)
![左翼斜梯](../../artifacts/fuji-vertical/r17/flights.jpg)

## 咖啡座、工作與轉乘

左 R16，右 R17。第一組由上至下為露天咖啡座、咖啡吧、新聞製作室。六張桌加第三位客人。咖啡吧枱面降至 0.96 m，兩位客人移離窗框，店員站在咖啡機旁。新聞製作室加控制板和兩位討論中的同事。

![咖啡座與新聞製作室](../../artifacts/fuji-vertical/r17/work.jpg)

第二組為轉乘站、候機廳、左翼全貌。四個站各有兩位乘客坐在長凳、一位站在車道外等候。候機廳兩邊共八位乘客。乘客只在原位等候，沒有新增上落車動畫。

![轉乘及左翼](../../artifacts/fuji-vertical/r17/travel.jpg)

## 全貌及驗證

![全貌日夜](../../artifacts/fuji-vertical/r17/match.jpg)

- 獨立檢視器用 npm run dev 和 npm run capture，1280 × 720。從 `/fuji-r9.html?shape=B&view=house&hour=12&t=20&clean` 切換 view 至 flights、match、lounges、cafe、coffee、newsroom、interchange、departures。前三個日夜比較鏡位用 12 及 22 時。兩版共 24 張固定畫面，沒有頁面錯誤。
- B 主鏡銀球可見 1,986 / 2,477（80.2%）。扣除接駁乘客的建築合批維持 77 個網格，480,970 個三角面，增加 528 面。人物由共用實例系統另繪。未測展場幀率及實體 iPad。
- 原版、A、B 模型測試通過。檢查台上三人組、六張三人枱、斜梯五對人物的支撐、候機座位、四站長凳和車道距離。Cloud Chromium 略過預熱及重複繪製，通過載入失敗回退、穿窗、時間波和返回 2027。

## A-fast 日間回望

左 30.4 秒，右 30.9 秒。光球經過赤道，軌道由左下進入前景。這個距離只能看見人群分布，未見新增人物阻擋鏡頭。

![飛行回望](../../artifacts/fuji-vertical/r17/flight.jpg)

用 `/opening/?timejump&capture&fresh&mute&answers=Q01A,Q05B,Q07C,Q09A&fuji=vertical&nobuild&quality=low&hour=12`，載入城市前加 `fujiShape=B`。以 openingSeek 定位，在 800 × 450 繪製指定畫格。

## 下一輪 polish

建議 [R18](fuji-vertical-r14.md) 先做接駁到站燈效。R17 已有乘客候車，月台燈號仍然固定。用 interchange 比較列車進站、停靠和離站，再看 transit 和 match 夜景。待 rex 確認，未合併。
