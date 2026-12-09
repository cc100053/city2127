# docs-pivot-sync — 全 repo 文件對齊 pivot 現況

- Owner: rex (cc100053)；實作：Claude（project thread）
- Status: REVIEW — 分支已推送，待 rex 同意後合入 `pivot/2027-2127`
- Branch: `claude/project-thread-03g6rf`
- Base commit: `896435f2`（`origin/pivot/2027-2127`，已含 `claude/project-thread-ahxuj9` 的快進合併）
- Last verified commit: 本交接所在提交
- Remote availability: `origin/claude/project-thread-03g6rf`

## 範圍

文件對齊 2027→2127 時空跳躍：三語 README、survey README、AGENTS.md、CONTRIBUTING、文件索引、EXHIBITION_SPEC、PROJECT、VALIDATION、QUESTION_ROTATION_PLAN、PRESENTATION、居民情景兩份文件、現行交接索引及其中數份交接的狀態行。48 份已完成、已合併、已退役或已被取代的交接移入 [archive](archive/README.md#2026-12-09-歸檔時空跳躍-pivot-後整理)，全 repo 指向它們的相對連結（文件、技能、artifacts 記錄、`src/` 註解）同步改寫。`docs/SCENE_TASTE_LOG.md` 及 `docs/history/` 內容未改動（history 只改連結路徑）。程式行為沒有改動。

## 驗證（2026-12-09，本機 macOS）

- root `npm test`、`npm run build`，survey `npm test`，`git diff --check` 全過；module-swap 無改動，未跑。
- 全 repo Markdown 相對連結及錨點檢查（GitHub 式錨點）：改動前後各 2 個問題，均為既有（`asset/models/LIBRARY.md` 一個空連結等），沒有新增斷連結。
- 覆核（第二個提交）：`node --experimental-strip-types scripts/changeSheet.ts` 重建變化總覽，只有生成日期不同，未提交；三份舊 `link-check.json`（過去的檢查輸出）還原，不改路徑；`src/` 八個檔案及 `build_park_surround.py` 只改註解內的交接路徑；AGENTS.md 及 `place-building`、`long-polish-loop` 技能的 worktree 規則統一為 rex 2026-12-05 的「只在 rex 要求時開 worktree」。
- 指令、環境變數、選項及時間常數按原始碼核對：`scripts/start-mac.sh`、`survey/src/server/server.ts`、`survey/src/shared/timeJump.ts`、`opening/opening.js`。

## 待 rex 決定

- [PRESENTATION](../PRESENTATION.md) 的發表原稿、示範流程及部分預計問答仍是 11/27 輪換版，只更新了硬件構成並加註；是否重寫。
- 舊題號的模型交接（q06a、q06c、q08a、q10a、q11b、q11c、q12）留在現行索引並標明現行題號；其執行時 TODO 是否仍有效、舊版 Q11-C 人工龍捲風 R1 是否歸檔。
