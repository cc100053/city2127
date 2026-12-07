# guest-hologram-console — 觀眾角色、全息轉鏡樣本、手機控制台

- Owner: rex (cc100053)
- Status: IN_PROGRESS
- Branch: `feat/guest-hologram-console`（一條分支，每項任務一個或以上提交；只推送，不合併）
- Base commit: `1c9fd6bef0b08992b6ea797fdf784f6af162f03d`（`pivot/2027-2127`）
- Last verified commit: NONE
- Remote availability: `origin/feat/guest-hologram-console`

## 額度重設時間（2026-12-07 23:15 JST 由帳戶讀出）

1. 5 小時額度：12-08 04:10 JST（當時已用 3%）
2. +5 小時：12-08 09:10 JST（推算，非帳戶讀數）
3. +10 小時：12-08 14:10 JST（推算）

每週額度當時已用 89%，12-08 08:00 JST 重設，沒有額外用量。工作可能在 08:00 前停下。

## 恢復工作

次序：任務 1 觀眾角色（先佈置，後掃描）→ 任務 2 全息樣本（只限 1–2 座）→ 任務 3 手機控制台 → 全部開關關閉核對 → 早晨報告。
由下面「進度」第一個未完成項目繼續，不要重新審核。不開 worktree，不用 sed，不合併，完成後關閉自己開的伺服器。
受阻時：在此寫下證據，提交最好的可用狀態，轉到下一項。rex 在睡覺，不要發問。

**資料來源：** `~/workspace/city2127/*.md` 四個檔在這部 Mac 不存在，coordinator 亦讀不到。依據是 rex 的訊息及專案庫內三份設計摘要
（guest-character…、ipad-hologram-rotation…、dev-console-on-phone…）。

## 進度

- [ ] 任務 1 盤點
- [ ] 任務 1 佈置
- [ ] 任務 1 掃描
- [ ] 任務 1 外觀方案截圖、4K 效能
- [ ] 任務 2 樣本
- [ ] 任務 3 控制台
- [ ] 全部開關關閉核對
- [ ] 早晨報告

## 盤點（已確認）

- 鏡頭：`opening/tourCamera.js`（純時間函數）；大屏時間軸 `opening/opening.js`；城市在 iframe，以 `window.city*` 函數溝通。
- 現有轉鏡：iPad → `POST /api/tour` `orbit` −1／0／1 → `journeyService.ts` → WebSocket `tour-orbit` → `opening.js` `tour.orbit`。只有方向，沒有角度、上限或解鎖時間。
- 手勢：`survey/src/ui/hand/`，MediaPipe `tasks-vision` 1.2.3，自行託管於 `/hand/`。
- 角色：`asset/models/resident-polyfork-cast`（31 骨，CC BY），`src/skinResident.ts`。

## Actual validation results

- Verification status: NOT RUN

## Next expected step

任務 1 佈置。
