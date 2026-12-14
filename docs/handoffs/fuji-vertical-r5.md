# Fuji TV 2127 · B3 R5 演播棚、雙膠囊及 HAL223 外窗

2026-12-14 · 延續 [R4 #48](https://github.com/cc100053/city2127/pull/48) 的 `dd70c177`。建模 `88be361a`，主播台及攝影機近鏡 `2487a840`。只在 DEV 的 `?fuji=vertical` 啟用，展覽預設及 2027 維持原版。待 rex 審閱。

![右翼的兩間剪接室和雙層外窗](../../artifacts/fuji-vertical/r5/suites.jpg)

[02 參考](../../artifacts/fuji-vertical/targets/02-garden.jpg) · [03 參考](../../artifacts/fuji-vertical/targets/03-window.jpg) · [R4 全貌](../../artifacts/fuji-vertical/r4/study.jpg) · [R5 全貌](../../artifacts/fuji-vertical/r5/study.jpg)

## 兩翼近鏡

啟動 `npm run dev`，開 [fuji-r5.html](../../fuji-r5.html) 揀鏡位，或用 `?view=forum&clean`。舊 R4 網址保留鏡位及時間參數，轉到同一檢視器。獨立檢視器只顯示建築，正式會場由 opening 載入。

- [forum](../../artifacts/fuji-vertical/r5/forum.jpg) 和 [suites](../../artifacts/fuji-vertical/r5/suites.jpg) 面向西翼。兩間剪接室並排在 56 m 闊的陶瓷窗套上方。借用模型庫 egg_pod 的凹窗、包邊及內襯做法，改為兩層深色內框與低反射玻璃。左右夾層沿窗長度分別為 5 m 和 15 m，讓出偏心的斜向進場路線。靠近銀球一側的背牆遮住磁環背面，窗套止於背牆。
- [studio](../../artifacts/fuji-vertical/r5/studio.jpg) 和 [set](../../artifacts/fuji-vertical/r5/set.jpg) 看左翼懸挑演播棚。透明幕牆後兩側各有兩層控制台，中間挑空，吊燈下方是波形牆、雙人主播台及兩部攝影機。場景用 E1，讓觀眾從樓外看到節目製作。人物沿用 [pedestrians](../../asset/models/LIBRARY.md)，人數隨時段變化。螢幕波形及攝影機暫時固定。

![左翼演播棚](../../artifacts/fuji-vertical/r5/studio.jpg)

## 穿窗與實際會場

在 `/opening/?arrival&solid&capture&fresh&mute&fuji=vertical&quality=low&nobuild` 用 `openingSeek(t)`。檢查 [2.25 秒](../../artifacts/fuji-vertical/r5/approach.jpg)、[2.75 秒](../../artifacts/fuji-vertical/r5/through.jpg)、[3.2 秒](../../artifacts/fuji-vertical/r5/inside.jpg) 及 [4 秒](../../artifacts/fuji-vertical/r5/land.jpg)。子頁載入 vertical，第一個命中面為透明玻璃，X −50.99900055、法線朝西。原來的 22F Forum GLB 及螢幕素材載入成功。會場投影仍只佔 5.62 × 8.23 m 淨口，沿玻璃印上分格線，接近時仍可看見長方形邊界。

大屏用 `/opening/?screen&timejump&capture&fresh&mute&fuji=vertical&quality=low&nobuild`。先 `await openingLiveAt(0)`，再 `openingLiveStage('fly-in')`。用 `openingLiveAt(ms)` 看 [4,600 ms 的 2027 外牆](../../artifacts/fuji-vertical/r5/before.jpg)、[5,200 ms 穿窗](../../artifacts/fuji-vertical/r5/entry.jpg) 及 [8,000 ms 落位](../../artifacts/fuji-vertical/r5/venue.jpg)。將時鐘設為 14,000 ms，切到 `openingLiveStage('journey')`，看 [20,400 ms 投票光球飛出](../../artifacts/fuji-vertical/r5/exit.jpg) 及 [28,400 ms 回望](../../artifacts/fuji-vertical/r5/return.jpg)。較樣本時間軸少了最初兩秒待機。單用 openingSeek 會保留待機偏移，這組圖使用大屏階段控制。雲端預熱超過 240 秒，擷取時跳過 warmJourney。沒有更改正式預熱及時序，未連接實體投票站。

![飛出八秒後回望兩翼](../../artifacts/fuji-vertical/r5/return.jpg)

## 幾何、成本及限制

- [幾何回歸](../../tests/fujiVertical.test.ts) 從窗外射線確認兩間膠囊的螢幕、兩側夾層和棚內波形牆，另查 14 個工作位及兩位主播的落腳面和 1.95 m 頭部淨空。保留 R4 的 401 次乘艙取樣及雙磁環測試。
- 兩條路線各 1,201 個時間點。A-fast 飛出／進場眼點距實體最少 7.69／6.23 m，原路線 7.18／6.23 m。沒有移動鏡頭或窗錨。球殼保守餘量 4.78 m，球頂的士 2.82 m。
- 主鏡理想銀球投影可見樣本由 2,085 降至 2,055 / 2,477（84.2% → 83.0%），只計 Fuji 本體。翼口維持 63.4 px（1920 × 1080）。合批後模型不含人物由 32 增至 34 個 mesh，239,826 → 242,414 面。沒有新增 GLB。
- Linux Cloud，Chromium 156、Three.js r180、SwiftShader、DPR 1。獨立鏡位用 `npm run capture -- --size=1440x810 --settle=1`，臨時啟動器使用系統 Chromium，等畫布就緒。會場以 960 × 540 逐點取樣，擷取時把城市的 120 幀等候改為載入後一幀，每次 seek 讓城市再繪一次。只驗構圖和定點接合，未量連續播放效能，未測展覽機。
- [日景](../../artifacts/fuji-vertical/r5/day.jpg) · [夜景](../../artifacts/fuji-vertical/r5/night.jpg)。用 `npm run capture -- --size=960x540 --settle=1 --hide-ui`，網址 `/?fuji=vertical&hour=12&reviewTime=20&quality=low`，夜景改 22。城市載入後首幀分別 1,573／1,574 次繪製、6,760,704／6,760,705 面。後續串流資產可能改變數字，不能跟 R4 的 Mac 120 幀樣本直接比較。主鏡下工作台很小，近看請用獨立檢視器。
