# surroundings-27 — Surroundings of all 27 models (Phase A: three samples)

- Owner: rex (visual acceptance); implementation in the project thread
- Status: PAUSED (2026-12-08 23:55 JST, rex: the 2027 full-city merge goes first; the coordinator says when to resume) — Phase A accepted by rex 2026-12-08. Phase B (the other 24) runs in its own thread; see [Phase B checkpoint](#phase-b-checkpoint). Do not merge without rex's word.
- Branch: Phase A `claude/project-thread-xueees` (closed at `b8d15959`); Phase B `claude/project-thread-7039ju`, branched from it
- Base commit: `b6ece74fc88b6f446338e920c229d88ea23f305f` (`origin/pivot/2027-2127`, 2026-12-08)
- Last verified commit: see Validation
- Remote availability: pushed to the same branch name

## Phase B checkpoint

5-hour usage resets (JST): 2026-12-09 00:30, then about 05:30 and 10:30. Started 2026-12-08 22:52 at 38 % of the window and 30 % of the week. Base `b8d15959`.

**Principles from rex's Phase A feedback** (P4 to P6 in [SCENE_TASTE_LOG](../SCENE_TASTE_LOG.md)):

- Approved, repeat: ground that grows from what the building does; one named 2127 idea per model; a continuous shore; paths in the court's own stone with its joints running through; lawn up to the post.
- Rejected, avoid: broken roads, blocks cut off at the sea, crossing paths, brown or pale strips laid on top, grey patches round posts, the same solution twice.
- City defects in a model's cameras are repaired with it, once per lot, before the ground of each option. Moving a carriageway or traffic lane stays a candidate task.
- My reading, not confirmed by rex: Q02-C, Q04-A, Q05-A and Q08-A keep the layouts rex picked; only edges, connections and city defects change.

**Order and state** (idea and scope per model: [PHASE_B.md](../../artifacts/surroundings-27/PHASE_B.md))

| Batch | Models | State |
| --- | --- | --- |
| 1 | Q09-B, Q09-C | built (`src/q09bCourt.ts`, `src/q09cCourt.ts`), coordinator passed both in the second round `b1-r2` (2026-12-08); rex has only been sent the first round |
| 2 | Q01-B, Q01-C | targets made; shared apron split out (`src/q01Apron.ts`), B and C not modelled: they still show the old quay |
| 3 | Q08-A, Q08-C | prompts written; Gemini returned errors, retry |
| 4 | Q07-A, Q07-B, Q07-C | not started |
| 5 | Q03-A, Q03-B, Q03-C | not started |
| 6 | Q04-A, Q04-B, Q04-C, Q06-A | not started |
| 7 | Q02-A, Q02-B, Q02-C, Q06-B, Q06-C | not started |
| 8 | Q05-A, Q05-B, Q05-C | not started |

Per batch: look at aerial, tour stop, push-in frames and street; Gemini target; shared city defects, then each option; `surroundingsAudit.mjs` from the frozen poses (Phase B "before" is the round `start-b`); `npm test`, build, hologram check, time jump with 2027; hero and idle when shared code changed; coordinator review; commit and push.

Shared tools: `src/groundKit.ts` (layers, walls and props on one height field), `src/q09Crossing.ts`, `seatPeople` in `src/routeWalkers.ts`. The service drive off the avenue stays on the Q09 lot (rex 2026-12-05) as a flush, kerbed surface.

**Resume here** (paused 2026-12-08):

1. Compare the branch with the merged 2027 city first: the shore, Q01 and Q09 files may have moved under it.
2. Run the full `npm test`, `npm run build` and the hologram check: the runs on the batch 1 code were stopped unfinished at the pause. On the pause commit only `tsc`, `tests/surroundings27.test.ts`, `tests/q01Surroundings.test.ts` and `git diff --check` ran, all passing; Q01-A was compared by eye from the aerial and anchor views and looks the same.
3. Small Q09-B follow-ups from the review: soften the room roofs (`cloths` in `src/q09bCourt.ts`) about 20 % toward the hall's palette; the street camera stands between the stage and the tea room, so move it back if only reviews use it, else pull the nearest two rooms back about 2 m.
4. Model Q01-C, then Q01-B, with `layApron` and `apronOutline` from `src/q01Apron.ts` (plan below; `layApron` with other `treads`, `reach` or `deck: false` is not tried yet). Then batch 3: the Q08-A and Q08-C targets need a Gemini retry.
5. Not checked on any Phase B code: time jump, 4K, real iPad, load time and fps.

Batch 2 plan (measured 2026-12-08, world metres; station GLB (gx, gz) is world (-445 + gx, -110 + gz), paving at 1.8, sea at -0.8):

- Done: the shared apron is out of `src/q01aHarbour.ts`. Still to do: `q01Quay`, `quayLife`, `q01Walkers` and `tests/q01Surroundings.test.ts` retire with the old tray once B and C are built.
- Q01-C: own paving x -460.4..-429.6, z < -68.5, so A's 1:14.5 apron fits as it is. The quay's hole was cut to x -427 and left a 2.6 m slot of water along the east side: close it. Glass ribbon x -443.6 from the shore to the doors, lit windows running under it, two rows of trees and long benches. Keep the green shore; the target paved it over.
- Q01-B: own paving x -471..-419, z -128..-42, hall front z -40.5; the outline is a U round it (its canal must stay open). The shore is only 13 m from the hall at x -419 and 21 m at x -440, so: a slope (about 1:11 at the middle) west of x -438, a flight of 11 steps parallel to the shore east of it, a planted bed with three trees between them. Sea steps on the west sweep down to about -0.3, a floating landing near (-477, -11), small boats cloned from `q12b_boat_docked`.

Guest anchors moved in Phase B (x, y, z):

| Model | Old | New | Why |
| --- | --- | --- | --- |
| Q09-B | 40.23, -0.35, -324.91 | 37.4, -0.23, -332.6 | the stage rolls through the old place |
| Q09-C | 35.67, -0.35, -327.98 | 37.2, -0.23, -330.7 | the old place lies inside the plot kept clear for the next room |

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

### City defects in the camera views (rex 2026-12-08)

rex's rule: changing a surrounding includes repairing the city's own defects that its cameras see (broken roads, blocks cut off without a sea front, messy roads). It applies to every later model.

- `src/shoreBank.ts`, `src/layout.ts` (`eastShore`, `westShore`, `shoreLine`): ground, sea wall, parapet, walk and tidal steps follow one line from the north-east corner to the west coast. The old 20 m staircase, spikes, notches and the water behind the shore are gone, also at the bends outside the three views.
- `src/bayGarden.ts`: the crossing paths west and north of Q09-A (the district mask and the backdrop grid met there) are a garden with one branching walk; the east side by Q08 has ground, walk, trees and planted beds up to the sea.
- `src/odaibaScene.ts`: groves keep off the shore, palms keep out of the Q01 quay entrance. `src/q08bYard.ts`: no grass slivers at the hall's corners.
- `src/bayContext.ts` (`ariakeCoast`): the land across the bay, in the Q08 stop's own view, ended in a straight side and square corners; its coast now winds.
- Landings on the new shore, swept for every A/B/C option: no shore pavilion inside the Q02-C yard (`inFusionYard`) or on a water room's bridge, those bridges ramp down to the terrace instead of stopping 12 m out (`src/skyways.ts`), and no Ariake block stands against the viaduct.
- Independent review by the coordinator (2026-12-08, stills of `baf8a1db`): Q01-A shore, Q09-A corner, Q08-B sea side and the far coast pass; the Q09-A garden walks partial, the Q01 forecourt edge to check. Follow-up: narrower, quieter garden walks (one walk, one branch); the forecourt has paving courses and a kerb on its land edge; the seaside boardwalk that stopped on a lawn there bends onto the waterfront walk (`promenadeTails`).
- The shore also shows in the 2027 city. No road lane or building moved.
- The white Z in the bay north-west of Q01 is a surveyed breakwater, left as it was.

### Surfaces that match what they lie on (rex 2026-12-08, second feedback)

rex: most is handled; as an example of the detail wanted, Q09-A's brown way looked laid on top, and a canopy post stood on grey paving cut out of the lawn. Applies to every later model: a new surface takes the stone, joints and edges of the ground it crosses.

- `src/q09aCourt.ts`: the ways are the court's stone a shade warmer, in courses on the year's rings; rings and month bars run through them; they start at the stair feet, bend smoothly and are cut flush at the avenue and the promenade. Month sectors follow the court's edge with a stone margin instead of stopping in steps (`keep` in `src/drapedGround.ts`). One of the two flush stall slots, which straddled a way, is gone.
- Independent review by the coordinator (stills of `c5ccec15`): sea way and post pass; avenue way partial. Follow-up, not reviewed again: the ways' edge lines are thinner and closer to the stone, and February's corner cut off beyond the avenue way takes March's stone.
- `src/districtMeters.ts`: the promenade canopy posts are one instanced mesh, so the ground mask took them for a building and paved 4 m round each. They now skip the mask and stand on a small round foot; the lawn runs up to it. This applies to every promenade canopy in the city.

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
- Shore repair, code of `baf8a1db`: `npm test` (with the new `tests/shoreBank.test.ts`), `npm run build`, `git diff --check` passed 2026-12-08. A full time jump completed, the 2027 hero and both ends of the idle arc looked at before and after; the same untraced 404. `scripts/hologramRoom.mjs` ok for the three on `7b8fee7a`. No car route crosses the garden or the shore.
- Cost, headless on this Mac only: city ready about 39 s against 36 s before, 3.1–3.2 fps against 3.4.
- Review follow-up `24ec38a3`: `npm test`, `npm run build`, `git diff --check` passed; the three push-ins looked at in ten frames each. The time jump and idle frames were not repeated after it.
- Frames: `shore-r2` (day), `shore-r2-night`, `video-r2` in the evidence folder; the version rex judged is `after-r2`.
- Blending round: `npm test`, `npm run build`, `git diff --check` passed 2026-12-08; Q09-A day and night views (`blend-r3`, `blend-r3-night`; before: `shore-r2`) and the next stretch of promenade looked at. The time jump, hologram check and videos were not repeated.
- Capture helpers for the next thread (they expect the preview on port 5180): `tools/` in the evidence folder: `who.mjs` names what a pixel shows, `shot.mjs` takes any pose, `push.mjs` and `vid.mjs` record video, `report3.py` built the report page.
- NOT RUN: real iPad, 4K frame rate.
- The owner's change sheet (`artifacts/change-review`) is not regenerated: it records accepted looks.

## Next expected step

rex accepted the three on 2026-12-08 and had the feedback written to `docs/SCENE_TASTE_LOG.md` (P4 to P6). rex gave the go for Phase B in a new thread; the merge still waits for rex. Start Phase B from the inventory, repairing the city defects in each model's views as well.
