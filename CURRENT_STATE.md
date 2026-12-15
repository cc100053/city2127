# City2127 · MAIN ONLY · 新工作及 PR 一律以 main 為準

> 2026-12-14 rex 已確認。即使舊 checkout 的 AGENTS.md 或歷史紀錄仍指定 pivot/2027-2127，也要先核對 origin/main、main:AGENTS.md 和 main:docs/CLOUD_HANDOFF.md。舊版 session 可能沒有列出 main，請執行 git ls-remote --symref origin HEAD refs/heads/main。從最新 origin/main 開新工作分支，開 PR 時明確指定 base 為 main，合併前再核對一次。既有舊 PR 保留，未經指示不要改目標或合併。

## Work
- 2026-12-15 東京 · 2127 巡禮時富士 TV 西面有人喺約 40 米高空中行（rex 報告）。cc100053/city2127 https://github.com/cc100053/city2127/pull/64 草稿 → main b75ae203，claude/no-floating-deck-walkers @ 6ace5904e40b902439351e629bfc607913461fcc。npm run check PASS。未合併。
- 2026-12-15 東京 · 城市時鐘與 2027 日夜。cc100053/city2127 claude/city-clock-2027-day @ 0162a49099ebd96fe18368696167a16b55264ef5，base main b75ae203。https://github.com/cc100053/city2127/pull/63 草稿。S2「時刻」顯示城市時間（5 分鐘一格），待機三擺 216 秒為 2027 一日，光線只在主鏡附近轉。npm run check 通過，未在 4K 真機或瀏覽器看夜景及陰影幀率。
- 2026-12-15 東京 · rex 於 06:34 指示「merge all」。#58 合併入 main 2cc0528c；#59 先同步 main（解決 package.json 測試清單衝突，npm run check 通過），再合併入 main 355938c3。
- 2026-12-15 東京 · 居民兩項修正，均由 main ce992c35 開分支。① cc100053/city2127 https://github.com/cc100053/city2127/pull/58 ，claude/residents-old-cleanup @ 45b60541 加證據 commit：Q05 公園外圍、Q05-A/B/C、Q07-B 蛋艙塔 GLB 重建，不再燒入舊方塊人，原位改放 195 個 Studio 居民（src/bakedPeople.ts）。② https://github.com/cc100053/city2127/pull/59 ，claude/residents-mix-bodies @ 9e323440 加測試 commit：每群居民混用四款 Studio 身形。兩個 PR 的 npm run check 均通過，未合併。
- 2026-12-15 東京 · Fuji B3 R19 接續 R18 c9da6677，cc100053/city2127 https://github.com/cc100053/city2127/pull/56 草稿 → main 7aa709e5，codex/fuji-b3-r11 推至 8892be20080e71d48ee111b173df1a3e4dfa370c，PR 已更新。npm run check 三套、112 份文件、空白通過，另跑 A 模型。
- 2026-12-15 東京 · Fuji B3 R18 接續 R17 e2c592d2，cc100053/city2127 https://github.com/cc100053/city2127/pull/56 草稿 → main 7aa709e5，codex/fuji-b3-r11 已推 c9da6677bf62b597646b54a45d5b75f829bdb0ba，PR 已更新。npm run check 三套通過，另對最新 origin/main 驗 111 份文件及空白通過。
- 2026-12-15 東京 · Fuji B3 R17 接續 R16 e80f66dc，cc100053/city2127 https://github.com/cc100053/city2127/pull/56 草稿 → main 7aa709e5，codex/fuji-b3-r11 已推 e2c592d2217ce5308a4209faa2d59fbb3236b67b。npm run check 三套、110 文件、空白通過，另驗 A 模型及 Chromium 流程。
- Fuji B3 R15.5，cc100053/city2127 草稿 https://github.com/cc100053/city2127/pull/56 → main 7aa709e5，codex/fuji-b3-r11 已推 519cb1b1fbef196d2129809e042597d777de61b9。雙翼 14 個玻璃空間。npm run check 通過，最後補剪接室和人物後另跑原版、A、B、瀏覽器流程通過。
- 2026-12-15 東京 · cc100053/city2127 草稿 https://github.com/cc100053/city2127/pull/56 → main 7aa709e5，codex/fuji-b3-r11 已推 R14.5 1aeb6ace 及 R15 f0eb0d34da91a4ead1e99453d5a199ec5bed6c9f。npm run check、A/B 模型及瀏覽器流程通過。
- Fuji #56 後續計劃已加入 PR 正文及 codex/fuji-b3-r11 @ ef3f74e950623d30682ab7aa9baed423474a30a2。只改 AGENTS.md 及 docs/handoffs/fuji-vertical-r14.md，模型仍為 R14。
- 2026-12-15 東京 · Fuji R14 已推 cc100053/city2127 的 codex/fuji-b3-r11 @ 33956819cf7de6626f69110c0baff13e3a18d1e7，草稿 https://github.com/cc100053/city2127/pull/56 → main 7aa709e5。CI、Docs 通過。Cloud 容器建立時 HTTP 429，經 GitHub 更新，缺本輪渲染和瀏覽器流程。
- 2026-12-15 東京 · Fuji B3 R13 已推 cc100053/city2127 的 codex/fuji-b3-r11 @ e485d56118cf080880b632c6661bfedea512fcaf，草稿 https://github.com/cc100053/city2127/pull/56 → main 7aa709e5。B 銀球、兩翼室內與 bay 鏡位。npm run check、A/B 模型、瀏覽器流程通過。
- 2026-12-15 東京 · Fuji B3 R12 已在 cc100053/city2127 草稿 https://github.com/cc100053/city2127/pull/56 更新，codex/fuji-b3-r11 @ d7398719a0657a3cba6dcd8833035f9495ddd3ac，基準 main 7aa709e5。沿用 rex 選定的 B，加強兩側入口、中庭和四站。已驗 npm run check、B 模型及瀏覽器流程。
- 2026-12-15 東京 · cc100053/city2127，main 7aa709e5 已合併 Fuji B3 R1–R10 並以 B3 作 2127 預設。R11 雙翼比較草稿 https://github.com/cc100053/city2127/pull/56 → main，codex/fuji-b3-r11 @ 04644c8931145d6a0c48ea553f1480271a499c3b。npm run check、A/B 模型及瀏覽器測試通過。
- 2026-12-14 Fuji B3 已按 rex 要求將 R11–R14 視覺提案完整記入本頁末段。沿用 #55，產品無改動。
- 2026-12-14 東京 · cc100053/city2127 Fuji B3 R10 已推 codex/fuji-vertical-r10 @ 98aa5d70e9258c67bdc5542c0de17f98891df542，https://github.com/cc100053/city2127/pull/55 草稿 → main a086090，接續未合併 #54 9c8e540c。瀏覽器、npm run check、100 份文件及空白 PASS。
- 2026-12-14 東京 · cc100053/city2127 Fuji B3 R9 已推 codex/fuji-vertical-r9 @ 9c8e540c62fc66b6844869c8187cc2ad82b02f88，https://github.com/cc100053/city2127/pull/54 草稿 → main a086090，接續未合併 #53 的 93025c93。npm run check 全三套、99 份文件、JPEG 及空白檢查通過。
- cc100053/city2127 · https://github.com/cc100053/city2127/pull/52 draft → main a086090，codex/resident-2027-first @ fa522e167f229e046248410405c00f2bb9d0d7d4。只改文件。npm run check PASS。
- 2026-12-14 東京 · cc100053/city2127 Fuji B3 R8 已推 codex/fuji-vertical-r8 @ 93025c93ec6e286bb431e26442a637abe760d012，https://github.com/cc100053/city2127/pull/53 草稿 → main a086090，延續未合併 #51 的 9749453e。npm run check、98 份文件、JPEG 和空白檢查通過。
- 2026-12-14 Tokyo · cc100053/city2127 Fuji B3 R7 已推 codex/fuji-vertical-r7 @ 9749453ea8aa5c95186791b40addc2aa642fb2bf，https://github.com/cc100053/city2127/pull/51 草稿 → main a086090，延續 #50 的 69a7d99d。npm run check、97 份文件、圖片及空白檢查通過。
- 2026-12-14 Tokyo · Fuji B3 R6 已推 cc100053/city2127 codex/fuji-vertical-r6 @ 69a7d99d365c457663b7eddb8ec0abdd696f0655，草稿 #50 → main，延續未合併 #49 的 6fd19f83。npm run check、圖片及 whitespace 通過。

- 2026-12-14 Fuji B3 R5 · cc100053/city2127 codex/fuji-vertical-r5 @ 6fd19f83efeaa5760c59120c9a1064f4af77cae5，base main a086090，延續 #48。https://github.com/cc100053/city2127/pull/49 draft。本機 npm run check、95 份文件、JPEG、空白 PASS。

- 2026-12-14 Fuji B3 R4 · cc100053/city2127 codex/fuji-vertical-r4 @ dd70c17789746553b6e9ff13221da6b2569977ae，base main a086090，延續 #47、#43、#42 和 #39。https://github.com/cc100053/city2127/pull/48 draft。本機 npm run check PASS、JPEG、94 份文件及空白檢查通過。

- 2026-12-14 Fuji B3 R3 · cc100053/city2127 codex/fuji-vertical-r3 @ bc06330604aa073d444dd65a8fbde1d938bf713f，已同步 main a086090，延續 #43、#42、#39。https://github.com/cc100053/city2127/pull/47 draft。本機 npm run check PASS，JPEG 和 GitHub Docs 通過。

- 2026-12-14 rex 授權合併 2027 人群相關 PR。https://github.com/cc100053/city2127/pull/40 已合併到 main @ a0860906933d18829ecb7934feac9cf9babfcb36，與 1390f059 檔案零差異。#38 早已合併。#39、#42、#43 屬 Fuji 建模，未動。未部署。

- #40 P4 · cc100053/city2127 codex/odaiba-2027-six @ 1390f05969571313830af17f7c76a5b72a618f24，base main 1d89d047。https://github.com/cc100053/city2127/pull/40 。當幀鏡頭及波前剔除 2027 畫面外或完全消失的行人。node review2027/exhibition.mjs 通過。npm run check -- 1d89d047 PASS。

- 台場 2027 P3 · cc100053/city2127 codex/odaiba-2027-six @ 0b148fd2d4ae389ee86b21fb92a01d65f0dc18fc，已同步 main 1d89d047a622ee2f5e62400520bc6250f6daecb1 並解決 #38 衝突，沿用新版 dressResident.setLook。https://github.com/cc100053/city2127/pull/40 草稿，npm run check PASS。加密間距測試後另跑 movers2027.test.ts、tsc --noEmit、docsGuard PASS。

- 2026-12-14 舊 pivot PR 清理。#33、#34 已經由 #38 入 main，留言後關閉。#31 觸控單站 commit 17aa0165 用 cherry-pick 搬到 main，喺 claude/festive-noether-fonwva @ de103822edab9d64f520dada7bf67bc3ab2f5d07（base main 231643a5）開 https://github.com/cc100053/city2127/pull/46，#31 已關閉。npm run check、timeJumpGuest、handGuest、guestUi PASS。adminUndo/residentP4/energyE4 要外部 server 同 Mac Chrome，冇跑。

- 主分支修正 · https://github.com/cc100053/city2127/pull/45 codex/guest-main @ 685389fdcf9fba2811a8455339cb6467953af2bf 已合併至 main @ 231643a5c8a0c97b9fba371376115feae3dbcd95，補回 #41、#44。npm run check、GitHub CI 及 Docs 通過，main 與測試版本零差異。

- 2026-12-14 cc100053/city2127 已合併到 pivot/2027-2127。https://github.com/cc100053/city2127/pull/41 codex/guest-hair-motion @ 17e7e74f8310b9e60358f708785b5d2aacaf55f9 → 760a1a1a5c6415424ae820229d3adb9d17a4d6b5。https://github.com/cc100053/city2127/pull/44 codex/guest-top-palette @ fe89f45bee6b321aabc289ca21ccb2a31308e0ef → 4b9cba37b9c91f96dd84a52e05a79e38b57408d5。

- 2026-12-14 Fuji B3 R2 · cc100053/city2127 codex/fuji-vertical-r2 @ 45b656128dc65931929f1a849ea6db339f88f8dd，base main 88da065c，延續 #42 和 #39。https://github.com/cc100053/city2127/pull/43 draft。npm run check PASS。


- 2026-12-14 Fuji B3 R1 · cc100053/city2127 codex/fuji-vertical-r1 @ 96a50c4a7b7211a534901adc28fb920acb714bfe，base main 88da065c，保留草稿 #39 依賴。https://github.com/cc100053/city2127/pull/42 draft。npm run check PASS。


- FUJI TV 2127 · B3 計劃交接 2026-12-14 · https://github.com/cc100053/city2127/pull/39 draft，codex/fuji-vertical-plan @ 561896d013b787d0c7b54ec44661de917aa7a69e，base main f4f730a4263731108bfd180c50722d1eafb05371。只交文件及五圖，未合併，未建模。

- 2026-12-14 · cc100053/city2127 [PR #38](https://github.com/cc100053/city2127/pull/38) merged to main @ 88da065c0225c4536db01c3d72a43931ee4ddd69，codex/2127-orbital-residents @ e068bce4bfac97628e34daa56549f127d85e256b，base main @ f4f730a4263731108bfd180c50722d1eafb05371。工作區乾淨，已按 rex 指示合併 #38。

- 2026-12-14 台場 2027 海濱日常。cc100053/city2127 codex/odaiba-2027-six @ 00a9a4fc1d6cd1850d20c5ac995dbc91eabc6875，延續 03a324a8，基底 main f4f730a4263731108bfd180c50722d1eafb05371。https://github.com/cc100053/city2127/pull/40 草稿。npm run check PASS，收緊揀路條件後另重跑 movers2027.test.ts 及 review2027/check.mjs PASS。

- 2026-12-14 台場 2027 六款居民試行。cc100053/city2127 codex/odaiba-2027-six @ 03a324a8f43a2ae059634a63c3ac95a24ed5b554，基底 main f4f730a4263731108bfd180c50722d1eafb05371。https://github.com/cc100053/city2127/pull/40 草稿，npm run check PASS。

- Guest flight 海風 2026-12-14 · https://github.com/cc100053/city2127/pull/37 已按 rex 指示合併至 main @ f4f730a4263731108bfd180c50722d1eafb05371，codex/guest-flight-resident @ 27dbcfd9e23f04c5181062ad0e036b7fcf5c0146，從 cbee7e35 開始，已轉向 main 2e5d7a26。

- 2026-12-14 cc100053/city2127 main 已推送 2e5d7a26a533e2b65b449d9e5ec6dd57ab1d30dd，合併 pivot/2027-2127 cbee7e35。舊 main c196702b 有遠端標籤 backup-main-before-pivot。已刪除五條完全合併的分支（claude/hand-steady、claude/project-thread-6tl81i、claude/project-thread-u5y4y3、codex/integrate-orbital-r8、feat/giant-ring-orbital）。

- Orbital Metropolis R8 已按 rex 指示經 https://github.com/cc100053/city2127/pull/36 合併至 pivot/2027-2127 @ cbee7e35e50a9a3ba91ba9314fb0310fc88ac1af，基底 c66879c2，來源 feat/giant-ring-orbital @ b29048e4。以下 PR #34 植栽工作為獨立方向，未合併。

- cc100053/city2127。交接時 pivot/2027-2127 為 c66879c2d96d7c9714a4237da5a6a6b4d226fa67。開始前核對遠端及 PR。
- R1 巨環材質 codex/opening-ring-r1 @ 171ab09ce87c51fc0bd4377c71e79ef78c6f7cbb，https://github.com/cc100053/city2127/pull/34 草稿。npm run check、CI、Docs 已通過。R1 修改 src/megastructures.ts，環身有深藍玻璃廊、分層燈槽、象牙白外板及窄金屬邊。
- 交接工具 codex/session-handoff @ d61b8e474d3c300e47fb3540f31e8e7e2dc85349，https://github.com/cc100053/city2127/pull/35 已獲 rex 批准並 squash 合併。新 session 由 pivot/2027-2127 開始，自動讀取 agent-memory。

## Decisions
- 2026-12-15 空中行人：唔重起 midDecks 中層橋（撞 hull 巨構，P1 唔准），改為行人只行有起嘅橋，嗰批行人改行海濱步道。合併等 rex。
- 2026-12-15 rex 要求左上角時刻改為城市時間、2027 加日夜轉換並由時鐘跟隨。#63 待 rex 視覺驗收，未授權合併。
- 2026-12-15 rex 在決定卡揀「Both fixes」：清走舊居民並混合身形，於 12-20 前令 tour 各站有變化。兩個 PR 均待 rex 視覺驗收及合併指示。未決事項：Q02-B 湾の花未有居民，需 rex 決定是否加人；Studio 沒有長者造型；模組化外觀（第 2 階段）未開始。
- rex 指定 #56 做 R19。僅 B 加晨昏暖色輪廓、玻璃高光、柱頂遮蔭、室內分區滲光、舞台光池與陶瓷反光。四張 128 方形靜態材質貼圖，沒有新增即時燈，展覽預設不變。待 rex 視覺確認，未合併。
- rex 指定 #56 R18。B 四站進站青燈、停靠暖黃、離站回暗，雙管導光跟車，25 條程序波形，銀球兩塊滑板跟升降艙開合。展覽預設不變，未視覺驗收，未合併。
- rex 指定 #56 做 R17。沿用 B、展覽預設和飛行路線。三人訪談、分組觀眾、斜梯五對人、六張三人桌、咖啡吧、新聞製作室、候機廳及四站候車。未視覺驗收，未合併。
- rex 指出左右翼平台都像平板，看不出功能。依 00 目標圖優先改平台用途，R16 銀球反射押後。保留 B、展覽原版和現有鏡路。待 rex 看圖，未授權合併。
- Fuji 沿用 rex 選 B，已按要求完成 R14.5、R15。展覽維持原版 B3。未授權 R16 或合併，視覺待 rex 確認。
- rex 要求將 R14.5–R20 計劃放入 #56。每輪 Fuji 完工回報結尾須有「下一輪 polish」，提出輪次、優先改動、原因和驗證鏡位。若缺證據先補驗。未授權自動實作或合併。
- rex 指示接 #56 做 R14。沿用 B，16 個前排樹盆新增 32 個側冠，頂點色表現陰影和暖光。未確認視覺，未合併，展覽預設不變。
- rex 指示沿 #56 做 R13。保留已選 R11 B、R12 入口及站廳。R13 待視覺驗收。展覽仍用 main B3，沒有合併。
- rex 已選 R11 B，不用再問 A/B。獨立檢視器預設 B。展覽維持 main 的 B3，沒有合併或改展覽預設。R12 尚待視覺驗收。
- rex 要求在已整合的 Fuji 上做 polish。已做 R11 原版、A、B 灰模與日夜對照。建議 B，未獲選定、視覺驗收或合併許可。展覽預設維持 main 的 B3。
- rex 認為 R10 整體視覺與目標仍相距甚遠，要求提出並記錄 polish 提案。A、B 均未選。R9 光影驗收仍保留。未授權實作、合併或改預設。
- rex 指示接 #53 做 R9。僅 DEV，使用原有 00 和 04。銀殼反射及分區燈隨城市日夜變化，保留 R8 動態。rex 已確認 R9 ok 並指示 R10。R10 只加測試和審閱資料，未驗收 R10、未批准合併或改展覽預設。
- 2026-12-14 rex 確認由 1B 起共用動作先喺 2027 驗證，再接入 2127。保留 2127 現有 1A。未確認 1A 視覺或授權合併 #52。
- rex 指示接 #51 做 R8。只在 DEV 啟用。40 秒同步銀球接駁和側翼交通，側翼飛行器只在泊位前懸停折返。尚未視覺驗收、批准合併、開 R9 或改展覽預設。
- rex 指示接 #50 做 R7。兩條透明交通管、四站、兩座升降機、直播棚下泊位。DEV 限定。待視覺審閱，未批准合併、改展覽預設或開 R8。
- rex 指示做 R6。四級退台花園連折返梯，圓劇場沿地面抬高看台。只限 DEV ?fuji=vertical，展覽與 2027 不變。待視覺驗收，未獲准合併或開 R7。

- rex 指示從 #48 做 R5。DEV 兩翼、雙膠囊和 HAL223 外窗，保留偏心窗錨、2027 和展覽預設。未批准視覺、R6 或合併。

- rex 指示做 Fuji R4。DEV 雙磁環、天橋圓站、球底雙扇與六人往返，已接城市時鐘。保留窗錨，西側會場內牆已退後。未批准視覺、R5、改展覽預設或合併。

- rex 指示做 Fuji R3。DEV 分片銀球、玻璃劇場、泊位和球底開口。未批准視覺、R4、改展覽預設或合併。

- rex 要求 #40 P4。保留正式鏡頭、人物比例、85 米切換和 2127。已按 rex 指示合併，視覺驗收另計。

- rex 已要求執行 #40 P3 地區人流。六款造型已接受，P3 畫面待驗收。2027 保留獨立人群，2127 沿用 main。交匯位採用分道、同向步速及支路退讓，避免同行者互相推開。

- rex 再確認 main 為工作及 PR 目標。下方 pivot 僅為歷史資料。

- rex 已授權並完成海風飛行人物全部相關 PR 合併，取代下方舊待合併記錄。#37 已在 main，#41 包含 #37，#41 和 #44 經 #45 同步至 main。視覺驗收另計。

- rex 授權 Fuji R2。主塔、分翼頂、懸挑支承完成 DEV 灰模，維持展覽預設與鏡頭。未批准視覺、R3 或合併。

- rex 要三款上衣配色，辨識唔到留原有單色。沿用衣服分割，雙肩要齊，至少兩幀且達可辨上衣幀 2/3 同意才用外套內搭或拼袖。控制台可改及還原。未批視覺或合併。

- rex 已授權 Fuji R1。只限 DEV 的 Three.js 灰模，未批准比例、R2、改展覽預設或合併。

- rex 選 D。沿用現有分類，短髮分層，長髮過膊，高馬尾，加大反戴帽帽簷。沒有改掃描或加入披巾。未獲視覺批准或合併指示。

- Fuji 選 B3 Split Floating Canopy。保留分離式屋頂、無支架懸浮銀球、球底接駁艙、畫面右側 HAL223 動畫窗。展示預設不變，建模與合併各待指示。

- rex 要求只在 2127 展覽預設接入 Orbital R8、#34 R1 玻璃及陶瓷材質、#33 四款居民及坐姿。#38 已整合所需改動，保留訪客及 2027 原行人。#33、#34 原草稿仍在 pivot。已獲合併授權，視覺待 rex 確認。

- rex 表示城市試行 good，要求繼續下一步。加入遊客拍照、朋友同行和坐下休息。未批合併。

- rex 接受六款 2027 造型，要求放入城市試行。城市人流及動作待審。保留 2127 原貌。PR #38 亦改 src/movers2027.ts，整合時保留 #40 的 2027 人群。

- Guest 用 #33 海風外形加金色袖帶和前後章，保留掃描個人特徵。已合併，視覺未驗收，Studio 仍獨立。

- rex 確認由 main 開始新工作。（已過時：#31、#33、#34 已於 2026-12-14 按 rex 指示關閉，#31 改由 #46 入 main。）下方早前紀錄的分支狀態以 GitHub 為準。

- Orbital R8 已獲合併許可，視覺待 rex 審閱。維持展覽原版為預設，無部署。保留 Pivot 的動畫時序。

- rex 自己用 Gemini 出 Target，直接喺新 session 附相。Cloud Agent 負責讀相、比對同按指示實作。唔好自動登入 Gemini、代出圖或者要求 rex 再傳 ZIP。繁體中文／廣東話對話，產品保留日文。
- R1 視覺仍待 rex 審批。R2 植栽未實作。海風庭園只係之前嘅建議，以 rex 最新圖片同意見為準。R1 同 R2 都要獨立獲授權先可以合併。
- 美術重點係建築尺度、獨特性、完成度、減少膠感同玩具感。保留穿環淨空、四道光、列車路徑、2027→2127 轉換、R1 玻璃廊同全景構圖。

## Evidence
- 2026-12-15 #64：原因係 layout midDecks[0]（(-86,40,18)→(-250,40,44)）被 skyways.ts inMega 6 m 過濾冇起，但 mobility.ts 照派 walker。共用 megaFootprints.clearOfMega；tests/mobility.test.ts 驗每條橋路線都有橋。Cloud 冇 Chrome，未做畫面驗證。
- 居民修正：對比圖在 artifacts/residents-fix/（Q05A/B/C、Q07B，左為 main、右為修正）及 artifacts/residents-mix/（Q04A、Q02C）。片段及實測統計在 Mac mini ~/city2127-evidence/residents-fix/。修正後全城身形約各 1,285 人；2127 hero 4K draw call +117（約 3%），FPS 約低 2–3%。
- R19 docs/handoffs/fuji-vertical-r19.md 及 artifacts/fuji-vertical/r19/ 四組。1280×720 對照 R18，globe 0/20 秒 18/22 時、match 20 秒 12/18/22 時、lounges 18 時、house 和 studio 22 時。白色高光 1442 → 728 像素。主鏡 1986/2477，78 mesh、481210 面。Chromium B 略過預熱和重複繪製，回退、穿窗、時間波及返回 2027 通過。完整預熱、展機和 iPad 未驗。
- R18 docs/handoffs/fuji-vertical-r18.md 及 artifacts/fuji-vertical/r18/ 三組。1280×720 interchange 夜 35/0/7，transit 夜 9/13，globe 日 0/20，studio 夜 0/1，match 夜 20。主鏡 1986/2477，78 mesh、481210 面。A/B 模型及 Chromium B 略過預熱和重複繪製的回退、穿窗、時間波與返回 2027 通過。另跑預設版保留全部繪製，開場等候 #veil.gone 240 秒超時。未測展場幀率和 iPad。
- R17 docs/handoffs/fuji-vertical-r17.md、artifacts/fuji-vertical/r17/ 六組。house、flights、match 日夜，cafe、coffee、newsroom、interchange、departures、lounges 日間及 A-fast 30.4/30.9。主鏡 1986/2477，77 mesh、480970 面，不含接駁乘客。Cloud Chromium 略過預熱和重複繪製，通過失敗回退、穿窗、時間波及返回 2027。未測展場幀率及 iPad。
- Fuji R15.5 docs/handoffs/fuji-vertical-r15-5.md 及 artifacts/fuji-vertical/r15-5/ 八組。match、lounges、galleries、rooftop、terraces 日暮夜，departures、exhibits、newsroom、coffee 中午。主鏡銀球 1986/2477，78 mesh，488750 面，不含接駁乘客。Cloud Chromium 略過預熱和重複繪製，未測展場幀率和 iPad。
- Fuji 見 docs/handoffs/fuji-vertical-r14-5.md 和 fuji-vertical-r15.md。五目標對照、十鏡日暮夜、全城與 A-fast 30.4/30.9 秒在 artifacts/fuji-vertical/r14-5/，R15 六組比較在 r15/。R15 B 銀球 80.4%，78 mesh、488660 面。Cloud Chromium 略過預熱和重複繪製，未測展場幀率或 iPad。
- [Fuji R14.5–R20 計劃及 AI 回報要求](https://github.com/cc100053/city2127/blob/ef3f74e950623d30682ab7aa9baed423474a30a2/docs/handoffs/fuji-vertical-r14.md) 已核對 PR 正文及兩份文件。
- [R14 鏡位及做法](https://github.com/cc100053/city2127/blob/33956819cf7de6626f69110c0baff13e3a18d1e7/docs/handoffs/fuji-vertical-r14.md) · [CI](https://github.com/cc100053/city2127/actions/runs/49434668787)。原版與 B 模型測試通過。B 主鏡銀球可見 80.4%，扣除接駁乘客為 78 個網格、486,236 個三角面。R13 圖片只供比較。
- [R13 日夜比較及重現方法](https://github.com/cc100053/city2127/blob/e485d56118cf080880b632c6661bfedea512fcaf/docs/handoffs/fuji-vertical-r13.md) · artifacts/fuji-vertical/r13/。球槽 6.6°，主鏡可見 80.4%，77 網格、482,908 三角面。未測實機。
- [R12 近鏡、日夜全城與回望](https://github.com/cc100053/city2127/blob/d7398719a0657a3cba6dcd8833035f9495ddd3ac/docs/handoffs/fuji-vertical-r12.md) · artifacts/fuji-vertical/r12/。主鏡銀球可見 80.4%。Cloud 逐格擷取，未驗展場預熱、幀率及 iPad。
- [R11 鏡位、疊圖、全城、飛出及重現](https://github.com/cc100053/city2127/blob/04644c8931145d6a0c48ea553f1480271a499c3b/docs/handoffs/fuji-vertical-r11.md) · artifacts/fuji-vertical/r11/。主鏡銀球 A 81.2%、B 80.7%。兩款的士最小距離 15.58 m。寬高比約 1.09，目標約 1.46。Cloud 逐格擷取，未測展場預熱、幀率或 iPad。
- Fuji B3 目標及實機圖按 #55 的固定 SHA 配對，見末段。近鏡角度及時段不同，只作結構比較。
- Fuji R10 見 docs/handoffs/fuji-vertical-r10.md 和 artifacts/fuji-vertical/r10/ 七圖。瀏覽器測試 tests/fujiVertical.browser.mjs，開場、回到 2027、動態匯入失敗回退 PASS。npm run clip -- fuji-vertical/r10/flight-12 --range=21.9,31.4 --fps=2 --size=640x360 --sound '--query=fuji=vertical&quality=low&nobuild&hour=12'，另改 22。影片留在 Git 外。30.4 秒回望。全城同鏡 800×450，日夜各少 649,788 面、多 81 calls。SwiftShader 略過預熱、重複幀，未測展場 FPS 和 iPad。
- Fuji R9 見 docs/handoffs/fuji-vertical-r9.md、artifacts/fuji-vertical/r9/ 十張 JPEG。/fuji-r9.html?view=study&hour=12&t=20 切 12／18／22。全城 quality=low、reviewTime=20 三時段首幀載入 B3，1617／1618／1618 次繪製，未量展場 FPS。主鏡銀球可見 81.2%，不含人物 76 mesh、430,296 面。全貌右窗偏側、左下較暗、踏燈看近鏡。
- 居民 #52 · docs/RESIDENT_STUDIO_PLAN.md、docs/README.md、docs/handoffs/resident-studio-waterfront.md。docsGuard 89 份通過。無動畫改動。
- Fuji R8 見 docs/handoffs/fuji-vertical-r8.md、artifacts/fuji-vertical/r8/ 九圖（記憶分支以 dock-10s5.jpg 保存 dock-10.5.jpg）。/fuji-r8.html?view=transit&t=0&play 可換鏡、倒帶、重播。第 6–34 秒銀球鎖定，四車各停 5 秒，主鏡可見 81.2%，68 個 mesh、430,296 面（不含人物）。城市 reviewTime=20、hour=12/22、quality=low，SwiftShader 首幀，未測展場幀率。40 秒 800×450、10 fps 無陰影靜音影片在 Git 外，重製切點見交接。
- Fuji R7 見 docs/handoffs/fuji-vertical-r7.md、artifacts/fuji-vertical/r7/ 九圖及 /fuji-r7.html?view=transit&clean。車身外框加 6 cm、每 10 cm 以內掃掠，銀球最小淨空 3.24 m、主鏡可見樣本 81.2%（R6 83%）。57 mesh、430296 三角面，不含人物。城市 DEV ?fuji=vertical&hour=12&reviewTime=20&quality=low，另有 22 時。SwiftShader 首幀，未測展場幀率。
- R6 見 docs/handoffs/fuji-vertical-r6.md 及 artifacts/fuji-vertical/r6/。/fuji-r6.html?view=garden&clean，城市 hour=12/22、reviewTime=20、quality=low。SwiftShader 首幀，未測展場 FPS。108 個固定人位、1,230 次步行支承取樣及欄杆落點通過，未有逐級上落動畫。主鏡銀球 83.0%，合批不含人 39 mesh、391,884 面。

- Fuji R5 #49 見 docs/handoffs/fuji-vertical-r5.md 及 artifacts/fuji-vertical/r5/。/fuji-r5.html?view=forum，另有 suites、studio、set。16 個站位和室內射線、穿窗、接駁艙 PASS。銀球主鏡 83.0%，34 mesh / 242,414 面。雲端 Chromium 156，獨立正式會場及大屏 A-fast 定點圖。大屏用 openingLiveStage 和 openingLiveAt，略過預熱。原有投影邊界仍可見，未測展覽機。

- Fuji R4 #48 見 docs/handoffs/fuji-vertical-r4.md 及 artifacts/fuji-vertical/r4/。/fuji-r4.html?view=dock&t=10.4 可重播 40 秒，401 次取樣核對雙側登乘及 33.83 m 升降。銀球主鏡 84.2%，模型不含人物 32 mesh / 239,826 面。Mac Chrome 158 城市日夜、A-fast 21.9–30.4 秒回望 4 fps。部分角度交通管遮擋，未測展覽機。

- Fuji R3 #47 見 docs/handoffs/fuji-vertical-r3.md、artifacts/fuji-vertical/r3/、/fuji-r3.html?view=globe（theatre 隔窗、house 場內）。主鏡可見 81.1%，球底半徑 3 m，合批 11 mesh / 209,630 面。Mac Chrome 158 日夜 960×540、A-fast 21.9–30.4 秒 8 fps 回望抽幀。光球掠過銀球，右窗仍遮部分球緣。未測展覽機。

- #40 分支 CI 及兩項 Docs 通過。PR CI 49269384915 合併時仍在跑。已確認合併預覽及實際 main 均與已測試分支完全一致。

- #40 P4 見 review2027/README.md。待機 721 幀及 A-fast 541 幀，主畫面人群三角形減 18.3% / 77.1%，1080p 身高中位 2.7 / 2.8 px。Linux Playwright Chromium 1280×720，逐幀執行 requestAnimationFrame，隱藏 UI，/?rotation&nopanel&venue&quality=low&hour=12&jump=Q01:A,Q02:A,Q03:A,Q04:A,Q05:B,Q06:A,Q07:C,Q08:A,Q09:A，cityTimeJumpRideReady 後 cityPose 同 audit，待機 18 秒 12/22 時各 408 組，飛行 4 秒 289 組，跳回待機 0 秒 656 組。未測展場 GPU 或完整開場。

- #40 P3 的 /review2027/city.html 載入實際 2027 模型與人流，獨立鏡頭及簡化海面。Chromium 1440×810 看台場站 t4、商場 t4、櫥窗 t8、天橋 t3、過路處 t2/11、全景 t8。影片 1024×576 12fps 依次從 t0.8、3、5、3、2 起播 36/24/30/24/150 幀。東京電訊站巴士總站 28 秒循環，第 6 至 22 秒行人綠燈。659 組含親子，600 秒每 0.1 秒取樣，縮放 ≥85% 的最小中心距離 0.752 m，最大位移 0.246 m/步。未檢查配件接觸或展場 GPU。

- GitHub HEAD 指向 main。agent-memory f10d9e7e 已從 main 同步 AGENTS.md、docs/CLOUD_HANDOFF.md、scripts/check.mjs、scripts/session.mjs。

- GitHub 已確認 #41、#44 merged。pivot 4b9cba37 跟 npm run check PASS 的 fe89f45b Git tree 同為 609169d0af93d1586facf3a0808119a9fb4e4338，git diff --check 通過。

- Fuji R2 #43 docs/handoffs/fuji-vertical-r2.md 及 artifacts/fuji-vertical/r2/。/fuji-r2.html、/?fuji=vertical&hour=12&reviewTime=20，A-fast 回望 clip 21.9–30.4 秒 2 fps。主鏡可見球體投影 81.1%，翼口 63.4 px，的士餘 2.82 m。右窗仍遮部分球緣。未測展覽機。

- PR #44 artifacts/guest-palette/lineup.jpg · npm run capture 1200×900 settle 0.3，臨時獨立頁以合成衣服像素經 readCues → voteLook → readLook → 海風正面及飛行背面。opening 預覽 &look=222222,short,dark 加 &palette=layered,ffffff 或 &palette=two-tone,ffffff。guestLook / console / guestJourney 及全套檢查通過。

- Fuji R1 見 #42 docs/handoffs/fuji-vertical-r1.md 及 artifacts/fuji-vertical/r1/。/fuji-r1.html、/?fuji=vertical&hour=12&reviewTime=20、/opening/?arrival&fuji=vertical 及 /opening/?screen&timejump&fuji=vertical。展覽 A-fast 5.2 s 入窗、8 s 落位，飛出後 8 s 看球。Cloud 軟件渲染短樣本，clip 2 fps。尚待展覽機測試。

- PR #41 npm run check PASS，髮尾微調後另跑 node tests/guestJourney.test.ts PASS。artifacts/guest-hair/lineup.jpg 為 Chromium 獨立角色正背及側飛，1200×900。ride.jpg 為 1280×720 中性背景原比例裁切，Q01A/Q05B/Q07C/Q09A，guestAt 配 ridePose，6.5+k×0.49 秒，k=5,11,17,23,29,35。未測實機或完整城市。

- Fuji 見 PR #39 docs/handoffs/fuji-vertical.md 及 artifacts/fuji-vertical/targets/ 的 00–04 JPEG，另已交原圖 ZIP。npm run check 全三套 PASS，21 條文件連結、ZIP、五張 PNG SHA256 已核對。未測 B3 實機。

- PR #38 合併樹與受測 head 完全一致，npm run check PASS，CI 49200255213、Docs 49200255231 success。正式 Vite build，Chromium 640×360 /?venue&quality=low&hour=12，cityTimeJump(0) 後等 cityTimeJumpRideReady，再以半徑 0、340、2600 各跑兩幀，全城 SMOKE PASS。artifacts/orbital-residents/{ring,people,fallback}.jpg 為獨立模型測試，其中 fallback 阻止 R8 GLB 下載。Sky Ring 全部 820 人接地測試通過。未量展場 FPS。

- #40 新版 /review2027/city.html 的「影相」「同行」「休息」。自由女神像觀景台 20 秒循環，五對同行朋友。Playwright Chromium 1440×810 按鈕測試。影片 1024×576、12 fps，影相 t3.45 至 7.28、同行 t8.1 至 11.1、休息 t3.86 至 6.78 及 11.6 至 14.52。新活動 600 秒每 0.15 秒抽查、縮放大於 0.5，46700/46700 通過兩米路面容差。未驗展場 GPU 或全城碰撞。

- PR #40 在 /review2027/ 看造型，/review2027/city.html?still 載入三份台場 GLB 及真正 2027 movers，獨立日光海面鏡頭。Chromium 1600×900 第 8 秒，cityReview.follow(139,8,.12,6,1.7) 親子，follow(147,8,-.32,7,1.9) 跑手。102 段共 589 組含 73 親子，85 m 遠近切換。路面 11339/11444（兩米容差），沒有逐人避碰或展場 GPU 測試。造型與遠近模型測試通過。

- PR 37 docs/handoffs/guest-flight-resident.md、artifacts/guest-flight/lineup.jpg 和 poses.jpg。npm run check 通過，袖帶修改後重跑角色測試及建置。獨立角色 35 幀，完整城市預熱逾時。

- npm run check -- backup-main-before-pivot 通過。GitHub Actions CI 49193674943、Docs 49193674923 均成功。程式及模型與 pivot 一致。封存文件和影片見 docs/handoffs/pivot-2027-2127.md。

- PR #36 本機 npm run check 全過，合併樹與受測版本相同。瀏覽器確認 R8、預設及 GLB 失敗回復。見 docs/handoffs/orbital-ring.md，npm run dev 後 /?ring=orbital&hour=12&reviewTime=20。以下為 #34 資料。

- 呢個 memory commit 嘅 artifacts/ring-r1/after28.jpg 係主參考圖（旅程 51.07 秒），after15.jpg 初見（50.20 秒），after40.jpg 穿環（51.87 秒）。取圖例子：git show origin/agent-memory:artifacts/ring-r1/after28.jpg > /tmp/r1.jpg
- R1 四個載入 GLB 共 54,336 三角形。建議預算為巨環三角形增幅 ≤5%、開場全景 draw calls ≤3%、GPU frame time ≤5%。9 個固定鏡位每版 36 次，平均 1,481.44 calls，Mesa llvmpipe 含同步讀回中位 651.25 → 655.15 ms。展覽機 GPU 待驗證。
- Node 24，npm ci 於根目錄、survey、module-swap/app。睇 .agents/skills/record-clip/SKILL.md。原速實錄：npm run clip -- ring-r2/baseline --range=49.2,54.8 --answers=Q01A,Q05B,Q07C,Q09A --draft --sound --query=quality=low
- R1 原片約 55 秒兩版均有局部黑幀，成片剪至 54.8 秒。錄影 960×540、15 fps，openingSeek 逐幀，cityClock=20+t。Linux 上次臨時用 Chromium、Playwright、EGL_PLATFORM=surfaceless、--use-gl=angle、--use-angle=gl-egl，縮短 FPS 等待，跳過 warmJourney 同重複繪製。正式 launcher 有 macOS 路徑。原片無永久網址，可按配方重錄。臨時工具同 /workspace 路徑未必跨 session 存在。

## Next
- #64：rex 喺巡禮 2127 富士 TV 西面睇一次冇人喺空中行、海濱步道人數 OK，先合併。
- 居民修正已全部在 main 355938c3。待處理：Q02-B 是否加人、長者造型、第 2 階段模組化外觀。
- 等 rex 睇 #58、#59 的圖片及片段，再決定是否合併。兩個 PR 互不依賴。
- Fuji 待 rex 看 #56 R19。建議 R20 先驗完整預熱與展機幀率，再以 artifacts/fuji-vertical/targets 五張圖對照全城主鏡及 A-fast 30.4/30.9 秒。
- 居民 · 待 rex 1A 動態意見。確認後用 src/movers2027.ts 及 src/residents2027.ts 六款角色驗證 1B，再接入 src/residentCrowd.ts 重測。

- #40 等 rex 看 P3/P4 畫面，展場實機核對人流讀感及時間波幀率。

- #46 已按 rex 指示合併至 main @ 1d89d047a622ee2f5e62400520bc6250f6daecb1（GitHub CI check／guard success）。未部署，未測實體 iPad，視覺待 rex 驗收。pivot 上已冇開住嘅 PR。

- 新工作先核對 origin/main，舊分支資料只供追溯。

- 海風 PR 合併完成。展場 iPad 與大屏尚未實測。







- Guest 已合併，待 rex 展場畫面評審。合併時 GitHub Docs 通過，CI 仍在執行。

- 從最新 origin/main 開始。處理舊 PR 時先核對目標分支及相依關係。

- Orbital R8 等候 rex 視覺意見。下列舊計劃屬獨立草稿 #34，先核實最新要求。

先檢查本次訊息同附件。如果已提供 Giant Ring 植栽 Target，直接對照 R1 三張圖，辨認植栽輪廓、層次、葉色、透光、接地陰影同種植槽銜接。按 rex 當前要求繼續。若等待相片，提供 R1 主參考圖即可。收到相片本身並不代表同意合併。

實作前核對 PR #34。如果已合併，用最新 main。如果仍待批而工作依賴 R1，由核實後嘅 R1 head 另開 R2 分支，保留 R1。查 src/megastructures.ts 嘅 RING_PLANTING、asset/models/ring-gate-2127/、tests/megastructures.test.ts。完成後提供同鏡截圖、實際原速有聲開場比較片、效能對照同測試結果。

### Fuji B3 Polish 交接

> 最新 · rex 已選 B，R12 已在 #56 待審。以下為過往提案。

> 2026-12-15 更新 · main 7aa709e5 已合併 B3。R11 比較見 [#56](https://github.com/cc100053/city2127/pull/56)，待 rex 選輪廓。以下為 12 月 14 日原提案。

2026-12-14 東京 · **R10 技術驗證完成，整體視覺未驗收。R11 尚未開始。**

rex 接受了 R9 光影，審閱 R10 後指出整體與 Gemini Target 仍有明顯差距。本次要求記錄提案。下列 A、B 均未選定，亦未授權實作、合併或切換展覽預設。

#### 接手基準

- [R10 草稿 #55](https://github.com/cc100053/city2127/pull/55) · `codex/fuji-vertical-r10` @ `98aa5d70e9258c67bdc5542c0de17f98891df542` → `main` @ `a0860906933d18829ecb7934feac9cf9babfcb36`。包含未合併的 [R9 #54](https://github.com/cc100053/city2127/pull/54)。R10 只加測試與證據，造型與 R9 一致。
- 下次先讀交接並核對最新 main、#55 及工作目錄。若獲指示做 R11 而 #55 仍未合併，從最新 main 建獨立分支，帶入 #55 的產品改動。不要從記憶分支開工。
- 現有五張目標圖已足夠。[原計劃](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/docs/handoffs/fuji-vertical.md) · [R9 光影](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/docs/handoffs/fuji-vertical-r9.md) · [R10 驗證及重製指令](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/docs/handoffs/fuji-vertical-r10.md)。

#### R11 第一個交付

先用現模校準檢視器鏡位。以地面線、銀球直徑、球心高度和兩側外緣對照 00，記下視角與投影差異。保留原本全貌和展覽攝影機作對照。目標連基座的畫面寬高比粗估 1.5，現況約 1.0，兩者銀球直徑均約佔樓高三分之一。這是二維觀察，不能直接把模型橫向拉寬 50%。

| 比較項目 | 目標 | 現模 | 要判斷的差距 |
| --- | --- | --- | --- |
| 全貌 | [00](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/targets/00-B3-master.jpg) | [正午](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/r9/study-12.jpg) | 雙翼外伸、翼尖、兩側留空及基座寬度 |
| 夜景 | [04](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/targets/04-night.jpg) | [22 時](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/r9/study-22.jpg) | 暖光有否照到樓板、柱腳與地面 |
| 銀球 | [01](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/targets/01-sphere.jpg) | [球體](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/r9/globe-22.jpg) | 黑槽佔比、銀殼反射與赤道室內層次 |
| 露台 | [02](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/targets/02-garden.jpg) | [花園](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/r9/garden-22.jpg) | 錯層退台、綠化及轉乘空間 |
| 右翼 | [03](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/targets/03-window.jpg) | [正看 HAL223](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/r9/forum-22.jpg) | 海側只見短邊，正看仍有大片實牆。窗向與室內縱深分開處理 |

獲授權後先交原版、A、B 三款同光同鏡灰模，附目標並排和半透明疊圖。縮至 320 px 寬仍要分辨左棚、懸球、右窗、連續基座，兩片翼頂之間見天空。請 rex 選定輪廓後才深化。

- **A**　保留塔芯，向外延伸左直播棚、收尖翼頂及露台，用低矮連續基座連接兩塔。
- **B（建議試做）**　在 A 基礎上把右翼圓角闊窗包向海面，加強左棚懸挑和翼底扇形肋，收薄重複樓板。保留穿窗位置。先檢查從回望角度會否遮住球緣。

#### 後續提案

- **R12 中庭與基座**　弧形步道串連入口與劇場，抬高周邊座席形成下沉感。兩條透明管接入有深度的站廳。正面要看得出入口、看台及轉乘去向。
- **R13 銀球與室內**　收窄黑槽、保留露肋，分出銀殼明暗、赤道樓層、觀眾與舞台。右窗中央留空，側廊與天花向後延伸。左棚保留冷調，降低波形牆的視覺比重。
- **R14 植栽及光影**　退台外緣安排成組樹冠。補翼底、花槽、梯級及柱腳的陰影與暖光反射，優先重用材質、頂點色與合批。再驗日、暮、夜三時段及展場成本。

#### 不可遺失的基準與驗證

- 模型入口 `src/fujiVertical.ts`，分區檔案 `fujiRooms.ts`、`fujiGarden.ts`、`fujiTheatre.ts`、`fujiLighting.ts`。保持銀球直徑 75.6 m、HAL223 窗錨 [−50.999, 143, 59.83]、40 秒接駁、航線、展覽鏡路和 2027。的士最近距離 14.53 m，轉向包絡 11.72 m，兩數之差只適用於該次掃掠。每改外伸量都重測淨空。
- `npm run dev` 後開 `/fuji-r9.html?view=study&hour=12&t=20&clean`，另看 18、22 時。全城用 `/?fuji=vertical&hour=12&quality=low&reviewTime=20`，另看 22 時。僅 DEV 啟用。
- 每輪用相同鏡位交日夜圖、全城和 [日間回望](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/r10/flight-12-sheet.jpg)／[夜間回望](https://github.com/cc100053/city2127/blob/98aa5d70e9258c67bdc5542c0de17f98891df542/artifacts/fuji-vertical/r10/flight-22-sheet.jpg)。A-fast 範例 22.4 秒過窗，30.4 秒看銀球與雙翼，30.9 秒觀察軌道遮擋。列出未解差距。
- R10 基準為主鏡銀球可見 81.2%，不含人物 76 個 mesh、430,296 個三角面。全城比原版少 649,788 個三角面，多 81 次繪製呼叫。Cloud SwiftShader 影片只有 2 fps，未測展場即時幀率、預熱及實體 iPad。
- R10 已通過 `npm run check` 及瀏覽器測試。後續重跑 `node --experimental-strip-types tests/fujiVertical.test.ts`、開發伺服器下的 `node --experimental-strip-types tests/fujiVertical.browser.mjs` 及 `npm run check`。確認穿窗、時間波、返回 2027 及 B3 匯入失敗後只剩一棟原版 Fuji。
