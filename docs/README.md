# 文件索引 — Odaiba 2127

**Mind craft― 選択の積み重ねでつくる都市 ―**。現行版本（`main` 分支，2026-12-14 合併；本索引 2026-12-09 核對）：大屏幕平時顯示 2027 年台場，訪客在 iPad 回答九題中的四題後，時の光把城市變成 2127，逐座巡禮所選的四個建築，再回到 2027（[規格](EXHIBITION_SPEC.md#time-jump)、[交接](handoffs/pivot-2027-2127.md)）。舊版（每人最多切換一處設施、下一位繼承城市）及居民情景已退役，題目、模型及地塊沿用。

## 開展覽同驗收

| 文件 | 用途 |
| --- | --- |
| [README 繁中](../README.md) · [English](../README.en.md) · [日本語](../README.ja.md) | 一位觀眾的流程、Mac 一鍵啟動（`start-mac.command`）／Windows（`start-windows.cmd`）、展場網絡、各裝置網址、現場操作 |
| [iPad「住民の窓」啟動](../survey/README.md#ipad住民の窓與手勢操作) · [展場網絡](handoffs/lan-guest-stations.md#現行網絡設定2026-12-08) | router `192.168.50.1`、Mac mini `192.168.50.100`、可信 HTTPS、手勢模型（握手確認）及觸控後備 |
| [VALIDATION](VALIDATION.md) | 自動化、實機同展場驗收，已量測結果同限制 |
| [時空跳躍交接](handoffs/pivot-2027-2127.md) · [待機畫面](handoffs/idle-screen.md) · [全城 2027](handoffs/odaiba2027-city.md) · [觀眾角色及手機控制台](handoffs/guest-hologram-console.md) · [全息轉鏡](handoffs/hologram-rollout.md) · [27 座周邊](handoffs/surroundings-27.md) · [4K 效能](handoffs/perf-progress.md) · [城市生活](handoffs/living-city-progress.md) | 現行流程的實作、決定及驗收紀錄 |
| [現行交接](handoffs/README.md) | 待接續、驗收或決定嘅任務 |
| [發表原稿](history/PRESENTATION.md) | 11/27 輪換版的日文介紹及預計問答，已不再使用（rex 2026-12-09），只作紀錄 |
| [LED 採購及秋葉原路線](CITY2127_LED_HANDOFF.md) | [互動 3D 接線教學](CITY2127_LED_WIRING.html)、[LED 接線手冊（PDF）](CITY2127_LED_WIRING.pdf)、逐件核對、門市貨號及預算 |
| [展位電源計劃](EXHIBITION_POWER_PLAN.md) | 500W、兩個插座的器材分配及當日檢查表 |

## 產品同製作

| 文件 | 用途 |
| --- | --- |
| [EXHIBITION_SPEC](EXHIBITION_SPEC.md) | 正式作品名、時空跳躍流程（現行）、九題題組及地塊、雙屏分工 |
| [QUESTION_ROTATION_PLAN](QUESTION_ROTATION_PLAN.md) · [展覽換版及退役](QUESTION_ROTATION_PLAN.md#exhibition-model-replacements) | 題目、模型、地塊及接入狀態。Q02-C／Q09-C 新舊版本與退役時間 |
| [RESIDENT_STUDIO_PLAN](RESIDENT_STUDIO_PLAN.md) · [交接](handoffs/resident-studio-waterfront.md) | 2127 途人造型及海濱動作 |
| [RESIDENT_COPY](RESIDENT_COPY.md) · [BUILDING_STORIES](BUILDING_STORIES.md) | 現行日文文案入口、設施用途同世界觀 |
| [變化總覽](../artifacts/change-review/index.html) | 27 個模型（巡禮站鏡位日夜圖、文案、故事），`scripts/changeSheet.ts` 生成 |
| [RESIDENT_SCENE_PLAN](history/RESIDENT_SCENE_PLAN.md) | 已退役（2026-12-04）：先建築後人物的驗收流程及 DEV 情景紀錄 |
| [RESIDENT_SCENE_DRAFTS](history/RESIDENT_SCENE_DRAFTS.md) | 五個未設計單位的居民情景草稿（2026-12-03，未實作；pivot 後擱置） |
| [TOUR_SHOTS](TOUR_SHOTS.md) | 巡禮站內鏡頭：27 座現行鏡頭審核、動畫循環一覽、逐座鏡頭建議；樣板三座待 owner 評審 |
| [SCENE_TASTE_LOG](SCENE_TASTE_LOG.md) | 業主對建築周邊及情景的取捨：原則、情景元素選單、決策紀錄及升格程序；做建築周邊前先讀（只由 coordinator 追加決策紀錄） |
| [CITY MASTER TASTE](ODAIBA_2127_REFERENCES/CITY_MASTER_TASTE.md) · [ART](ART.md) | 視覺方向同實作規則 |
| [九問假說](planning-team/HYPOTHESES_NINE_QUESTIONS.md) · [企劃組原稿](planning-team/README.md) | 九題 What／How／Why 原文、早期企劃及圖像提案 |

## 開發入口

| 文件 | 用途 |
| --- | --- |
| [PROJECT](PROJECT.md) · [survey 指引](../survey/README.md) | 模組、資料流、開發同測試 |
| [BLENDER](BLENDER.md) · [素材庫](../asset/models/LIBRARY.md) | 工作站、建模、匯出同重用 |
| [AGENTS](../AGENTS.md) · [CONTRIBUTING](CONTRIBUTING.md) | 任務、Git 同文檔同步流程 |
| [新建築](../.agents/skills/place-building/SKILL.md) · [近鏡](../.agents/skills/closeup-polish/SKILL.md) · [動態設計（外部，MIT）](../.agents/skills/motion-design/SKILL.md) | 按工作揀製作指引。[兩級打磨](history/skills/polish-ladder/SKILL.md)、[人物情景](history/skills/resident-scene/SKILL.md)、[人物鏡頭語言](history/skills/resident-cinematic/SKILL.md)服務已退役的居民情景，只在 rex 要求時使用 |

## Archive

[歷史文件](history/README.md)保存 Shibuya、固定四題／Meter、能源住宅研究同早期展覽規格。[交接歸檔](handoffs/archive/README.md)保存已結案或已取代任務。[module-swap](../module-swap/README.md)係仍可啟動嘅 legacy v1 示範。
