# 九題選址夜間工作（Task 1）交接

- Owner：cc100053
- 狀態：完成，待屋主審閱；協調負責合併
- 分支：`claude/project-thread-4e46lp`（工作樹 `../city2127-siting`）
- 起點：`origin/main` @ `1653bf62`，併入 `codex/q06-shore-access` @ `9657a3a9`、`codex/rotation-review-handoff` 及 `codex/rotation-masterplan-siting`
- 詳細記錄：[九題選址審閱](rotation-siting-review.md)（2026-12-03 各節）· [Q06 交接 R5／R6](q06-shore-access.md)

## 屋主要求

2026-12-02 屋主交代三項：模型落位合理、比例以放大後的農場為準；以動作說明建築功能；補道路及基建，令城市似真實城市，可用 Gemini 出 target。另將未通過審閱的 Q06-A R4 納入。

## 改動及提交

| 範圍 | 結果 | 提交 |
| --- | --- | --- |
| Q06-A 避難所步道 | R5 綠化街道 → R6 target 的 S 形走線（133 m）、兩座木色綠化棚架、深混植帶及行道樹、路緣暖光帶及燈柱、39 位居民、前庭收細；真問卷 A↔B、重載、Undo、Reset 通過 | `36ba7c76` `851fa84b` `bcbca4b3` `0841014f` |
| 比例審閱 | 以 2× 農場為準逐款比較，沒有離群模型，未改尺寸 | `851fa84b` |
| 功能動態 | 新 `src/rotationMotion.ts`：Q02-A 水車、Q06-A 殼體 ±15° 擺動、Q06-B 浮台及岸邊升降機、Q06-C 風機及渦、Q07-A 升降機、Q08-A 熔爐光核呼吸、Q08-C 霧；城市時鐘驅動，減少動態時停止 | `0841014f` `a0e3ff89` |
| 周邊 R1 | Q06-C 島樹林、Q08 外圍行道樹、Q07 前庭暖色鋪面及行道樹 | `22ee298b` |
| 周邊 R2／R3 | 新 `src/siteSurrounds.ts` 街具組。Q08 深色環形街道、單車徑、路燈、四條支路接到背景街廓（T 字街末端分兩級過渡到街廓色）、候車亭；Q08-B 扇形廣場生活；Q07 前庭咖啡亭及傘、座椅、單車架、充電柱、無人機收貨台、接駁站，避開 Q07-A 錨點 6 m；Q06-C 兩條環島路、市集、野餐人群、接駁站、海堤欄杆、渡輪碼頭及泊船；所有穿梭巴士以 6 m/s 沿環路行駛 | `9cead75d`，本交接所在提交 |

Gemini target（三張，頭條鏡）：`~/city2127-evidence/siting/phase3-r2/gen/`。前後及 target 對照：[phase3-r2-vs-target](../../artifacts/rotation-siting-review/phase3-r2-vs-target.jpg)。

## 驗證

每輪根目錄 `npm test` 通過、`git diff --check` 通過；按今晚協調安排未跑 `npm run build`。截圖在 `~/city2127-evidence/siting/`（before、q06-r5、q06-r6、motion、after、phase3-r2、phase3-r3、r6-live）。

## 仍弱

- Q06-A：入口前庭仍比 target 略大。
- Q08-B：廣場家具用真實尺寸，頭條距離下密度低於 target。
- Q06-C：攤位及人群在頭條距離下偏細；渡輪碼頭在頭條鏡邊緣，近鏡才清楚；未做加高海堤。
- Q07-A：前庭人數仍少於 target；target 中沿平台前緣的街道未加（現有大道在連接步道盡頭）。
- 道路只在 Q08；Q07、Q06-C 依靠現有大道及環島路。

## 留給屋主

- ~~**Q03-B 旋轉共享車庫**：約 53 m 圓形，放不進抽屜住宅現有環道（淨深約 25 m）。要選：環道只隨 A 出現，或另覓地塊。~~ 2026-12-03 owner 選另覓地塊（西岸草地 (−475, 100)），已接線，見 [Q03-B 地塊交接](q03b-garage-lot.md)。Q03-C 車站放得入現有地塊，可以接線。
- **Q01 三款車站**：碼頭入口 R1 仍待屋主審閱，今晚未接線。
- **需要在 Blender 拆分活動件的動作**：Q08-B 機械臂、Q04 三款、Q03-A 抽屜車、Q07-C 吊運樓層。
