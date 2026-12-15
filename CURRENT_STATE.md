## Work
- 2026-12-15 東京 · rex 選做法 A：2027 待機日夜完全跟 2127 結局閘門節奏。cc100053/city2127 https://github.com/cc100053/city2127/pull/65 草稿 → main 6a6a8725，claude/idle-day-2127-pace @ 840d57b8。idleHour = gateHour（35 秒一日、21:00 停 4 秒），擺動仍 72 秒，刪去 #63 的 IDLE_DAY、WARM、單調插值。npm run check 通過。未合併。

## Decisions
- rex 2026-12-15：取消 12:00 的 60 秒停頓；不要一擺 30 秒；日夜照搬 2127 節奏（做法 A），接受擺出去時見到下午或早上海面反光；夜晚海面反光不需處理。

## Evidence
- ~/city2127-evidence/pr65-idle-2127-pace/：idle-day.mp4（72 秒縮 12 秒）及日落、夜晚停頓、日出、正午最遠四張相。另 ~/city2127-evidence/pr63-idle-day/ 為 #63 版本。

## Next
- 等 rex 睇片決定是否合併 #65。未在 4K 真機看過幀率。
