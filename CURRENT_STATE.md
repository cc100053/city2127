## Work
- 2026-12-15 東京 · rex 指示「fix than merge」。cc100053/city2127 https://github.com/cc100053/city2127/pull/63 審查後修正兩點並已合併入 main 6a6a8725（squash，claude/city-clock-2027-day @ 7a2214ed）。①天色過半轉暗（IDLE_DUSK 17.85 時）後客人到場，光線一律向前經黎明，不再倒播日落（gateLight.js homeOffset 加 dusk 參數，結局閘門仍用 19 時）；②idleHour 改單調三次插值，夜間時鐘不再停在 03:00 等關鍵點。npm run check 本機及 CI 通過。

## Decisions
- rex 2026-12-15 授權修正後合併 #63。

## Evidence
- 只有單元測試（tests/idleOrbit.test.ts 新增黃昏到場及夜間不停頓兩項），未在 4K 真機或瀏覽器看夜景擺動。

## Next
- 4K 真機量度待機夜間陰影重繪幀率（光線現在大部分時間每幀都變）。帶 ?hour≠12 時待機一日會疊加偏移，未處理。結局閘門 18.4–19 時抓取同樣會倒播日落，未改。
