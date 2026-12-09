# surroundings-27 — Surroundings of all 27 models (Phase A: three samples)

- Owner: rex (visual acceptance); implementation in the project thread
- Status: MERGED into `pivot/2027-2127` on rex's word (2026-12-09 16:08 JST, "merge"): Phase B (all 24) and the Q03/Q07 grid joins. Checks on the merged result: root `npm test`, `npm run build`, `git diff --check`, survey `npm test` pass; a whole time jump (`tj-merge`: Q03B, Q07A, Q05A, Q09C) shows no page error and no new ground in 2027. rex has not picked among the reversible swaps listed below; they stay as built.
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
| 2 | Q01-B, Q01-C | built (`src/q01bLanding.ts`, `src/q01cLine.ts` on the shared `src/q01Apron.ts`), coordinator passed both (2026-12-09); the fixes it asked for are in round `b2-r3` |
| 3 | Q08-A, Q08-C | built (`src/q08aWalks.ts`, `src/q08cPlots.ts` on the shared `src/q08Ring.ts`), coordinator passed aerial and street of both (2026-12-09) |
| 4 | Q07-A, Q07-B, Q07-C | shared ground built (`src/q07Ground.ts`), coordinator passed it in `ground-r1`; the trees in front of the Q07-A headline are thinned as it asked; each model's own idea built to its target (`src/q07Courts.ts`), round `theme-r1`, review open |
| 5 | Q03-A, Q03-B, Q03-C | shared ground built (`src/laneApron.ts`), coordinator passed it in `ground-r1`; each model's own idea built to its target (`src/q03Courts.ts`), round `theme-r1`, review open |
| 6 | Q04-A, Q04-B, Q04-C, Q06-A | Q04-A built and passed (`keep-r1`); Q06-A ground and Q06-A's city defects repaired, coordinator passed them in `shore-r1`; the ideas of Q04-B, Q04-C (`src/q04Courts.ts`) and Q06-A (`src/q06aGround.ts`) built to their targets; Q04-C passed on design (`theme-r2`), its two requests and Q06-A are in `theme-r3`, review open |
| 7 | Q02-A, Q02-B, Q02-C, Q06-B, Q06-C | Q02-C built and passed (`ground-r1`); the ways ashore of Q02-A, Q06-B, Q06-C rebuilt; coordinator passed Q02-A and Q06-C in `shore-r1` and the Q06-B lift in its second round; the ideas of Q02-A (`src/q02aChannel.ts`), Q02-B (`src/bayFlower.ts`), Q06-B (`src/q06bWalk.ts`) and Q06-C (`src/q06cSpiral.ts`) built to their targets, review open |
| 8 | Q05-A, Q05-B, Q05-C | built; coordinator passed Q05-A, Q05-C and the shore, and saw no defects at Q05-B (`ground-r1`) |

Per batch: look at aerial, tour stop, push-in frames and street; Gemini target; shared city defects, then each option; `surroundingsAudit.mjs` from the frozen poses (Phase B "before" is the round `start-b`); `npm test`, build, hologram check, time jump with 2027; hero and idle when shared code changed; coordinator review; commit and push.

Shared tools: `src/groundKit.ts` (layers, walls and props on one height field), `src/q09Crossing.ts`, `seatPeople` in `src/routeWalkers.ts`. The service drive off the avenue stays on the Q09 lot (rex 2026-12-05) as a flush, kerbed surface.

Batch 2 as built (world metres; station GLB (gx, gz) is world (-445 + gx, -110 + gz), paving at 1.8, sea at -0.8):

- The old tray (`q01Quay`, `quayLife`, `q01Walkers`, the unused shore bridge) and `tests/q01Surroundings.test.ts` are gone; `tests/surroundings27.test.ts` walks the new routes. Guest anchors of Q01-B and Q01-C did not move.
- Q01-B: a flight of 11 steps leads straight to the doors; west of the planted divider (from (-455.6, -42.4) to (-438.4, -26.4)) the step-free way climbs no steeper than 1:12 (asserted in the test) and runs along the hall to the doors. Café tables on the level. Seven sea steps run round the west corner and along the west side; floating landing at x -487..-483, three copies of the station's boat at 0.74 scale, one on a 64 s round.
- Q01-C: glass strip x -447..-441, z -66..-27, and a second one along the west side (x -471..-466.5, z -106.5..-73.5), because the station hides the first from the tour stop (both on the paving's 1.5 m grid, or the cut corners show); trench floor 1 m under the paving, above the sea. A train passes under it every 18 s.
- Coordinator review of batch 2: both pass; asked for the steps and the 1:12 slope above, a calmer timber on Q01-B, and a Q01-C street view without a head in front of the camera. Rule for every later model: no walker or standing person within 2 m of a review or tour camera or the guest anchor.
- Q09 follow-ups from the batch 1 review: softer room roofs, review camera `court`, and the court no longer dips under the promenade slab (a ragged pale sliver at its edge).
- Checked: full `npm test` and `npm run build` pass on the batch before its last changes (second strip, track, softer roofs, court edge); after those, `tsc` and `tests/surroundings27.test.ts`. The next full run covers them.
- The shared `bike-rack` prop was four black panels; it now draws four bikes, wherever the city uses it.

Batch 3 as built (GLB frame: origin the lot centre, +z the front, bearings atan2(z, x); the world bearing of the front is -2.193 rad):

- Shared: `src/q08Ring.ts` holds the ring's heights, the five crossings and the dropped kerbs (moved out of `q08bYard.ts`). `q08Streets` no longer paints a zebra on the footpath inside the kerb.
- Q08-A: the plaza slab hung 0.9 m over the ring's lawn. The lawn now rises to its rim, and walks from the gates fall 1:19 to the crossings. rex's V1 layout stays; the plaza, its band and its threshold take one stone. The model's power grooves ran out past the slab; they are cut at load where they meet the copper ring (r 56.2), which feeds every walk. The sixth gate has no crossing, so its walk ends at a round of warm seats in the lawn.
- Q08-C: the GLB's `HILL_PLAZA*` nodes (lawn disc, stub paths, trees) are removed at load. Level out to r 72.7, then 1:20 to r 88.5; 24 edged plots in two rings, ripening by falling bearing from the feed walk. A soil bar, waiting chairs and tables stand on the wide level by the tube.
- Guest anchors of Q08-A and Q08-C did not move.
- Checked: full `npm test`, `npm run build`, round `b3-r1` (Q08-A, Q08-B, Q08-C), push-in videos. Not yet: hologram, time jump, 4K, real iPad.
- Batches 4 to 8: 17 target prompts are in `artifacts/surroundings-27/prompts`. Their images wait for rex: the browser upload refuses `~/city2127-evidence/surroundings-27/start-b` until rex adds the folder or says the frames may be copied. Until then only the keep-layout models' defects and edges (Q02-C, Q04-A, Q05-A, Q05-B, Q05-C), then city defects and connections of the rest.

The keep-layout models as built (rex's picked layouts stay; no Gemini target, because nothing new is designed):

- Q02-C (`src/fusionSurroundings.ts`): a front walk in the block stone along the land side joins the block walks and the west street; the gate ramp (1:7, for vans) and a van crossing land on it. `paveMaterial(material, key, walks)` in `src/groundMask.ts` lays such a walk in the same pattern as the block walks; reuse it for connections.
- Q04, all three (`src/q04Court.ts`): the blank white disc of the old sharing district is a neighbours' court flush with the block paving. Its Meter people are cleared (`setCourtKeep` 0).
- Q04-A (`src/q04aTerraces.ts`): the same three terraces with drawn outlines instead of grid steps; the two scraps beyond the loop walk are gone; the loose slab on the lawn is a walk to the next block walk. The bent grey piece (`westHomesFrontage`) is no longer added.
- Q05, all three: `build_park_surround.py` runs the ring walk in under the plinths' rims (an open slot 0.8 m deep lay between them), opens the kerb lip where a way lands, and makes the north-west link a fan in the walk's own stone, 1:12.5 to the shore paving. `park-south-drive` stopped on the lawn 5 to 9 m short of the seaside walk; a landing closes the gap and the walk's lit edge opens there (`PARK_SOUTH_LANDING`). The drive itself did not move.
- Q05-A and Q05-C (`src/q05Garden.ts`, on `src/meshIslands.ts`): one tree in the middle of the Q05-A street view moves 2.8 m; the block hedges with loose leaves on the two near lawns and the raised bed of Q05-C are cushions in frost white and green. The GLBs are unchanged, so the iPad holograms keep the old planting.
- After the `keep-r1` review: Q02-C's front is a working one (striped cable trench covers, cabinets, hatched keep-clear box, a service van, two crew; no trees or benches). The waterfront walk has slab joints, drawn in its material along the whole shore (`slab` in `extrudeShore`); separate joint strips flickered and crossed in the bends. `q05GateLawn` is one whole lawn beside the gate instead of a ragged patch on bare ground.
- Whole city: `paveUnderStructures` no longer paves under hidden (zero-scaled) instances, which left round grey patches in the walks.

Q07 shared ground (`src/q07Ground.ts`, platform (u, v): u along the avenue, v towards it): the platform lay like a tray 17 cm over the block, with a 50 cm ditch to the avenue. Its stone now runs up to the avenue footway along the whole front and down to the block on the other sides, no steeper than 1:12 at the sides. Trees stand in pits (`Q07_PITS`), left out where the three cameras look in; nobody stands or walks in the four raised beds. The round garden pavilion west of it stands on the stone's corner.

Q03 shared ground (`src/laneApron.ts`, laid in `drawerHousingAccess`): the loop lane and its drive stood up to 38 cm over the block on both sides. The block's own paving now climbs to the lane at 1:12.5 and lies level inside the loop; the lane did not move. The three loose planters in front are gone (one filled the Q03-A street view). Q03-B loses its orange pavement and back footpath, two trays laid on the block. In Q03-C a resident stood on the eave's roof (`src/terraceLife.ts`) and one strolled on the lane.

Q03 and Q07 ideas (round `theme-r1`): `src/q07Courts.ts` and `src/q03Courts.ts`, hung under each building. Choices the owner may want to undo:
- Q03-A's two cars now roll 10.4 m out instead of 6, over the lane to a lit stop on the forecourt (`src/rotationMotion.ts`); the bay lights from the drawer's way down until the car is back.
- Q03-B and Q03-C have raised crossings: the lane's surface comes up 12 cm to the deck under each, with 1.4 m ramps for the cars, which follow it. The lane's line does not move; they show only with their house.
- The block's paving in front of Q03 lies at about -0.05, not -0.35: the first Q03 ground read only the lane's rise, so guest A stood 21 cm in the ground, and Q03-B's people and props beyond the rise stood below the paving. `q03Ground` now holds the sampled terrain.
- A Q07-A walking route went through a market stall; moved, and `tests/surroundings27.test.ts` now checks the routes of all six.

Q04, Q06 and Q02 ideas (rounds `theme-r2`, `theme-r3`, `theme-r4`). rex agreed on 2026-12-09 to copy the renders for Gemini, so every target exists. Choices the owner may want to undo:
- Q04-B's kitchen gardens replace the raised lawn terrace rex approved on 2026-12-05; only its square stays (`q04bSquare`).
- Q04-C's lift doors start 33 cm under the paving (measured). The paving runs level into the car and flush sills mark the doors; no ramp was cut, because the terrain mesh is shared.
- Q06-A: a gap in the model's guard rail, and in the track locks under the new deck; no bogie reaches it in the ±15° swing.
- Q06-C: the island's lawns and 232 trees are gone. After the `theme-r3` review (design passed, street view too empty): a low grass band and an outward-facing windbreak bench by the hall in the fields, low shrubs in all bands; the walkers no longer pass through the hall's own benches, planters and lights (`Q06C_FIXED`).
- Q02-A: the model's scattered deck trees and guide lines are gone, and the kerb that crossed the pool. `hydroTerrace` used to fill half the pool above its water with the sea-wall block; it now goes round the pool.
- Q06-B: between the two landings the reed shelves of the shared shore are covered by steps, only while Q06-B stands.
- Q02-B: the yellow cable buoys are gone; the platform's railing opens for the service walk.
- Coordinator verdict (2026-12-09): all 24 pass. Final checks on `58215906` (pivot `f1bff5a5` merged in, whole 2027 city): root `npm test`, `npm run build`, `git diff --check` and survey `npm test`, `npm run build` pass; three whole time jumps (`tj-r4` to `tj-r6`: Q02A, Q04C, Q06A, Q07A / Q02B, Q03B, Q04B, Q06B / Q03C, Q05C, Q06C, Q07B) and the idle screen at 0, 45 and 135 s: no page error, no new ground in 2027. A frame seeked straight to the start or end shows the 2127 city's shadows on the 2027 sea until the shadow map redraws (`shadowHz`); it does not happen in playback. Hologram check ok for all 24; push-in videos of all 24 in `video-final`, no new defect.
- 4K, headless Chrome on the dev Mac (Apple M6), `scripts/perfBaseline.mjs --size=3840x2160`, pivot and this branch alternately, twice each (`~/city2127-evidence/surroundings-27/perf`): 2027 hero 60.1 both; 2127 hero 30.8 → 29.4 fps (draw calls about 2,550 → 2,920); ride t=4 34.4 → 33.9, t=7 36.6 → 35.7, t=11 50.8 → 50.7. Not measured: tour close-ups, the venue PC, a real iPad.
- Next step: rex's acceptance and decisions; then merge into pivot on his word.

Review round `ground-r1`: Q02-C, Q03-A/B/C, Q05-A, Q07-A/B/C. The whole time jump (`tools/tj.mjs`, Q07A, Q05A, Q02C, Q04A) and the idle screen at 0, 45 and 135 s were looked at in round `tj-r1`, on `ac700743`, before the Q03 ground: no new ground in 2027, no page error. At the Q02-C stop two walkers hid the guest; nobody walks there now (not recorded again).

Round `shore-r1` (connections that need no target):
- Q06-A: two old sharing courts stood on the moved lot, one cutting through the track; they go while Q06-A stands (`Q06A_COURTS` in `src/lotRuntime.ts`). The half-buried mint disc is now block paving falling to the block. The gate that led to the track's railing is gone from the moved lot. There is still no way over the track: its base is 1.31 m high from r 39 to 46.5 and the first seat step inside is at about the same height, so the entrance is to be built with the target. The Q06-A guest keeps its place, y .11 → .045 (it floated).
- Q06-B (`Q06_B_PIVOT`), Q02-A (`HYDRO_WALK`) and Q06-C (`Q06C_PIER`): each passes over the shore walk's raised kerb and ends flush on the paving. The Q06-C pier used to run into the Q02-A island and end in the trees; it now continues the island's south-east path with one turn, and the old main path ends in a railed lookout.
- `src/amphibiousShore.ts`: windows on the shore rooms, shrub mounds in place of green drums on the islets.
- Looked at on `35248982`: 30 frames each of two time jumps (`tj-r2`: Q07A, Q05A, Q02C, Q03C; `tj-r3`: Q06A, Q02A, Q04A, Q01A) and the idle screen at 0, 45 and 135 s. No page error, no new ground in 2027, and the Q02-C guest is in clear view. Hologram turn check ok for Q02A, Q02C, Q03A–C, Q06A–C, Q07A–C.
- Push-in videos on `0efc0e5a`: `video-shore-r2` in the evidence folder, for Q02A, Q02C, Q03A–C, Q06A–C, Q07A–C; five frames of each looked at, no new defect seen.
- Open for rex, not built: the Q02-A pool and the edge of the Q06-C island overlap when both stand (lots are frozen); the surveyed paths lie up to 17 cm over Q06-A's ground floor on its north side, behind the track.

### Grid joins at Q03 and Q07 (rex 2026-12-09, branch `claude/project-thread-okxc25` from `c5cb88ac`)

rex: at Q03 and Q07 the street's square grid does not match the building, so the ground looks cut off; the joins with the block need redoing. Causes: the Q03 houses stand square to the world while the block grid is turned 35.6°, and the lot's no-street square (axis-aligned, centred 3 m off the plan) cut every walk and slab joint on a diagonal. The Q07 platform lies on the grid's axis but mostly beyond the district edge, where the shader ignores the mask, so backdrop walks and the boundary avenue ran under its stone.

- `PRECINCTS` in `src/groundMask.ts`: one walk round each lot in its own frame, 0.64 of a block walk's cross-section (lane 1.8 m half, footway 3.5 m half). Inside its centreline the grid walks and the loop streets stop, so they end in it (as at the Q04 loop), and the slabs are laid square to the lot, whole from the walk's inner edge. The Q03 lot no longer paints its no-street square (`odaibaScene.ts`). `onLoopStreet` knows the precinct walks. The Q07 walk's front side lies under the avenue, so its sides meet the avenue footway.
- Q03 courts (`field` in `src/q03Courts.ts`): the stone is cut to the outline with a flush 0.4 m edge course in the kerb colour, instead of whole slabs ending in teeth. The raised crossings lose the pale wedges beyond the lane; the walk's sides fall to the court in the court's own stone.
- Q07 (`Q07_SIDE_WAY` in `src/q07Ground.ts`): the side rows of tree pits open at v 18.1 on both sides (a walker on the Q07-C route went through the pit there). Q07-C's old street runs on through that gap to the stone's edge, where the precinct walk takes it.
- Not changed: buildings, lots, scale, guest anchors, the modelled lane and drive, carriageways. The boundary avenue still crosses the grids at its angle west of Q07 (the district edge); with the new walk the wedges there end in it.
- Reversible: the precinct walk's width (`PRECINCT_SCALE`), the Q07-A/B gap in the tree rows.
- Checked on the first commit of this branch: root `npm test`, `npm run build`, `git diff --check` pass; a whole time jump (`tj-grid`: Q03A, Q07C, Q02C, Q04A) and the idle screen at 0, 45 and 135 s show no new ground in 2027 and no page error. Frames: `grid-before` (top and side views at `c5cb88ac`), `grid-r1`; boards `report/grid-r1`; push-ins `video-grid-r1`. Not run: hologram check (no model changed), 4K frame rate.
- Open: west of Q07 the boundary avenue and the grid walks still meet the precinct walk in wedges (the district edge itself); review waits for the coordinator and rex. No merge into 7039ju or pivot without rex.

Guest anchors moved in Phase B (x, y, z):

| Model | Old | New | Why |
| --- | --- | --- | --- |
| Q09-B | 40.23, -0.35, -324.91 | 37.4, -0.23, -332.6 | the stage rolls through the old place |
| Q09-C | 35.67, -0.35, -327.98 | 37.2, -0.23, -330.7 | the old place lies inside the plot kept clear for the next room |
| Q04-A | -408.42, 0.3, 135.17 | -408.42, 0.1, 135.17 | height only: the old disc is gone, the guest stands on the paving |
| Q03-A | -106.21, -0.09, 61.57 | -106.21, -0.05, 61.57 | height only: on the forecourt |
| Q03-B | -102.98, 0.03, 66.85 | -102.98, -0.08, 63.7 | the old place was in the cars' lane |
| Q03-C | -108.66, -0.02, 65.4 | -108.66, -0.065, 63.8 | the old place was on the lane's edge |
| Q04-B | -419.07, 0.3, 132.8 | -419.07, 0.09, 132.8 | height only, as above |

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
