# odaiba2027-city: whole 2027 台場 scene for the 12/8 alignment test

- Owner: project owner; built by Claude Code
- Status: WIRED into the time jump on `pivot/2027-2127` (round 16 GLBs, rex 2026-12-09; see [pivot handoff](pivot-2027-2127.md#全城-2027-接入2026-12-09rex-同日指示合入-pivot快轉至-c752a7d2)); 2027 people and cars are the next step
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

## Open issues (owner / team decisions)

- Fuji 1.35 × overlaps the DiverCity parking wing: 4,641 faces cut and capped (R12). Keep the scale (spec question #1) or shrink?
- Q02C: four towers (42–151 m) replaced by 9 m shops; Q01 revetment and promenade, Q04 / Q06A small blocks moved into lots.
- Fountain not modelled; energy lots may still move (spec); kit `z27_kit.LOTS` still holds the pre-pivot values (sites unaffected).
- Teleport site: its `.blend` and `.glb` differ by 218 m² at (430–440, 150–160), z ≈ 6 (counts equal); site team to re-export.
- `masterplan_overlap.json` (four sites) do nothing on the city GLBs (merged mesh names); if the app loads the city GLBs, skip overlapCut.

## Next step

rex / owner review the R12 sheets; the pivot app can switch to the three city GLBs (no overlap cut needed).
