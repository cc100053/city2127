# q08a-calendar-hall — Q08-A calendar hall (Blender model)

- Owner: noifex
- Status: IN_PROGRESS (model DONE and on main: owner approved the previews 2026-12-01 «はい»; runtime opening and people TODO below)
- Branch: `asset/q08a-calendar-hall` (worktree `../city2127-q08a`)
- Base commit: `6f0e656f7c8dd0794328c0ca0cd7f0bc46373c7c` (fetched `origin/main`)
- Last verified commit: `cb9a5a16` (task branch); merged to main as `f79dee5a`, checks rerun on the merged tree
- Remote availability: `origin/asset/q08a-calendar-hall` and `origin/main`

## Session Git state

- Session starting branch and HEAD: new worktree from `origin/main` `6f0e656f` (= the Q06-A integration); the owner's `city2127/` checkout stays on `docs/q06-prompts` with unrelated uncommitted work, untouched
- Last fetched origin/main commit: `1017da46` (fetched 2026-12-01 before commit; 29 commits past the base, none in `asset/models`)
- Local changes present at session start: NONE in this worktree
- Upstream integration status: merged into main 2026-12-01 (`f79dee5a`, `--no-ff` over `origin/main` `1017da46`)
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Build Q08-A from `.dream-loop/q08a/Q08-A_Design.md` v1.0 (not in Git; target `.dream-loop/q08a/target.png`, original `~/Downloads/開く壁、彩る未来会堂.png`) as a reproducible Blender asset: build script, `.blend`, `.glb` exported open, a review script that also sweeps the walls and chains every 5° for clashes and measures the plan, previews, GLB reimport check. Open plan ≤ 48 × 40 m, height ≤ 40 m. Site, `rotationLayout.ts`, close-up, captions and people are out of scope.

## In-scope files and dependencies

- `asset/models/q08a-calendar-hall-2127/build_calendar_hall.py`, `review_calendar_hall.py`, `q08a-calendar-hall-2127.blend`, `.glb`
- `asset/models/LIBRARY.md` Folders row
- Shared `geo_helpers.py` (`T`, `bbox`, `bsolid`, `bsurface`, `lathe_z`), module `ell` (unchanged)
- Blender 5.2.2 LTS headless for deliverables; live MCP session for iteration

## Completed work

- Building only (owner rule): no people, stalls, trees or plaza; previews on a plain world colour without a ground plane. Streamers, flags, stage plinth, hinges, towers and counterweights are part of the building.
- Stage plinth 36 × 12.4 × 2 m (oak top, stone sides), landings to the towers and under the screens, 12-step stairs on both sides of each tower with handrails.
- Hinges: Ø 1.2 m polished pins along both long edges (axis Y ±6.2, Z 2.2), five dark bearings each at X −14 / −7 / 0 / 7 / 14 (moved off ±8 so they miss the aisles); the walls are notched over the bearings (rows 0–1, 1.2 m wide) so the bearings can wrap the pin without meeting the wall.
- Walls 35.6 × 13 × 1.8 m: 14 rows cut into the inner face, level at 25° (0.82 m treads, 0.38 m risers, 0.35 m deep), five colours in turn, white risers, grey aisles at X ±9; railings upright when open (the top one stops at X ±16.6 and the end ones at 11.4 m up the wall to leave the chain lugs clear); diagonal joints outside; chain lugs at the top outer corners (X ±17.3, 0.4 m above the top edge).
- Towers 4.5 × 4.5 × 24 m at X ±21: white frame with ring beams and X braces, aqua / mint / pearl tiles, a glass slot on ±Y onto a dark shaft and the counterweight; 19 m steel beam with knee braces, winch drums (Ø 1.6 m, on the hall side of each beam end), cap, flag pole to 31.6 m.
- Roof 40 × 10 m, crowned 16.4–17.0 m, silver top, lighter underside, 20 cool-white downlights; four pairs of straight Ø 0.35 m columns at (±16, ±4.5). End glass screens at X ±18.4 with mullions and a double door each.
- Runtime nodes and the `pose(n, s)` helper that re-poses walls, re-lays chains and streamers and moves the counterweights; link template for the runtime InstancedMesh.

## Actual validation results

- Verification status: PARTIAL (Blender only; application NOT INTEGRATED)
- Date and checked commit/worktree: 2026-12-01, staged tree of the commit that adds this file on `asset/q08a-calendar-hall` over `6f0e656f`
- Commands/manual checks and results:
  - headless build: 37,232 tris, GLB 1,333,888 bytes
  - `review_calendar_hall.py -- --sweep`: walls and re-laid chains at 90, 85 … 25° (14 angles) — no triangle overlap with any other part (hinge pins excluded as the pivot; chain contact within 0.9 m of drum and lug is the attachment); chain ends on the drum lower edge and the lug eye at every angle (offset 0.0 m); open 46.92 × 38.56 × 31.97 m (X −23.45…23.47, Y ±19.28), closed 46.92 × 19.76 m; plan within 48 × 40 and height within 40: yes
  - `review_calendar_hall.py -- --check` (empty-scene GLB reimport): root `Q08A_CALENDAR_HALL`, 34 meshes, 33 materials, 37,232 tris; open bounds as above; all runtime nodes present (walls, 4 chains, 4 streamers parented to their chains, 4 drums, 2 counterweights, 2 flags, link template); wall origins (0, ±6.2, 2.2), rotation X −65° / +65°; drum origins (±19.8, ±8.9, 24.8); link template 96 verts / 96 tris at (0, 0, 1); cloth materials double-sided
  - root `npm ci` + `npm ci --prefix survey`, `npm test`: exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 58 folders)»; `npm run build`: exit 0; `git diff --check`: OK
- Evidence/environment: `~/city2127-evidence/q08a-calendar-hall/r1/` (main, closeA, closeB, top, state_closed / sea_half / moment / open, states.png; outside Git); records published with `scripts/publish-evidence.mjs`: [states](../../../artifacts/q08a-calendar-hall/states.jpg) (closed / sea half / target moment / open), [main](../../../artifacts/q08a-calendar-hall/main.jpg), [closeA](../../../artifacts/q08a-calendar-hall/closeA.jpg), [closeB](../../../artifacts/q08a-calendar-hall/closeB.jpg), [top](../../../artifacts/q08a-calendar-hall/top.jpg)
- Integrated commit and checks: `f79dee5a` (main had moved 29 commits past the base, none in `asset/models`): root `npm test` exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 58 folders)»; `npm run build` exit 0; `git diff --check 6f0e656f..f79dee5a` OK
- Changes since verification: NONE

## Known issues and blockers

- Application verification: NOT INTEGRATED. Three.js appearance (pastel seat colours under the city's tone mapping, transparent glass sorting), FPS, the runtime chain InstancedMesh and fresh-clone rebuild: NOT RUN.
- From the main camera the white risers face the viewer, so the open stands read as coloured stripes rather than solid colour bands (the design keeps risers white).
- The walls hold at 25° on chains and hinges only (design fiction, no props).

## Important decisions

- Deviations for owner review: chain lugs stand 0.4 m above the wall top at the outer corners, because a chain fixed on the corner itself cuts through the wall top when open (its slope is flatter than the wall's top face); walls notched over the bearings so the bearings can hold the pin; bearings at X ±7 / ±14 instead of ±8 / ±16 to miss the aisles; drums mounted on the hall side of each beam end (X ±19.8) because a drum at the beam's own X would sit inside the beam; flags stream toward the sea (+Y) so the open plan stays under 48 m (streaming +X put the east flag at X 27.4); tile colours a touch deeper than the hex values so the towers read as tiled; main camera ≈ 29° down (the design's ≈ 30°), high enough that the sea stand shows over the half-open front wall; closeB rendered fully open.

## TODO: wall opening (runtime, not started)

Do this in the placement round with a runtime module like [src/reverseAc.ts](../../../src/reverseAc.ts) (Q08-A_Design.md §5):

- [x] On entering A: sea wall 90° → 25° over 2–10 s, front wall 3.5–11.5 s (ease in/out) by rotating `q08a_wall_n` / `_s` about X from 0 to ∓65°; afterwards and on reload, show open. No looping.
- [x] Every frame re-lay each chain from its drum's lower edge to the wall lug with `q08a_chain_link` as an InstancedMesh (pitch 0.48 m, alternating 90°), adding or removing links; hide the template.
- [x] Turn each `q08a_drum_*` about its X axis by the change in chain length; move `q08a_counterweight_*` between Z 18.5 (closed) and 4.5 (open).
- [x] Sway streamers and flags gently; reduced motion shows the open frame only.

## TODO: people on the stands and stage (placement round, not started)

Owner request (2026-12-01): place a set number of people with the hall. Per Q08-A_Design.md §7 they stay out of the GLB: simple coloured person templates, instanced at runtime. Reuse `pedestrians()` in [src/mobility.ts](../../../src/mobility.ts) (shared capsule figures; `gait(i, …, seated)` with seated 1 folds the legs) as one more fleet rather than a new figure.

- [x] Count: a fixed set, provisional start ≈ 600 in all — sea stand ≈ 400 (about half its seats; the target shows it full), front stand ≈ 200, band 5 and 6–10 dancers in the middle of the stage, a few walking up the aisles and the tower stairs. Settle the final number by measured FPS in the city close-up.
- [x] Seats: 14 rows a stand, each 33.2 m of seating (X −17.8…17.8 less the aisles), ≈ 60 people a row at 0.55 m, ≈ 840 a stand. Leave clear: the aisles (X ±9, 1.2 m wide), the bearing notches in rows 0–1 (X −14 / −7 / 0 / 7 / 14, 1.2 m wide) and the last 0.3 m inside the end railings.
- [x] Seat positions at 25° (model origin, three.js coordinates; sea stand at −z, front stand at +z): each tread is level, 0.82 m deep; row i's front edge sits at y = 2.20 + 0.380·i, |z| = 6.20 + 0.816·i (row 0: y 2.20, |z| 6.20; row 13: y 7.14, |z| 16.80). Seat people on the front part of a tread facing the stage (yaw toward the hall's centre line), feet on the tread below (the 0.38 m riser is about seat height); check the seated offset against the `resting-people` benches.
- [x] Timing: people appear on a stand only once its wall has reached 25° (no one rides a moving wall); after the opening and on reload, both stands are occupied. Reduced motion: the open frame with seated people, no sway. Keep the stage centre free for the band.

## Next expected step

Placed 2026-12-01 on the SW lot as rotation Q08-A ([rotation-wire-glbs](rotation-wire-glbs.md) unit 2); the wall opening and people TODOs above are done in `src/calendarHall.ts` (unit 2, round 2): about 390 on the sea stand and 210 on the front stand, band 5, dancers 8, aisle walkers 4; opening 1–5 s (sea) and 1.8–5.8 s (front) after the hall starts fading in. Tower-stair walkers not done.

The model is on main, not placed. Placement (site, `rotationLayout.ts` A entries, a close-up for the 13 s opening, captions, people per the TODO above) is a separate round.
