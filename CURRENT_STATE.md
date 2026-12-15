## Work
- 2026-12-15 東京 · https://github.com/cc100053/city2127/pull/66 已 squash 合併入 main 3f10051ec8e6ddfe30cf22a3e9c71b024ec9254d。codex/train-alongside @ 26b30e301cf7b2503b729bb30817d0edb6836441，base 0bdefc8d，npm run check、GitHub CI、Docs 通過。
- 2026-12-15 東京 · rex 指示「合併」。cc100053/city2127 https://github.com/cc100053/city2127/pull/65 已 squash 合併入 main 0bdefc8d（claude/idle-day-2127-pace @ 840d57b8）。2027 待機日夜完全跟 2127 結局閘門節奏：idleHour = gateHour，35 秒一日、21:00 停 4 秒，擺動仍 72 秒。CI 及 npm run check 通過。

## Decisions
- rex 已試聽收貨並批准合併列車連續版。A-fast 跟車鏡頭 20 米內保持連續風壓與馬達低鳴，避免重複掠過的強弱變化。PR 61 維持關閉。
- rex 2026-12-15：2027 待機日夜照搬 2127 節奏（做法 A），不改擺速；接受擺出去時見到下午或早上海面反光；夜晚海面反光不需處理。
- rex 2026-12-15（討論，未開工）：約一個月後開展（約 2027-01 中），人流未知；不加每人固定秒數，不加自由縮放鏡頭。rex 擔心代入感不足及「選擇 → 城市」連結不夠強，已試過多種方法。Claude 發現：答題時 iPad 選定後約 1.3 秒即出下一題，大屏打印（選定後 0.5–3.8 秒）期間觀眾視線多半在 iPad，未經真人觀察證實。rex 揀咗兩個方向深入討論，未開工：(2) 由四個答案寫出觀眾的「2127 年暮らし」畫像；(3)「你的 4 座＋住民的 5 座」，並在觀眾一票改變多數時告知。兩者都先做 iPad 放行後的結尾頁。rex 跟進：(2) 太長，只用一至兩句，而且要換字眼，不可照抄選項原文；(3) 簡化為結尾固定一句「其餘建築由住民多數票選出」，不送票數、不分情況（rex 等同確認其餘五題用多數票）。Claude 建議用「決まっていきます」令頭幾位客人時亦屬實，並留意「ほかの建物」範圍大過實際投票的五座。待 rex 揀文案及批准開工。

## Evidence
- train-parallel.mp4，使用 train-close/r1/train-0.mp4 首 10 秒畫面，A-fast 離線 WebAudio 混音，旅程時間 40.2–50.2 秒，track 1。見 docs/SOUND_SPOTTING.md J8。
- ~/city2127-evidence/pr65-idle-2127-pace/：idle-day.mp4 及日落、夜晚停頓、日出、正午最遠四張相。

## Next
- 尚未在展場喇叭實測列車低頻。
- 4K 真機睇待機日夜及幀率。
