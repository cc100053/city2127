# hero-ui-polish — Shared-screen UI polish over the hero city

- Owner: rex
- Status: MERGED (`f7007e9e`, in main and `pivot/2027-2127`; no owner visual acceptance recorded, checked 2026-12-09)
- Branch: `claude/project-thread-a0kewe` (worktree `../city2127-hero-ui`)
- Base commit: c610a27c7d1fc8f6fb5c6fbbc1e0dd5dc5ba0fca (origin/main, 2026-12-04)
- Last verified commit: see `git log -1` on the branch (tests and build run on the committed tree)
- Remote availability: `origin/claude/project-thread-a0kewe`

## Session Git state

- Session starting branch and HEAD: main checkout on `codex/q01-shore-interchange` 25501638 (left untouched); task worktree cut from origin/main c610a27c.
- Last fetched origin/main commit: c610a27c, fetched 2026-12-04.
- Local changes present at session start: NONE in the worktree.
- Upstream integration status: NOT INTEGRATED (owner approval first).
- Pending Git conflicts or synchronization blockers: NONE.

## Goal and acceptance criteria

Polish the overlay UI on the big screen (result card, voice tag, header, attract card) toward an exhibition-grade look. Owner picked direction A (refined HUD) plus B's large guest number and Mincho titles on 2026-12-04, with the venue PC's display scaling set to 100 % for now. Acceptance is the owner's visual approval.

Direction comparison (current vs A/B/C mockups) is in `~/city2127-evidence/hero-ui/` (`sheet-0-now.jpg`, `sheet-A/B/C.jpg`); the implemented result is `sheet-r2.jpg` and `r2/`.

## In-scope files and dependencies

`src/style.css`, `src/hudFrame.ts`, `src/surveyAtmosphere.ts`, `src/voiceLabel.ts`, `src/overlay.ts`, `src/main.ts` (font imports), `package.json` (new deps `@fontsource/zen-kaku-gothic-new`, `@fontsource/shippori-mincho-b1`, OFL-1.1). iPad UI excluded. The choice-link pattern (exact option text in card title and voice tag) is unchanged.

## Completed work

- `--u` unit: 1 px up to a 1920 px viewport, proportional above (4K at 100 % keeps 1920 proportions) for the HUD panels, voice tag, attract and voices cards; survey-mode header too.
- Japanese header 「Mind craft / 選択の積み重ねでつくる都市 · お台場 2127」; English edition line hidden in survey mode.
- HUD chrome reduced to the live mark and top tabs (removed 接続番号/状態/coordinates, node, bars, ring, micro text, 都市応答 strip).
- Result card: large `#N` (Shippori Mincho), context `暮らしの声 · Qxx`, Mincho option title, effect copy, four-beat rail 声が届く → 街へ → 建つ → 暮らし timed to fly-in, change start and reason.
- Voice tag: same smoked glass, kicker + option body, short leader line, clamped left of the card.
- Attract card glass darkened for contrast.

## Actual validation results

- Verification status: PARTIAL (owner visual acceptance pending)
- `npm test` PASS, `npm run build` PASS, `git diff --check` clean (root only; survey/ and module-swap/ untouched).
- Browser captures: headless Chrome 1920×1080 and 3840×2160, `?rotation&nopanel`, Q09-A swap at hour 12 and 21, idle hero day/night. Fonts load from the local bundle.
- Not checked: the attract CTA after the change (capture missed its 50–60 s window), the real venue Windows PC and TV, energy/explore narrations in a live run.

## Next step

Owner reviews `sheet-r2.jpg`. On approval: merge to main, confirm CI, remove the worktree. Possible follow-ups the owner may ask for: a stronger day contrast for the top-left brand, the attract CTA restyle.
