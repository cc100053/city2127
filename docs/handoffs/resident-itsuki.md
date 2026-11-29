# resident-itsuki — Q05-B 呼吸巨葉的住民「樹」

- Owner：cc100053（rex）；2026-11-29 起 rex 授權協調 session 代為批准，最終成果及審閱影片由 rex 驗收。
- 狀態：DEV 住民段落完成（步驟 4–8），附審閱影片；未合併、未推送。
- 分支：`feat/resident-itsuki`（worktree `.claude/worktrees/resident-itsuki`），基準 `f4dbf525`。
- 平行工作：Q05-A 住民「源」在 `feat/resident-gen`（另一 worktree），本分支只新增 `devItsuki.ts`／`itsukiTimeline.ts`，`main.ts` 的改動是加法（`?itsuki` 參數、一行取消、一行開始），不觸及 `devResidentDemo.ts`。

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
| 腳凳 | 葉尖下的步道比葉緣低 2.9 m，人手搆不到：加兩級摺凳（0.7 m），K3 站上去刷 | 代批准 |
| 插入鏡頭 | 城市相機 near plane 是 2 m：溫度計特寫用 2.5 m 長焦（fov 14） | 代批准 |
| 葉 GLB | 不改已驗收模型；葉尖無霧是執行時調低該處霧簾頂點透明度，段落結束即還原 | 代批准 |

## 段落（`src/itsukiTimeline.ts`，純時間函數）

日間 27 s：
1. 0–6.5 s 根環鏡位：站在泥床上，掌貼莖，抬頭看藍水上升，另一手伸入落霧（K1 把脈）。
2. 6.5–12.8 s s8：從畫面左外沿外圈步道走到葉尖下；10–12.8 s 抬頭、半舉手、側頭：葉尖無霧、有白色鹽殼（K2 發見）。
3. 12.8–19 s 葉尖近鏡：站上摺凳、踮腳，軟刷來回刷；鹽殼淡出、鹽屑落下、藍水沿六段流到葉尖（K3 修理）。
4. 19–27 s：霧從葉尖重新落下（19–21.6 s），刷子收回腰帶，取出溫度計；22–23.9 s 插入特寫，22.6 s 由 36℃ 變 27℃，微笑；兩個小孩由左方走入（20.4 s、20.9 s 起）；22.4 s 起字幕（K4 霧が戻る）。

夜間 10.5 s（城市暗度 > 0.5）：葉尖近鏡；整片霧隱藏（氣孔關閉），樹走來、輕拍葉、沿原路離開；5.4 s 起字幕。

## 檔案

- 角色 [build_itsuki.py](../../asset/models/resident-itsuki/build_itsuki.py)：24 個剛體節點、4,388 tris、138 KB；三款口形、手持刷及溫度計（36／27℃ 七段數字）、腰帶副本。
- 場景 [build_itsuki_set.py](../../asset/models/resident-itsuki/build_itsuki_set.py)：鹽殼、六段藍水、摺凳、兩個小孩剛體；4,754 tris、139 KB。兩者已加入 [LIBRARY](../../asset/models/LIBRARY.md)。
- 執行 `src/devItsuki.ts`（只由 DEV 載入）、`src/itsukiTimeline.ts`、`tests/itsukiTimeline.test.ts`。
- 證據：勘景 `artifacts/resident-itsuki/survey*/`、目標 `target/`、角色 `character/`、接觸表及影片 `review/`；原檔在 `~/city2127-evidence/resident-itsuki/`。

## 審閱

啟動 Vite 後開 `/?rotation&itsuki&hour=12`，在 DEV 面板按 Q05「B 呼吸する巨葉」（或 console `cityRotation('Q05','B')`）。建造變化結束後接住民段落，結束後回到 hero；新結果、快照、重設、Undo 皆取消段落。`hour=21` 看夜景。`cityItsukiSeek(t, night)` 定格；`&itsukiNoCaption` 隱藏字幕；`&itsukiReel` 供 `scripts/beatReel.mjs` 逐格錄影（`&itsukiNight` 夜間）。

## 驗證紀錄（2026-11-29，本機開發 Mac，headless Chrome）

- Root `npm test` 通過（含新增 `tests/itsukiTimeline.test.ts` 及 `lotRuntime`、`assetLibrary`）；`tsc --noEmit` 通過；`git diff --check` 通過。依指示未執行 `npm run build`。
- 逐格影片（`scripts/beatReel.mjs`，1600 × 900、30 fps、city clock 固定）：日間 811 格 0–27 s、夜間 265 格 0–8.8 s，頁面錯誤皆為空。
- 實時 DEV 輪換流程（`?rotation&itsuki`，`cityRotation('Q05','B')`，CDP screencast）：日間 50 s（hero → 葉的建造變化 → 段落 → 回 hero）、夜間 30 s（自動選夜間版）、中途插入 Q05-A 結果（段落在 16 s 取消，回到正常流程）。截圖率約 54–58 fps（headless，非播放 FPS，未測有視窗 FPS）。
- 證據：`~/city2127-evidence/resident-itsuki/review/`（原檔），本分支 `artifacts/resident-itsuki/review/`（`beat-day-night.mp4`、`flow-day.mp4`、兩張 0.5 s 接觸表）。

## 仍然弱的地方

1. 根環鏡位（K1）：她站在泥床上，部分被前景的莖遮住，掌貼莖的動作在畫面上偏小；Gemini 目標圖的構圖更近。
2. 角色正面近看仍略中性（短瀏海加低馬尾從正面看不到）；遠景可讀。三角面 4,388，高於 2,500 預算（Minato 5,060、Nagi 5,480）。
3. K3 刷子與葉尖只是對位，非精確接觸；藍水六段在近鏡中細小。
4. 小孩是 0.6 倍比例的剛體小人，走路只有擺腿擺手，沒有表情變化。
5. 夜間版：她站凳輕拍的位置在畫面上方之外，只見手伸向葉；離開後有約 1.3 s 空鏡。
6. 走路與站凳均為剛體轉動，無 IK；腳步與地面有輕微滑動。
7. 葉尖無霧靠執行時調低霧簾頂點透明度，半徑 1.25–2.3 m 漸變；若日後重建葉 GLB，量度點（`ITSUKI_TIP` 等）需重量。
8. 平行的 `feat/resident-gen` 也改了 `package.json` 的測試行，合併時要兩行都保留。

## 下一步

rex 看審閱影片後指出要改的地方；正式接入投票流程（非 DEV）是另項任務。
