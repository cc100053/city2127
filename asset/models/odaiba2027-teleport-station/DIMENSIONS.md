# 東京テレポート駅 2027: dimensions and sources

v2 (2026-12-05), built to the 2027 scene spec (rex, 2026-12-04, `pivot/2027-2127`) and the V2 site brief. The r1 `.blend`/`.glb` (2026-12-04) were removed at the owner's request (2026-12-05); they remain in git history at commit `4ec31b8d`. Owner review pending. Blender units are metres, Z is up and +Y is north.

The plan is laid out on the station grid (u, v), turned 33.5° anticlockwise from +X (`tp_geom.P`). The anchor is the centre of the exit A forecourt paving. In odaiba-masterplan / 2027 world coordinates (Fuji TV control point = 0) that point is `ORIGIN_WORLD = (472.3, 54.9, 0.25)`. All plan values live in `site_frame.py`.

## v2 placement and export (2027 scene spec)

- **World position is in the vertices.** The builder draws in the local frame and adds `ORIGIN_WORLD` to every vertex. Every GLB node has an identity transform, the 33.5° turn is in the vertices too, and the loader must add **no** translation or rotation. glTF is +Y up: three.js (x, y, z) = Blender (X, Z, −Y), so the anchor is three.js (472.3, 0.25, −54.9).
- **Alignment check.** In this frame, the masterplan's `CTX_north_east_unknown` blocks (the same OSM footprints) land on both hood footprints and on `BUILDINGS` within 0.2 m. The masterplan ground at the anchor reads +0.25. pivot and this branch share byte-identical masterplan, instance and layout files.
- **Zone and names.** The asset is in zone A (`odaiba2027_core`). Objects: root `Z27_A_teleport` (identity) and one mesh per material, `Z27_A_teleport_<material>`. Trees are `TREE27_round` and lamps are `LAMP27_pedestrian` / `LAMP27_road` Empties. Each Empty carries a world position, a yaw, a scale (trees) and the extras `height_m`, plus `kit` on trees.
- **Materials.** There are 11, each using the vertex colour `COLOR_0` as a tint:
  - Shared with the other 2027 sites: `z27_stone`, `z27_asphalt`, `z27_hedge`, `z27_metal`, `z27_paint`, `z27_glass_GLASS`, `z27_polycarb_GLASS` and `z27_light_WIN`.
  - Station only: `tp27_paving`, `tp27_tactile` and `tp27_signs_WIN`.
  - Textures: 7 embedded JPEG/PNG. The largest is the 2048 × 1024 sign atlas. Draco is off.
- **Ground marks.** Tactile blocks stand 6 cm proud with side faces. Zebra crossings are inlaid in the asphalt: holes are cut and filled at the same level. r1's alpha decals (stains, streaks, wear) and drain grates were coplanar overlays and are cut.
- **Masterplan overlap** (`masterplan_overlap.py` → `masterplan_overlap.json`). When core is assembled, it removes:
  - the masterplan faces inside the site: `TERRAIN_LOW_DENSITY`, `SIDEWALK_NETWORK`, `ROAD_SECONDARY`, `PHASE03C_SERVICE_AREA`, `SERVICE_BAY_MARKINGS` and one `LAND_MAIN` face;
  - 8 whole `CTX_north_east_unknown` blocks;
  - 13 `tree_instances` and 5 `streetlight_instances`, by index.
- **Lots.** The nearest lot is Q07. The site is 46 m outside its ring and 26 m outside its 20 m buffer. Q02-C is 64 m outside its buffer, measured to the extended bridge. In the hero shot the station sits behind Q07 (anchor at pixel ≈ (1106, 1068) of 3840 × 2160; Q07 at ≈ (1186, 1150)), so nothing of the station stands between the camera and a lot. The 55 m pylon rises above and behind the Q07 ring.

Source tags:
- **OSM**: OpenStreetMap, api.openstreetmap.org `map` bbox 139.7755,35.6245,139.7830,35.6295, downloaded 2026-12-04.
- **TWR**: Rinkai Line station page and premises map.
- **PHOTO**: Wikimedia Commons photos, 2019 and 2022. Copies are in `~/city2127-evidence/odaiba2027-teleport/refs/`.
- **暫估**: estimated, no source gives the value.

## From sources

| Item | Value | Source |
|---|---|---|
| Exit A hood footprint | 11.8 × 16.6 m, axis due v (north-east) | OSM building 149124419, indoor escalator 1574714377 |
| Exit B hood footprint | 12.6 × 16.9 m, axis due u | OSM building 149124451, escalator 1574714373 |
| Exit A: 4 escalators + stair on the left; exit B: 3 escalators + stair on the left | count | PHOTO A_2022, B_2022 |
| Exit A is on the 新木場 (east) side, exit B on the 大崎 (west) side; gates on B1F | layout | TWR premises map |
| Bus loop asphalt, islands I1–I7, stops 1–6 / X / a | outlines | OSM area 332617478 hole, kerbs 881246160–165, platforms |
| Teleport Bridge centreline u = 23.4; long stair v −35.2 to −71.9; escalator/stair hall u 10.5–18.4 | plan | OSM 167055442, 207807408, 332617475, 1039922662–3 |
| Elevator A drum (B1/1F/2F) centre (−2.9, 45.1); elevator B centre (−43, 30) | plan | OSM 332617474, 1574714379 |
| Covered walkway B (west) and A–B link | route | OSM roof 332617473, footway 1040052551 |
| Segmented silver barrel shell, front brim, glass lunette, navy sign band, white C fins, rough beige stone pilasters | appearance | PHOTO |
| Escalator side panels navy, dark granite stairs, yellow tactile paving | appearance | PHOTO |
| Bridge pylon light blue-grey, translucent barrel roofs, white canopies on white posts with yellow/black guards | appearance | PHOTO |
| Masterplan ground at the site edge −0.59 … +0.66 m relative to local Z = 0 | 334 samples | `masterplan_edge_heights.json` (`sample_masterplan_edges.py`) |
| Route 357 on the bridge axis: `ROAD_MAJOR` / `SIDEWALK_NETWORK` bands v 78 … 170 at −0.54 / −0.44; ground −0.60 … −0.47 north of it | profile every 6 m | masterplan ray casts, 2026-12-05 |
| Context building footprints (`BUILDINGS`, incl. the new `facility_nw_3`) | outlines | masterplan `CTX_north_east_unknown` = OSM |

## Estimated (暫估)

| Item | Value | Basis |
|---|---|---|
| Visible pit depth (lower landing) | −4.0 m | design doc starting point; 24 risers × 0.167 m, 0.30 m treads |
| Clear height under the hood soffit | 3.3 m | design doc says 3.0 m; photos scaled from people read about 3.3 m |
| Shell crown | 7.45 m (ellipse half-width W/2 + 1.0, rise 3.9 m from 3.55 m) | PHOTO proportions |
| Sign band | z 3.3–4.35 m | PHOTO |
| Stone pilasters | 1.5 m tall, 1.45 × 0.7 m | PHOTO |
| Escalators | 30°, 1.62 m overall (A, B), 1.45 m (bridge hall), 1.0 m flats | JIS-typical S1000 |
| Bridge deck level | z 6.6 m | two storeys; the TWR map shows the bridge at 2F |
| Bridge deck width | 5.0 m (4 m clear) | design doc main walkway 5 m; PHOTO |
| Long stair | 4 flights × 11 risers of 0.15 m, 0.45 m treads, 3 landings ≈ 6.2 m | fitted to the OSM length and deck z |
| Hall stair | 2 × 20 risers of 0.165 m, 1.8 m landing | fitted |
| Pylon | legs at u 19.0 / 27.8, v 26 (clear of the 5 m deck), join z 16, top (23.4, 35, 55) | PHOTO silhouette |
| Elevator A drum | r 3.3 m, height 10.1 m | OSM outline, PHOTO |
| Elevator B | r 1.75 m, height 4.1 m | OSM outline |
| Canopies | 3.0 m clear, B 4.2 m wide, A 3.0 m wide, posts every 4 m | design doc, PHOTO |
| Bus shelters | 21 × 3.2 m, 2.85 m tall | PHOTO |
| Kerb face | 0.15 m (asphalt at −0.15) | typical Tokyo kerb |
| Context building heights | 4.0–5.5 m | OSM footprints, heights unknown |
| Lamps | 4.85 m pedestrian, 10 m road | typical |
| Tactile blocks | 300 mm squares, modelled 6 cm proud (real ≈ 5 mm) | JIS T 9251; 2027 spec 6 cm rule |
| Bridge north end (v2) | deck to v 172 over Route 357, piers at v 100 / 126 / 150 / 170, open stair 4 × 12 risers to a plinth at −0.40 (v ≈ 197) | fitted to the masterplan profile |
| Station share of the island budget (v2) | ≤ 80 k tris, ≤ 4 MB, ≤ 16 meshes, ≤ 12 materials, ≤ 8 textures | own allocation, `check_glb.py` |

## Not confirmed

- The use and heights of the buildings north of exit A (`BUILDINGS`). They are modelled as plain service blocks with louvres.
- Where exactly the Teleport Bridge ends across Route 357, and whether it joins the Centre Promenade there. r1 cut it at v = 112, over the carriageway. v2 lands it by an open stair at v ≈ 197 on masterplan ground; this is not checked against photos.
- Lamp and tree models: the Empties name the kinds (`LAMP27_pedestrian`, `LAMP27_road`, `TREE27_round`), but the runtime model per kind is not agreed.
- Benches, bus poles and vending machines are still merged geometry (spec Empty prefixes cover trees and lamps only).
- The loader must keep `COLOR_0` (three.js `GLTFLoader` turns on `vertexColors` when it is present); without it, every `z27_` material renders white.
- The cover over the A–B link (`CANOPY_A`). OSM has the footway but no roof.
- Planting species. Hedges are generic clipped shrubs; trees are city-kit `tree_round_*`.
- Station sign artwork. It is redrawn from photos (layout only, no official artwork). The R04 mark is a plain teal disc, and the vending machines carry no brand.
- The masterplan objects inside the site must be removed when this asset is placed in `odaiba2027_core`. The masterplan has no station, only generic ground and boxes; `masterplan_overlap.json` lists them. `render_previews.py` does the same cut for the previews only.
