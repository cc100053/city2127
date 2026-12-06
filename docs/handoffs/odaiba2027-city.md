# odaiba2027-city: whole 2027 台場 scene for the 12/8 alignment test

- Owner: project owner; built by Claude Code
- Status: IN_PROGRESS (local whole-city version for owner review; not committed, not published)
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

## Open issues (owner / team decisions)

- Fuji 1.35 × overlaps the DiverCity parking wing: ≈ 9k faces cut and capped. Keep the scale (spec question #1) or shrink?
- Q02C: four towers (42–151 m) replaced by 9 m shops; Q01 revetment and promenade, Q04 / Q06A small blocks moved into lots.
- Fountain not modelled; energy lots may still move (spec); kit `z27_kit.LOTS` still holds the pre-pivot values (sites unaffected).
- Arena: no road joins the masterplan street at X ≈ 680 yet (ground and ramp only).
- Q08: base-map blocks near the ring were left (their centres lie outside it).

## Next step

Owner reviews the previews; then commit, publish the evidence and push (separate step on the owner's word).
