# Odaiba 2027 — Urban Environment Pass 2

Status: draft, 2026-12-12, owner review pending. Generators only; rebuild with
`blender -b asset/models/odaiba-masterplan/odaiba_masterplan_v01_phase03d.blend --factory-startup --python-exit-code 1 -P asset/models/odaiba2027/build_city.py`.
Follows [GROUND.md](GROUND.md) (roads, paving, lawn, street trees).

## Survey

The model plan was compared with GSI seamless aerial photos (z18, 165 tiles, evidence `~/city2127-evidence/odaiba2027-env/gsi/`;
georeference in `bridge_views.py` view `plan_gsi`). Findings:

| Model area | Aerial photo | Done |
| --- | --- | --- |
| grey `PHASE03C_SERVICE_AREA` islands (17 ≥ 350 m²) | open-air car parks | marked stalls, aisles, entrance gate, booth, P sign, accessible bays, wheel stops, lamps, edge planting, 25–60 % parked |
| west and south lawns, east and north shore | 台場公園 / 潮風公園 woods, promenades, seaside parks | five planted parks (`city_env.PARKS`) with paths and benches; natural, seeded distribution |
| round plaza (42, −365) | planted circular plaza | radial paths, flower beds, trees |
| north shore sand | お台場海浜公園 beach | `beach_sand` ground role inside `city_surface.BEACH` |
| white saw teeth on the coast | — (model artefact) | `LAND_MAIN` leftovers lowered to the terrain (`settle_land`) |
| open road ends | continuous roads | 18 ends extended (215 m) where a road continues within 24 m (`city_surface._bridge_gaps`) |

Every building the brief lists (DECKS, AQUA CITY, DiverCity, Telecom Center, the stations) is already in the masterplan,
and none was confirmed missing, so no building was added. The Shutoko Bay Route elevated deck is not in the masterplan
and is not modelled here.

## What the generators place

- **Streets** (`Env.streets`): wheel tracks and patches on the lanes, manholes, guard pipes on major walks, pedestrian
  signals and bollards at crosswalks, curve mirrors, road-name and speed signs, bus stops (pole and shelter), vending
  machines and bike racks by the stations. Poles go on walk or lawn only. A pole only has to clear a tree's trunk,
  not its crown. Vehicle signals come mostly from `city_surface`; the extra instanced `signal` goes only where none is
  within 12 m.
- **Traffic** (`Env._traffic`): 2027 sedans, kei cars, taxis, vans, small trucks and buses in left-hand lanes, with
  queues before stop lines. No 2127 vehicles, no people.
- **Coast** (`Env.shore_rail`): a 1.1 m railing on the seawall top, about 4.7 km long, with posts every 4 m.
- **Backdrop** (`city_backdrop.py`): bay skyline clusters on ground plates, Tokyo Tower, Skytree, Azabudai, Toranomon,
  WTC, Kachidoki, the Rainbow Bridge towers and the Aomi and Oi cranes, all at their real bearings. Haze is baked into
  the colours.

Every library model is an Empty: `PROP27_` / `TREE27_` / `LAMP27_`, `extras.proxy` + `extras.species`, as listed in
[LIBRARY.md](../LIBRARY.md). The geometry for each species lives once in `odaiba2027_props.glb` / `odaiba2027_trees.glb`.

## Budget

The three city GLBs total 59.9 MB against a 60 MB limit. To fit, the railing keeps only its visible faces and the wheel
tracks use one quad per 15 m. The environment geometry is about 33 k triangles (`city_report.json` → `env_r18.tris_by_role`).

Evidence viewer (`~/city2127-evidence/odaiba2027-env/viewer/`, three r180, headless Chrome, 1600 × 1000, view 02):

| | draw calls (shadow + scene + AO) | library instances | est. GPU memory |
| --- | --- | --- | --- |
| before pass, one draw per primitive | 840–906 | 1,607 | 236 MB |
| after, one draw per primitive | 1,030 | 11,657 | 242 MB |
| after, merged per material × 500 m tile + BatchedMesh per library material | 397–411 | 11,657 | 245 MB |

Headless Chrome cannot report FPS; measure it on the exhibition PC with `?bench=20`.

## Road Network Pass 3 (2026-12-13)

- **Vehicles off:** `city_env.PLACE_VEHICLES = False`.
  - `emp()` still reserves each vehicle slot; the report counts them as `vehicles_suppressed`.
  - Car-park stalls, markings, bus bays and the `city_life` vehicle models are kept.
  - To restore traffic, set the flag back to True.
- **Road breaks found and fixed:** in front of Fuji TV and Nikko, walk stone (SIDEWALK_NETWORK) crossed the asphalt.
  1. **Site cuts:** `build_city.cut_mesh` used infinite bisect planes along each site cut, which cut road strips
     anywhere along the plane. The street recorder could not read the resulting road faces (846 before, 337 after). It
     now bisects only the faces whose box meets the cut polygon.
  2. **Cutter caps:** the boolean road cut in `city_surface._cut` left its z −4 cutter caps inside SIDEWALK_NETWORK.
     `city_ground` then lifted them 10 cm above the road. They are now deleted (any face outside the layer's z range).
  3. **Strip corridor:** the masterplan draws the Wangan corridor as separate carriageway strips with walk stone
     between them. `_fill_corridors` paves the gap between parallel strips:
     - ≤ 9 m, or ≤ 24 m between two major strips
     - skipped where it crosses a road, a plaza, the sea or a covering object
     - `corridor_marks` makes gaps under 3.5 m or of 9 m or more into raised medians (kerbed, 18 cm); the others get
       a hatched channelizing zone
     - both stop at crosswalks and junction boxes, and street lamps and trees standing on a fill are centred on it
  4. **Road axis:** road faces cut shorter than they are wide took their long edge across the road. The axis now
     comes from the edges each face shares with the next piece of its strip.
  - `_recut` clips any walk face still over a recorded road. `_unrecorded_roads` adds road faces the recorder cannot
    read to the cut. `build_city` logs `road_cut.covered_after_ground`.
- **Road-only check:** `bridge_views.py -- <out> --roads --only=rd_a_plan,rd_a_core,rd_b_fuji,rd_c_nikko,rd_d_hilton,rd_e_junction,rd_f_ramps,rd_g_walk`.
  It hides everything except the `_roads` meshes over a red base, so a hole shows red.
- **Last build:** 591 recorded road faces, 333 fills (59k m²), 14,503 line pieces, 651 crosswalk bars, 74 stop lines,
  39 arrows. `city_check` 58.6 MB ≤ 60.
- **Not in the masterplan:** the Shutoko elevated route and its ramps. View F shows the east loop road instead.

## Detail Pass 4 (2026-12-13): close range, 5–30 m

The generator is `city_detail.py`, called from `build_city.py` and from the `city_links.py` deck, walk, rail and portal
hooks.

Close-range geometry goes into the new extra file **`odaiba2027_detail.glb`**:
- 8 `D27_<material>` meshes, about 323k triangles and 27 MB
- not counted in the 60 MB city budget
- it replaces the LOD1 viaduct `Z27_*_viaduct`, which stays in core as the far and fallback model

The city files gain only 512 px normal maps on `z27_road`, `z27_pave`, `z27_granite` and `z27_deck`, and the new deck
tile texture.

- **Yurikamome AGT viaduct.** The masterplan sheet, bars and boxes are stripped by `strip_masterplan`: 214, 522, 662
  and 1202 faces. The rebuild works from five track centrelines (6.8 km) and 111 piers.
  - Structure follows real AGT practice: side-guided rubber tyres, steel box girders on T piers. Section dimensions are
    estimates (暫估).
  - Box girder: 3.1 m flange, webs, chamfered soffit.
  - Track: concrete running pads with a drain slot, side walls.
  - Guide rails on both sides with brackets every 5 m.
  - Power: three-phase rails on insulators.
  - Pier: octagonal column with lift joints, haunched cap, bearings, stopper and footing.
  - Joints: expansion joints at the piers and bolted splices at mid-span.
  - Walkway side: grating walkway with toe board, rails and posts, a cable trough, and an equipment box every 90 m.
  - Drains: downpipes at the piers.
  - Rail and girder levels are kept at Z_RAIL 14.2 and Z_GB 12.6; `bridges_r16` gives 16 / 0.
- **Deck paving.**
  - `z27_deck` is now 600 × 300 mm tiles in running bond with 5 mm joints and speckle. The painted 0.30 m band grid is
    gone.
  - The stone bands are geometry, separate from the real joints:
    - 0.20 m bands every 7.2 m across the deck and every 14.4 m along it
    - 50 mm expansion joints every 21.6 m
  - Other deck fit-out:
    - trims along the edges
    - a grated drain channel along the longest edge
    - yellow tactile dot pads at the deck gaps
    - steel beams under the deck
  - Walk bridges get trims, bands and a tactile line. Railings get base plates and clamps.
- **Facades.** Done for Aqua City only (`FACADE_GROUPS`); no windows added:
  - panel joints that skip the glazing
  - copings, downpipes, louvres and service doors
  - deck-level entrance (`entrance`): door leaves, operator box and sensor, entrance mat, downlights, floor guide line
- **Road close range.**
  - Diagnosis by raycast stack: there are no stacked faces and no z-fighting.
  - The light strip down the road was the old flat guideway's shadow; the dark blocks are footbridge shadows.
  - The missing piece was the kerb. Every free road edge now gets:
    - a granite kerb: 150 mm top, 130 mm upstand, 20 mm chamfer
    - a 300 mm concrete gutter strip
    - a manhole about every 45 m
  - Road slabs carry `z27_road` side walls, so only upward faces count as road top.
  - Last build: 69 km of kerb, 475 manholes.
- **Trees (LOD).**
  - In `odaiba2027_trees.glb`, each species collection holds `PROXY27_<sp>` (LOD0), `_lod1` and `_lod2`, marked by
    `extras.lod`.
  - LOD0: tapered trunk with root flare, limbs and twigs (`d27_bark` with normal map), and 60–260 crossed
    alpha-tested leaf-spray cards (`d27_leaf`, a 4-cell atlas). Custom normals are bent out from the crown centre.
  - LOD1: trunk and main limbs, one third of the cards at 1.6×.
  - LOD2: the earlier faceted crown.
- **Viewer** (`~/city2127-evidence/odaiba2027-env/viewer/`):
  - loads `detail.glb` and hides the LOD1 viaduct
  - tree LOD by distance: < 45 m LOD0, < 140 m LOD1 (`BatchedMesh.setVisibleAt`, every 6th frame)
  - anisotropic filtering on all textures; the shadow frustum follows view distance (±60–420 m)
  - toggles for shadow, AO and the detail layer
  - views D01–D10 and the `pass 4 前` set (`before4/`)
  - `&still=1` benchmarks a view's own camera
- **Acceptance views:** `bridge_views.py -- <out> --only=dt01_user,…,dt10_aerial` (`--lod1` shows the city files
  without the detail layer).

## Pass 5 (2026-12-13): conflict repair, roads, hotel quarter

- **Build order:** after the base objects, `city_resolve.py` fixes the conflicts, `city_fujiedge.py` builds the Fuji
  forecourts and `city_hotels.py` builds the hotel quarter. Then `city_clash.py` checks the joined city. Its result is in
  `clash_report.json` (open findings 0) and `odaiba2027_collision.glb`.
- **Viewer:**
  - Toggle 「碰撞檢查」 loads the collision file.
  - Views P03–P12.
- **Acceptance views:**
  - `bridge_views.py -- <out> --only=p5_01_plan,…,p5_12_roads_only`
  - views named `*clash*` show the markers; `*roads_only` shows the road layers alone.
  - `--cam=name:ex,ey,ez,tx,ty,tz,lens` adds an ad-hoc camera.
- Details are in the city handoff, section "Pass 5".

## Pass 6 (2026-12-13): road network data, car parks, vehicle and rail tests

- **Build order** (after Pass 5): `city_resolve.hilton_walk_deck`, then `city_lots.run`, then `city_roadnet`. `city_roadnet` writes
  `odaiba2027_roadnet.json`, the underpass meshes and the sea mask. The checks run on the built `.blend`:
  - `city_drive_check.py` writes `drive_report.json`: hidden car / large-vehicle envelopes, routes, dead ends, and the Yurikamome width test.
- **Viewer contract:**
  - It loads `odaiba2027_roadnet.json` and `drive_report.json` from the city folder.
  - The sea plane is drawn with stencil ≠ 1. The 152 mask quads (`underpass.sea_mask`, y −0.79) write stencil 1 first, so
    the open ramps below −0.8 are not flooded.
  - An app that loads the city GLBs needs the same mask, or the ramps fill with sea.
- **Debug panel:** road status, lanes and direction, junction links, vehicle-test fails, dead ends, elevated / underground,
  Yurikamome envelope, wheel or body test, sea mask. Hide options: buildings, trees, ground, decoration. URL `?debug=road,lane,conn,fail,dead,level,rail,wheel,sea&hide=building,tree,ground,deco`; `?cam=…` for an ad-hoc camera.
- Details are in the city handoff, section "Pass 6".

## Open

Facade detail beyond Aqua City; LOD for the props, the boardwalk / pier detail, the Shutoko elevated deck, channelizing hatch areas and median planting.
