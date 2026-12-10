# road-audit-tools — Road-audit discovery tools (A1–A3)

Not the 2026-11-04 [road audit and fixes](road-audit.md); these are read-only discovery tools for the current rotation scene.

- Owner: rex (implementation: Claude, project thread «Build road-audit discovery tools»)
- Status: DONE (tools only; no road fixed, by instruction)
- Branch: claude/project-thread-5h7e30
- Base commit: 9964c281 (origin/main, fetched 2026-12-04)
- Last verified commit: see `git log` on the branch (this file lands with the tools)
- Remote availability: origin/claude/project-thread-5h7e30

## Session Git state

- Session starting branch and HEAD: worktree `../city2127-road-audit` on a new branch from origin/main 9964c281 (main checkout left on `codex/q01-shore-interchange`, untouched)
- Last fetched origin/main commit: 9964c281, 2026-12-04
- Local changes present at session start: NONE in the worktree
- Upstream integration status: NOT INTEGRATED (merge nothing to main; owner merges)
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Discovery tools for road problems in the nine-question rotation scene, each finding a small task to fix later: A1 geometry audit, A2 sector sweep contact sheet, A3 DEV pin tool. Fixes are out of scope.

## Completed work

- A1 `scripts/roadAudit.ts` (+ pure checks in `scripts/roadAuditCore.ts`): with a DEV server up, `node --experimental-strip-types scripts/roadAudit.ts [cityUrl]`. Reads road surfaces (materials `road`, `sidewalk`, `urban-fill-street`), markings (`*-seams`, `*-rails`, `*-lines`, `*-guides`, `street-crossing`) and terrain (`landscape`) from `?rotation&nopanel&hour=12&reviewTime=20` and writes `artifacts/road-audit/geometry-findings.md` (checks: join-gap, join-overlap, join-step, zfight, coplanar-layered, float, sunk, footprint, marking-stop, marking-jump, duplicate-tris; tolerances in the file header; join tolerance 0.05 m). `--from=<json>` re-runs the checks on the saved extraction `~/city2127-evidence/road-audit/road-geometry.json`. Lot footprints: `FOOTPRINTS` in roadAuditCore (QUESTION_ROTATION_PLAN §2). Marking ends inside declared STREET_KIT/BOULEVARD gaps and crossings are tagged, not dropped. First run: 738 findings.
- A2 `scripts/roadSweep.ts`: 150 m sectors (rows A… from z −450, columns 1… from x −600), sectors with ≥ 200 m² road; top-down (200 m, north up, near plane 170 m = 0–30 m slice) and street level (3 m over the road point nearest the centre, facing north, 60°). One page load, `cityPose` per view. Output `artifacts/road-audit/contact-sheet.jpg` (52 sectors) and `sectors.json`; raw frames in `~/city2127-evidence/road-audit/sweep/`.
- A3 `src/devPins.ts` in the DEV fly camera (`?showcase`, `?rotation`; use `?rotation&showcase` to reach lots outside the district pan clamp), only with `&pins` or `&pinsAll` (rex 2026-12-10: no pins on the big screen): P drops a numbered pin at the view-centre hit on ground/road finishes (fallback y 0), Shift+P toggles pins, a Japanese one-line note field follows (Enter saves, empty Enter/Esc skips, fly keys work afterwards). Saves through the Vite dev middleware (`vite.config.ts` → `scripts/roadPins.mjs`) into `artifacts/road-audit/pins.json`, `pins.md` and `pins/pin-NNN.jpg`. `node scripts/roadPins.mjs resolve <n> <commit-or-branch>` marks a pin fixed (hidden unless `&pinsAll`); `reopen`, `export`.

## Actual validation results

- Verification status: PASSED (tools), on the branch worktree, 2026-12-04
- `npm test` (includes `tests/roadAudit.test.ts`, `roadPins.mjs --self-test`), `npx tsc --noEmit`, `git diff --check`: see the commit message / thread report.
- Headless Chrome (1600×900): pin drop, note save, WASD after Enter, Esc closes the field, Shift+P hides; demo frames `artifacts/road-audit/demo-*.jpg`. Demo pins were cleared afterwards, so `pins.json` starts empty.

## Next step

Triage `geometry-findings.md` and the contact sheet into pins / small fix tasks. Known noise: env SIDEWALK_NETWORK / BUILDING_PADS overlap the 2127 street kit by design (polygon-offset layers), and float clusters along boulevard-ceramic follow the canal-cut terrain.
