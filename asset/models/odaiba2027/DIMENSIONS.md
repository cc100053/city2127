# 2027 台場 whole city: sizes, sources, estimates

World metres, Blender +X east / +Y north / +Z up (three.js x, y, z = Blender X, Z, −Y). Every mesh is at identity; trees
and lamps are `TREE27_` / `LAMP27_` Empties. Rebuild: `build_city.py` on the masterplan blend (header of the script), then
`city_check.py` (re-import) and `city_render.py` (previews to `~/city2127-evidence/odaiba2027-city/`).

## Sources

| Item | Source | Status |
| --- | --- | --- |
| Base map, 8 named buildings | `odaiba-masterplan/odaiba_masterplan_v01_phase03d.blend` (pivot `7736c0a7`) | measured; all 8 at 0.0 m from `src/odaiba-layout.json` |
| 13 lots | pivot `LOTS` (`city_lib.LOTS`) | measured |
| Hero camera | (−660, 600, 230) → (3, 1, 55), vFOV 42°, 3840×2160 | spec |
| Teleport V2, Arena, Marine Park, Daiba station | `origin/main` `359a1990` site `.blend` (checked against each `.glb`: tris, bbox ≤ 2 cm, Empties) | measured |
| Fuji TV (`FUJI27_*`) | procedural (`fuji27.py`), civic frame `civicAt` ×1.35 | **estimate** (spec question #1) |
| Fuji HAL223 window | Empty `FUJI27_HAL223` (−51, −59.8, 143), opening 9.0 × 4.5 m, −X out | spec position, opening size estimate |

## Fuji TV at 1.35 ×

Floor pitch 4.95 m, roof 123.75 m local (≈ 172.8 m world top incl. the civic offset), podium top 21 m, corner piers 9 × 9 m,
sphere r 28 m local (37.8 m world) at local (−18, 100, 23). Sky corridors: the bay face keeps one at z 62–71; the rear face
has three (41–50, 62–71, 112–roof); the bay-face top corridor was left out so the sphere crown reads from the hero (the
2127 reference shows it there as well). Footprint world X −69.8..140.9, Y −148.9..−5.8.

### Round 6 look (photo match)

References: Kikukawa FCG page (aerial, 3,200 titanium panels, dull finish, joints run through the poles) and Fuji Media
Holdings disclosure PDF p.19 (sphere from below). Sphere (`fuji27.SPHERE`, angles scale with the ball): observation
ribbon lat 26.25–40°, azimuth 11.25–172.5° (bay / hero side, east bridge to short of the west tower), glass 0.9 m
back, mullions every 7.5°, transom; 12 square windows lat 12–20°, 7.5° wide; recessed joints at lat 24.75–25.5,
±0.375, −20.25–−19.5 (0.35 m deep); gondola girder on the south meridian to the rear roof corridor; visitors' bridge
from the east tower at the ribbon level. R5's raised seams, equator collar, front transfer beam and crown strut removed.
Facade: cell per bay × floor (`fj27_facade_WIN` atlas): narrow faces punched windows + middle glass strip, long outer
faces two windows per bay, void faces curtain; frame white (heavy, 2.2 local proud) / pale (light, 0.45) / wall grey.
Locked by spec, not changed: the 2127 sphere r 28 local, wing positions, 1.35 ×. Round 10: the 2027 ball is drawn at r 16 local (43.2 m, the 1.35 × model of the real 32 m ball), see Round 10.

## Round 7 photo correction (building by building)

Tools: `refcam.py` (reference cameras solved from ≥ 3 fixed points, `ref_cams.json`), `refplan.py` (plan with OSM
outlines), `reffoot.py` (footprint IoU), `city_compare.py --set=r7`. Photos: Wikimedia Commons (URLs, dates and GPS in
`~/city2127-evidence/odaiba2027-r7/ref/*.json`); outlines: OpenStreetMap through the masterplan's scaled Web Mercator.

| Building | Evidence | Change (2027 pipeline only, shared GLBs untouched) | Still estimated / conflicts |
|---|---|---|---|
| AQUA CiTY | 3 solved views: `aqua_bay` (2019-04-19, north), `aqua_station` (2022-08-08, SW), `aqua_west` (Liberty photo, W), residuals 4–36 px | turned 180° (`city_landmarks.ROT180`): mint loggia block NE, terraces on the bay face, pink AQUA CiTY block SW | model SW end 16 m short of OSM (plot locked, kept); white 2-storey base in front of the pink face; window grouping |
| DECKS | `decks_bay` (2009, north, 4 points, 7–37 px); OSM part names | turned 180°: seaside terraces / awnings face the beach, Joypolis SW; route C bridge now lands on the 3F seaside terrace (z 10.34, edge v 50, u 25.7), parapet slit for the bridge | street photo (2012, SW) GPS inconsistent, qualitative only |
| Hilton | bay photo (from the north), OSM outline (curved edge NW) | turned 180°: arc bulges to the bay, symbol tower W, chapel bay side | camera only 2 reliable points (orientation read only, not size) |
| Grand Nikko | `aqua_bay` fit point residual ≈ 20 px (≈ 5 m) | none | height unverified within ±6 m |
| Fuji TV | spec 1.35 ×, locked | none | ≈ 70 m from the real FCG position; 2027 ball 1.35 × real since round 10 |
| DiverCity Plaza / office | `divercity_south` (2012-03-20, 3 points 5–15 px) | none (orientation right) | lower band colour (white with grey panels vs blue-grey), glass corner position, Zepp block |
| TOYOTA ARENA | `arena_gate` eye-match (2025-04-13, GPS W of the bowl) | none | MAIN GATE may face W/SW (model: south corner, t −135°); needs a second geotagged gate photo or plan — 待查 |
| Statue of Liberty | `aqua_west` view; round 8: geotagged back view from the west (bearing 72°, 35 m, lands on the OSM centroid) | round 8: rebuilt (see Round 8) | position confirmed (OSM); the R7 ≈ 30° bearing gap was a camera-solve artefact |

The orientation error of `aquacity`, `decks`, `hilton` lives in `src/odaiba-layout.json` / the shared GLBs (rotationZ
half a turn off); `city_landmarks.orient` turns the vertices about the footprint-box centre, so footprint and plot stay.

## Round 8 (2026-12-06): statue and junctions

Statue (`odaiba2027-marine-park/liberty27.py`, grey check `liberty_clay.py`). Sources: 東京都港湾局 お台場海浜公園 PDF
(像の高さ約11m, https://www.kouwan.metro.tokyo.lg.jp/kanko/6_kaijokouen_odaiba.pdf), tabi-mag.jp/tk0820 (台座からの高さ約11m),
walkerplus / gotokyo spot pages (12.25 m incl. parts; not used), Wikimedia Commons walkway / lookout photos (R7 ref set).

| Item | Value | Basis |
|---|---|---|
| Facing | FACE 18° (ENE); round 9: 6° (E, compass ≈ 84°) | geotagged back view from W; walkway front views from E |
| Figure | sole → torch tip 11.0 m; chin 6.83, crown of head 8.09 | NY statue ratios scaled to 11 m |
| Right arm | shoulder (.78,.02,6.15) → elbow (1.04,.12,7.55) → wrist (1.02,.18,8.95), torch cup 10.0–10.36, 3-tongue flame to 11.0 | photos (arm ~6° out) |
| Left arm / tablet | forearm across under the tablet; tablet 1.72 × 0.99 × 0.15 m, leaning back 18°, face turned forward-left | photos |
| Drapery | shoulder-to-hip diagonal (3 ridges), stacked folds under the tablet arm (z 3.6–5.2), waist-to-feet falls (9 ridges), mantle layer proud of the dress | photos |
| Pedestal | 6.7 m: two steps 0.28 + 0.28, battered shaft 3.84 → 3.32 m to 5.62, chamfered cornice to 6.16, block 3.0 m to 6.7 | 暫估: photo ratios to the 11 m figure |
| Q05 swap | statue + pedestal only; plaza paving moved to group `plaza` | hidden-lot render: paving whole |

Junctions (world m, z = finish level):

| Junction | Before | After | Joint numbers |
|---|---|---|---|
| J1 Fuji ↔ AQUA white strip | base-map `PUBLIC_LINK_BRIDGES` quad, z 7.0, x −21.8..31.6, y 3.0..51.8: out of Fuji's north face, ends 40 m short of AQUA, no rails; second quad x 68.6..93.4, y −167.1..−147.9 into DiverCity | both removed (`city_landmarks.DANGLING_LINKS`); route to AQUA is A (station) / B (DECKS) | GLB re-import: 0 faces left at z 7 in those boxes |
| J2 AQUA A4 | bridge on a glass porch hung on the blank pink wall | 28 × 7 m 3F deck plaza (finish 9.0), 6 m entrance portal, glazed shop fronts, 4 columns off road | A4 end on plaza edge: 0.07 m plan, 0.00 m step; plaza → wall 0.05 m; threshold 9.0 |
| J3 park ring west promenade | marine bridge stops at (−225.45, 50.44) z 7.5 on a concrete block in the lawn | block removed; route P1 continues on the same axis to the NW edge of deck A3, meets it at 89.9°, A3 rails opened 5.2 m | start 0.00 m gap / step; end z 7.95 = A3 level, 0.00 m; slope 0.84 %; 5 piers on lawn, no road crossed |
| Road under bridges | — | clearance soffit → road: A2 6.21, A4 7.64, B1 8.66, C1 9.5 m (normal crossings, no clash) | |

## Round 16 (2026-12-08): walkability and support audit

Fuji `TURN_DEG = 0.0` (rex); Hero, HAL223, sphere r 16, lots, budget unchanged. Checks: `stairs_r16.py` headroom
≥ 2.0 m over every tread (two side lanes 0.4 m in and the centre), top floor −0.07 .. rise + 0.07 m 0.3 / 0.9 / 1.5 m
past the last tread, nothing but a glazed door across the way 1.0 / 1.6 m high; `support_r16.py` contact 2 cm,
底部有間隙 = 0.02 .. 1.5 m air under a standing part, 浮空 = nothing within 15 cm; `bridges_r16.py` floor within
±0.35 m of the link level every 0.5 m, 2.1 m headroom, floor 0.5 m past each end.

| Item | Before | After |
| --- | --- | --- |
| Daiba station stair (−0.6 → −14.7) | pier u 13.5 cap beam 0.01 m over tread 25/47 | piers −30.2 / −16.0 / −2.6 / 30.1; headroom ≥ 2.0 m |
| Teleport stair (481, 72) | escalator-hall slab 0.13 m over tread 19/20 | slab stops at the stair; clear |
| Fuji garden stair, 7 flights | landing planter troughs 0.85 m proud | troughs dropped; top floor 0.00 m |
| Stair rails (Daiba, marine, C2 / C3) | bare tube 0.9 m over the line | 0.9 / 1.0 m over the nosing line on posts ~1.5 m |
| Platform bench u −6 / lift cars | bench over the stair opening; 0.1 m plate mid-shaft | bench dropped; 2.4 m car on a 0.4 m pit slab |
| Base-map markings / guardrails | strips 0.07 .. 0.35 m over re-laid ground; beams 0.6 .. 0.7 m up with no post | draped 1 cm proud; 8 cm posts every ~2 m |
| Arena bed hedge / bench | top sheet 0.35 m over the kerb; bench under the grand stair | solid hedge to the kerb; bench dropped |

## Round 12：Fuji 轉回框架方向（rex 2026-12-08）

Team lead's 12/8 instruction, replacing round 11's "turn Fuji TV to the real streets". The 2027 Fuji stands square to the 2127 civic
frame again: `fuji27.TURN_DEG = 0.0`, so `turn_xy` / `turn_matrix` are the identity and `FUJI27_HAL223['pane_normal_2027']` is (−1, 0, 0).
The real building's 33.4° offset to that frame (round 11's measurement) is an **accepted artistic choice**: the 2027 and 2127 Fuji
must be the same object in the era switch. Locks kept: 1.35 × via `civic()`, HAL223 Empty (−51, −59.8, 143) with no rotation and a
9.0 × 4.5 m opening, HERO camera, the 2027 ball r 16 local, the 13 lots, file names, budget. Note: the local passes headed Round 12,
13 and 15 below (2026-12-07) were not on main yet; they ship in this same commit.

| Check (rex) | Result | How measured |
|---|---|---|
| Long side | 0.0° (podium min-area rectangle 207.9 × 152.6 m) | `align_r12.py`, .blend and re-imported GLBs |
| Pane normal | (−1.0, 0.0, 0.0), measured on `FUJI27_HAL223_glass` | same |
| Fly-in | 0.0° to the normal; clear width at eye height (z 142.6) 9.0 m (R11 7.2 m); 400 m leg free | rays along +X through the opening |
| Era overlay (FUJI27 vs 2127 REF facade + civic sphere) | IoU 0.517 (R11 0.475); centroid 18.9 px at 1080 width / 33.6 px at 1920 width (R11 50.4 / 89.7) | Workbench silhouettes from HERO |
| W1 joint | gap porch → face 0 m; max step at the porch front 1.8 cm | `city_report.json` links.W1.fuji_door.r12 |
| DiverCity cut | 4,641 faces cut (9 objects); 12 cap walls (S 6 runs, E 6 runs), 4,797 m², every open cut edge capped | `steps.divercity_cut_caps` / `divercity_cut_faces` |
| Arena | drive + sidewalks link → MAIN GATE, no gap, carriageway steps ≤ 2 cm except the 15 cm kerb onto the plaza | `glb_audit_r12.py` |
| Q08 | 2 buildings removed; nothing above 1.5 m within 114 m except the R12 parking pay machine (2.38 m) | `steps.q08_buffer_r12`, `glb_audit_r12.py` |
| city_check | CITY CHECK OK: 76 meshes, 830 Empties, 498,177 tris (Fuji 41,314), 21 materials, 45.4 MB | `city_check.json` |

On the centroid: the round-10 record "19 px of 1920" and round 11's "50 px" were measured on 1080-wide masks (this round's
`align_r12.py` writes both widths). The geometry here equals R10's (R10 backup .blend: 0.516 / 33.4 px at 1920, 0.517 / 18.8 px at 1080).

What followed the turn:

- Footprint cut back to the unturned rectangle X −69.75 .. 140.85, Y −148.9 .. −5.8. It cuts the DiverCity parking wing again
  (S and E edges, visible only above the podium top, 28.35 m). `build_city.fuji_caps()` no longer makes one wall per edge from
  0 m to the highest cut. It takes the cut section's height per 1 m bin and steps the wall with it, so no bare wall stands above
  the lower parts of the wing. The city GLB materials are double-sided.
- Escalator (`_esc_drop`) at 0°: lower landing X 132.75, finish −0.15 m. `SIDEWALK_NETWORK` lies under it and 6 m in front at
  −0.19 m. No tree or lamp is left in the clear box.
- W1 (OSM 164410014): at 0° the OSM east arm ends 15–20 m short of the podium's upper west face (world X −65.7). The deck gets
  an 8 m neck square to the face, ending 0.9 m short of it, with a notch over the porch's width. The porch floor fills the face
  → 4.5 m strip. The threshold is 10.709 m (3F floor 9.45 m model; level estimated). The deck plane at the porch front reads
  10.692 / 10.709 / 10.727 m.
- Arena (`city_streets.arena_gate_drive`): a T off the R2 link at its plaza side (s 65.0, z 0.541). Then a 59.5 m straight
  heading 80.8°: 7 m carriageway at 0.65 m (ramped from the link over 12 m), 2.5 m sidewalks at 0.80 m (= plaza), kerbs and
  a centre line. It ends in a turning circle r 10.5 m at (721.5, −95), 23.8 m from the MAIN GATE glass. Site surfaces under it
  are cut (slabs 3,333 faces, stone 243, ground 4,562; 28 planter / bollard faces whole; 1 tree moved). The Arena ground now
  lies at G0 − 0.30: at G0 − 0.12 it covered the site's own street asphalt. The link's plaza-side sidewalk is opened for the
  drive.
- Q08 (577.2, 250.9), Ø 188: every masterplan `CTX_` block whose plan hull meets r 94 + 20 m is removed whole. Two go: (560.7,
  353.1) 10 m, footprint 77.8 m from the centre; (464.7, 289.2) 52 m, footprint 93.0 m. The next three stay, their footprints
  115.5–133.8 m out. The lot is flat ground: terrain / roads at −0.35 .. 0.24 m, plus the R12 parking pad (−0.22 m) and its
  pay machine.

GLB contents check (`glb_audit_r12.py`; each site GLB's triangles looked up in the three city GLBs within 3 cm, Empties ≤ 0.5 m):

| Site | Area found | Not in the city GLBs | vs R11 main | `masterplan_overlap.json` |
|---|---|---|---|---|
| Teleport | 99.28 % | 376 m²: 218 m² of it at (430–440, 150–160), z 5.8–6.5, is not in the site's own `.blend` either (the site `.blend` and `.glb` differ there, though their counts match); the rest is pavement edges | identical | not for the city GLBs (0 of its 9 names exist there; the cut is baked in) |
| Daiba station | 99.54 % | 59 m² concourse stone / metal at z 14.2–14.9 near (−245, −95) | identical | same (0 of 9) |
| Marine Park | 100 % | — (R11 lacked 66 m² under `LOT27_Q05`) | better | same (0 of 1) |
| Arena | 98.03 % | the R12 drive (1.1k m² slabs, 385 m² stone, planters) + R11's 225 m² at the parcel edge; 4 trees (3 under R2 links as in R11, 1 on the drive) | drive only | same (0 of 3) |

The web app's `overlapCut.ts` finds faces by masterplan object name (`root.getObjectByName`). The city GLBs carry merged
`Z27_A_*` / `Z27_B_*` meshes, so the four files match nothing there and do nothing. They stay valid for the old path only:
a site GLB over the raw masterplan GLB.

Evidence: `~/city2127-evidence/odaiba2027-round12/` (`deliver/` sheets 01–09, `before_r11/` and `after/` with the same cameras,
`glb_audit_*.json`, `align_*.json`, logs).

## Round 15 (2026-12-07): city-wide circulation audit, stair feet joined to the street

| Item | Before (measured, R14 .blend) | R15 | Source / status |
|---|---|---|---|
| DECKS seaside stair C3 foot (112.8, 327.7), z −0.20 | lands on lawn; nearest paving 19.0 m at 305°, nothing ahead within 60 m; walk deck → street 19.3 m on grass | `WALK27_feet` 2.5 m slab path 19.55 m to the sidewalk (z 0.12), kerbs, no tree / lamp moved | walk: lawn 0 m, max step 0.17 m; same in the re-imported GLBs |
| Teleport Bridge north stair foot (plinth top −0.15) | plinth between two base-map blocks on lawn; nearest walk 25.5 m back under the bridge; walk 29.7 m on grass | path from the plinth (flush), 5 m sideways clear of the piers, then 33.8 m under the bridge to the Route 357 sidewalk (z −0.19) | walk: lawn 0.2 m (existing strip between the last tread and the plinth, level ±1 cm), max ground step 0.22 m = the existing tactile lip (before too) |
| Path rule | — | straight lines every 15° + 2 side polylines, rejected unless 2.3 m headroom over ±1.25 m every 0.5 m; shortest kept; top follows the lawn found by scene ray + 0.03 | `city_streets.foot_links()` |
| Hilton / Nikko 2F deck from Daiba station | none in the model | not built | official "台場駅直結", floor not stated: 待確認 |
| Hilton forecourt entrance | podium wall, no doors / canopy seen at eye level | not built | 待確認 (masterplan `Entrance_Canopy` lies inside the massing) |

## Round 13 (2026-12-07): ball → east tower bridge

| Item | R12 (measured) | R13 | Source / status |
|---|---|---|---|
| Connecting floor | ribbon level (25F) | one floor under 25F = "24F" | 25F / 24F MAP, info4 route; model band k 21 ≠ real floor count: 暫估 |
| Deck finish | local 106.30 (143.51 m) | local 103.95 (140.33 m) = tower floor band | measured |
| Ball end | box 2.7–3.0 m inside at deck, 1.0–1.35 m outside at ceiling; solid collar; no door, no floor | door ±11.25° × lat 14.29–23.38°, flush threshold, 24F lobby floor 7.1 local deep, lift | gap 0, step 2 cm |
| Tower end | runs into window wall, no floor behind | door 5.2 local × 2.4 local (7.0 × 3.24 m), lift lobby 6 local deep | gap 0, step 2 cm |
| Frame at the door | heavy band 0.6 m proud across the walk; heavy mullion in the passage | stopped at the box | measured |
| Slab / threshold / door sizes | — | slab 0.5 local, threshold 1.5 cm, clear 3.24 m | 暫估 (Tange 1:2,000 section not reachable) |

## Round 12 (2026-12-07): owner screenshots 07_26_56 … 07_27_40

| Item | Measured / source | Change | Status |
|---|---|---|---|
| Grand stair canyon | probe: frame slabs at z 9.86 / 16.54 / 23.22 over the treads | podium bands as edge rings | headroom ≥ 37.8 m over the walk line |
| Stair faces | tread normals nz −1 (kit `stair()`) | winding reversed | treads +z; 119 risers of 0.159 m, 9.45 → 28.35 m |
| DiverCity roof-garden beds | Roof_Garden_Area at z 31.9–32.6, nothing below | removed with other unsupported planting (76 islands) | measured |
| Car parks Q03 / Q08 / Q02C | cell asphalt with tree holes, no road link | one pad, 16 m modules, driveway to ROAD_* | 24 / 48 / 52 stalls |
| Rear top corridor | photo 022: bridge under the ball | local 112–ROOF → 76–84 | depth 暫估 |
| Ball shell | photo 022: flank / white facade ≈ (1, .88, .70) | base (.745 .70 .63), rough .24–.32 | colour 暫估 (one photo) |
| Ball centre | photo 022 suggests ≈ 5 local m higher | kept (HAL223 is in the ball) | open |

## Round 11 (2026-12-06): Fuji TV turned to the street grid

Superseded by Round 12 (rex 2026-12-08): the turn is undone (`TURN_DEG` 0); the measurements below stay as the record of the real offset.

Measured from straight above (same ortho camera over the model and the GSI seamless orthophoto, `~/city2127-evidence/odaiba2027-r11/before_sheet.png`, `after_sheet.png`):
reference road 台場青海線 between its two junctions (OSM 987049868 end nodes (-145.9, -13.5) and (92.3, 143.4), 285 m), Fuji = the
minimum-area rectangle's long side of FCGビル (OSM 287770734) / of the FUJI27 towers + podium, AQUA = the same for アクアシティお台場 (OSM 328162159) / Z27_A_aquacity.

| | real | model before | model after |
|---|---|---|---|
| road centre line | 33.36 deg (rms 0.03 m) | 33.29 deg (9 stations, mid of the road surface) | same |
| Fuji long side | 33.45 deg (longest edge 179.4 m: 33.43) | 0.00 deg: error -33.38 deg against the road | 33.36 deg: error -0.02 deg |
| AQUA CiTY long side | 33.60 deg | 33.60 deg: error 0.07 deg | unchanged |

Only Fuji was off (the street block and the shared transform are right), so only the 2027 building turns: `fuji27.TURN_DEG` 33.36 about the
HAL223 window centre (`TURN_PIVOT`), applied to every FUJI27 mesh at the end of `fuji27.build`; the footprint cut (`fuji27.footprint`), the
DiverCity cap pass (now per turned edge; no cap needed after the turn) and the escalator's tree clearance follow it. The 2127 frame (`civic()`,
SPHERE_C, the REF facade) is not turned. Real FCG footprint covered by the model footprint 34.5 % -> 91.3 %; 東京湾岸道路 centre line under the
footprint 743 -> 422 m (the 2127-locked depth, 143 m against the real 71 m, still reaches over the northern carriageway).
Reconnected: W1's east arm (OSM 164410014 runs on into the building) now stops 0.9 m short of the podium's upper west face and ends in a
wind-break porch (threshold 10.19 m, deck 9.64 -> 10.20 m, no step); the escalator's lower landing lands on the plaza strip 15 m short of
台場青海線; the grand stair is inside the podium (3F -> 7F) and has no street foot. Not built: OSM 287770733 (W1 south corner -> the real
west end at u -45 m, 30 m short of the model face).
Alignment after the turn: HAL223 point unchanged (city_check PASS); the 2027 glass now faces (-0.835, -0.550): the web fly-in (square leg
along +X) crosses it 33.4 deg off its normal, clear width at eye height 9.0 -> 7.1 m, 400 m leg free. Era switch (2027 FUJI27 against the
2127 REF facade + civic sphere): hero silhouette IoU 0.517 -> 0.473, centroid 19 -> 50 px of 1920; ball centre 25.6 -> 61.9 m from the 2127
sphere's. Still estimates: position along the long side (model ball ~45 m west of the real one; the window pivot is locked), the porch level.

## Round 10 (2026-12-06): geography, real landmarks, same-camera acceptance (Blender loop; Dream Loop not usable here)

References (location, source, date that can be confirmed):

| What | Source | Date |
|---|---|---|
| Plan of the core (coastline, footprints, roads, decks) | GSI 地理院タイル seamlessphoto z18, 35 tiles over x −480..280, y −300..260 (`~/city2127-evidence/odaiba2027-r10/gsi_tiles/`) | mosaic; per-tile date not given by the tile service |
| Elevated walks, stairs, bridge areas | OpenStreetMap via Overpass (mail.ru mirror), 227 ways; `round1/osm_bridges.json` | OSM base 2026-12-06T13:44Z |
| West Promenade deck outline | OSM way 164410014 (man_made=bridge, layer 1, 'ウエストプロムナード') | same |
| Fuji TV ball | 32 m across, observation floor ~100 m (25F): FCG / tourism pages (VELTRA, tabi-mag, Britannica); GSI ortho for its place in the plan; Commons `aqua/020.jpg` (DXR, 2019-04-19) for the view from the bay | 2019-04-19 photo |
| Statue of Liberty | Commons `liberty/019.jpg` (Suicasmo, 2020-03-20, close from her right front), `000`–`002` (Zairon, 4 Apr), `006`, `010` (2016-06-17), `012` (2014-07-22) | as listed |
| AQUA CiTY / DECKS / hotels / Telecom Center | Commons photos of round 7 (`aqua/009–036`, `decks/001–013`, `hilton/001–005`, `telecom/008`, `telecom/016` 2017-05-05) | as listed |

Google Earth was not operated (no access from this session); no Google imagery, mesh or texture was used.

| Round | Seen | Changed | Re-shot |
|---|---|---|---|
| 1 geography / links | GSI ortho + OSM over the model: AQUA, DECKS, Hilton, Nikko, statue, ring deck, coastline line up within a few metres; every modelled walk (A1–A4, B1, C1–C3, P1) lies on an OSM way. Fuji frame ~110 m off the real building and unturned (2127 civic frame, locked). Telecom Center: outside the core tiles (Aomi), photo-only. The West Promenade is a 7664 m² (clipped) ~45 m wide deck over two streets; the model had only two 5–6 m railed strips on lawn, rails across the middle of the plaza | `city_links.py` W1: OSM outline south of the marine bridge end, level = plane through A3's ends (7.4 / 8.45) and the bridge end (7.5): z 6.96–10.43; edge rails open at A2 (west corner), A4 (east corner) and the marine bridge; 36 columns on a 13 m grid, none on a street (4 grid points on streets skipped); A3 and P1 are walk lines on it. `build_city.py`: trees / lamps under any elevated walk removed (6: 1 Daiba deck, 3 arena deck, 2 at the W1 edge) | clearance soffit → road: A2 6.21, A4 7.64, B1 8.66, C1 9.5, W1 7.25 m; walk probe (0.5 m rays) on every route + W1 length / across: no hole, no step, nothing across the path |
| 2 landmarks | Fuji ball 75.6 m (2127 civic r 28 × 1.35), centred in the depth, a strut through its equator; photo 020 shows a 32 m ball at the bay edge sitting on a frame beam. Statue: R9 ashlar coursing on the pedestal (photo 019: plain fair-faced concrete, corner rebates); tablet held up by the chin and out from the body; bare neck | `fuji27.py` SPHERE27 r 16 local (43.2 m = 32 m × 1.35), centre height kept (local 100), moved to z 4 (25 m in from the bay face); cradle beam under the ball between the towers, visitors' bridge and gondola girder follow; 2127 SPHERE_C / SPHERE_R untouched. `liberty27.py`: concrete pedestal (concrete / concrete_light roles), corner rebate strips; tablet centre 5.52 (was 6.0), 0.12 m closer, forearm level under it; higher sloping shoulders, mantle collar, rounder chin | `07_fuji_photo020_before_after`, `08_statue_photo019_clay_before_after` |
| 3 acceptance | four fixed cameras + 1.6 m walk | — | `r10_overview` (new), `r10_fuji_sphere` (new), `j2_side`, `acc_walk`; same lens and `city_compare` sun; eye walk 56 frames (station → AQUA door; W1 → marine bridge → ring → skywalk → statue lookout) |

Checks: city build exit 0; `city_check` CITY CHECK OK (486,498 tris, Fuji 40,732, HAL223 (−51, −59.8, 143), fly-in clear); marine `z27_check` CHECK OK
(22,718 / 70,000 tris, 1.66 / 4.0 MB); GLB re-import (core 354,209, fuji 40,732, mid 91,557, marinepark 22,718 tris) clean; Q05 hidden: plaza whole.
Still estimates: W1 level plane and column grid, the neck to the ring (kept the marine 5 m bridge), ball height (OSM part says 98–130 m,
tourism pages "100 m"), the ball's depth position (from the ortho), statue proportions from photos.

## Round 9 (2026-12-06): render → look → compare with photos → fix loop (Blender; Dream Loop not usable here)

Method: the repo's `dream-loop` skill needs a generated target image (Fal / image API); none is configured here, so the
same loop ran in Blender with the real photos as the target. Fixed acceptance cameras (`ref_cams.json`, same lens and
`city_compare` sun for every round): `acc_walk` (Skywalk deck eye 9.1 m → statue), `acc_aqua` (A4 bridge eye 10.4 m →
AQUA 3F entrance), `acc_bird` (oblique from SW, 170 m). Baseline tag `b0`, final `r4` (`~/city2127-evidence/odaiba2027-r7/compare/`).
No people, figures or crowd textures were added (names in the GLBs checked; `lamp27_pedestrian` are lamp Empties).

| Round | Seen | Changed | Re-shot |
|---|---|---|---|
| 1 position / links | walk test (rays every 0.5 m, routes A1–A4, P1, B1, C1–C3, door runs): no holes (only exact shared edges, ±5 cm hits), no steps > 2 cm on bridges/decks, no railing across a walk; only the entrance glass doors stop the runs. White slab over Fuji in J1 view = `FUJI27_frame` (z 32, Fuji's own frame), kept | nothing new to fix; sections through the crossings | clearance soffit → road: A2 6.20, A4 7.62, B1 8.62 m; P1 crosses no road (`sections_clearance.png`) |
| 2 statue | grey clay vs photos 000 / 001 / 006 / 010: arm a thin stick (r .24), body a column, head a box, shoulders flat, stepped mantle ridges, black hem blocks | `liberty27.py`: FACE 18° → 6° (compass ≈ 84°, photos 006 + 010); NY ratios ×11/46: waist 2.55 m, arm 0.87 m thick, raised ~15° out with the sleeve bunched and three hanging tiers, fist round the handle, bigger cup and 4-tongue flame, rays 0.82 m; mantle cascade off the tablet arm, right knee, sloping shoulders; ellipsoid head, hair rolls; 8 cm loft rings; deeper patina (kit roles); stone joints on the shaft (6 courses) | torch grip and arm read from `acc_walk` (back-right, as photo 000) and from the front (`lib_front_e`, tablet held at her left) |
| 3 junction detail | entrance read as a beige wall from the bridge; plain pier heads; rail runs stop bare at the A3 opening | dark lobby behind the AQUA doors (`portal`); 6 cm bearings on every pier head; end posts with handrail returns at side openings; 8 mm stainless joint plates at every bridge ↔ deck joint (A2, A4, B1, P1 both ends) | `acc_aqua` shows the glazed doors; `details_r3.png` |

Checks (final): city build exit 0, `city_check` OK (481,456 tris, Fuji 41,320); marine `z27_check` all PASS (22,750 / 70,000 tris,
1.67 / 4.0 MB, 10 / 14 meshes, 9 / 12 materials, 6 / 8 textures; park ground kept in Q05 ≤ 0.3 m via `LOT_KEEP`); GLB re-import of
core / fuji / mid / marinepark clean; Q05 hidden: plaza, benches and lamps whole.

## Pass 6 (2026-12-13): road, vehicle and rail dimensions

| Item | Value | Source / status |
| --- | --- | --- |
| Lane width | OSM class width (motorway 3.5, trunk / primary 3.25, secondary / tertiary 3.0, service 2.75 m), capped at (carriageway − 0.7) / lanes | `city_roadnet.LANE_W`; carriageway measured on the drawn asphalt (10th percentile) |
| Junction stop-line setback | max(3, min(10, half width + 1.5)) m, ≤ 40 % of the lane | estimate |
| Fuji underpass | 6 % ramps, lid soffit −1.1, floor −6.6, portal beam −2.0, 5.5 m clear | not real (named 台場アンダーパス); team-lead decision |
| Car test envelope | 4.8 × 1.9 × 1.7 m; wheel base 2.85 × track 1.62 m | Japanese 5-number car class, estimate |
| Large-vehicle envelope | 12 × 2.5 × 3.8 m; wheel base 6.5 × track 2.05 m | road-law limits (12 m, 2.5 m, 3.8 m) |
| Sweep step | ≤ 0.5 m | brief |
| Yurikamome car | half width 1.235 m, height 3.3 m, length 9 m, axle spacing 6 m; rail z 14.2 | estimate (暫估) |
| Guide wall | inner 1.5 m, outer 1.8 m from the centreline; minimum track spacing 3.7 m | estimate; spacing raised from 2.58 m on the west curve |
| Track radii (min) | 72.1 / 34.7 (crossover) / 58.1 m | measured on the separated centrelines |
| Hilton walkway deck | soffit 7.0, top 8.2, extended 27.7 m into the curved wing; 3 columns r 0.4 m about 7 m apart | masterplan deck carried on (real deck reaches the 2F lobby) |
| OSM car parks | 青海臨時駐車場 34,381 m², 青海第二臨時駐車場 27,417 m², 青海北臨時駐車場 9,511 m², way 388987894 1,184 m² | OSM outlines (shoelace area) |

## Zones

Zone A X −650..700, Y −600..550 (`Z27_A_*`, fine); zone B everything else (`Z27_B_*`, massing). The arena parcel sits
mostly east of X 700 (91 % of its vertices) and stays in zone B with its own ground `Z27_B_arena_ground`.

## Estimates and fills (not from a survey)

- Q02C: four base-map towers (151, 42, 42, 42 m) inside the ring replaced by 9 m low shops (lot rule: at most 30 m).
- Q03 / Q08 / Q02C: surface car parks on free 2.5 m cells; Q09: small park corner; Q07: fenced vacant lot on the paving.
- Arena ground: hull of the parcel plus the X 700 edge, top 0.68 m (arena G0 − 0.12), ramp 690 → 700, revetment skirt to −1 m.
- Q05 ground fill under the statue pedestal (round 8: 22 m², top −0.29, under the plaza slab; the plaza is park, not lot).
- DiverCity parking wing: cut by the Fuji footprint and closed with concrete walls (estimate until the Fuji scale is fixed).
- Pass 5 Fuji roads (2026-12-13):
  - Fuji stays at 1.35× (spec).
  - Streets that ran into its faces end at kerbed forecourts 7 m deep (`city_fujiedge.py`).
  - An underpass was rejected: below −0.8 m it renders as the app's sea plane.
- Pass 5 Hilton:
  - The 2F deck to the station has its soffit at 6.9 m.
  - The west podium soffit over the loop road was raised to 4.8 m.
  - Arrival-court canopy 24 × 12 m at 5.2 m clear.
  - The Hilton and Nikko entrance details are estimates, not survey data.
