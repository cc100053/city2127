# TOYOTA ARENA TOKYO (トヨタアリーナ東京), Odaiba 2027: dimensions and sources

Rebuild: `Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-toyota-arena/build_arena.py`
Check: `Blender -b --factory-startup -P asset/models/odaiba2027-kit/z27_check.py -- asset/models/odaiba2027-toyota-arena/arena_site.py`
Masterplan overlap: `z27_overlap.py` (writes `masterplan_overlap.json`). Previews: `z27_render.py` into `~/city2127-evidence/odaiba2027-sites/arena/`.

World frame = odaiba-masterplan metres (Fuji TV = 0, +X east, +Y north; three.js = (X, Z, -Y)). Site grid (u, v) = the
OSM parcel axis, 33.7° anticlockwise from +X, origin at the parcel's west corner (649.08, -10.21). All geometry is in
world coordinates; every GLB node is at identity.

## Placement

| Item | Value | Source |
|---|---|---|
| Parcel | OSM way 328162164 (leisure=sports_centre), ≈ 177 × 147 m, axis 33.7° | OSM, projected with the masterplan generator's Web-Mercator × cos(lat0) |
| Anchor | MAIN GATE threshold centre at the ground-floor glass line, (739.96, -66.06, 0.80) | grid `ell(-135°, 5)` |
| Zone | B (`odaiba2027_mid`): the whole parcel lies east of X 700 | spec zone A ends at X 700 |
| Plaza level G0 | 0.80 | masterplan ground at the X 675 edge reads 0.4 .. 1.0 |
| Hero camera | anchor at 4K pixel (1088, 967), ≈ 1490 m away, the arena ≈ 200 px wide: roof outline, eave and gate corner carry the far read | `z27_kit.project_hero` |

## Dimensions (暫估 = estimated from official photos / renderings, no drawings published)

| Part | Size | Basis |
|---|---|---|
| Main bowl (drum face) | ellipse 124 × 100 m, centre grid (92, -58) | 暫估: fits the parcel and the 2022 official aerial rendering; ≈ 10,000 seats, 38,000 m² (official) |
| Podium deck | +8.0 m above the plaza, ring 9 m wide outside the drum, glass balustrade | 暫估: MAIN GATE photo (two storeys under the deck) |
| Ground floor | glass line at drum +5 m, ceiling +6.6 m, columns at +8.2 m (Ø 1.1 m at the gate, Ø 0.64 m elsewhere) | 暫估: entrance photo |
| Drum | 19 m high above the deck, 144 folded panels (0.45 m fold), warm / grey faces | 暫估: photos (the "drape" facade) |
| MAIN GATE | 30° of the ring (≈ 32 m wide), dark frame projecting 1.2 m, glass +3 .. +12 m above the deck, sign band TOYOTA ARENA TOKYO | 暫估: entrance photo |
| Eave | wood soffit 4.5 m out and 1.5 m up, 1.1 m dark fascia, metal rim | 暫估: photos |
| Roof | green roof dome to +6.5 m above the eave springing, inside a metal rim | official aerial rendering (2022) shows green; the built finish is not confirmed |
| Total height | 34.3 m above datum (33.5 m above the plaza) | 暫估; official: B1 + 6 floors |
| Grand stair | 20 m wide, 47 risers (0.17 m), plaza → podium deck at t = -112° | 暫估: official grand-stair photo |
| Sub-arena / clubhouse block | inner face on the bowl +24 m, outer face on the parcel's south-east edge, 16 m high, roof terrace | 暫估: rendering |
| Main route | 6 m warm-slab band from the south corner pavement to the MAIN GATE, JIS tactile line and warning pads (6 cm proud) | design for the "follow the paving to the gate" read |
| Street | asphalt v -153 .. -175 at G0 - 0.15, 6.6 m pavement, kerb | OSM street on the south-east side (masterplan has none there) |

## Masterplan overlap and joints

- Replaced faces: `TERRAIN_LOW_DENSITY` 17 faces under the parcel's west corner (cut `arena_site`; indices in `masterplan_overlap.json`). No masterplan trees or streetlights inside or within 10 m; no lot ring within 120 m.
- Checked: plaza level 0.80 against masterplan ground 0.4 .. 1.0 at the X 675 edge (skirt to -1.0 round the site edge hides any step).
- **Missing data (joint flagged):** masterplan land, terrain and water all stop at X 700. About 70 % of the parcel, the street and the sub-arena block stand over empty space in the masterplan (visible as a floating plate in the hero and fly-in frames). Zone B content beyond X 700 needs the mid-zone ground from the program.
- **Missing data:** no masterplan road or Yurikamome east of X 700, so the street strip, Aomi station (632, -227) access and the Yurikamome viaduct along the south-east edge are not joined.
- Empties: 20 `TREE27_round`, 11 `LAMP27_pedestrian` (proxy key `proxy`), positions only.
