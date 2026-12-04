# 東京テレポート駅 2027: dimensions and sources

Draft r1 (2026-12-04). Owner review pending. Blender units are metres, Z is up and +Y is north.

The plan is laid out on the station grid (u, v), turned 33.5° anticlockwise from +X (`tp_geom.P`). The local origin is the centre of the exit A forecourt paving. In odaiba-masterplan coordinates that point is `ORIGIN_WORLD = (472.3, 54.9, 0.25)`, so the GLB only needs a translation and no rotation. All plan values live in `site_frame.py`.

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
| Tactile blocks | 300 mm squares | JIS T 9251 |

## Not confirmed

- The use and heights of the buildings north of exit A (`BUILDINGS`). They are modelled as plain service blocks with louvres.
- Where exactly the Teleport Bridge ends across Route 357. The model cuts it at v = 112.
- The cover over the A–B link (`CANOPY_A`). OSM has the footway but no roof.
- Planting species. Hedges are generic clipped shrubs; trees are city-kit `tree_round_*`.
- Station sign artwork. It is redrawn from photos (layout only, no official artwork). The R04 mark is a plain teal disc, and the vending machines carry no brand.
- The masterplan objects inside the site must be removed when this asset is placed. The masterplan has no station, only generic ground: `SIDEWALK_NETWORK`, `ROAD_SECONDARY`, `PHASE03C_SERVICE_AREA`, `TERRAIN_LOW_DENSITY`, street trees and lights. `render_previews.py` does this for the previews only.
