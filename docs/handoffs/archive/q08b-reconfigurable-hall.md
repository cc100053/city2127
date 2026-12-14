# q08b-reconfigurable-hall — Q08-B reconfigurable hall (Blender model)

- Owner: noifex
- Status: DONE (model on main: owner approved the previews 2026-12-03 «ok»; not placed in the city)
- Branch: `asset/q08b-reconfigurable-hall` (worktree `../city2127-q08b`)
- Base commit: `e9f0d9cef19545c55448783cf68dafff633a12a9` (fetched `origin/main`)
- Last verified commit: `59fbf1fe` (task branch); merged to main as `70c5d034`, checks rerun on the merged tree
- Remote availability: `origin/asset/q08b-reconfigurable-hall` (`59fbf1fe`) and `origin/main` (`70c5d034`)

## Session Git state

- Session starting branch and HEAD: new worktree from `origin/main` `e9f0d9ce`; the owner's `city2127/` checkout stays on `docs/q06-prompts` (`d0fb2763`, no remote counterpart) with unrelated uncommitted work, untouched
- Last fetched origin/main commit: `e9f0d9cef19545c55448783cf68dafff633a12a9` (fetched 2026-12-03 at start and again before this handoff; main has not moved)
- Local changes present at session start: NONE in this worktree
- Upstream integration status: merged into main 2026-12-03 (`70c5d034`, `--no-ff` over `origin/main` `e9f0d9ce`)
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Build Q08-B (9-question Q09-B) «殻は動かず、中の床と壁が組み替わる大広間» from `.dream-loop/q08b/Q08-B_Design.md` (not in Git; target `.dream-loop/q08b/target.png`) as a reproducible Blender asset following the design's §6 and §8: build script, `.blend`, `.glb` exported in today's layout, a review script that renders the previews and measures the §5 moving-part checks and the plan, GLB reimport check. Plan ≤ 48 × 40 m, height ≤ 40 m, GLB ≤ 100k tris and ≤ 4 MB. Site, `rotationLayout.ts`, close-up, captions and people are out of scope.

## In-scope files and dependencies

- `asset/models/q08b-reconfigurable-hall-2127/build_reconfig_hall.py`, `review_reconfig_hall.py`, `q08b-reconfigurable-hall-2127.blend`, `.glb`
- `asset/models/LIBRARY.md` Folders row; `docs/QUESTION_ROTATION_PLAN.md` Q09 row (B now has a model, not placed)
- `artifacts/q08b-reconfigurable-hall/` JPEG records
- Shared `geo_helpers.py` (`Acc`, `bbox`, `bsolid`, `bsurface`, `lathe_z`, `finish_mesh`, `material`) and the Q08-A builder's `box3`, `cross`, `quad`, `unit` (imported, unchanged)
- Blender 5.2.2 LTS headless for deliverables; the owner's live MCP session for iteration (the last live build is still in that session's scene, unsaved)

## Completed work

- Building only (owner rule): no people, trees, plaza or sea; previews on a plain world colour without a ground plane. Stalls, tables, chairs and lounge benches are hall equipment and are in the GLB (design §1 assumption).
- Shell (never moves): oval band 47 × 34 m outside, 43 × 30 m inside, 2 m thick, 0–6 m; two pale-blue light lines (#BFE0FF) at 0.45 / 1.35 m, a cool-white strip (#EEF6FF) along the gallery under the clerestory head, clerestory glass 1.8–4.4 m with V braces, rounded eaves (0.8 m round), panel joints under each V; a 2 m machinery gallery inside the band (dark drive units, two pipes) seen through the clerestory; two 6 m entrance passages on ±Y with sliding glass doors parked open beside the opening on a track along the inner face.
- Roof: clear glass on white ribs, crown 9.8 m (z = 6 + 3.8 (1 − (x/21.5)² − (y/15)²)); transverse ribs at X −17 … 18, main ribs at X −5 / 6 (zone boundaries), longitudinal ribs every 4 m; roof glass its own material (`q08b_roof_glass`).
- Floor: one surface with holes for the stage and the seating fan; 3 m seam grid over market and rooms.
- Seating: round stage (r 3 m, rises 0.9 m) and a fan of 40 skirted panels (8 rows × 5, rows r 4.2 + 0.9 i, rise 0.42 (i + 1), aisles k 1 / 3 at ±20.7°, 0.02 m gaps, skirts to Z −0.35); oak treads with an 8 cm railing slot, system-colour edge strips; glass railings with handrails on row 7 and on the end panels, retracted 1.15 m into the panels until a panel stops.
- Market: 8 canvas stalls (X −2 / 3 × Y ±5 / ±9), clear cross passage.
- Rooms: ceiling rails at Y ±1.6 / ±4.8 / ±8.0 on hangers to the ribs; fixed front rows (Y ±1.6, with doors) and back rows (Y ±8.0); eight sliding partitions with trolleys in system colour #6FA8A3; round tables with six oak chairs in four rooms (the two rooms that grow today, N3 and S2, stay empty); two lounge benches at the east end.
- Runtime nodes (translation only), `state_at(t)` for the §5 timeline and `apply(bpy, state)`; states `yesterday`, `half` (5.6 s), `moment` (today + row 7 centre panel half up with its railing down, `n3` at 14.2), `today`.

## Actual validation results

- Verification status: PARTIAL (Blender only; application NOT INTEGRATED)
- Date and checked commit/worktree: 2026-12-03, `59fbf1fe` (its staged tree) on `asset/q08b-reconfigurable-hall` over `e9f0d9ce`
- Commands/manual checks and results:
  - headless build (`Blender -b --factory-startup --python-exit-code 1 -P build_reconfig_hall.py`): 46,654 tris, GLB 2,184,692 bytes
  - `review_reconfig_hall.py -- --sweep`: `all_pass` True. Timeline 0–11 s in 45 steps: no triangle overlap among moving parts, statics and walls; skirt feet max Z −0.35 (floor top 0.15); front aisle 1.2 m throughout. Panel gaps 0.0192–0.0200 m (67 pairs). Walls yesterday → today every 0.25 m (18 positions): no overlap with rows, furniture, shell, rails, roof, floor; trolleys on the rail (rail X 5.6…19.87 both sides). Rib clearance from rail tops and trolleys ≥ 0.497 m (6,630 points). Shell and roof untouched in all four states. Clear widths: corridor 3.1 m, radial aisles 1.2, front aisle 1.2, entrance passages 6.126 / 6.126, door openings 6.07 / 6.07. Bounds: today 47.04 × 34.0 × 10.16 m (Z −0.35…9.81); yesterday Z min −3.71 (retracted railings below the floor); plan within 48 × 40 and height within 40: yes
  - `review_reconfig_hall.py -- --check` (empty-scene GLB reimport): root `Q08B_RECONFIG_HALL`; 94 meshes, 20 materials, 46,654 tris; bounds (−23.52, −17.0, −0.35)…(23.52, 17.0, 9.815); glow materials only `q08b_glow_blue` #BFE0FF and `q08b_glow_cool` #EEF6FF; roof glass material separate; runtime nodes all present and unbatched (40 panels, 19 rails, 16 steps, 8 walls, stage); stage origin (−17, 0, −0.35); panel origins at Z −0.35 (e.g. `q08b_panel_r0_0` (−13.76, −3.259, −0.35), `q08b_panel_r7_2` (−6.207, 0, −0.35)); rails and steps parented to their panels at local (0, 0, 0); wall origins (6.0 / 9.6 / 13.4 / 17.0, ±4.8, 0.2); static nodes `q08b_shell`, `_gallery`, `_floor`, `_roof`, `_roof_glass`, `_rails`, `_room_rows`, `_stalls`, `_furniture`, `_doors`
  - root `npm ci` + `npm ci --prefix survey`, `npm test`: exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 68 folders)»; `npm run build`: exit 0; `git diff --check` (new files included with `git add -N`): OK
- Evidence/environment: `~/city2127-evidence/q08b-reconfigurable-hall/r0-grey/` (greybox vs target), `r1/`, `r2/` (main, closeA, closeB, top, state_yesterday / half / moment / today, states.png, compare.png, build / sweep / check logs; outside Git); records published with `scripts/publish-evidence.mjs` from `r2`: [states](../../../artifacts/q08b-reconfigurable-hall/states.jpg) (yesterday / half with `s2` sliding / target moment / today), [main](../../../artifacts/q08b-reconfigurable-hall/main.jpg), [closeA](../../../artifacts/q08b-reconfigurable-hall/closeA.jpg), [closeB](../../../artifacts/q08b-reconfigurable-hall/closeB.jpg), [top](../../../artifacts/q08b-reconfigurable-hall/top.jpg), [compare](../../../artifacts/q08b-reconfigurable-hall/compare.jpg) (target | main)
- Integrated commit and checks: `70c5d034` (main had not moved past the base): root `npm test` exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 68 folders)»; `npm run build` exit 0; `git diff --check e9f0d9ce..70c5d034` OK; main CI run 46989389134 on `70c5d034`: success
- Changes since verification: this handoff file only (integration record)

## Known issues and blockers

- Application verification: NOT INTEGRATED. Three.js appearance (roof glass transparency and sorting, interior legibility from the hero camera), FPS and fresh-clone rebuild: NOT RUN.
- From the main camera the moving panel and the sliding wall are small; the 4-panel state image and the close-ups carry the change.
- The design's timeline puts `n3` at ≈ 14.2 at about 8.5 s; with the stated 6.0–9.5 s slide and ease in/out it is at 13.72 then (14.2 at ≈ 7.75 s). The `moment` state uses the design's 14.2 directly; the panel half-up does match 8.5 s.

## Important decisions

- Design §1 assumptions (made by the design, not yet confirmed by the owner), all implemented as written: scale cut to 47 × 34 × 9.8 m for the SW lot; translation only; skirted panels rising vertically (no tilted panel showing machinery); fixed front / back hung rows with partitions sliding on X; the machinery gallery as the visible «city system»; system colour #6FA8A3 (not glowing); stalls and furniture in the GLB.
- Deviations for owner review: main ribs at X −5 / 6 (the zone boundaries) instead of «X ±7 附近»; aisle panels carry a `q08b_panel_r{i}_{1|3}_step` child so yesterday's floor is flat where the aisle tread is lower; railings rise through an 8 cm slot in the treads so they never cut the panel; access to the fan is from the front aisle and the side walkways (a route over the back of row 7 would need stairs); the static front rows have doors only at today's rooms, so yesterday's N3 (15–17) and S2 (12–13.4) rooms have no door; entrance walls splay (6.0 m inside, ≈ 6.56 m outside); sliding doors parked beside the opening rather than as a closed glass front; no stage-edge steps or railing; two lounge benches added in the east end; table sets local rather than from the kit; close-ups elevated (A at 5.6 m, B at 7.4 m) because at eye height the stage and the rails are hidden behind the front rows; retracted railings of the low rows reach below the skirt feet (underground, no clash).
- Design §6 cameras: main from −Y about 30° down; closeA from the market cross passage looking west at the rising row; closeB from the east corridor looking east at `n3` sliding.

## Next expected step

Owner approved the previews 2026-12-03 («ok»); merged to main as `70c5d034` (merged on a detached `origin/main` because local `main` is checked out in `../city2127-q02c`, then pushed `HEAD:main`), main CI success. The model is on main, not placed. Placement (site, `rotationLayout.ts` B entries, `Q09_STAGGER` A↔B / B↔C, close-up, captions, people per design §7) is a separate round.
