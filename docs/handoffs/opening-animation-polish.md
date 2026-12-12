# 開場動畫打磨

- Owner rex，2026-12-13，專用 worktree 36a1，分支 `codex/opening-animation-polish`。未經批准不合併。
- 02:30 JST 開工 `7bae4a2a-58c4-4ec4-8f93-f1b62e511e0f`。按 07:30:31 重置校準，07:31 `124461ad-3592-4ca5-a255-48c79651fd9a`，12:31 `0a06436c-288f-45df-adfe-80f89a719cc4`。
- 第一窗口。草稿 `f16c90ad` clean detached，fetch 後比 origin/pivot/2027-2127 落後 2、領先 0。實際 base 及回退點 `6247f3707a4aa2c8f48ce83b17b6298c7d501606`，包含 [pivot](pivot-2027-2127.md) 已驗證 `718fab52` 及 cold-start。新分支起點與 pivot 0/0。回退可直接選用該 base，不改寫共享歷史。
- 真景閘門通過。Chrome 的 cityScene 在 openingSeek(0) 找到 z27-city-fuji/core/mid，子物件數 2/4/4。見本機 ~/city2127-evidence/opening-polish/before/0.json。src/main.ts 在 loadCity2027 成功後才調用 fullCity。
- 範圍按 [review](../OPENING_REVIEW.md)，相機 #37、音效 #39、周邊與道路 #35 #23、時序及 27 座模型凍結。截點取 openingSegments().hero[1]，不含首站移動。
