# q08c-module-shelf — Q08-C module shelf delivered by airship (Blender model)

- Owner: noifex
- Status: DONE (model on main: owner approved the previews 2026-12-03 «ok»; not placed in the city)
- Branch: `asset/q08c-module-shelf` (worktree `../city2127-q08c`)
- Base commit: `5bfcc04ab8cb3026e1e5313932640e908a3511b9` (fetched `origin/main` at session start)
- Last verified commit: `f93cd079` (task branch); merged to main as `3108737a`, checks rerun on the merged tree
- Remote availability: `origin/asset/q08c-module-shelf` (`f93cd079`) and `origin/main` (`3108737a`)

## Session Git state

- Session starting branch and HEAD: new worktree `asset/q08c-module-shelf` from `origin/main` `5bfcc04a`; the owner's `city2127/` checkout stays on `docs/q06-prompts` (`d0fb2763`) with unrelated uncommitted work, untouched (no switch, merge, pull, stash or discard there)
- Last fetched origin/main commit: `7bcc80f8e17ebe32eef471a092329524fd70d113` (fetched 2026-12-03 before the merge and again right before pushing it; main had moved from `5bfcc04a` only by the docs-only merge of `docs/scene-taste-log`, no overlap with this task's files)
- Local changes present at session start: NONE in this worktree
- Upstream integration status: merged into main 2026-12-03 (`3108737a`, `--no-ff` over `origin/main` `7bcc80f8`)
- Later main movement: another session's merge `29fafd7b` (overnight merge of rotation, resident and Q06 work) landed on top of `3108737a` and contains it; this integration record and the `docs/QUESTION_ROTATION_PLAN.md` C note («owner 已目視確認») were rebased onto it
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Rebuild Q08-C (9-question Q09-C) «飛行船で届く部屋を差し込む棚» from `.dream-loop/q08c/Q08-C_Design.md` v1.1 (not in Git; target `.dream-loop/q08c/target.png`, whose ship is replaced by an airship per the design) as a reproducible Blender asset following the design's §6 and §8: build script, `.blend`, `.glb` exported in the GLB state, a review script that renders main / closeA / closeB / top and the four states and measures §5 and the bounds, GLB reimport check. Shelf plan ≤ 48 × 40 m and height ≤ 40 m without the airship; ≤ 120k tris in the file, ≤ 200k expanded, GLB ≤ 5 MB. Building only (no people, plaza or surrounding trees); modules, guide trolleys, the airship (own node) and roof-garden trees included; previews on a plain world colour without a ground plane; glow only #EEF6FF and #BFE0FF. City integration (site, `rotationLayout.ts`, close-up, captions, people) and question text are out of scope. `q08c-housing-tower-2127` and `event-shelf-2127` are not touched.

## In-scope files and dependencies

- `asset/models/q08c-module-shelf-2127/build_module_shelf.py`, `review_module_shelf.py`, `q08c-module-shelf-2127.blend`, `.glb` (`save_version = 0`, no `.blend1`; `__pycache__/` is git-ignored)
- `asset/models/LIBRARY.md` Folders row; `docs/QUESTION_ROTATION_PLAN.md` Q09 row (new C model drafted, owner approved, not placed; B's note updated to «owner 已目視確認»)
- `artifacts/q08c-module-shelf/` JPEG records
- Shared, imported unchanged: `geo_helpers.py` (`Acc`, `T`, `bbox`, `blob`, `bsolid`, `bsurface`, `rrect_pts`, `finish_mesh`, `material`), the Q08-A builder's `box3`, `cross`, `lathe_x`, `quad`, `unit`, city kit `modules.leafy_tree` / `leaf_clump`
- Blender 5.2.2 LTS headless only (`Blender -b --factory-startup --python-exit-code 1`); no Blender MCP in this session (another session uses the live MCP)

## Completed work

- Frame: columns 1.0 m (rounded) at X −20 / −10 / 0 / 10 / 20 × Y −11.2 / −1.2 / 1.2 / 11.2; beams 1.0 × 0.8; slabs with tops 6 cm under each sill (7 / 12 / 17 / 22 / 27, roof 32) so the flush forks lie in them; concave rounded joints in every cell opening (top R 1.15, bottom R 0.45), corridor spans R 0.7, ground arcade arches R 3.0.
- Corner legs 1.8 m at X ±20.4, Y ±11.2: a flared trunk to the ground and two roots each (to X ±23.5 and to Y ±15.0, feet 2.0 m); legs rise to 31.5 m and arc (R 4.5) into the two top beams (Y ±11.2, centre Z 36, section 1.6).
- Corridor (Y ±1.2, light wood deck, glass railings with handrails) with a docking frame, canopy and lock light at every cell (#BFE0FF lit where a module is docked, grey where empty; closed glass door at empty cells); target cell's lock `q08cs_lock_t` is a runtime node.
- Cores at the X ends (X ±20.5…±23.5, Y ±3, 0–33 m): glass on three sides with white spandrel bands, lift shaft and car, scissor stairs, cool-white (#EEF6FF) landing strips.
- Ground arcade: glass shops under the front cells and a lobby under the back cells (Y ±2.6…±9.6, 3 m, white roofs, counters and tables).
- Roof garden: wood deck, eight lawn beds (32.0–32.6 m) with leaf-clump shrubs and 16 kit trees (top 35.488 m, all within |Y| ≤ 7.45, more than 3 m inside the top beams), glass railings with gaps at the legs and the core doors.
- Modules: one chassis mesh (8.4 × 8.4 × 0.4, two steel slide rails on the forks, four lugs on its top corners, door vestibule to the corridor) and 14 shell meshes of the design's eight kinds — bubble glass (clear / aqua), scallop (wood / white), pink glass barrel with white ribs, pleated lilac membrane vault, pod (white / mint / pink, plus the delivered `pod_garden` with a roof planter), perforated white lattice dome over an amber floor, stepped terrace with planters (mint / amber accents), aqua ribbed glass vault; simple tables, benches and plants inside. 28 static modules as in the design's occupancy (back row rotated π); see-through cells at front/back k2 c1, k3 c1, k4 c2.
- Guide trolleys: two Ø 4 m rings (steel liners, wheels on the beam top) joined by a carriage, an arm out 4.9 m to a crossbar and a split Ø 1.2 m guide ring at Z 37; back trolley parked at X −5 with its ring open.
- Airship (60 × 16 × 14 m, envelope centre (5, −16.1, 54) in the GLB state): gore and ring seams, gondola 12 × 3 × 1.9 m (floor 45.5) with the winch, four ducted fans on pylons (`q08cs_fan_1..4`), X tail with #BFE0FF tip lights, #EEF6FF bow and gondola lights; cable, hook, four champagne slings, white spreader, four drops to the chassis lugs.
- `state_at(t)` (0–18 s) and `apply(bpy, state)`; `STATES` start (1.0 s), moment (4.5 s, module bottom ≈ 26), catch (7.8 s, forks out, module on them), done (17 s), glb.

## Actual validation results

- Verification status: PARTIAL (Blender and repository checks; the model is not placed in the city)
- Date and checked commit/worktree: 2026-12-03, working tree of `asset/q08c-module-shelf` over `5bfcc04a` (committed unchanged as the commit that adds this file)
- Commands/manual checks and results:
  - headless build (`build_module_shelf.py`): 129,050 tris expanded, 90,354 in the file, GLB 3,521,620 bytes
  - `review_module_shelf.py -- --sweep`: `all_pass` True. Timeline 0–18 s every 0.05 s (361 steps): no triangle overlap among the moving parts, statics and the 28 static modules. Guide ring every 0.01 s: closed ring to cable 0.37 m, to the hook block ≥ 0.12 m, hook always under the closed ring (0.36 m). Airship lowest point 45.496 over the shelf top 38.0: 7.496 m (15.5 m after rising). Lowering path X 0.8…9.2, back face −11.9 (0.2 m from the column face) from bottom 29.0 to 22.2. Both trolleys over X −15…15 with the ring open and closed: clean; roof garden top 35.488 ≤ 35.5. Forks tip −21.1, module front −20.3 (0.8 beyond); inserted: 0.3 m to the columns, 0.1 m to the docking frame. Every kind (9 incl. `pod_garden`) lowered at the hoist line from 29.0 and slid into each of the 40 cells: all clear. Bounds without the airship: GLB / done 47.0 × 33.38 × 38.0 m (X ±23.5, Y ±16.69 = trolley arms and rings, Z 0…38.0); start / moment Y −20.3…16.69 (37.0 m); catch Y −21.1 (37.8 m); plan within 48 × 40 and height within 40: yes
  - `review_module_shelf.py -- --check` (empty-scene GLB reimport): single root `Q08CS_MODULE_SHELF`; 77 mesh objects, 34 unique meshes, 39 materials; 90,354 tris in the file, 129,050 expanded; shelf bounds (−23.5, −16.69, 0)…(23.5, 16.69, 38.0); glow materials only `q08cs_lock_on` / `q08cs_nav_blue` #BFE0FF and `q08cs_core_light` / `q08cs_nav_cool` #EEF6FF; no runtime node missing; origins `q08cs_airship` (5, −16.1, 54), `q08cs_fan_1..4` (16.5 / −6.5, −25.7 / −6.5, 51.8), `q08cs_cable` (5, −16.1, 45.5), `q08cs_hook` (5, −16.1, 45.4), `q08cs_module_hoist` (5, −6.2, 22.0), `q08cs_guide_f` (5, −11.2, 36), `q08cs_guide_b` (−5, 11.2, 36), `q08cs_guide_f_ring` (5, −16.1, 37) with `_l` / `_r` at X 4.45 / 5.55, `q08cs_forks_t` / `_t_mid` (5, −11.2, 22), `q08cs_lock_t` (5, −1.55, 24.85); fans, cable and hook parented to the airship, ring halves to the ring empty under `q08cs_guide_f`; one chassis mesh for all 29 modules, shell meshes shared per variant (ribbed 4, membrane 3, lattice 3, barrel 3, …)
  - `node --test tests/assetLibrary.test.ts`: pass. Root `npm ci` + `npm ci --prefix survey`, `npm test` (whole chain): exit 0, «asset library index OK (23 props, 28 modules, 69 folders)»; `npm run build`: exit 0; `git diff --check` with the new files added `-N`: exit 0
- Evidence/environment: `~/city2127-evidence/q08c-module-shelf/r0-grey/` (clay greybox vs target), `r1/`, `r2/` (iterations, front elevation and module catalogue), `r3/` (final: main, closeA, closeB, top, front, state_start / moment / catch / done, states.png, compare.png, build / sweep / check / render logs; outside Git); records published with `scripts/publish-evidence.mjs` from `r3`: [states](../../../artifacts/q08c-module-shelf/states.jpg) (start / moment / catch / done), [main](../../../artifacts/q08c-module-shelf/main.jpg), [closeA](../../../artifacts/q08c-module-shelf/closeA.jpg), [closeB](../../../artifacts/q08c-module-shelf/closeB.jpg), [top](../../../artifacts/q08c-module-shelf/top.jpg), [compare](../../../artifacts/q08c-module-shelf/compare.jpg) (target | main)
- Integrated commit and checks: `3108737a` (merged on a detached `origin/main` `7bcc80f8`): root `npm test` exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 69 folders)»; `npm run build` exit 0; `git diff --check 7bcc80f8 3108737a` OK; main CI run 47018834150 on `3108737a`: success
- Changes since verification: this handoff file only (integration record); before the task commit the review script's debug cameras were removed (smoke-rendered `top` afterwards)

## Known issues and blockers

- Owner visual approval: given 2026-12-03 («ok») on main, closeA, closeB, top, states and compare.
- Application verification: not placed in the city. Three.js appearance (glass sorting of the shells, airship scale from the hero camera), FPS and fresh-clone rebuild: NOT RUN.
- Against the target the shelf is sparser: the design's 40-cell scale (5 levels instead of the target's ~40 floors), 2 m recessed modules and six empty front cells make the facade read whiter than the target; the pastel design colours stay pale on the review's grey world.
- In the GLB state the stowed rig hangs under the gondola down to Z 38.35, 0.35 m above the trolley rings (static, no overlap); in the city the runtime should animate the timeline or hide the rig.

## Important decisions

- Design §1 assumptions (made by the design, not yet confirmed by the owner), implemented as written: 4 × 2 × 5 = 40 cells over a ground arcade, roof 32 m, rings to about 38 m; modules 8.4 × 8.4 × 4.0 m (lightweight, ≈ 8 t); a 60 m hybrid airship with four ducted fans, no cockpit windows or lettering; the two big rings at the top read as guide trolleys with an openable guide ring on an arm; modules lowered in front of the cell and taken in by telescopic forks (front row from the front, back row from the back); a shared chassis under user-chosen shells; a 2.4 m central corridor with docking frames and #BFE0FF lock lights, stairs and glass lifts at the ends.
- Deviations for owner review:
  - corner legs at X ±20.4 (design ±20) so their inner face lines up with the column faces of the corner cells, and top-beam arcs R 4.5 (design ≈ 5) so the trolley rings stay on the straight beam at X ±15
  - slings: the design's ≈ 3 m slings cannot reach lugs 8 m apart, so four champagne slings (≈ 6.2 m) run from the hook to a white spreader frame and four vertical drops reach the lugs; hook top = module bottom + 7.55
  - shells stay within X ±3.8 so the drops (X ±4.0) never touch a sliding module; scallop R 3.65, barrel R 3.45, the delivered garden pod 2.9 m high so its plants stay under 4.0 m
  - timeline additions: hook released and lifted 0.5 m at 7.8–8.2 s; ring opens 9.8–10.2; the airship backs 1.5 m away from the facade at 10.2–10.8 (the cable leaves the open ring through its outer gap and the spreader clears the 1.6 m top beam); the front trolley moves to X −3 at 10.8–11.6 so the rig can rise past its arm; winch retracts 11.0–12.8; the airship rises 8 m at 13–16 and drifts +X at 2.5 m/s from 16 s; the trolley returns to X 5 at 14–16 (design: rise after 11 s)
  - extra runtime nodes: `q08cs_forks_t_mid` (middle fork stage, half travel), `q08cs_cable` (airship child, scaled on Z), `q08cs_guide_f_ring` empty holding `_ring_l` / `_ring_r`
  - lilac membrane built as a pleated vault (a flat hypar read as a thin bow-tie from the front); pods in white, mint and pink
  - bounds: Y 33.4 m in the GLB state (design ≈ 31.7) because the trolley arms and guide rings reach Y ±16.7
  - closeB is outside the target cell just under its sill at 7.3 s (forks fully out, module 0.2 m above them); an in-corridor camera was tried and rejected (corridor glass and the frame filled the view)
  - review staging: sun 4.4 from the front left, AgX look Punchy, world (.62, .68, .74) × 0.5 (Q08-B used 3.6 / Medium High / 0.6)

## Next expected step

Owner approved the previews 2026-12-03 («ok»); merged to main as `3108737a` (merged on a detached `origin/main` because local `main` is checked out in `../city2127-q02c`, then pushed `HEAD:main`), main CI success. The model is on main. On 2026-12-04 the owner confirmed this airship shelf must replace the current ground-rail shelf in Q09-C. The exhibition placement round covers `changeSites.sw`, the airship delivery and docking, rotation transitions, the close-up, and consistent iPad and large-screen copy. Retire the ground-rail shelf from Q09-C after verification and retain its asset and evidence. See the [replacement handoff](exhibition-model-status.md).
