# Yurikamome Daiba station (ゆりかもめ 台場駅, U-07), Odaiba 2027: dimensions and sources

Rebuild: `Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-daiba-station/build_daiba.py`
(prints the train-clearance check and exits 1 if anything enters a track envelope)
Check: `Blender -b --factory-startup -P asset/models/odaiba2027-kit/z27_check.py -- asset/models/odaiba2027-daiba-station/daiba_site.py`
Masterplan overlap: `z27_overlap.py` (writes `masterplan_overlap.json`). Previews: `z27_render.py` into `~/city2127-evidence/odaiba2027-sites/daiba-station/`.

Site grid: u along the guideway (34° anticlockwise from +X, toward Aomi), v across (north +), origin (-254.669, -95.398)
on the measured mid-line between the two tracks at the station centre. Geometry in world coordinates, nodes at identity.

## Measured from the masterplan first

| Item | Masterplan value | Used |
|---|---|---|
| Guideway centrelines | `YURIKAMOME_GUIDEWAY` strips 2.4 m wide follow OSM 4848751 (north) / 820112777 (south) exactly | tracks at v +4.67 / -4.67 (spacing 9.34 m; the south line bows ≤ 0.16 m over the station, 暫估 straight) |
| Running surface (beam top) | z 14.20 | 14.20 (girder top); probes PASS on both tracks |
| Guide rails | `YURIKAMOME_PHASE03C_REFINEMENT` strips at 14.65 | steel guide rails at 14.45 – 14.67 on 0.7 m guide walls |
| Piers in the station section | 2.8 m squares, top 14.1, at grid (u -30.3, v 4.4), (-2.6, -4.5), (30.1, 4.4); refinement piers to 14.3 at (-260.22, -93.62), (-254.51, -101.02) | replaced by median piers 1.8 × 3.2 m at u -30.2, -16.0, -2.6, 30.1 (the masterplan u kept) with 11.2 m cap beams under both girders (round 16: the pier at u 13.5 stood in the platform stair u 6.7 – 20.8, its cap beam 0.01 m over treads 21 – 27, so it is gone; `stairs()` asserts no cap beam inside a flight); outside u ±34 the masterplan piers at u -57.1 and +63.4 carry on |
| Station | `STATIONS` box z 12.05 – 16.55 + roof 16.5 – 19.5, u -80 .. +35, v -2.3 .. +21.7 (offset north of the tracks) | replaced whole (island removal) |
| Pedestrian deck | `PUBLIC_LINK_BRIDGES` z 7.0, ends at grid (u -22.2, v 10.7) | concourse and walkways at 7.0; west link deck meets that end |
| Street under the station | terrain 0.15, road 0.2 (carriageways at v -5 .. -10 and +4 .. +9), walk 0.27 | piers on the median v 0, street level 0.20 |

## Station (暫估 = estimated; OSM gives plan positions only)

| Part | Size | Basis |
|---|---|---|
| Girders | 3.6 m wide box girders, 12.60 – 14.20, u -34 .. +34 | 暫估 depth 1.6 m |
| Island platform | u -27.5 .. 27.5 (55 m), edges at v ±3.38, floor 15.20 | OSM 275929286; edge = track - car half width 1.235 - gap 0.055 (暫估); floor = running surface + 1.0 (暫估) |
| Train clearance | envelope half width 1.27 m, height 3.7 m above the running surface, over u -34 .. +34 incl. both open ends: **0 violations** | checked in `build_daiba.py` (vertices and face centres of everything but the guideway) |
| Platform screen doors | 1.7 m units, 6 cars × 2 doors at 9 m car pitch, 1.3 m openings, set 0.12 m in from the edge | 暫估 height and door count |
| Roof | lens plan (half width 8.6 m, pointed at u ±30.5), soffit 19.0, crown 19.5, ridge beam and tree columns on the axis | OSM building 192618331 (lens), parts 1487130849/50 height 19; masterplan roof top 19.5 |
| Roof columns | u -29.7, -17.0, 3.0, 24.5, 29.3 on v 0 | OSM posts at u -29.7, -12.4, 1.4, 15.6, 29.3; the three middle ones clash with the stair openings and were moved (暫估) |
| Stairs concourse ↔ platform | 2.4 m wide, 47 risers, tops at u 6.7 and -0.6, bottoms at u 20.8 and -14.7 | OSM indoor stairs 1557633579 / 1557633584 (no escalators modelled) |
| Lifts | platform lift at u -20 (7.0 → 15.2); street lift beside the street stair | 暫估 positions |
| Concourse | u -24 .. 31, v -9.0 .. +6.2, floor 7.0, ceiling 11.2, glass walls, 8-lane ticket gates at u 25.5, ticket machines, office | OSM concourse footway 1557633576 starts at the east door (u 31); north face held at v 6.2 (see Hilton chapel below) |
| Bridge 670067341 | u 31 → 38.8, 5 m, covered | OSM |
| Deck walkway 363197685 | u 41.8, v -30 .. +30 (6 m) of its v -34.5 .. 33.5 run | OSM |
| Street stair | 40 risers from the walkway's south end (v -30) down to v -42.4, street lift beside it | covered steps OSM 389244908 / 626297737: positions 暫估 |

## Masterplan objects and sections to replace

(exact face indices per object: `masterplan_overlap.json`)

| Masterplan object | Section | What goes |
|---|---|---|
| `STATIONS` | cut `stations_box` | 2 islands (whole box z 12.05 – 16.55, centre (-278.6, -99.5); roof z 16.5 – 19.5) |
| `YURIKAMOME_GUIDEWAY` | cut `guideway_in_station`, grid u -34 .. +34, v ±8, z 11 – 21 | 5 strip faces with centres inside; longer strips are bisected at u ±34 by the cut polygon |
| `YURIKAMOME_PHASE03C_REFINEMENT` | same | 9 guide-rail / platform faces, plus 2 pier islands (0 – 14.3) at (-260.22, -93.62) and (-254.51, -101.02) |
| `PHASE03D_GUARDRAILS` | same | 34 guideway guardrail faces (z 15.07 – 15.43) |
| `YURIKAMOME_PIERS` | cut `piers_in_station` | 3 pier islands at (-282.09, -108.17), (-254.51, -101.02), (-232.82, -75.0) |
| `Curved_Glass_Chapel` (4 objects) | cut `hilton_chapel_trim`, v ≤ 6.5, z 6 – 13 | 30 + 20 + 12 + 5 faces of the chapel inside the corridor |

Lots: nearest is Q03 (land), 65.7 m clear of its ring (45.7 m beyond the 20 m buffer). No trees or streetlights inside the cuts.

- **Masterplan problem (flagged):** the masterplan Hilton `Curved_Glass_Chapel` glass reaches v 5.4 – 6.5 at u -20 .. -16, z 8.4 – 10.8, i.e. under the north girder inside the Yurikamome corridor. The concourse north face is held at v 6.2; the chapel faces inside that line are listed in cut `hilton_chapel_trim` and should be trimmed in the masterplan.
- Checked joints: guideway girders end at u ±34 on the masterplan strips (same top 14.20, centrelines on the same OSM lines; the masterplan strip is 2.4 m wide against the 3.6 m girder: a width step at the joint); west link deck meets `PUBLIC_LINK_BRIDGES` at 7.0; concourse floor = bridge = walkway = 7.0.
- **Missing data (flagged):** the deck walkway's continuations north (Aqua City / Hilton) and south (Hotel Nikko) are not in the masterplan: the walkway ends at v ±30.
- Empties: 5 `TREE27_round`, 4 `LAMP27_pedestrian`.
