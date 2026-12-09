# q03b-engawa-car-housing — Q03-B 縁側の車の集合住宅 (Blender model)

- Owner: noifex
- Status: DONE for the model (owner approved the previews 2026-12-03 «ok»; on main); placement in the city is a separate round
- Branch: `asset/q03b-engawa-car-housing` (worktree `../city2127-q03b`)
- Base commit: `ff4850b2cf314dc1a951be88e2e6d3dfa49b06a8` (fetched `origin/main`)
- Last verified commit: `53506739` (task branch); merged to main as `511235e4`, checks rerun on the merged tree
- Remote availability: `origin/asset/q03b-engawa-car-housing` and `origin/main`

## Session Git state

- Session starting branch and HEAD: the owner's `city2127/` checkout on `docs/q06-prompts` `d0fb2763` with unrelated uncommitted work (planning-team prompts, resident-bedroom files), untouched; this task runs in a new worktree from `origin/main` `ff4850b2`
- Last fetched origin/main commit: `ff4850b2` (fetched 2026-12-03 at start, before the merge and again before pushing main: unchanged)
- Local changes present at session start: NONE in this worktree
- Upstream integration status: merged into main 2026-12-03 (`511235e4`, `--no-ff` over `origin/main` `ff4850b2`)
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Build Q03-B from `.dream-loop/q03b/Q03-B_Design.md` (not in Git; target `.dream-loop/q03b/target.png` v3, helper `target_v2.png` for the car moves) as a reproducible Blender asset: build script, `.blend`, `.glb`, a review script that renders the previews, sweeps every moving part of the §5 checks and reimports the GLB. Building only: no people, ring road, surrounding ground or trees. Done when the envelope is inside the ring (X ±30.9, Y −9.4…+15.9 Blender) at about 52.0 × 24.2 × 16.4 m, all §5 checks pass, ≤ 120k tris in the file and ≤ 160k expanded, GLB ≤ 4 MB, ≤ 40 materials, glow only #EEF6FF / #BFE0FF, and the owner approves the previews. City integration (`rotationLayout.ts`, question `modelId`, close-up, captions, people) and the question text are out of scope.

## In-scope files and dependencies

- `asset/models/q03b-engawa-car-housing-2127/build_engawa_car_housing.py`, `review_engawa_car_housing.py`, `q03b-engawa-car-housing-2127.blend`, `.glb` (no `.blend1`)
- `asset/models/LIBRARY.md` Folders row
- `artifacts/q03b-engawa-car-housing/*.jpg` (published with `scripts/publish-evidence.mjs`)
- Read only: `geo_helpers.py`, `q08c-module-shelf-2127/build_module_shelf.py` and `q08a-calendar-hall-2127/build_calendar_hall.py` (imported primitives), `car-family-2127/build_car.py` (`lerp_table`), `city-kit-2127/modules.py`. Not touched: `drawer-housing-2127`, `car-family-2127`, `q03b-carousel-garage`, `q03c-habune`.
- Blender 5.2.2 LTS headless only (no live Blender MCP in this task).

## Completed work

- Building 48 × 13 m on the drawer-housing lot and orientation (front −Y Blender; the city rotates it by π): 1F (Z 0–5.4) plaster wall with five round sockets at X 0 / ±7.2 / ±14.4 (stainless ring r 1.4–1.72 at Z 1.75, gasket, steel tube to Y 2.9, round wood door into the shared 1F 土間), store and entrance; three white floors at Z 5.4 / 8.8 / 12.2, each stepped back 1.2 m (six 7.0 m units, glazing, curtains, terrace decks, glass rails, planters with shrubs, trailing plants and small trees); green roof to 15.6 with low shrubs (≤ 16.5), machine room to 16.4.
- Deep eave 7 m (to Y −7, Z 5.0–5.4): board ceiling, rafters, beam, Ø posts at Y −6.4, white fascia with a steel line, gutter, rain chains at X ±22, 26 downlights (#EEF6FF), sedum top.
- Engawa 52 × 11 m (Z 0.15, staggered planks, 0.4 m chamfered front edge), rails in the car green with 4.4 m gaps in front of sockets 1 and 5.
- Five egg cars #ABC46F (6.0 × 2.7 × 3.2 m) sharing one body, roof and flap mesh: superellipse shell with skirt, smoky window band, #EEF6FF light bands at both ends, four wheels, steel tail plug r 1.25 with a round hatch; inside a tatami room behind a lined back wall with shelves. Roof = upper shell and sides, hinged at the rear (local Y 1.0, Z 3.19); flap = the lower nose, hinged at local Y −2.62, Z 0.40, lowered as a step. Rooms: bench, tea, books, shogi.
- Socket lamps #BFE0FF (own node per socket; socket 5 off in the GLB state).
- Timeline (`state_at(t)`, 0–13 s) and routes per §4–5; states start / leave / moment / normal / glb; GLB exported in the target moment (car_in parked at socket 1, flap down, roof half open; car_out 4 m out of socket 5, closed).
- Review: previews, the §5 sweep (plus a car-interior-inside-hull check) and the GLB reimport check.

## Actual validation results

- Verification status: PARTIAL (Blender and root npm checks; application NOT INTEGRATED)
- Date and checked commit/worktree: 2026-12-03, Blender checks on the worktree over `ff4850b2` with the same asset files as `53506739`; npm checks on the staged tree of `53506739`
- Commands/manual checks and results:
  - headless build: 71,220 tris in the file / 124,348 expanded, GLB 3,430,996 bytes, fitted flap angle 91.75°, roof limit 24.7°
  - `review_engawa_car_housing.py -- --sweep`: `all_pass` True
    - route out (socket 5, 4.5–10 s every 0.02 s): railing 0.513 m (6.32 s), eave 1.494 m, posts / chains / parked cars ≥ 1.5 m (search cap), socket 5 1.047 m after 5.0 s; no triangle overlap
    - route in (socket 1, 2.0–7.0 s): railing 0.841 m (5.98 s), eave 1.494 m, posts / chains / parked cars ≥ 1.5 m; own socket 0.163 m at 6.6 s while docking (excluded after 6.6 s); no overlap
    - route minimum to posts, rails, cars, eave and chains: 0.513 m (rule ≥ 0.3); wall and planting once the car is 1 m clear of its socket: 0.984 m (out), 0.308 m (in)
    - turn out-swing beyond the reference radius: nose 3.021 m, tail 1.445 m
    - plug: inserted 0.506 m past the wall face, radial gap 0.15 m, nearest 0.148 m
    - roofs open (24.5°): top Z 4.487, 0.513 m under the eave (Z 5.0); neighbouring roofs ≥ 4.5 m apart
    - flaps down: 0.0053 m above the deck, reaching 0.925 m in front of the hinge
    - wheels on the deck: 0.0 m (all five cars)
    - car interiors inside the hull: 0.0 m sideways / below (body and five rooms)
    - timeline clash test, 261 steps 0–13 s, moving cars lifted 3 mm: clean
    - bounds (GLB and normal state): 52.18 × 24.22 × 16.48 m, X ±26.09, Y −9.2…15.02, inside the ring; roof planting top 16.479
  - `review_engawa_car_housing.py -- --check` (empty-scene GLB reimport): root `Q03B_ENGAWA_CAR_HOUSING`, 35 mesh objects / 19 meshes, 34 materials, 71,220 / 124,348 tris, glow materials only `q03b_cool` #EEF6FF and `q03b_sock_on` #BFE0FF, no missing nodes; car body / roof / flap / socket each one shared mesh; origins car_out (14.4, −4.5, 0.15), car_out_roof (14.4, −3.5, 3.34), car_out_flap (14.4, −7.12, 0.55), car_in (−14.4, −0.5, 0.15), car_in_roof X −12.25°, car_in_flap X +91.75°, socket lights (X, 2.0, 1.75)
  - `node --experimental-strip-types tests/assetLibrary.test.ts`: «asset library index OK (23 props, 28 modules, 71 folders)»
  - after approval, root `npm ci` + `npm ci --prefix survey`, `npm test`: exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 71 folders)»; `npm run build`: exit 0; `git diff --check`: OK
- Evidence/environment: `~/city2127-evidence/q03b-engawa-car-housing/r0-grey/` (grey pass), `r1/`, `r2/`, `r3/` (final: main, closeA, closeB, top, side, joint, four states, `states.png`, `compare.png`, `sweep.log`; outside Git); records: [compare](../../../artifacts/q03b-engawa-car-housing/compare.jpg) (target | model), [main](../../../artifacts/q03b-engawa-car-housing/main.jpg), [closeA](../../../artifacts/q03b-engawa-car-housing/closeA.jpg) (socket 3 room), [closeB](../../../artifacts/q03b-engawa-car-housing/closeB.jpg) (empty socket 5 and the departing car), [top](../../../artifacts/q03b-engawa-car-housing/top.jpg), [states](../../../artifacts/q03b-engawa-car-housing/states.jpg) (start / leave / moment / normal), [joint](../../../artifacts/q03b-engawa-car-housing/joint.jpg), [side](../../../artifacts/q03b-engawa-car-housing/side.jpg)
- Integrated commit and checks: `511235e4` (main had not moved since the base): root `npm test` exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 71 folders)»; `npm run build` exit 0; `git diff --check ff4850b2..511235e4` OK; main CI run 47086974170 (`check`) success
- Changes since verification: this handoff update only (documentation)

## Known issues and blockers

- Application verification: NOT INTEGRATED. Three.js look, FPS, runtime animation and a fresh-clone rebuild: NOT RUN.
- Q07-B green check by numbers only: ours #ABC46F (hue 78°, lightness 0.60) against `pod-frame-tower-2127` `pod_s` #D7ECCE (hue 103°, lightness 0.87); a side-by-side render under the same light: NOT RUN.
- The car does not pitch or roll: crossing the 0.12 m chamfer it rises level to the highest point its four tyres must clear.
- The design timetable makes car_in fast: 47.5 m in 3.5 s on the approach (≈ 13.6 m/s on average). Kept; settle the pace in the integration round.

## Important decisions

Design §1 assumptions (not confirmed by the owner; modelled as written): the A lot and orientation, not the seafront of the v3 image; car 6.0 × 2.7 × 3.2 m (v3 prompt ≈ 4.2 × 6.8 m); the car runs both ways (tail first in, front first out); roof + flap opening; sockets charge the car and open into the 1F 土間 by a round door, the car tail has a round hatch; colour #ABC46F.

Deviations for owner review:

- Roof opens 24.5°, not 35°: 24.7° is the most that keeps 0.5 m under the eave; the GLB half-open pose is 12.25° (design ≈ 17°).
- Roof hinge on the shell top (local Z 3.19, design 3.0); flap = the lower nose below the waist, opening 91.75° so it rests 5 mm over the deck.
- Routes follow the rear axle (local +1.9 m) on the design's R 5 m turns (centres (19.4, −7.5) out, (−9.4, −9.0) in). Following the car centre, car_in's tail would sweep past the rail end at X −16.2.
- Rail gaps 4.4 m (design range up to 4.4), not 3.6: with 3.6 m the departing car came 0.159 m from the rail end (rule 0.3); now 0.513 m.
- Units 7.0 m wide (design ≈ 7.2).
- Envelope 52.18 × 24.22 × 16.48 m: the extra 0.18 m in X is the fascia band, the height the roof shrubs (≤ 16.5); the machine room tops out at 16.4.
- Socket 5 (+X Blender, right from the front and in the city) is the departing one per the design, next to the approach drive; the v3 image shows the departing car on the left.
- The warm light under the eave in the image is not used; glow is #EEF6FF and #BFE0FF only.

## Next expected step

The model is on main (`511235e4`), not placed. Next: placement in the city as a separate round (`rotationLayout.ts` B entry on `DRAWER_HOUSING`, runtime timeline from `state_at`, hiding `q03b_car_out` in the normal state, close-up, captions); settle the car pace there.
