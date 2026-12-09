# q06c-strata-tower — Q06-C strata tower (Blender model)

- Owner: noifex
- Status: IN_PROGRESS (model DONE and on main: owner approved the previews 2026-11-30 «ok»; runtime lift motion TODO below)
- Branch: `asset/q06c-strata-tower` (worktree `../city2127-q06c`)
- Base commit: `f337e2481a28b07faa0375d8d17e53eec62308b1` (fetched `origin/main`)
- Last verified commit: `30b285a2` (task branch); merged to main as `6165de49` with the identical tree
- Remote availability: `origin/asset/q06c-strata-tower` and `origin/main`

## Session Git state

- Session starting branch and HEAD: worktree `city2127-q02c` on `main` at `f337e248` (= `origin/main`); the owner's `city2127/` checkout stays on `docs/q06-prompts` with unrelated uncommitted work, untouched
- Last fetched origin/main commit: `f337e248` (fetched 2026-11-30)
- Local changes present at session start: NONE in this worktree
- Upstream integration status: merged into main 2026-11-30 (`6165de49`, `--no-ff` over `origin/main` `f337e248`)
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Build Q06-C from `.dream-loop/q06c/Q06-C_Design.md` v1.0 (not in Git; target `.dream-loop/q06c/target.png`, original `~/Downloads/増築されたお台場のオフィスビル.png`) as a reproducible Blender asset: build script, `.blend`, `.glb`, review script, previews, GLB reimport check; plan with overhangs ≤ 56 × 38 m (`LOTS['pod-tower']`). Placement, entrance direction, air-route height and captions are out of scope.

## In-scope files and dependencies

- `asset/models/q06c-strata-tower-2127/build_strata_tower.py`, `review_strata_tower.py`, `q06c-strata-tower-2127.blend`, `.glb`
- `asset/models/geo_helpers.py`: the Blender-coordinate wrappers (`T`, `Tinv`, `bsolid`, `bsurface`, `bbox`, `HEX`, `lathe_z`) moved here from the Q02-C builder now that a second builder needs them (LIBRARY rule); `build_fusion_pulse.py` imports them instead of keeping local copies
- `asset/models/LIBRARY.md`: shared-geometry list and a Folders row
- Review staging in both `review_strata_tower.py` and `q02c-fusion-pulse-2127/review_fusion_pulse.py`: the neutral `review_ground` plane is removed (owner 2026-11-30: not needed); renders now show the building on a plain world colour, without ground shadows
- Kit props `cafe_set`, `kitchen_counter`, `bench`; modules `ell`, `limb`, `facet_blob`, `facet_tree` (unchanged)
- Blender 5.2.2 LTS, headless `-b --factory-startup` for deliverables; live MCP session for iteration

## Completed work

- Building only (owner rule from 2026-11-30, «背景はいらない。建物だけでいい»): forecourt paving, terrace seats, parasols, trees and street lamps left out; the cafe reads through its glazing (ten `cafe_set` tables, counters, light panels, a core inside).
- 2020s block 30 × 22 m, ground floor 5.0 m + seven 3.8 m floors, cornice to 32.2 m; window rows (7 front/back, 5 sides) with reveals, bronze cross frames, stone sills; quoins, floor joints, plinth, ground-floor string course; pedimented colonnade with two column pairs, steps, glass doors, wall lanterns; cafe shopfronts on the front and both sides; back windows.
- 2050: 34 × 26 m, R 3 m, 1.2 m darker transfer band with a rounded underside, three 3.6 m floors of spandrels and recessed cool ribbon glazing with mullions, to 44.2 m.
- 2080: 42 × 34 m, R 4 m, 0.6 m seam band, three 3.8 m floors with 0.9 m rounded terrace edges, tinted glass 2 m back, white mullions and a 1.4 m pier every ~9 m, warm room depth, glass railings with handrails, planter troughs, shrubs and small trees, to 56.2 m.
- 2120: roof lounge decking, 24 columns Ø 0.35 m every ~6 m, roof plate 50 × 37 m (0.35 m, 0.15 m at the edge) at 61.6 m, core head, benches; 12 joint posts (4 × 3 over 40 × 28 m) to 65.8 m.
- Lift group `q06c_lift` (rest = slab bottom at Z 70): 44 × 32 × 0.3 m slab (grey underside), four 6-rotor cranes (≈ 9 m span) 8 m above the slab corners with two cables each, a 4 m quad guide drone; 28 rotor nodes, nav lights, slab corner locator lights.

## Actual validation results

- Verification status: PARTIAL (Blender only; application NOT INTEGRATED)
- Date and checked commit/worktree: 2026-11-30, uncommitted worktree on `asset/q06c-strata-tower` over `f337e248`
- Commands/manual checks and results:
  - headless build: 45,534 tris, GLB 2,217,396 bytes
  - `review_strata_tower.py -- --check` (empty-scene GLB reimport): one root `Q06C_STRATA_TOWER`, 64 meshes, 36 materials, 45,534 tris; building bounds X −25…25, Y −18.5…18.5, Z 0…65.8 (50.0 × 37.0 × 65.8 m, plan within 56 × 38: yes); with the lift at rest top Z 79.02; `q06c_lift` at (0, 0, 70) under the root with 35 children; 28 rotors parented to the lift, pivot offset 0.0 m; `q06c_navlight` and `q06c_slab_glow` present; emission linear (.855, .921, 1) = #EEF6FF and (.521, .745, 1) = #BFE0FF
  - refactor check: Q02-C rebuilt with the shared helpers gives the same GLB byte for byte (SHA-1 `045f574bd3688f1d10f98af0c239025dc7590a40`, 76,650 tris); its regenerated `.blend` was restored, not committed
  - root `npm ci` + `npm ci --prefix survey`, `npm test`: exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 56 folders)»; `npm run build`: exit 0; `git diff --check`: OK
- Evidence/environment: `~/city2127-evidence/q06c-strata-tower/r1/` (with the ground plane) and `r2/` (without; current), outside Git; records published with `scripts/publish-evidence.mjs` from r2: [states](../../../artifacts/q06c-strata-tower/states.jpg) (approach / descend / landing / gone), [main](../../../artifacts/q06c-strata-tower/main.jpg), [closeA](../../../artifacts/q06c-strata-tower/closeA.jpg), [closeB](../../../artifacts/q06c-strata-tower/closeB.jpg), [joint](../../../artifacts/q06c-strata-tower/joint.jpg), [top](../../../artifacts/q06c-strata-tower/top.jpg)
- Integrated commit and checks: `6165de49`; its tree equals the verified `30b285a2` tree (origin/main had not moved), `git diff --check origin/main..HEAD` OK
- Changes since verification: this handoff only

## Known issues and blockers

- Application verification: NOT INTEGRATED (no runtime consumer; the lift states are only emulated in the review script).
- Height: with the slab at the design's start height (bottom Z 80) the crane drones reach ≈ 89 m, not the ≈ 85 m the design estimates (8 m above the slab plus body and rotors). Must be checked against the air routes in `src/layout.ts` at placement.
- Three.js appearance (transparent 2080 glass, railings and rotor discs sorting), FPS and fresh-clone rebuild: NOT RUN.

## Important decisions

- Deviations for owner review: forecourt left out (building only); main camera at about the 2080 level (≈ 46 m) like target.png rather than 30° down; 2080 terrace edges 0.9 m thick (the design gives only the 0.6 m seam band) so the floors read as solid slabs from afar; the static GLB holds the lift mid-descent (Z 70) so the model reads like the target without a runtime.

## TODO: lift motion (runtime, not started)

Do this in the place-building round with a runtime module like [src/reverseAc.ts](../../../src/reverseAc.ts). 30 s cycle (Q06-C_Design.md §5):

- [ ] Find `q06c_lift`, the 28 `q06c_rotor_*`, `q06c_navlight` and `q06c_slab_glow` by name; keep them out of merges.
- [ ] 0–1 s fade the lift group in at +Y 60 m (three.js z −60), slab bottom Z 80; 1–8 s fly over the roof and sink to Z 74; 8–22 s descend to Z 66.0 with a slight bob; 22–24 s hold; 24–27 s fade out; 27–30 s hidden. Fade every child material (clone them), leaving no ghost.
- [ ] Spin each rotor about its own local up axis.
- [ ] Nav lights: slow blink on approach, fast blink before landing; slab locator lights flash once on landing.
- [ ] Reduced motion: hold the mid-descent frame.
- [ ] Check in the app under its daylight and tone mapping; air-route clearance at the 89 m peak; close-up (≈ 13 s) framing on the descent.

## Next expected step

The model is on main, not placed. Next is the placement round: entrance toward road ③, air-route height, captions, and the lift-motion TODO above.
