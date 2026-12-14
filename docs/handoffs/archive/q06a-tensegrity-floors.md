# q06a-tensegrity-floors — Q06-A tensegrity floors (Blender model)

- Owner: noifex
- Status: IN_PROGRESS (model DONE and on main: owner approved the v1.1 previews 2026-12-01 «ok»; runtime lift and pulse TODO below)
- Branch: `asset/q06a-tensegrity-floors` (worktree `../city2127-q06a`)
- Base commit: `66e2efa0f252db56677aee35ee4e4691b394b610` (fetched `origin/main`)
- Last verified commit: `1d91285f` (task branch); merged to main as `729046c5` with the identical tree
- Remote availability: `origin/asset/q06a-tensegrity-floors` and `origin/main`

## Session Git state

- Session starting branch and HEAD: new worktree from `origin/main` `66e2efa0` (main had moved on with opening-demo commits since `4c8158be`; none touch `asset/models`); the owner's `city2127/` checkout stays on `docs/q06-prompts` with unrelated uncommitted work, untouched
- Last fetched origin/main commit: `66e2efa0` (fetched 2026-12-01)
- Local changes present at session start: NONE in this worktree
- Upstream integration status: merged into main 2026-12-01 (`729046c5`, `--no-ff` over `origin/main` `66e2efa0`)
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Build Q06-A from `.dream-loop/q06a/Q06-A_Design.md` v1.1 (v1.1, 2026-12-01: larger floor turns) (not in Git; target `.dream-loop/q06a/target.png`, original `~/Downloads/銀糸で浮かぶ五層の未来建築-1.png`) as a reproducible Blender asset: build script, `.blend`, `.glb`, review script that also measures strut gaps and the lift column, previews, GLB reimport check. Plan with feet and lift ≤ 56 × 38 m; any two struts ≥ 0.6 m apart; nothing else inside the lift column. Lawn, orientation, air-route height, `rotationLayout.ts` and captions are out of scope.

## In-scope files and dependencies

- `asset/models/q06a-tensegrity-floors-2127/build_tensegrity_floors.py`, `review_tensegrity_floors.py`, `q06a-tensegrity-floors-2127.blend`, `.glb`
- `asset/models/LIBRARY.md` Folders row
- Shared `geo_helpers.py` (`T`, `bsolid`, `bsurface`, `lathe_z`, `obox`, `sweep`, `bullnose`, `rrect_pts`), kit props `meeting_table`, `bookshelf`, `sofa`, `cafe_set`, `kitchen_counter`, `tree_indoor`, `bench`, modules `ell`, `facet_blob`, `facet_tree` (all unchanged)
- Blender 5.2.2 LTS headless for deliverables; live MCP session for iteration

## Completed work

- Building only (owner rule): no lawn, trees, paths or people under it; previews on a plain world colour without a ground plane. Feet, flush landing disc, lift, terrace planters/trees/furniture are part of the building.
- Floors L1–L4 and roof R per the v1.1 table (turns −8 / +8 / −7 / +7 / −3°, centres X −1.5 / +2.5 / 0 / +2.0 / 0; elongated hexagons with 2 m tips, turned and offset, 0.2 m edges thickening to 0.6 m, greyer underside); glass rooms (16×8, 14×8, 12×7, 20×9) with thin white mullions, white roofs on L1–L3, L4's room up to R; wood furniture; terraces with glass railings and handrails, planters with shrubs, small trees, cafe sets; R roof garden (trees to 40.6 m), stair opening with a railing, benches.
- Struts: six a tier between L1–L2, L2–L3, L3–L4 (three a long edge: an X pair and a single; both ends on one long edge within 2 m of it). Each strut is placed by trying positions along the edge, insets 0.3–2.0 m and, if needed, the opposite lean, keeping the one with the most clearance from other struts, from the ends of the tier below and from the rooms (glass walls and roofs); polished tips and balls; a long strut from each foot to the near L1 corner node. Room roofs and bridge decks have their own meshes (`q06a_room_roof`, `q06a_bridge`) so the review can test them.
- Cables (four-sided, Ø 0.06 m): t0 40 foot fans, t1 46, t2 46, t3 45 (node to edge clamps, node to node, a zigzag every ~4 m along the long edges); 4 static guide cables.
- Lift: car Ø 2.6 m × 3 m (floor surface = origin, 0.3 m white band under it, glass, white band and roof, door frame toward −X), guide cables just outside the column corners, white arm and rounded head off R's +X tip, Ø 5 m flush landing disc with a groove ring, 2 m bridges L1–L4 (5.07 / 2.91 / 5.17 / 2.87 m from the tips) with square ends 0.15 m short of the car, side railings and gates.

## Actual validation results

- Verification status: PARTIAL (Blender only; application NOT INTEGRATED)
- Date and checked commit/worktree: 2026-12-01 (v1.1 rebuild), uncommitted worktree on `asset/q06a-tensegrity-floors` over `66e2efa0`
- Commands/manual checks and results (v1.1 rebuild):
  - headless build: 33,746 tris, GLB 1,508,292 bytes; build-time checks: 22 struts, tier struts 10.91–11.88 m at 37.6–40.0°, minimum strut surface gap 0.70 m, struts through rooms 0, through terrace trees 0
  - `review_tensegrity_floors.py -- --check` (empty-scene GLB reimport): root `Q06A_TENSEGRITY_FLOORS`, 33 meshes, 32 materials, 33,746 tris; bounds X −25.8…26.52, Y −16.8…16.8, Z −0.05…40.77 (52.32 × 33.6 × 40.82 m, plan within 56 × 38: yes); runtime nodes `q06a_lift_car`, `q06a_cables_t0`…`t3` present, four distinct cable materials; cables per tier 40 / 46 / 46 / 45; car at (24, 0, 16), mesh bottom −0.3 m local; glass and railing glass double-sided
  - measured on the GLB geometry: struts 22 (44 balls), minimum surface gap 0.70 m; struts vs room glass walls ≥ 1.10 m, vs room roofs ≥ 0.55 m, vs terrace trees no triangle within 1 m (0 hits each); lift column intrusions none; bridges tip → car end 5.07 / 2.91 / 5.17 / 2.87 m (L1–L4, car end at X 22.55); +X tips (8.0) 18.31, −2.78 · (16.0) 21.32, 2.64 · (24.0) 17.87, −2.19 · (32.0) 20.86, 2.32 · (36.8) 20.97, −1.10, so the tips shift 5.42 / 4.83 / 4.51 / 3.42 m in Y floor to floor (same at the −X tips)
  - root `npm test`: exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 57 folders)»; `npm run build`: exit 0; `git diff --check`: OK
- Evidence/environment: `~/city2127-evidence/q06a-tensegrity-floors/r1/` (v1.0 turns) and `r2/` (v1.1, current: main, closeA, closeB, top, top_outline, state_ground / rising / l2 / l4, states.png); outside Git; records published from r2 with `scripts/publish-evidence.mjs`: [states](../../../artifacts/q06a-tensegrity-floors/states.jpg) (ground / rising + t1 / L2 + t2 / L4), [main](../../../artifacts/q06a-tensegrity-floors/main.jpg), [top outline](../../../artifacts/q06a-tensegrity-floors/top_outline.jpg), [closeA](../../../artifacts/q06a-tensegrity-floors/closeA.jpg), [closeB](../../../artifacts/q06a-tensegrity-floors/closeB.jpg), [top](../../../artifacts/q06a-tensegrity-floors/top.jpg)
- Integrated commit and checks: `729046c5`; its tree equals the verified `1d91285f` tree (origin/main had not moved), `git diff --check origin/main..HEAD` OK
- Changes since verification: this handoff only

## Known issues and blockers

- Application verification: NOT INTEGRATED. Three.js sorting of the transparent glass and railings, cable visibility and flicker at city distance (design §6.10: thicken to 0.10 m and thin out if needed), FPS and fresh-clone rebuild: NOT RUN.
- The review renders show the cable pulse at emission strength 8 for legibility; the design wants a faint flash in daylight, so the runtime value must be much lower.
- Bridges from L1 and L3 come out at 5.07 and 5.17 m, a little over the design's «about 2–5 m», because the v1.1 turns swing those tips away from the lift.
- Cable total is 177 (+ 4 guides), inside the design's 40–50 a tier but below its ≈ 230 estimate for the whole building.
- Furniture and trees are baked into the role meshes (Q05-A practice), not instanced; the model is well under the 100k-triangle budget.

## Important decisions

- Deviations for owner review: main camera ≈ 12° down like target.png rather than 30°; the car's lower white band sits under its floor so the floor is level with the bridges (a 0.3 m pit under the landing disc at the ground stop); bridges end square to the car so no corner enters the lift column; no struts between L4 and R (the design lists tiers t1–t3 only; R rests on the L4 room as its ceiling); plan 52.3 m long including the landing disc radius (design ≈ 51.6 m).

## TODO: lift and cable pulse (runtime, not started)

Do this in the placement round with a runtime module like [src/reverseAc.ts](../../../src/reverseAc.ts) (Q06-A_Design.md §5):

- [ ] `q06a_lift_car`: change only Z on a 24 s ease-in/out cycle (0 hold, 3–7 s to 16, hold, 10–14 s to 32, hold, 17–23 s down to 0, hold).
- [ ] `q06a_cables_t0`…`t3`: every 8 s raise each tier's emissive (#EEF6FF, low) in order t0 → t3, 0.6 s each, 0.4 s apart; leave no glow behind.
- [ ] Reduced motion: car parked at L2, no pulse.
- [ ] Check cable visibility in the city close-up; thicken to 0.10 m and reduce count if they vanish or flicker.

## Next expected step

The model is on main, not placed. Placement (lawn on the lot, `pod-tower-access`, orientation toward road ③, air-route height, `rotationLayout.ts` A handling, captions) is a separate round.
