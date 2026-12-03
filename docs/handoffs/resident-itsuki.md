# resident-itsuki — Q05-B 呼吸巨葉的住民「樹」

- Owner：cc100053（rex）；2026-11-29 起 rex 授權協調 session 代為批准，最終成果及審閱影片由 rex 驗收。
- 狀態：2026-12-03 按 rex 新故事重做，待 rex 審閱（分支 `claude/project-thread-bw9a28`）；舊版（主治醫、摺凳、軟刷、鹽殼、沖洗柱、溫度計）已移除。下文「2026-12-03 重做」為現行版本，其後各節為舊版記錄。
- 2026-12-03 更新：人物改用 Polyfork（[resident-polyfork-cast](resident-polyfork-cast.md)）；因「居民不擔任修理者」規則，K3 由站凳掃鹽殼改為按步道旁沖洗柱的面板、水沖走鹽殼（coordinator 代 rex 要求，待 rex 確認，見[規則檢查](../RESIDENT_SCENE_PLAN.md#fixer-rule)）。下文的軟刷動作為改動前版本。
- 分支：`feat/resident-itsuki`（worktree `.claude/worktrees/resident-itsuki`），基準 `f4dbf525`。
- 平行工作：Q05-A 住民「源」在 `feat/resident-gen`（另一 worktree），本分支只新增 `devItsuki.ts`／`itsukiTimeline.ts`，`main.ts` 的改動是加法（`?itsuki` 參數、一行取消、一行開始），不觸及 `devResidentDemo.ts`。

## 2026-12-03 重做

- **故事**：樹是巨葉下的常客，不修理、不售賣。她把一樽飲品放進網袋，掛在最低那片葉霧簾下的掛繩環上，像把西瓜浸在河裡冰凍；坐在長椅牆上等候，抬頭看葉脈；取回時樽身凝滿水珠，貼一貼臉，喝一口。
- **分鏡**（`src/itsukiTimeline.ts`，19 s，五個鏡頭）：葉尖 0–4 s（舊勘景 s8 廣角，她走進葉影）→ 掛袋 4–9 s（四分三正面中景，鏡位 (−235.6, 1.15, −126.9)，看到她伸手掛袋、霧沿樽身流下）→ 等候 9–13 s（長椅牆內側、她右前方低機位仰拍）→ 插入 13–15 s（長焦 fov 9 拍凝滿水珠的樽）→ 取回 15–19 s（取袋、貼臉、喝一口，鏡頭仰向葉片；字幕由 15 s 起）。
- **人物**：Polyfork Barista（女性，比例 0.95），以 `src/clipResident.ts` 的片段驅動；GLB 內的腰帶及工具袋（`gear_belt*`）於載入時隱藏，避免工人形象（GLB 未重建）。
- **夜間**：借用城市時鐘至黃昏 17.4 時，段落結束後 1.5 s 內還原。
- **審閱**：`?rotation&jump=Q05%3AB&itsuki`，DEV `cityItsukiSeek(t, night)` 固定某秒，`&itsukiFree` 自由鏡頭；reel：`&itsukiReel`（`&itsukiNight` 黃昏）。測試：`tests/itsukiTimeline.test.ts`。
- **未完成／較弱**：等候鏡頭頭上主要是樹冠，葉脈的明暗不明顯；插入鏡頭的水珠細小，背景較雜；取回後仰鏡收在過曝的霧簾。

### 第二輪（2026-12-03，coordinator 依 rex 的 Q05 指揮規則要求）

- **葉脈**：葉脈（`q05b_vein`）只畫在葉的上表面，由葉下仰望只見平整的深綠底面，加亮亦看不見；而 reel 固定城市時鐘（`reviewTime`），葉片本身的呼吸亦停住。等候鏡頭因此在 10.8 s（她已抬頭）切至葉片上方外側的鏡位（`ITSUKI_CAMERAS.veins`，(−233, 9, −136)，fov 50），葉脈亮度改以場景時間驅動（`itsukiVeinGlow`：平時沿用葉片呼吸，切鏡期間完整亮起再退一次，峰值約為設定值 4 倍），場景結束後交還葉片。此為視線上的取巧：她望向的是葉的底面。另一方案是在場景期間令葉底透出葉脈光，但會改變已驗收葉片的外觀，留待 rex 決定。
- **水珠**：插入鏡頭改由葉尖外側稍低處以長焦拍攝，背景全為葉片深綠底面；水珠 80 粒、半徑 6 mm、略呈長形，以雜湊分佈（舊版以黃金角排列，連成螺旋）。
- **收尾仰鏡**：由低處仰望，凡高於葉尖即正對明亮的霧簾，與曝光無關。仰鏡改為停在她頭上的葉尖及掛繩（目標高 2.0 m，fov +7），霧簾只佔畫面右上角。
- **貼臉接喝**：貼臉的放手時段改為與喝一口重疊（17.6–17.95 s），舊版在 17.5 s 手會先垂下再舉起。
- **方塊路人**：與源相同，場景期間隱藏（`bakedFigures`）。

## 故事

巨葉結合熱帶巨葉、白色根環的海水淡化膜，以及放大的葉緣排水孔（吐水作用），把吸入的水化成葉緣的霧；莖內的藍水就是它喝的水；長成要十二年；夜間氣孔關閉，不出霧。字幕：「葉が汗をかくから涼しい。育つのに、十二年かかった。」

樹（イツキ），29 歲，巨葉的主治醫：淡鼠尾草綠工作外套、捲袖、卡其褲、綁低馬尾、無帽；腰帶掛軟刷、溫度計、捲尺。

## 決定（2026-11-29）

| 項目 | 決定 | 來源 |
| --- | --- | --- |
| 視線 | 移除樹林外圈 (0,14)、(0,15) 兩棵樹（`555d09ae`），亂數序列不變 | rex |
| 葉尖鏡位 | 勘景 s8 (-239.5, 2.1, -133) → (-230, 2.0, -127.5)，fov 50 | rex |
| K1 | 手掌貼在真的莖上（K1b），另開根環鏡位；K1a（葉脈）否決 | rex |
| 目標圖 | `artifacts/resident-itsuki/target/`（K1 第二次生成，其餘第一次） | 代批准 |
| 腳凳 | 葉尖下的步道比葉緣低 2.9 m，人手搆不到：加摺凳，K3 及夜間站上去（R2 改為三級 1.0 m） | 代批准 |
| 插入鏡頭 | 城市相機 near plane 是 2 m：溫度計特寫用 2.5 m 長焦（fov 14） | 代批准 |
| 葉 GLB | 不改已驗收模型；葉尖無霧是執行時調低該處霧簾頂點透明度，段落結束即還原 | 代批准 |

## 段落（`src/itsukiTimeline.ts`，純時間函數）

日間 27 s：
1. 0–6.5 s 根環鏡位：站在泥床上，掌貼莖，抬頭看藍水上升，另一手伸入落霧（K1 把脈）。
2. 6.5–12.8 s s8：從畫面左外沿外圈步道走到葉尖下；10–12.8 s 抬頭、半舉手、側頭：葉尖無霧、有白色鹽殼（K2 發見）。
3. 12.8–19 s 葉尖近鏡：站上摺凳、踮腳，軟刷來回刷；鹽殼淡出、鹽屑落下、藍水沿六段流到葉尖（K3 修理）。
4. 19–27 s：霧從葉尖重新落下（19–21.6 s），刷子收回腰帶，取出溫度計；22–23.9 s 插入特寫，22.6 s 由 36℃ 變 27℃，微笑；兩個小孩由左方走入（20.4 s、20.9 s 起）；22.4 s 起字幕（K4 霧が戻る）。

夜間 6.5 s（城市暗度 > 0.5）：葉尖近鏡；整片霧隱藏（氣孔關閉），樹走來、站上摺凳輕拍葉尖、沿原路離開；4.0 s 起字幕。

## 檔案

- 角色 [build_itsuki.py](../../asset/models/resident-itsuki/build_itsuki.py)：24 個剛體節點、3,340 tris、124 KB；三款口形、手持刷及溫度計（36／27℃ 七段數字）、腰帶副本。
- 場景 [build_itsuki_set.py](../../asset/models/resident-itsuki/build_itsuki_set.py)：鹽殼、六段藍水、三級摺凳（1.0 m）、兩個小孩剛體；4,798 tris、140 KB。兩者已加入 [LIBRARY](../../asset/models/LIBRARY.md)。
- 執行 `src/devItsuki.ts`（只由 DEV 載入）、`src/itsukiTimeline.ts`、`tests/itsukiTimeline.test.ts`。
- 證據：勘景 `artifacts/resident-itsuki/survey*/`、目標 `target/`、角色 `character/`、接觸表及影片 `review/`；原檔在 `~/city2127-evidence/resident-itsuki/`。

## 審閱

啟動 Vite 後開 `/?rotation&itsuki&hour=12`，在 DEV 面板按 Q05「B 呼吸する巨葉」（或 console `cityRotation('Q05','B')`）。建造變化結束後接住民段落，結束後回到 hero；新結果、快照、重設、Undo 皆取消段落。`hour=21` 看夜景。`cityItsukiSeek(t, night)` 定格；`&itsukiNoCaption` 隱藏字幕；`&itsukiReel` 供 `scripts/beatReel.mjs` 逐格錄影（`&itsukiNight` 夜間）。

## 驗證紀錄（2026-11-29，本機開發 Mac，headless Chrome）

- Root `npm test` 通過（含新增 `tests/itsukiTimeline.test.ts` 及 `lotRuntime`、`assetLibrary`）；`tsc --noEmit` 通過；`git diff --check` 通過。依指示未執行 `npm run build`。
- 逐格影片（`scripts/beatReel.mjs`，1600 × 900、30 fps、city clock 固定）：日間 811 格 0–27 s、夜間 265 格 0–8.8 s，頁面錯誤皆為空。
- 實時 DEV 輪換流程（`?rotation&itsuki`，`cityRotation('Q05','B')`，CDP screencast）：日間 50 s（hero → 葉的建造變化 → 段落 → 回 hero）、夜間 30 s（自動選夜間版）、中途插入 Q05-A 結果（段落在 16 s 取消，回到正常流程）。截圖率約 54–58 fps（headless，非播放 FPS，未測有視窗 FPS）。
- 證據：影片只放在 `~/city2127-evidence/resident-itsuki/review/`（原檔及 `r2/`；壓縮副本在 `compact/r1/`、`compact/r2/`：`beat-day-night.mp4`、`flow-*.mp4`）。`scripts/check-artifacts.sh` 不准 `artifacts/` 有影片，所以本分支只保留 `artifacts/resident-itsuki/review/` 及 `review/r2/` 的 0.5 s 接觸表（JPEG）。

## R2 打磨（2026-11-29，協調 session 代 rex 批准）

- **K1**：根環鏡位改由外側拍（(-214.12, 3.35, -138.79) → (-211.25, 3.1, -135.7)，fov 44），她站在最低葉的莖的畫面左方、無莖遮擋，約佔畫面四成高。左臂由肩膀「瞄準」莖面一點，手掌貼莖；抬頭看藍水；右手伸入落霧。
- **K3**：摺凳改為三級 1.0 m；右臂由肩膀瞄準葉緣下的鹽殼，刷子轉到指尖外，隨每一下沿葉緣移動，刷毛接觸鹽殼。藍水六段加粗加亮，另有一點光沿葉底流到葉尖後閃動；這段時間鏡頭稍向上仰。
- **夜間**：站凳後以同一瞄準拍向葉尖，留在畫面內；她走出時段落即結束（6.5 s），沒有空鏡。
- **步伐**：走路相位按行走距離計（每週期 1.35 m），小孩亦然，腳不再打滑。
- **角色**：4,388 → 3,340 tris（小部件減段數），眉毛改平。
- 審閱影片：`~/city2127-evidence/resident-itsuki/review/r2/`（itsuki-day 811 格、itsuki-night 196 格、flow-day／flow-night／flow-interrupt 實時錄影，截圖率 54–58 fps，頁面錯誤皆為空）；本分支 `artifacts/resident-itsuki/review/r2/` 只有 0.5 s 接觸表，壓縮影片副本在證據資料夾 `compact/r2/`。
- 驗證：`npm test` 通過、`tsc --noEmit` 通過、`git diff --check` 通過；未執行 `npm run build`。
- **R2 補修**（同日）：夜間段落開場她已走到七成，由第一格起已在畫面內並面向行走方向，沒有空鏡；K3 的瞄準改為兩節手臂（上臂 0.26 m、前臂連刷 0.42 m），目標比手長近時屈肘，刷毛停在鹽殼底面，不再穿入葉緣（每 0.2 s 逐格檢查 14.3–17.5 s；刷到行程兩端時刷毛離鹽殼最多約 7 cm）。摺凳移近葉尖（(-233.72, 1.0, -129.6)），刷的行程收窄。重錄 `itsuki-day.mp4`、`itsuki-night.mp4`（覆寫 r2），實時流程錄影未重錄。

## 仍然弱的地方（R2 後）

1. 手臂是兩節解析 IK，手腕不轉，刷面方向固定；行程兩端刷毛離鹽殼最多約 7 cm。
2. K1 她腳下仍在莖基膨大部分的半透明外緣內（從這個鏡位看不明顯）。
3. 藍水的光點在葉底上段時被葉面遮住，只在最後一段可見。
4. 角色正面近看仍偏中性；3,340 tris 仍高於 2,500 預算。
5. 小孩是簡單剛體，只擺腿擺手。
6. 實時流程錄影（flow-*.mp4）是補修前錄的，K3 及夜間開場與新版略有不同。
7. 葉尖位置是手動量度；重建葉 GLB 後需重量 `ITSUKI_TIP`、`ITSUKI_RIM`、`ITSUKI_TRICKLE`。
8. `feat/resident-gen` 也改了 `package.json` 測試行，合併時兩行都要保留。

## 下一步

rex 看審閱影片後指出要改的地方；正式接入投票流程（非 DEV）是另項任務。
