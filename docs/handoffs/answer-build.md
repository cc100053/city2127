# answer-build — 答一題，大屏即刻起一座樓

- Owner: rex
- Status: DONE；rex 2026-12-10 看片後同意合併入 `pivot/2027-2127`（`e2fdb23`）；真 iPad 加手勢 UI 未實測
- Branch: `claude/project-thread-cjes2l`（已合併）

## 做咗咩

觀眾喺 iPad 每揀一題（包括改答案），大屏約 0.5 秒後硬切去該選項喺 2027 嘅真實地段，掃描線由下而上打印全息（真 2127 模型以光重畫，顏色跟巡禮光點），下面一行「n／4 + 選項原文」，約 3.3 秒後切返 HAL223。全息留喺地段直至時の光掃過。頂環打印到頂閃一下即消失（打印完成）。圈內嘅樹、街燈同地塊自己嘅 2027 物件整件隱藏，車、人、大樓、天橋同地面保持完整（rex 2026-12-27，R7；之前喺 0.8 m 切開）。

- `src/answerHolo.ts`：全息（模型幾何 + 打印 shader、地面環、頂環）、2027 地段清空（`src/lotClearing.ts`、`timeJump.ts` `holes()`），`tests/lotClearing.test.ts`。
- `opening/answerBuild.js`：時間（PICK_FLASH 0.5、RING 0.3、PRINT 2.5、HOLD 0.5 s），`tests/answerBuild.test.ts`。
- `opening/opening.js` `answerSource`／`answerFrame`／`onAnswerPick`：sample（`?timejump&answers=…&picks=3,8.5,14,19.5`，`&nobuild` 關閉）同真場。
- 真場：iPad `guestDebugView.ts` 揀選時 POST `/api/tour` `{command:'pick'}`；server `journeyService.ts` 只接受作答中嘅觀眾，廣播 `answer-pick`（`index` = 首次作答次序，改答案保留）；唔入 database。`survey/tests/timeJump.test.ts` 有測試。

## 已驗證

- Mac mini M6 4K：地段鏡頭 58–73 fps；真場（觸控頁模擬）答題期間 49–60、ride 33–47。
- 證據：`artifacts/answer-build/`、`artifacts/answer-build-live/`（影片不入 Git，CI 拒絕）。

## 已知／rex 決定

- 顏色跟巡禮次序，未答齊四題前可能轉色：rex 2026-12-10 決定維持。
- Q01A 地段係海，全息企喺水面；地塊物件之中高度不過 0.8 m 嘅地面保留（例如 Q05B 圓形廣場）。
- 全息 shader 首次出現可能有一次編譯停頓（未加入 warm-up）。
