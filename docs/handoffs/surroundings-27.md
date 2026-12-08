# surroundings-27 — Surroundings of all 27 models (Phase A: three samples)

- Owner: rex (visual acceptance); implementation in the project thread
- Status: IN_PROGRESS — Phase A built, waiting for rex's feedback on all three. Do not start model four, do not merge.
- Branch: `claude/project-thread-xueees`
- Base commit: `b6ece74fc88b6f446338e920c229d88ea23f305f` (`origin/pivot/2027-2127`, 2026-12-08)
- Last verified commit: see Validation
- Remote availability: pushed to the same branch name

## Goal and acceptance criteria

Every model's ground grows from its own function and joins road and pavement, with one specific 2127 idea each; a Gemini target comes before modelling. Phase A is an inventory plus Q01-A, Q08-B and Q09-A. Phase B (the other 24) starts only when rex says so.

## Completed work

- [Inventory and defects of the 27](../../artifacts/surroundings-27/INVENTORY.md), [prompts](../../artifacts/surroundings-27/prompts). Targets, before/after frames and videos: `~/city2127-evidence/surroundings-27/`.
- Q01-A `src/q01aHarbour.ts`: mobility. The quay is an apron rising from the promenade; three pod berths flush with the paving. Both sides sweep onto the shore walk; the west corner steps down to the sea.
- Q08-B `src/q08bYard.ts`: material. The forecourt fills the front half of the ring; five bands laid from the bank's own stock; carts take worn chairs to the intake.
- Q09-A `src/q09aCourt.ts`: time. 365 day stones round the hall, months as sectors, seasons at their months, stalls that rise out of the paving. Two festival streets from the avenue to the hall's end stairs; the lawn in three terraces.
- Independent review by the coordinator (first round, before the fixes in `032aa05a`): [verdicts.json](../../artifacts/surroundings-27/verdicts.json), each with its evidence and the fix made. Second round, after the fixes: [recheck.json](../../artifacts/surroundings-27/recheck.json); all named items pass, with the open plaza at the Q01-A door left for rex to judge. Report page: https://claude.ai/artifact/M5REBrxsn3f6JCgbPE8c2X
- Shared: `src/drapedGround.ts` (paving cut to any outline on any height field), `src/routeWalkers.ts` (moved out of q01Station), `Tree.tint` in `src/lotSurroundings.ts`, `userData.laidOnGround` in `src/groundMask.ts` (surroundings that must not turn the city's lawns into paving), and `updateRotationMotion` now skips surroundings whose model is hidden.
- `src/amphibiousShore.ts`: the shore wall opens at the Q01 quay, and the pavilion and islet inside the quay are gone. Shared by Q01-A/B/C.

### Guest anchors

| Model | Old | New |
| --- | --- | --- |
| Q01-A | (-447.42, 1.82, -70.75) | unchanged, on the level deck by the door |
| Q08-B | (567.39, 0.94, -273.03) | unchanged, on the glass band |
| Q09-A | (42.64, -0.35, -323.34), facing the underside of the stand | (42.93, -0.27, -326.25), on today's stone, facing the lawn and the sea |

No resident scene stands on these three lots: Minato is on the AUTO HUB stage, Aoi at the retired farm, Gen, Itsuki and Shino at Q05.

## Important decisions

- Buildings, scale and lots are unchanged. The GLB of Q08-B carried its own plaza sheet, benches and trees (`PLAZA`): surroundings, so removed at load.
- Differences from the targets: no lay-by on Q08-B's ring or Q09-A's avenue (road changes, candidates below); Q09-A's red trees stand at their months in the east instead of the north-west bed.
- Crossing stripes are painted on the Q08 ring and on the avenue at Q09-A. No carriageway or kerb line moved; traffic does not stop at them.
- Candidate road tasks, not done: a lay-by on the Q08 ring by the stop; a lay-by on the avenue at Q09-A; cars that yield at the new crossings; the short AUTO HUB spur at Q09-A, now used as the stalls' drive, has no turning place.

## Actual validation results

- `npm test`, `npm run build`, `git diff --check`: passed 2026-12-08 on the code of `032aa05a`. New check: `tests/surroundings27.test.ts`.
- On the fixed code (`032aa05a`): `scripts/hologramRoom.mjs` for the three ok. `/opening/?timejump&answers=Q01A,Q08B,Q09A,Q07C` run again: in the sampled frames nothing of the new ground shows in 2027; no page error (one 404 in the console, not traced).
- Night (20:00) aerial and anchor views looked at for the three: day stones, guide lines and door lines read, nothing glares.
- NOT RUN: real iPad, 4K frame rate.
- The owner's change sheet (`artifacts/change-review`) is not regenerated: it records accepted looks.

## Next expected step

rex judges the three samples. Then either correct them or start Phase B from the inventory.
