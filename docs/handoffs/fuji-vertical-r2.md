# Fuji TV 2127 · B3 R2 主塔與分翼頂

2026-12-14 · [PR #43](https://github.com/cc100053/city2127/pull/43) · 建模與探針 `eb6c8f59`。從 main `88da065c` 及未合併的 [R1 #42](https://github.com/cc100053/city2127/pull/42) `96a50c4a` 延續，包含 [計劃 #39](https://github.com/cc100053/city2127/pull/39)。DEV 灰模，未改展覽預設、2027、Giant Ring 或鏡頭。等 rex 審閱，未開始 R3。

![R2 灰模](../../artifacts/fuji-vertical/r2/study.jpg)

[00 目標](../../artifacts/fuji-vertical/targets/00-B3-master.jpg) · [R1 同角度](../../artifacts/fuji-vertical/r1/study.jpg) · [正面](../../artifacts/fuji-vertical/r2/front.jpg) · [背面](../../artifacts/fuji-vertical/r2/rear.jpg) · [西面](../../artifacts/fuji-vertical/r2/side.jpg) · [俯視](../../artifacts/fuji-vertical/r2/plan.jpg) · [近似主鏡角度的正交圖](../../artifacts/fuji-vertical/r2/hero.jpg)

## 結構和輪廓

[Three.js 生成器](../../src/fujiVertical.ts) 延用 R1 世界米制、材質和合批。這組塔架按 Fuji 球心、22F 窗及的士航線定形，只用於此地標。塔心 X 為 67.95、−40.05，沿 Z 分別落在 66、91。八條外柱由地台接到翼頂。前後共 20 組弧形分叉托住兩邊各五層圓角平台，另有直播棚、會場和頂層的斜托。地台往後加深 10 m 承接西塔後柱。所有部件仍在 civic 地界內。

左右各一片三層收尖頂翼，最高點為 206.15、196.15 m。兩邊各五道腹肋，向內收攏到翼尖。翼尖在 X 方向更接近，但沿 Z 錯開，從海灣斜望會看到更大的天空缺口。右窗外框沿 Z 後移 16 m，48 × 20 m 的玻璃包著原有偏心淨口。西窗外平台初稿曾碰到舊路線人物，已把外緣收回 12.5 m 並縮短斜托。

![球頂及翼底](../../artifacts/fuji-vertical/r2/crown.jpg)

## 同鏡比較

| 指標 | R1 | R2 |
| --- | ---: | ---: |
| 主鏡可見的球體投影 | 1,571 / 2,477（63.4%） | 2,009 / 2,477（81.1%） |
| 兩片頂翼水平投影間距，1920 × 1080 | 1.2 px | 63.4 px |
| 球殼至周圍灰模保守淨距 | 3.34 m | 4.15 m |
| 空中的士轉向包絡外餘量 | 1.64 m | 2.82 m |
| 模型合批 mesh / 三角面 | 6 / 48,098 | 6 / 155,330 |

[幾何測試](../../tests/fujiVertical.test.ts) 對兩版套用同一 heroSettledCamera，在球心投影附近每兩像素取一條射線。只統計射中理想球體且前方無其他 Fuji 部件的樣本，未計全城其他物件。翼口量度用左右翼頂所有頂點的投影邊界。另從主鏡往球軸 Y 178、185、192、199、206 m 發射射線，全部穿過空隙。球頂泊位沿用原城市物件。

支承測試取構件端部頂點和邊中點，對實際承接面上下發射射線，確認柱腳與頂端有接觸。雙臂另驗兩接觸點相隔逾 13 m。這是模型接合檢查，沒有計算工程承載力。共用窗錨、站台、人物、光球及 40 秒的士進出均沿用 R1 測試。A-fast 進場和飛出眼點離實體最少 6.85、8.00 m，人物中心 4.52 m，光球扣半徑 7.29 m。舊路線人物中心最少 2.69 m。

## 重播

執行 `npm run dev`。分支上的 [fuji-r2.html](https://github.com/cc100053/city2127/blob/45b656128dc65931929f1a849ea6db339f88f8dd/fuji-r2.html) 提供七個視角，可用 `/fuji-r2.html?view=crown&clean` 查看翼底。舊檢視器保存在 [R1](fuji-vertical-r1.md) 的 commit。

- 城市用 `/?fuji=vertical&hour=12&reviewTime=20&quality=low`，夜間改為 22。移除 fuji 參數回到舊版。
- 開場用 `/opening/?screen&timejump&fuji=vertical`。獨立穿窗用 `/opening/?arrival&fuji=vertical`。
- [原 ridePose 4.85 秒定鏡](../../artifacts/fuji-vertical/r2/legacy.jpg) 與展覽 A-fast 的時鐘不同。抽幀用 `npm run clip -- fuji-r2/flight --range=21.9,30.4 --fps=2 --size=800x450 '--query=fuji=vertical&quality=low&nobuild'`。22.4 秒出窗，30.4 秒看回銀球。沿用 R1 的 Linux Chromium 轉接，略過預熱及重複繪製，按時鐘取畫面。

![飛出至回望](../../artifacts/fuji-vertical/r2/flight-sheet.jpg)

[日景同框](../../artifacts/fuji-vertical/r2/final.jpg) · [夜景同框](../../artifacts/fuji-vertical/r2/final22.jpg) · [R1 日景](../../artifacts/fuji-vertical/r1/final.jpg)

以 `npm run capture -- --size=960x540 --settle=1 --hide-ui` 擷取，Linux Cloud 4 vCPU、Chromium 156 SwiftShader、DPR 1。日景 1,551 次繪製、6,798,376 面，夜景 1,552 次、6,798,377 面。相對 R1 城市多 105,012 面，繪製次數相同。沿用 R1 短取樣，開始繪製前日夜各等約 21.83、24.48 秒。首六個幀間隔含編譯，兩者皆約 0.1 FPS，當時同機在跑其他測試，只作軟件渲染記錄。沒有新增 GLB 或測展覽機。

## 留待審閱

日景實拍在球頂泊位上方見天空，右窗和平台仍遮住部分球緣。回望時上方空中環會投影到翼間，光球會掠過銀球。西窗從正面仍只見短邊。與 00 相比，翼頂外緣較平，立面尚為量體。球殼、窗內劇場、夜燈、花園和管道車站未做細部。保留 75.6 m 球徑和球頂泊位，等 rex 審閱後再決定 R3。
