# odaiba2027-city: whole 2027 台場 scene for the 12/8 alignment test

- Owner: project owner; built by Claude Code
- Status: IN_PROGRESS (round 16 walkability / support audit, 2026-12-08; awaiting review)
- Branch: `feat/odaiba2027-city` (worktree `../city2127-odaiba2027-city`), tracking `origin/pivot/2027-2127`
- Base commit: `7736c0a7` (pivot); the kit, the four site folders and `odaiba2027-sites.md` checked out from `origin/main` `359a1990`
- Last verified commit: none (uncommitted working tree, 2026-12-05)
- Remote availability: local only, on the owner's instruction (review the images before publishing)

## Goal

One 2027 scene from the pivot masterplan plus the four 2027 sites (Teleport V2, TOYOTA ARENA TOKYO, お台場海浜公園,
ゆりかもめ台場站), Fuji TV at 1.35 ×, the 13 lots, delivered as `odaiba2027_fuji.glb`, `odaiba2027_core.glb`,
`odaiba2027_mid.glb`, `odaiba2027.blend` and `odaiba2027_hero.png` in `asset/models/odaiba2027/`.

## What exists

- `city_lib.py` (paths, lots, tables), `fuji27.py`, `city_mats.py`, `city_props.py`, `build_city.py`, `city_check.py`, `city_render.py`, `DIMENSIONS.md`.
- `city_report.json` (build: named buildings, sites, seams, lots, Fuji cut, budget) and `city_check.json` (re-import).
- Previews: `~/city2127-evidence/odaiba2027-city/` (hero 4K and night, plan of the four sites, 2027-over-2127 overlays, Fuji, fly-in, seams 1–3, 13 lot tiles, re-import hero).

## Validation (2026-12-05)

- `city_check.py`: CITY CHECK OK. Three GLBs re-imported into an empty scene equal the blend: 74 meshes, 857 Empties, 382,339 tris, 18 materials, 16 textures (≤ 2048 px), 33.9 MB; no Draco, identity transforms, COLOR_0 everywhere; four sea lots empty to ring + 15 m; nine land lots each with `LOT27_<lot>` ≤ 30 m; HAL223 at (−51, −59.8, 143) with no rotation; nothing above 120 m in the fly-in corridor (west max 83.3 m).
- Seam 3 (Daiba × Hilton chapel): 293 triangle pairs before, 0 after (chapel upper floors trimmed in u −45..34, v ≤ 7.67, z ≥ 5.75); section and street views before / after.
- Seam 2 (Q05): statue kept in place; lot top 15.9 m; 91 pedestal faces up to ≈ 4 m outside the ring (kept whole); hiding `LOT27_Q05` leaves the park and a paved fill.
- Seam 1 (Arena): parcel kept at its site position; ground 38,345 m² from X 700, ramp from the masterplan edge (z 0.04) to 0.68.
- Overlay with pivot `hero-a` / `hero-b`: Fuji frame, sphere and the named buildings line up.
- No app code changed; `npm test` / `npm run build` not run (asset-only).

## R6 Fuji TV look (2026-12-06)

- Scope: `fuji27.py` (facade cells, frame layers, sphere, bridge, gondola girder), `city_mats.py` (`fj27_facade_WIN`,
  `fj27_titan` with a roughness / metal map), `city_compare.py --set=r6`, `fuji_sheet.py` (crops / sheets), report key
  `fuji_r6`. Escalator, 7F terrace, roof garden, tower roofs, HAL223 window kept.
- Photos: Kikukawa aerial (whole-building reference, the only one in the two sources that shows sphere, roofs and
  lattice together; no full elevation exists in either) and JPX p.19 (sphere close-up). Cameras `r6_ref_aerial`,
  `r6_ref_below` match their direction; the aerial direction is inferred (shadows, gondola girder), not surveyed.
- Validation: build OK, `city_check.py` CITY CHECK OK (Fuji 41,320 tris, 21 materials, 22 textures, HAL223, fly-in);
  R5 (GLB backup) and R6 rendered by one script, one light. Evidence `~/city2127-evidence/odaiba2027-r6/` (`deliver/`
  sheets 01–06, `r5_backup/`, logs). Not committed.
- Conflicts for the team lead (spec-locked): sphere r 28 local = 75.6 m (real 32 m), 1.75 × too big against the 1.35 ×
  building; both wings rise to the roof round the ball, so the ball sits in a courtyard (photo: at the building edge,
  open on one side, lattice wells beside it) — sheets 01b / 06. Orientation of the ribbon is inferred from the photos.

## R7 photo correction (2026-12-06, local, not committed)

- Found: AQUA CiTY, DECKS and Hilton stand half a turn wrong in the shared layout / GLBs (3 AQUA views, DECKS bay view,
  Hilton bay view, OSM part names). Fixed in the 2027 build only (`city_landmarks.py`, turned about the footprint box
  centre); bay faces, DECKS deck frame, route C (now on the 3F seaside terrace, parapet slit) and roof-use xy follow.
- New tools: `refcam.py` + `ref_cams.json`, `refplan.py`, `reffoot.py`, `refcorners.py`; `city_compare.py --set=r7`.
- Validation: build exit 0; `city_check` all PASS (468,423 tris, Fuji 41,320, HAL223, fly-in clear); hero day 4K /
  night, fly-in and seam 3 re-rendered to `~/city2127-evidence/odaiba2027-r7/hero/`. Table and open points in
  `asset/models/odaiba2027/DIMENSIONS.md` (Round 7). R6 backup in `…/odaiba2027-r7/r6_backup/`.
- Open: the shared layout's rotationZ for the three groups (team decision); arena MAIN GATE direction and Statue of
  Liberty position (round 8: confirmed); Telecom Center, Teleport station, Daiba station and seaside park deck not yet photo-matched.

## R8 statue + junctions (2026-12-06, local, not committed)

- Statue rebuilt from photos (`marine-park/liberty27.py`, FACE 18°, figure 11 m, pedestal 6.7 m), plaza out of the Q05 lot.
- Junctions: Fuji base-map stubs removed; AQUA A4 now lands on a 3F deck plaza with an entrance; park promenade bridge
  continued to deck A3 (route P1). Numbers: `asset/models/odaiba2027/DIMENSIONS.md` (Round 8).
- Validation: marine + city build exit 0; `city_check` all PASS; GLB re-import (core, fuji, mid, marinepark) clean.
  Evidence `~/city2127-evidence/odaiba2027-r8/`; before/after in `…/odaiba2027-r7/compare/*_c0|c3.png`; R7 backup in `…/odaiba2027-r7/r7_backup/`.
- The owner's screenshot was not attached; junctions identified from the description.

## R9 render-compare loop (2026-12-06, local, not committed)

- Dream Loop could not run (no image-generation target / API); the same loop ran in Blender against the real photos.
- Round 1 links: walk test and sections found no new break; round 2 statue rebuilt (FACE 6°, NY proportions, thick
  raised arm, mantle cascade, head, patina, stone joints); round 3 entrance lobby, bearings, rail end posts, joint plates.
- Kit: `z27_check` accepts `LOT_KEEP` (low park ground kept in a lot, ≤ `LOT_KEEP_H`); marine sets it for Q05. Kit patina
  colours deeper (only the statue uses them).
- Evidence `~/city2127-evidence/odaiba2027-r9/` (`final/deliver/`); table in `asset/models/odaiba2027/DIMENSIONS.md` (Round 9).
- The owner's screenshot was not attached (again); acceptance cameras chosen as described there.

## R10 geography + landmarks (2026-12-06, local, not committed)

- Dream Loop not usable (no image target / API); Blender loop against GSI orthophoto, OSM and Commons photos. Google Earth not operated.
- W1 West Promenade deck from OSM 164410014 (A3 / P1 now walk lines on it); trees / lamps under elevated walks removed.
- Fuji 2027 ball r 16 local (real 32 m × 1.35), moved to the bay side, on a cradle beam; the 2127 sphere constants unchanged
  (HAL223, hero pivot, frame unchanged; city_check PASS). Owner to confirm this departure from the old r 28 lock.
- Statue: concrete pedestal with corner rebates, tablet lower and closer, collar / shoulders.
- Evidence `~/city2127-evidence/odaiba2027-r10/` (`deliver/` 00–13, `r9_backup/`); table in DIMENSIONS (Round 10).

## R11 Fuji orientation (2026-12-06, local, not committed)

- Measured road / FCG / AQUA angles on the GSI orthophoto + OSM: only Fuji was off (-33.38 deg); turned the 2027 building 33.36 deg about
  the HAL223 window (`fuji27.TURN_DEG`); W1 east arm ends in a porch on the podium. Error now -0.02 deg.
- Owner / pivot team: the 2127 Fuji is still square to X, so the era switch now shows a 33 deg turn (hero centroid 50 px) and the web
  fly-in crosses the 2027 glass 33 deg off square; the HAL223 venue room was not checked against the turned facade.
- Evidence `~/city2127-evidence/odaiba2027-r11/` (`deliver/`, `align_*.json`, `r10_backup/`); table in DIMENSIONS (Round 11).

## R12 owner screenshots 1–6 (2026-12-07, local, not committed; git not on PATH, status unchecked)

- Statue (`liberty27.py`) rebuilt on a photo-calibrated grey model: shoulders, sway, back folds, torch grip, tablet hold.
- Fuji: podium floor bands were full slabs across the grand-stair canyon (screenshot 2 grey plane / two bands) → rings
  only; rear top corridor 112–ROOF hid the ball from the south (screenshot 5) → local 76–84 under the ball (photo 022);
  `fj27_titan` warm champagne and smoother, measured against the white facade in photo 022.
- Kit `z27_kit.stair()` tread / riser / nosing winding was reversed (treads nz −1); fixed for every caller. Daiba Station
  and other kit users pick it up on their next rebuild (not rebuilt this round).
- `build_city.drop_floating_planting`: masterplan planting islands with nothing within 1 m below or 1.5 m beside are
  removed (76 islands: Roof_Garden_Area beds at z 31.9–32.6 beside DiverCity, screenshot 3, and the detached
  Parking_Facade_Screens_Planted troughs).
- `city_props.parking` rewritten (screenshot 4): one street-aligned pad, stall modules, a driveway marched at ground
  level to a road found through the ROAD_* BVH (Q03 / Q08 / Q02C: 24 / 48 / 52 stalls), base-map trees on the pad removed.
- `city_check` OK (HAL223, fly-in, 492,948 tris, 45.8 MB). Evidence `~/city2127-evidence/odaiba2027-r12/deliver/`
  (before = R11 GLBs, after = R12 GLBs, both re-imported into an empty scene by `compare_r12.py`).

## R13 ball → east tower bridge (2026-12-07, local, not committed)

- R12 bridge (measured, `bridge_probe_r13.py`): sealed at both ends (solid collar in the mouth, uncut ball skin, the
  tower's window wall), no floor behind either end (hollow ball / tower), deck 106.30 between frame bands 103.95 / 108.90,
  ceiling corners 1.0–1.35 m clear of the ball.
- Official maps (25F はちたま MAP, 24F MAP, 館内ルート info4): the way out of the ball is 24F, one floor under 25F. Now deck
  on band 103.95 (world 140.33 m), door in the ball skin + 24F lobby with lift, open collar, door in the east tower west
  wall + lift lobby, frame band / mullions stopped at the box. Walk line continuous, 0 gap, max step 2 cm (thresholds),
  checked again on the re-imported GLBs. `city_check` OK.
- Tange 1:2,000 section PDF (architecture-history.org) is 404: slab, threshold, door sizes and the model's floor
  numbering vs the real 24F are 暫估. Evidence `~/city2127-evidence/odaiba2027-r13/deliver/`.

## R14 rear strut removed (2026-12-07, local, not committed)

- The "white member ending in the air" seen from the ball was not the bridge: magenta-marked in the built .blend it is
  the R10 rear strut from `fuji27.sphere()` (FUJI27_frame, ball south equator y 100 → z 61, 56.7 m). Its free end had
  19.4 m of air under it and nothing beyond; no deck, railing or door. Removed with its collar (strut_probe_r14.py:
  no geometry at mid-span after, in the .blend and the re-imported GLBs). 24F bridge walk unchanged (gap 0, step 2 cm).
- Evidence `~/city2127-evidence/odaiba2027-r14/deliver/`.

## R15 city-wide circulation audit (2026-12-07, local, not committed)

- New tools in `asset/models/odaiba2027/`: `inventory_r15`, `audit_r15` (floating clusters, open walk edges, roads
  under buildings), `cand_views_r15` (magenta locator / fixed cameras, `--glb`), `plan_r15`, `walk_r15` (1.6 m eye,
  0.25 m samples), `reach_r15` (flood fill; cannot climb stairs), `foot_probe_r15`.
- Two stair feet ended on lawn with no path: DECKS seaside stair C3 and the Teleport Bridge north stair. New
  `city_streets.foot_links()` + `build_city._stair_feet()` add `WALK27_feet` (2.5 m paving, kerbs) to the nearest
  sidewalk with headroom checked; walks in the .blend and in the re-imported GLBs: grass 19.3 → 0 m and 29.7 → 0.2 m.
- Also fixed: `station_link()` corner order (its slab top faced down; same order fix applied to the new paths).
- 待確認 (not invented): Hilton / Nikko 2F link from Daiba station (official "直結", floor unknown); Hilton forecourt
  shows a blank podium wall, no doors. AQUA 3F doors remain closed glass + 0.8 m vestibule (R9 design).
- Evidence `~/city2127-evidence/odaiba2027-r15/deliver/`. city_check OK, budget 45.79 MB (was 45.78).

## R12 rex: Fuji back to the frame (2026-12-08, committed and pushed to main)

- Instruction: rex 2026-12-08 (replaces R11's turn to the real streets). `fuji27.TURN_DEG = 0`: long side 0.0°, pane normal (−1, 0, 0),
  fly-in square with 9.0 m clear width, era overlay IoU 0.517 / centroid 18.9 px at 1080 width (33.6 px at 1920; same geometry as R10).
- W1 neck + porch on the unturned podium face (gap 0, step 1.8 cm); DiverCity cut caps stepped per 1 m (4,641 cut faces, 12 walls);
  Arena drive + turning circle to the MAIN GATE (`city_streets.arena_gate_drive`); Q08 lot + 20 m cleared of 2 whole blocks.
- New tools: `align_r12.py`, `views_r12.py` (same cameras for R11 / R12 GLBs), `glb_audit_r12.py` (site containment, overlap names,
  Arena / Q08 probes). Numbers and the four `masterplan_overlap.json` answers: DIMENSIONS "Round 12：Fuji 轉回框架方向".
- The local R12–R15 passes of 2026-12-07 (statue, parking, ball bridge, stair feet, kit `stair()` winding) ship in the same commit.
- Evidence `~/city2127-evidence/odaiba2027-round12/deliver/`. city_check OK (498,177 tris, 45.4 MB). Asset-only: `npm test` / build not run.

## R16 walkability and support audit (2026-12-08, three-round Dream Loop in Blender)

Base: feature `068572c9` = main `c40986c8` (R12 rex: Fuji `TURN_DEG = 0.0`; Hero, HAL223, sphere r 16, lots and budget
kept). Evidence: `~/city2127-evidence/odaiba2027-round16/` (`r1` sections / side views, `r2` photo compares, `r3` GLB
checks, `selftest`, `deliver` Hero before / after, `refs` Commons photos).

- New checkers (all read the .blend or, with `--glb`, the three GLBs in an empty scene): `stairs_r16.py` (every flight:
  headroom per tread, top arrival, way at the top, foot; 通道被擋), `support_r16.py` (mesh islands: 底部有間隙 / 浮空),
  `bridges_r16.py` (every link both ways: floor, headroom, arrival), `selftest_r16.py` (counterexamples in a throw-away
  scene: sealed stair → 通道被擋, unit lifted 0.2 m → 底部有間隙; PASS).
- Fuji sealed stair: reproduced on `b7843f41` (headroom 0.06 / 0.07 / 0.24 m under `FUJI27_frame`); fixed since
  `c7cb3c59`; all 7 garden flights pass. Landing planter troughs dropped (`fuji27.grand_stair`, no source).
- Daiba station: pier u 13.5 removed (its cap beam crossed the -0.6/-14.7 stair, headroom 0.01 m; assert in
  `build_daiba.stairs`); platform bench over that stair opening dropped; lift cars parked on a pit slab (was a plate
  mid-shaft); stair rails on posts.
- Teleport: escalator-hall landing slab stops at the stair (headroom 0.13 m → clear).
- Rails on posts (`z27_kit.stair_handrail`, `rise=`): Daiba, marine lookout / promenade stairs, C2 / C3.
- Arena: hedge bed solid to the kerb (was a sheet 0.35 m up); bench under the grand stair dropped; `cut_under` kills
  small islands with ≥ 2 corners inside.
- City pass (`build_city.py`): furniture seated (6), base-map markings draped (119, ≤ 0.35 m), guardrail beams with
  no posts given posts every ~2 m (31) or removed (3); parking barrier booms get a gate post (`city_props.parking`).
- Validation: `city_check.py` 41 PASS / 0 FAIL (503,911 tris, 76 meshes, 21 materials, 45.9 MB); GLB walk: 55
  flights, 6 known (below); bridges 16/16 walks clear; support (GLB) 0 gap; floating 178 → 137 (blend; 107 GLB),
  the rest inside masses / behind glazing.
- Known, not changed: Hilton stair inside a closed mass; DECKS stair feet (143,255 / 160,202) read by the foot probe;
  Teleport escalator first step 0.1 m under paving; marine stair foot under the hedge strip; Teleport cover posts
  hung from the stringer (legal); Nikko small plate by the rotunda (X -274 Y -245).
- Photo compare (Commons): arena main gate matches (drum, eave, glass gate, stair to the right); statue photo direction
  conflicts with R9's geotagged evidence (she faces E): not changed; Hilton / Grand Nikko / Daiba station / AQUA
  女神のゲート photos not at a reproducible angle: no change.

## Bridge materials pass (2026-12-12, branch `feat/odaiba2027-bridge-materials`, not committed)

Materials and colours only, from Commons daytime photos; layout unchanged. Full table (refs, roles, hex, photo samples,
structural notes): `asset/models/odaiba2027/BRIDGES.md`.

- New vertex-tint roles on existing shared materials (no new material / texture / draw call; tris unchanged):
  `yk_pier` / `yk_deck` / `yk_girder` (Yurikamome), `pd_edge` / `pd_soffit` / `pd_pier` / `pd_rail` (Daiba-side decks:
  grey concrete, charcoal railings), `b1_girder` / `b1_soffit` / `b1_rail` (B1, photo match 推定), Teleport `tb_white` / `tb_grey`.
- Masterplan `rail_structure` (metallic .45, mirrored the sky) is re-roled per face in `city_mats.bridge_role`; counts in
  `city_report.json` `steps.bridge_roles_r17`. Route C, the marine ring bridge and station boxes are unchanged (no photo).
- `bridge_views.py`: same-camera renders (`p_*` follow the photo directions).
- Validation: `city_check` OK (21 materials, 22 textures, 45.92 MB); `z27_shared_check` SHARED OK on the four site GLBs;
  `bridges_r16 --glb` 16 walks / 0 problems; `npm run build` OK. Evidence `~/city2127-evidence/odaiba2027-bridges/final/`.
- Not real bridges of the scene: Rainbow Bridge, Yume no Ōhashi, Nozomi Bridge, Ariake-nishi canal bridges, Shutoko viaduct.

## Ground pass (2026-12-13, same branch, not committed)

Streets, paving, lawn, street trees, deck paving and preview light in the generators; full notes `asset/models/odaiba2027/GROUND.md`.

- New `city_surface.py` (road cut before `city_ground`, per-layer ground roles, left-hand markings, gutters, signals,
  tactile blocks, street-tree rows, tree pits) and `city_trees.py` (species library → `odaiba2027_trees.glb`; Empties
  gain the extra `species`). New city-only materials `z27_lawn`, `z27_pave`, `z27_granite`, `z27_deck`, `z27_road`.
- Preview light: exposure −1.8, sky 2.4, sun from the SSW (bridge_views and the saved .blend).
- Validation: `city_check` OK (572,534 tris, 26 materials, 26 textures, 54.7 MB); `z27_shared_check` SHARED OK (sites
  and city); `bridges_r16 --glb --report` 16 / 0; `npm run build` OK; `npm test` stops at the Windows assertGuard SIGKILL
  assertion (environment, as on 2026-12-12); `git diff --check` clean. Evidence `~/city2127-evidence/odaiba2027-ground/`.
- A GLB consumer must instance `odaiba2027_trees.glb` at the Empties (the evidence viewer does); the city files keep the
  trees-and-lamps-are-Empties contract.

## Urban Environment Pass 2 (2026-12-12, same branch, not committed)

Car parks, parks, street furniture, 2027 traffic, coast railing and a Tokyo Bay backdrop in the generators; full notes
`asset/models/odaiba2027/ENVIRONMENT.md`.

- New `city_env.py` (placement), `city_life.py` (2027 vehicles and street furniture → `odaiba2027_props.glb`),
  `city_backdrop.py` (skyline, landmarks, Rainbow Bridge, cranes → `odaiba2027_backdrop.glb`); `city_trees.py` gains
  seven plant kinds; `city_surface.py` closes 18 open road ends (215 m) and marks the north beach; `PROP27_` Empties.
- Validation: `city_check` OK (59.9 MB ≤ 60, about 0.1 MB headroom); `z27_shared_check` SHARED OK; `bridges_r16 --glb
  --report` 16 / 0; `npm run build` OK; `npm test` stops at the Windows assertGuard SIGKILL assertion (environment);
  `git diff --check` clean. Evidence `~/city2127-evidence/odaiba2027-env/` (viewer `viewer/`, renders `final/`).
- No building was added: every building the brief lists already stands in the masterplan; none was found missing.

## Road Network Pass 3 (2026-12-13, same branch, not committed)

Vehicles removed and the road surface repaired in the generators; full notes `asset/models/odaiba2027/ENVIRONMENT.md`
("Road Network Pass 3").

- `city_env.PLACE_VEHICLES = False`: no 2027 car, taxi, bus or truck is placed (slots still reserved; car parks,
  markings and stalls stay; `city_life` vehicle models kept; 2127 untouched).
- Off-white bands across the Fuji TV / Nikko road had four causes, all fixed at the source:
  1. `build_city.cut_mesh` bisected every road strip along each site polygon's infinite plane, leaving 846 unreadable
     road faces, now 337. It now bisects only the faces near the polygon.
  2. The boolean road cut left cutter cap faces in SIDEWALK_NETWORK, which `city_ground` lifted over the asphalt.
     `city_surface._cut` drops them.
  3. The masterplan draws the corridor as separate strips with walk stone between them. `city_surface._fill_corridors`
     paves the gaps (333 fills, 59k m²) and marks them as raised medians or hatched zones.
  4. Road faces cut shorter than they are wide had their axis read across the road. The axis now comes from the faces'
     shared edges.
- New road-only check: `bridge_views.py -- <out> --roads --only=rd_a_plan,…,rd_g_walk` renders views A–G.
- Validation: `city_check` OK (58.6 MB ≤ 60), `z27_shared_check` SHARED OK, `bridges_r16` 16 / 0, `npm run build` OK,
  `git diff --check` clean. Evidence is in `~/city2127-evidence/odaiba2027-roads/` (r0–r8).
- Open:
  - The masterplan has no Shutoko elevated route or ramps; view F shows the east loop road.
  - Small lawn slots remain at a few strip ends.

## Detail Pass 4 (2026-12-13, same branch, not committed)

Close-range (5–30 m) detail generated in `city_detail.py`, with full notes in ENVIRONMENT.md under "Detail Pass 4". It
leaves the 2127 city, the survey, people, vehicles and the city layout unchanged.

- **Yurikamome:** the masterplan sheet is replaced by a box-girder AGT viaduct.
  - LOD1 `Z27_*_viaduct` stays in the city files.
  - LOD0 goes in the new `odaiba2027_detail.glb` (about 323k triangles, 27 MB, an extra outside the 60 MB budget).
- **Decks:**
  - 600 × 300 tiles with 5 mm joints in `z27_deck`
  - real stone bands, joints, trims, drains, tactile pads and beams
  - fittings on the railings
  - the Aqua City entrance and facade kit
- **Roads:**
  - The dark and light strips were shadows, not z-fighting.
  - Kerbs, gutters and manholes were added (69 km of kerb).
  - The city ground materials got normal maps.
- **Trees:** LOD0, LOD1 and LOD2 in `trees.glb`; the viewer switches LOD by distance.
- **Validation:**
  - `city_check` OK at 59.7 MB ≤ 60
  - `z27_shared_check` PASS 37 / 37
  - `bridges_r16` 16 / 0
  - `npm run build` OK
  - `git` is not installed here, so there was no `git diff --check`; the changed files were checked by script for
    trailing whitespace and tabs.
- **Benchmark** (headless Chrome, d3d11, same PC and camera):

  | View | before4 | after |
  | --- | --- | --- |
  | D01 | 144 fps | 151 fps |
  | D08 | 157 fps | 155 fps |
  | 01 orbit | 149 fps | 138 fps |

- **Evidence:** `~/city2127-evidence/odaiba2027-detail/`
  - `r0_before`, then rounds `r1`, `r2`, `r3`
  - `viewer/` holds the browser shots
- **Open:**
  - Facade detail only for Aqua City (Fuji TV and the others still need it).
  - Fuji TV west wing entrance not detailed.
  - Props have no LOD.

## Pass 5: conflict repair, roads, hotel quarter (2026-12-13, same branch, not committed)

Every conflict is fixed at its source in the build: `city_clash.py` finds it, `city_resolve.py`, `city_fujiedge.py` and
`city_hotels.py` repair it, and the check runs again on the joined city. No people or vehicles were added. The 2127 city
and the survey are untouched.

- **Collision check** (`city_clash.py`):
  - 415k road samples (2.5 m), the AGT car envelope along every track (6,798 stations), piers, trees, footbridges ×
    buildings, and buildings × buildings. Broad phase is bbox, narrow phase is BVH ray / overlap.
  - Designed conditions are counted separately in `clash_report.json` `legit`: drive-under ≥ 3.2 m, forecourts and
    vehicle portals, links abutting a facade, station-deck joins.
  - Markers go in `odaiba2027_collision.glb`. The viewer toggle is 「碰撞檢查」.
  - **Open findings: 4,403 → 0.**
- **Fuji TV roads:** Fuji is locked at 1.35× by spec, so option A (move the building) is out. Option C (underpass) was
  built and then rejected, because any trough below −0.8 m renders as the app's sea plane. Option E is used instead:
  10 kerbed forecourts (pave, kerb, stop line, planters, bollards) where streets met the faces; traffic turns at the
  neighbouring junctions. No road was deleted or sunk.
- **Yurikamome:** no hits on the car envelope. The Hilton station wedge became a 2F deck (soffit 6.9 m, 7 columns), and
  the 272 chapel faces over the road were removed. The station–hotel links are kept. 53 piers in carriageways got
  kerbed islands.
- **Other repairs:**
  - Hilton W: a podium soffit at 1.2 m over the loop road was raised to 4.8 m on 5 columns.
  - AQUA CiTY: an orphan road strip inside the building was removed.
  - DECKS / AQUA: 78 footbridge faces running through the malls were removed, so the walkways now end at the facade.
  - 4 vehicle portals (Hilton, Nikko, DiverCity).
  - 7 kerbed aprons round small buildings standing in car parks (Teleport stair foot, east of Fuji, Aomi).
  - 10 kerbed strips where an aisle met a wall.
  - 6 filler blocks on carriageways and 463 trees inside or against walls were removed.
- **Hilton (`city_hotels.py`):**
  - The grey centre is the ground-level arrival court (z 0.07, about 100 × 55 m), not a roof.
  - Entrance: canopy 24 × 12 m at 5.2 m clear, columns, lit sign, downlights, glazed screen, revolving door, step, ramp
    with rails, luggage bay.
  - One-way turnaround (r 8–14.5 m) round a fountain island, with a taxi bay on the outer lane and a 100 m drive to the
    east street.
  - Raised beds, benches, timber terrace, lamps and trees.
  - South door canopy.
- **Nikko–Hilton plaza:**
  - Stair, two escalators and a glass lift from the station deck (7.0 m) to the plaza (0.35 m).
  - 30 m covered walk to the new Nikko west door (canopy, doors, sign).
  - Taxi rank with shelter under the viaduct.
  - Planters with trees, benches, lamps, 3 wayfinding totems (station / hotels / AQUA·Fuji).
- **Budget:** core 40.59 + mid 15.24 + Fuji 4.11 = 59.95 MB ≤ 60. The fine parts (hedges, fountain, treads, bollards)
  are in `odaiba2027_detail.glb`.
- **Validation:**
  - Build exit 0, clash `{}`.
  - `city_check` 41 PASS / 0 FAIL (GLB re-import).
  - `bridges_r16 --glb` 16 walks / 0 problems.
  - `z27_shared_check` SHARED OK.
  - `float_check_r12`: the 12 Pass-5 hits are coplanar contacts (bed / hedge on its own base).
  - `npm run build` OK.
  - `npm test`: 63 / 70 pass. The 7 that fail are Windows or environment issues outside this pass: `assertGuard`
    (signal null, not SIGKILL); four survey-loading tests (`C:\C:\` path); two needing `ws` in `survey/node_modules`.
  - `git` is not installed on this PC, so there was no `git diff --check`.
- **Evidence:** `~/city2127-evidence/odaiba2027-pass5/`
  - review rounds `r1` to `r4`; `r4/sheet.jpg` holds the 12 acceptance views `p5_01`–`p5_12`
  - logs `build1`–`build21`
  - checks in `final/`
- **Open:**
  - Teleport site footbridge pier: it still sits in a hatched island, with a 3 m² apron only.
  - The Nikko door view has a plaza lamp in the sightline.
  - The Hilton loop drive-under is not dressed (no lights or markings).

## Pass 6: geography, road network, vehicle / rail tests (2026-12-13, same branch, not committed)

No scene vehicles or people were added. The 2127 city and the survey are untouched, and the `LOT27_*` objects were not
touched. Fuji TV stays in the 2127 civic frame at 1.35× (team lead, 2026-12-13), and the roads were re-planned
around it.

- **Road network as data** (`city_roadnet.py` → `odaiba2027_roadnet.json`):
  - The road meshes and the car paths come from one source.
  - Lanes exist only on OSM car ways, with the tags kept. Pedestrian ways go in `pedestrian`, without lanes.
  - Traffic keeps left. Each lane has next lanes and a turn class.
  - Lane width is at most (carriageway − 0.7 m) / lanes.
  - Junction stop lines are set back 3–10 m.
- **Fuji underpass:** the 湾岸線 and 国道357 carriageways between the cross streets east and west of Fuji drop at 6 % into a box.
  - Box levels: lid soffit −1.1, floor −6.6, portal beam −2.0.
  - The ramps have retaining walls, parapets and lights. The cross streets stay at grade on the lid.
  - The viewer masks the sea plane (−0.8) out of the open ramps with a stencil built from `roadnet.underpass.sea_mask`.
  - by_level:
    - underpass: 48 roads, 8.29 km;
    - tunnel: 2 tertiary roads, 1.84 km (R44837351_0, R44837353_0);
    - bridge: 5 roads, 0.29 km (台場青海線, 青海縦貫線).
  - The full list is in `final/metrics.json`.
- **Car parks** (`city_lots.py`) follow the 16 OSM surface-lot outlines:
  - Asphalt outside an outline becomes lawn.
  - 7,705 parking marks outside the outlines were removed.
  - 1,794 trees on the lots' new asphalt were removed.
  - 1,762 m² of masterplan boardwalk crossing the 青海 lots were removed. No OSM way of any kind runs inside those outlines.
- **Hilton:** the station-to-hotel walkway deck stopped in mid-air 26–30 m short of the hotel (the white corridor that
  ended abruptly). `city_resolve.hilton_walk_deck` now:
  - runs the deck 27.7 m along its own axis, flush into the curved wing;
  - adds 3 columns (r 0.4 m).

  The arrival drive is public road → R-1 service drive → R-2 one-way clockwise ring → public road, and the route test passes.
- **Yurikamome** (`city_detail.py`):
  - The west curve had 2.58–3.0 m between track centres, so its walls overlapped. The tracks are now pushed apart to at
    least 3.7 m, with at most 0.558 m of movement and none within 150 m of the station.
  - The turnout throats are left open over 44 segments (84.9 m), with capped wall ends.
  - The station platforms now follow the curved track.
  - Wall-to-wall width test: 353 failing samples → 1 sample (2.44 m against 2.47 m at (360.5, 309.7), crossover edge).
- **Hidden vehicle tests** (`city_drive_check.py`, nothing placed in the scene). Envelopes: car 4.8 × 1.9 × 1.7 m and large 12 × 2.5 × 3.8 m, swept every ≤ 0.5 m. Results:
  - Landmark routes: 144 / 144.
  - Reverse links 0, link jumps 0, duplicate lanes 0, low-headroom crossings 0.
  - Abnormal dead ends: 10. Same-level unlinked crossings: 28.
  - Strict body test: car fails on 539 / 832 lanes; sample drivable ratio 0.864.
  - Wheel test: car 454 lanes, ratio 0.906; large 554 lanes, ratio 0.788.
  - The main causes are OSM lane counts wider than the drawn carriageway: granite sidewalk, pier islands, grass. Hot cells: (37, −830), (11, −790), (−261, −334), (97, 145).
- **Viewer** (`~/city2127-evidence/odaiba2027-env/viewer`):
  - Pass 6 debug panel: 9 toggles, the colour legend and 4 hide options.
  - URL presets: `?debug=…&hide=…`, and `?cam=ex,ey,ez,tx,ty,tz[,lens]`.
  - Review views R01–R12.
- **Budget:** core 38.00 + mid 14.70 + Fuji 3.92 = 56.62 MB (≤ 60). The detail file is 33.49 MB. City 585,039 triangles; detail 444,726.
- **Performance** (headless Chrome, this Windows PC, measured):
  - 700 m orbit: 149.7 fps average, p95 7.1 ms, 884 draw calls.
  - Hilton close-up, still camera: 155.5 fps, 367 draw calls.
  - Underpass, still camera: 154.5 fps, 632 draw calls.
- **Validation** (build14):
  - Build exit 0.
  - Clash: 0 open clusters. build9 had 197 `tree_in_road` clusters, all inside the grown lots; fixed at the source.
  - `city_check` CITY CHECK OK (file size 59.4 MB ≤ 60).
  - `bridges_r16 --glb`: 16 walks, 0 problems.
  - SHARED OK.
  - Float, hedges: 50, the same set as Pass 5.
  - Fuji escalator headroom: 2.97 m minimum.
  - `npm run build` OK.
  - `npm test` 63 / 70: the same 7 Windows / environment failures as Pass 5.
- **Geo calibration** (OSM bbox centre against the model):
  - DECKS 0.2 m, お台場海浜公園駅 0.2 m, 台場駅 3.3 m, AQUA CiTY 8.1 m, Hilton 9.1 m, Grand Nikko 9.5 m, DiverCity 18.7 m.
  - Fuji 79.8 m, intentional (locked).
  - 東京テレポート駅: 98.1 m against the teleport site's bbox, which includes the plaza. The station building itself is unverified.
- **Evidence:** `~/city2127-evidence/odaiba2027-pass6/`
  - review rounds `round1`–`round3`, captured with `cdp_shots.mjs` from the scratchpad;
  - `hilton/before` and `hilton/after`;
  - checks in `final/`: metrics.json, geo.json, drive_report.json, logs;
  - logs `build5`–`build14`.
- **Open:**
  - Hilton library model: 10,476 internal overlap pairs. These are trim against wall and glazing against paint: contacts in the source model, not repaired. The podium, balcony and cornice zones were not changed.
  - 10 abnormal dead ends and 28 same-level unlinked crossings.
  - Lane fails where OSM lanes exceed the drawn carriageway. Not widened: that would move kerbs into sidewalks.
  - One rail sample is 0.03 m short at the crossover.
  - The 青海 lots have no stall marks or aisles.
  - The transit deck has open sides (top and soffit only, from the masterplan).
  - The DiverCity offset is 18.7 m.

## Pass 7: Fuji TV plaza and DiverCity car parks (2026-12-14, same branch, in progress, pushed as WIP on owner request)

- **Scope:** the ground round the locked Fuji TV building (not moved, not rotated, 1.35×, HAL223 untouched) and the two
  surface car parks beside DiverCity, OSM 246628657 青海第二臨時駐車場 and 149833596 青海臨時駐車場. No vehicles, no people,
  2127 model, survey and transition untouched. The two owner screenshots named in the brief were not attached.
- **Land use** (GSI orthophoto + OSM, `~/city2127-evidence/odaiba2027-pass7/refs/`): both lots are real surface car
  parks; the round park and the strip toward DiverCity are シンボルプロムナード公園 and stay park. Lot 149833589 is not modelled.
- **Code:** `city_p7lib.py` (shared helpers), `city_lot7.py` (car parks from one outline), `city_plaza7.py` (plaza),
  `city_p7_check.py` (checks), called from `build_city.py` after the roadnet. LIBRARY.md section "One-outline ground
  rebuilds — pass 7".
- **Car parks:** one outline per lot is the only source. Old ground, stall paint and kit inside are deleted, never covered.
  2,320 stalls 2.5 × 5.0 m, 6 m two-way aisles, 4 accessible stalls (3.5 m + transfer), islands every 13th stall, kerbed
  2.5 m planting edge, path with zebra crossings, entrance to the nearest kerb lane with gates, booth, P sign, stop line and
  arrows, dropped kerb at the mouth. Ordinary stalls use the baked stall texture `z27_lot_stall`. `roadnet.parking` holds
  driveway, spines, aisles and stalls for the traffic layer.
- **Plaza:** zones A (granite, 0.6 m bands on a 12 m grid), B (7.5 m walk round the base with drain), D (dark entrance
  fields), E (deck landing), tactile axis, steps at all four doors (S added: the pass-6 underpass lid there is now walk),
  1:13 ramp with rails, 12 planters with trees and shrubs, benches, totems, lamps. Old surfaces within 30 cm of the plaza
  are cut on its outline and the covered parts deleted (one layer).
- **Budget:** `compact_nodes` rounds node transforms in the exported GLBs (0.1 mm / 1e-6), JSON without spaces: -0.56 MB.
  Build round 4: core 40.19 + mid 15.43 + Fuji 4.11 = 59.73 MB (≤ 60). Pass 6 ended at 59.37 MB (`city_check.json`); the
  56.62 MB above is an earlier figure.
- **Checks (round 4, `p7_check.json`):** stalls outside asphalt 0, on grass 0, overlapping 0, markings outside 0,
  unreachable 0 / 2,324 (hidden 2.4 m envelope, road → driveway → spine → aisle → stall), lot ground duplicates and
  intersections 0, plaza inside base 0, over carriageway 0. **Not yet 0:** plaza `duplicate_ground_surfaces` 72 (plaza
  granite with Z27_A_ground lawn / road within 5 cm), `invalid_ground_intersections` 106 (Z27_A_fuji_forecourt 63,
  Z27_A_ground road / lawn 43 over the plaza), `lawn_faces_over_plaza` 5.
- **Not done yet:** the three render rounds and images 1–9, re-running city_check / drive / bridges / shared / float /
  escalator checks on round 4, viewer restart. `npm run build` OK; `npm test` run per file (results in the commit message).

## Open issues (owner / team decisions)

- Fuji 1.35 × overlaps the DiverCity parking wing: 4,641 faces cut and capped (R12). Keep the scale (spec question #1) or shrink?
- Q02C: four towers (42–151 m) replaced by 9 m shops; Q01 revetment and promenade, Q04 / Q06A small blocks moved into lots.
- Fountain not modelled; energy lots may still move (spec); kit `z27_kit.LOTS` still holds the pre-pivot values (sites unaffected).
- Teleport site: its `.blend` and `.glb` differ by 218 m² at (430–440, 150–160), z ≈ 6 (counts equal); site team to re-export.
- Bridge geometry (BRIDGES.md): the masterplan Yurikamome guideway has no box girder (one sheet + bars); the Teleport
  Bridge lacks the real continuous canopy / glass sides; Daiba-side railings are glass panels where the real ones are bars.
- `masterplan_overlap.json` (four sites) do nothing on the city GLBs (merged mesh names); if the app loads the city GLBs, skip overlapCut.

## Next step

rex / owner review the R12 sheets; the pivot app can switch to the three city GLBs (no overlap cut needed).
