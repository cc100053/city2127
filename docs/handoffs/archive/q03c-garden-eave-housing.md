# q03c-garden-eave-housing — Q03-C 光る軒の庭の集合住宅 (Blender model)

- Owner: noifex
- Status: DONE for the model (v1.1 accepted by the owner 2026-12-04, merged into main); city placement done on the pivot branch 2026-12-05, awaiting rex's visual acceptance
- Branch: `asset/q03c-garden-eave-housing` (worktree `../city2127-q03c`)
- Base commit: `26e0fb8211e857915a494985ecf87f60b2d8f54a` (fetched `origin/main` at the v1.0 start)
- Last verified commit: `29a0bf3672ad1e419c07fd90c3343191b256add5` (main merge of the task branch; tree identical to the branch head `4492c780`)
- Remote availability: `origin/asset/q03c-garden-eave-housing` and `origin/main`

## Session Git state

- Session starting branch and HEAD: worktree `../city2127-q03c` on this branch at `26e0fb82` (v1.0 and v1.1 both uncommitted); the owner's `city2127/` checkout stays on `docs/q06-prompts` with unrelated uncommitted work, untouched (no switch, merge, pull, stash or discard)
- Last fetched origin/main commit: `34a4b2298aa93abac78ca32f04da7b648efe619b` (fetched 2026-12-04; main moved since the base: Q02-C fusion plant, Q07-B pickup tower, Q03-B / Q09 placement `9182f24e`, HUD polish, building stories)
- Local changes present at session start: the uncommitted v1.0 files of this task only
- Upstream integration status: INTEGRATED — task commit `5e06f5ab`, `origin/main` `34a4b229` merged into the branch as `4492c780`, then `--no-ff` merged into main as `29a0bf36` (made on a detached HEAD in this worktree because local `main` is checked out in `../city2127-q02c`, which was not touched)
- Pending Git conflicts or synchronization blockers: none. The merge with `34a4b229` conflicted in `docs/QUESTION_ROTATION_PLAN.md` (Q03 row) and `docs/handoffs/README.md`; resolved by keeping main's text and adding only the Q03-C status; `LIBRARY.md` merged cleanly with both Q03-B and Q03-C rows

## Goal and acceptance criteria

Build Q03-C from `.dream-loop/q03c/Q03-C_Design.md` v1.1 (not in Git; target `.dream-loop/q03c/target.png`) as a reproducible headless Blender asset (Blender 5.2.2 LTS, `-b --factory-startup`; no Blender MCP in this task): build script, `.blend`, `.glb`, a review script that renders and measures, previews beside the target, v1.0 / v1.1 comparisons, GLB reimport check. The story: the building keeps no cars; when a resident calls one, one bay of the timber eave lights and a white street car (`car_pod`) slides under it.

v1.1 (owner 2026-12-04, on the v1.0 previews: 「普通だと思う」「建物の裏もちゃんと作ってほしい」; extend 「向後擴」; 「ファイルサイズ制限は無視していい」): move the house back over the ring road's back run and split it into three rounded blocks (−X wing 5 storeys, centre 7, +X wing 6), the wings turned 12° to hold an 11–17 m front garden; front / outer terraces 2.5–4.0 m staggered floor by floor, back terraces 1.8 m with floor-to-ceiling glass; a 6 m passage through the centre block's 1F; the shared kitchen opening onto a back timber deck; stair-lift cores in the seams; one forward-reaching flat sunshade per block at three heights. The eave, platform, 20 light nodes and states stay as v1.0.

Acceptance (design §2 / §5 / §6 v1.1): bounds about 60.0 × 40.8 × 28.4 m; everything inside X ±30.9, Y −9.4…+31.0 except the eave's 1.4 m street overhang, which stays above 3.2 m; every part ≥ 6 m from the tower corner (+36, +28); passage 6 m wide, ≥ 3.5 m clear, through from Y +15 to +27; `car_pod` roof ≥ 1.0 m under the eave and clear of posts and kerb; 20 separate light nodes; no car, people or garden ground in the GLB; ≤ 200k tris (Claude's estimate), ≤ 35 materials, no file size cap; glow only #EEF6FF / #BFE0FF and only on bay 6.

## In-scope files and dependencies

- `asset/models/q03c-garden-eave-housing-2127/build_garden_eave_housing.py`, `review_garden_eave_housing.py`, `q03c-garden-eave-housing-2127.blend`, `q03c-garden-eave-housing-2127.glb`
- `asset/models/LIBRARY.md` Folders row; `docs/QUESTION_ROTATION_PLAN.md` Q03 row; `docs/handoffs/README.md` row
- `artifacts/q03c-garden-eave-housing/` (JPEG records from `scripts/publish-evidence.mjs`)
- Read-only dependencies: `geo_helpers.py`, Q08-C `build_module_shelf.py` primitives, Q08-A `build_calendar_hall.py` (`box3`, `quad`, `unit`), city kit `modules.py` (`leafy_tree`, `leaf_clump`, `leaf_strand`, `limb`, `ell`); `car-family-2127.glb` (`car_pod`, imported by the review script only)
- Not modified: `drawer-housing-2127`, `car-family-2127`, `q03c-canopy-car-station`, `q03c-habune`, `q03b-carousel-garage`
- Out of scope: city integration (`rotationLayout.ts`, question `modelId`, `LOTS`, garden, ring road, traffic, close-up camera, captions, people), `car_pod` doors, question text

## Completed work

- v1.0 (2026-12-03, superseded): one seven-storey terraced block in front of the ring's back run; the eave and platform below are unchanged from it.
- v1.1 process per design §6: grey massing of the three blocks with staggered slabs and sunshades, compared with the target and the v1.0 model in main / top / back (r8) → centre-block joint, front and back (r9: passage, 2F–4F terraces, back terraces, kitchen doors, deck) → detailing, cameras and planting (r10–r12) → three-state sheet → delivery → GLB reimport check.
- Blocks: centre X ±9, Y +15…+27, r 3, 7 storeys (6F front wall set back 1.5 m, 7F 3.0 m), roof 24.6; −X wing 16 × 12 m, r 3, centre (−17, +17) turned +12°, 5 storeys (5F set back 1.5 m), roof 17.8; +X wing mirrored, turned −12°, 6 storeys (6F set back 1.5 m), roof 21.2. Shared floor levels 0.15 / 4.2 / 7.6 / 11.0 / 14.4 / 17.8 / 21.2, slab 0.35.
- Terraces: front d = 3.25 + 0.75 sin(2πs/12 + kπ/2) (s along the wall from the −X end of the front, k = 0 at 2F), wing outer sides mapped to 2.5–3.0 m, back 1.8 m, seam faces 0.15 m, blended round the corners; slabs clipped edge-to-edge along each seam's bisector; white planters 0.6 × 0.7 m (front / sides) and 0.4 × 0.5 m (back) on the edges with glass guards on their inner face; glass screens along seam cuts outside walls and cores; covered terraces carry a dark hedge, trailing strands and flowers, the top two terrace levels vegetables and small fruit trees, the back a lower hedge with strands and flowers.
- Facades: floor-to-ceiling wood-framed glass with white piers, heads and curtains on all four faces of every block and on the glazed rounded corners; plain white wall only inside the cores; interior blocks 3.2 m behind the glass.
- 1F: centre-block passage X ±3 open front to back (glass walls, lobby door −X, kitchen door +X, timber ceiling with battens, stone joints), lobby with mailboxes and lift lobby (−X), shared kitchen and dining room (+X) with sliding doors to the front garden and to the deck (one pane open); −X wing tool room (front, sliding doors, racks) and seedling room (back, shelves); +X wing homes; stone plinths. Timber back deck X ±8 to Y +30, top 0.16.
- Cores: glass shaft in each seam, centre (±9.5, +20.0), 6.0 × 2.4 m along the seam, 0…27.1 m, opaque blue-grey shaft just inside the glass, white corner posts, white bands at every floor and roof, white cap, door frames onto the centre roof and the wing roof.
- Columns: straight white Ø 0.35 on the 2.5 m line — centre block X ±4.5 (to 14.05 m), each wing two on the front (to 14.05 / 10.65 m) and one at its outer front corner (to 7.25 m).
- Roof gardens on all three roofs (planter ring, raised beds with lettuce and tomatoes, potted fruit trees, glass guard).
- Sunshades: one flat rounded plate per block, r 1.5, 0.14 m, rising 3° to the front, on four straight Ø 0.3 posts — centre 16 × 11 m (X ±8, Y +13.5…+24.5), top 28.4; wings 13 × 10 m, centred 1.5 m forward of the wing centre, turned with the wing, tops 25.0 (+X) / 21.6 (−X).
- Eave, platform, lights and states as v1.0: `q03c_bay_light_01…10` (origin (bay centre X, −10.6, 3.2)) and `q03c_bay_spot_01…10` (origin on the platform top), each its own mesh under the root; GLB default = target moment (bay 6 `q03c_band_on` #BFE0FF / `q03c_spot_on` #EEF6FF); `STATES` normal / moment / stopped / glb and `apply(bpy, state)`.
- Review: cameras main (target composition, reframed), front, closeA, closeB (3F terrace height in front of the +X wing), closeC (back garden, eye height), back (from +Y, high), passage (front garden, eye height), top (ortho 66, centre Y +9.6, includes Y +31), joint, states / statesClose; back views lit from the back; `--blend` renders another model (the v1.0 model) with the same cameras; `--check` adds the neighbour clearance and the passage measurements.

## Actual validation results

- Verification status: PARTIAL (Blender and the root checks on the task worktree; owner visual approval given 2026-12-04; application NOT INTEGRATED — the model is not placed in the city)
- Date and checked commit/worktree: 2026-12-04, worktree `../city2127-q03c` = base `26e0fb82` + the uncommitted files above
- Commands/manual checks and results:
  - headless build (`Blender -b --factory-startup --python-exit-code 1 -P build_garden_eave_housing.py`): 144,633 tris (house 58,123, planting 76,342, eave 4,838, platform 2,406, sunshades 1,764, lights 1,160), GLB 7,221,336 bytes, 29 materials; rebuilt twice with the same GLB SHA-1 `10a6eac510dff9c12ac58cbbc4dbb96f2b183b48`
  - `review_garden_eave_housing.py -- --check` (empty-scene GLB reimport): root `Q03C_GARDEN_EAVE_HOUSING` at (0, 0, 0), 25 meshes / 25 unique; bounds X −30.005…30.005, Y −10.800…30.000, Z 0…28.400 → 60.01 × 40.80 × 28.40 m; site rectangle violations 0; parts past Y −9.4 all at Z ≥ 3.2 (min Y −10.8 = eave street edge); verts below 2.2 m outside the rounded ring corners 0; nearest part to (+36, +28) 10.50 m; passage clear width 6.07 m (between mullions), clear height 3.60 m (to the ceiling battens), open front to back, nothing in the clear box X ±2.97, Y +15…+27, Z 0.16…3.65; glow materials `q03c_band_on` #BFE0FF and `q03c_spot_on` #EEF6FF only, lit nodes `q03c_bay_light_06` and `q03c_bay_spot_06` only; 20 light nodes present, 20 own meshes, parent the root; no car / people / road / ground names
  - `car_pod` (review import): stopped at (3.0, −10.4), yaw −90° — roof Z 1.944, roof-to-eave gap 1.278 m, post clearance 3.021 m, platform / kerb clearance 0.381 m, no overlap; moment at (7.6, −10.95), yaw −95° — gap 1.279 m, posts 3.227 m, platform 0.761 m, no overlap
  - root (worktree, existing `node_modules`, main not merged): `npm test` pass (2 / 2; asset library index OK — 23 props, 28 modules, 72 folders), `npm run build` pass (Vite chunk-size warning only), `git diff --check` clean, handoff links resolve
- Evidence/environment: renders `~/city2127-evidence/q03c-garden-eave-housing/` (v1.0 rounds `r0-massing` … `r7`; v1.1 `r8-massing`, `r9-joint`, `r10`, `r11`, `r12` = final; `v1.0-model/` keeps the v1.0 build, `.blend` and `.glb`; `v1.0-cams/` = the v1.0 model at the v1.1 cameras; `publish-v1.1/` = captioned sheets; outside Git); records published with `scripts/publish-evidence.mjs`: [main](../../../artifacts/q03c-garden-eave-housing/main.jpg), [closeA](../../../artifacts/q03c-garden-eave-housing/closeA.jpg), [closeB](../../../artifacts/q03c-garden-eave-housing/closeB.jpg), [closeC](../../../artifacts/q03c-garden-eave-housing/closeC.jpg), [back](../../../artifacts/q03c-garden-eave-housing/back.jpg), [passage](../../../artifacts/q03c-garden-eave-housing/passage.jpg), [top](../../../artifacts/q03c-garden-eave-housing/top.jpg), [states](../../../artifacts/q03c-garden-eave-housing/states.jpg), [joint](../../../artifacts/q03c-garden-eave-housing/joint.jpg), [front](../../../artifacts/q03c-garden-eave-housing/front.jpg) (each beside the target), [v1.0 / v1.1 main](../../../artifacts/q03c-garden-eave-housing/v10-v11-main.jpg), [top](../../../artifacts/q03c-garden-eave-housing/v10-v11-top.jpg), [back](../../../artifacts/q03c-garden-eave-housing/v10-v11-back.jpg) (same cameras), [massing](../../../artifacts/q03c-garden-eave-housing/massing.jpg) (r8 grey massing beside the target and v1.0)
- Integrated commit and checks: `29a0bf36` (2026-12-04) — after `npm ci` and `npm ci --prefix survey`: `npm test` pass (asset library index OK — 23 props, 28 modules, 72 folders), `npm run build` pass, `git diff --check origin/main..HEAD` clean; the same checks passed on the branch merge `4492c780`; main CI: see the integration report
- Changes since verification: none (this handoff line)

## Known issues and blockers

- Owner visual approval: given 2026-12-04 (「ok」 on the v1.1 previews above).
- The garden (front garden between the wings, back garden, sides) is out of the GLB by design, so the previews look barer than the target; judge the blocks, the terraces, the back and the eave. Planting is lighter than the target's.
- Review lighting is a cool grey world, duller than the target's sunlight; Three.js appearance under the city's tone mapping, glass sorting, FPS with 145k tris / 7.2 MB, fresh-clone rebuild: NOT RUN.
- The tower corner (+36, +28) is the design's estimate from a city screenshot; re-measure in the city round.
- `--massing` writes `massing.blend` into the asset folder; it is regenerable and not committed — delete it before committing if it is rebuilt.

## Important decisions

- §1 assumptions (unconfirmed, followed as written and captioned on every preview): three blocks −X wing 5 / centre 7 / +X wing 6 storeys (which wing is taller is assumed and can be swapped); sunshades are flat plates, not petals; the car is the existing `car_pod` (review only, not in the GLB); 10 light bays, only bay 6 lit in the GLB.
- v1.0 deviations, still valid (design v1.1 §0):
  - Eave section: a thin 0.1 m deck with the slim metal street edge as the gutter, instead of a 0.4 m wedge with the gutter on the garden side.
  - End posts at X ±29.0, platform clipped to the ring's rounded front corners, spot 10 at (25.4, −8.6).
  - Pick-up spot Ø 1.2 includes its metal rim (glowing disc Ø 1.12); it overlaps the 0.2 m kerb strip.
  - Light band also gets a 0.1 m strip on the street face of the metal edge so a lit bay reads from above.
  - Wood: pale posts, beam and roof slats (#E6D8BE) against a warmer deck (#C8A57A); battens #D2B488.
- v1.1 deviations for owner review:
  - Seams: with the design's centres, sizes and turns the wings only touch the centre block (3.7 cm at (±8.92, +17.4)) instead of overlapping at X ±8…±10, leaving a small notch in front and a V behind. Slabs are clipped along each seam's bisector so neighbouring terraces meet edge to edge (glass screens where one runs on past the other).
  - Cores at (±9.5, +20.0) instead of (±9.5, +20.5), 6.0 × 2.4 m along the seam, so they cover the touch point and the narrow part of the V; an opaque blue-grey shaft inside the glass (one new material, `q03c_core`) hides the walls and slabs in the seam. The core itself rises to 27.1 m; there is no separate stair head box.
  - Sunshade heights: tilted 3° and kept to the design's highest points (28.4 / 25.0 / 21.6), so the low back edge sits at 27.68 / 24.28 / 20.94 instead of 27.8 / 24.4 / 21.0 (3° over 11 / 10 m does not fit the design's 0.6 m spread plus the 0.14 m plate).
  - Columns: the centre block has two, at X ±4.5 either side of the passage (9 m apart, not ~6 m: a 6 m rhythm puts one in front of the passage); columns stand at s = 1.5 + 3n so the staggered slabs always hold them; the wings' outer-side terraces (≤ 3.0 m) are cantilevered without columns, and each wing's outer-corner column stops at the 2F slab.
  - Back deck top 0.16 (1 cm above the plinth, so the two surfaces never coincide); its front edge follows the plinth.
  - v1.0's entrance canopy is gone (the 2F terrace covers the passage entrance, as v1.1 says).
  - Main camera reframed from −X (the target's composition) to include all three blocks, the three sunshades, the garden space and the whole eave; `front` keeps the older 略偏 +X view.
- Differences from Q03-B (same lot): three terraced blocks with a separate 60 m street eave and no car rooms, sockets or engawa cars; white flat sunshades; only one bay lights.

## City round (2026-12-05)

- Owner: rex; branch `claude/project-thread-ml7slr` off `origin/pivot/2027-2127` (`fc2d881e`), main checkout (the pivot branch itself is checked out in `../city2127-camera`). rex chose this model over the earlier `q03c-canopy-car-station` stand-in (2026-12-05).
- Placement: `src/main.ts` loads the GLB at `DRAWER_HOUSING` (−104, 81), yaw π, hidden; `LotRuntime.setQ03` fades it in for C (`GARDEN_EAVE_HOUSING`); question set `modelId` `q03c-garden-eave-housing-2127`; `LOTS['drawer-housing']` now z 84, size 64 (covers the blocks to Y +31).
- Motion (`src/gardenEaveHousing.ts`, 48 s loop): bay 6's band and spot light (a dark copy of bay 5's off parts swaps in when unlit; the lot fade owns the materials, so the motion toggles visibility), a resident waits on the spot, a city `car_pod` (cloned from `car-family-2127`) comes down the drive along the inner lane, stops at (3.0, −10.6) for 6 s, then leaves along the front straight, round a turning bulb at the end of the east side road (plan (−34, 12), r 6.8) and back along the outer lane and up the drive.
- Surroundings (housing in its own garden, S2 + S3 mixed): city-lawn beds 0.07 m over the house plot and the loop road's sides and back run (the front straight, its two front corners, the drive, the east side road to the bulb stay paved), kerbs where lawn meets road, stone path platform → passage and a cross path to the wings, six raised kitchen-garden beds and a pergola by the −X wing's tool room, fruit trees in the front garden, a tree row behind the back terraces, flowers along the platform, benches, low lights, bike racks, residents (garden, lawn, paths, deck, platform).
- Copy: card place 「環道沿いの光る軒の庭の集合住宅」, effect 「お台場の西側に、車を持たない庭の集合住宅が建ち、呼ぶと軒が光って街の共有車が迎えに来るようになりました。」; close-up `q03:eave` (−138, 18, 40) → (−104, 9, 84); the time-jump tour uses it for Q03-C.
- Time jump: `createTimeJump`'s scan now also looks one level into `housing-background`, where the Q03 housing and pod tower models load; before this the Q03 models (all three) and the pod tower stayed visible in the 2027 view. Checked at radius 0 (grey block, model hidden) and full 2127 (`timejump-2027.png` / `timejump-2127.png`).
- Checks: Q03 change-sheet live frames recaptured and `artifacts/change-review` regenerated; root `npm test`, `npm run build`, survey `npm test` / `npm run build`, `git diff --check` pass. Evidence `~/city2127-evidence/q03c-eave/` (r0 baseline, r1–r3 iterations, r4 hero / close-up day and night / pickup / back / top stills, `call-loop.mp4`).
- Hero: the lot projects to about 140 × 65 px at 1920 × 1080, behind the Fuji base with the Q07 tower covering its east end (`hero-crop.png`); the real time-jump tour (`/opening/?timejump&answers=Q03C,Q05B,Q07C,Q09A`) shows the model and the new card at stop ④ (`tour/t23.png`), and the 2027 hero shows no 2127 pieces (`hero-2027.png`).
- Open: rex's visual acceptance; the tower corner (+36, +28) estimate was not re-measured (the house clears the west building in the top view); FPS with the 145k-tri GLB not measured separately.

## Next expected step

rex judges the city round (stills and `call-loop.mp4`); on acceptance merge the branch into `pivot/2027-2127`. Then the resident scene, per the polish ladder.
