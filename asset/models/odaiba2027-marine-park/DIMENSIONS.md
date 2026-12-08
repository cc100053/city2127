# Odaiba Marine Park (お台場海浜公園), Statue of Liberty, Odaiba 2027: dimensions and sources

Rebuild: `Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-marine-park/build_marine.py`
Check: `Blender -b --factory-startup -P asset/models/odaiba2027-kit/z27_check.py -- asset/models/odaiba2027-marine-park/marine_site.py`
Masterplan overlap: `z27_overlap.py` (writes `masterplan_overlap.json`). Previews: `z27_render.py` into `~/city2127-evidence/odaiba2027-sites/marine-park/`.

World frame = odaiba-masterplan metres, drawn straight in world X, Y (no site grid). All nodes at identity. The sea
and Rainbow Bridge are the program's (the previews add a flat preview sea at -0.7 only).

## Placement

| Item | Value | Source |
|---|---|---|
| Statue | centre (-216.6, 122.6) | OSM way 1360709259 (Statue of Liberty, height=11.5) |
| Anchor | statue plaza paving at the pedestal foot, (-216.6, 122.6, -0.10) | |
| Zone | A (`odaiba2027_core`) | |
| Ring viewing deck | centre (-255.3, 95.0), r 10.5 .. 16.0, deck +7.5 | OSM 1126962304 / 1126962305 (layer 1) |
| Skywalk | (-240.5, 94.6) → (-234.5, 93.3) → (-226.0, 96.0) → (-218.5, 101.5), 4 m, +7.5; statue lookout r 4 at (-213, 106) | OSM footbridge 198117000 (south part) |
| West Promenade bridge | ring → (-225.45, 50.44), 5 m | OSM 682445873 |
| Stair to the lower west coastal walk | ring bearing 200°, 38 risers, landing +1.61, 12 risers to -0.19, path to the walk at (-299, 96) | OSM 606111742 / 606111744 (38 + 12 steps); masterplan WATERFRONT_PROMENADE -0.19 |
| Lookout stair | east from the lookout, 49 risers to the park path at -0.34 | 暫估 (gives the route from the elevated walk down) |
| Hero camera | anchor at 4K pixel (2155, 1497), ≈ 680 m; statue ≈ 66 px tall | `z27_kit.project_hero` |

## Dimensions (暫估 = estimated)

| Part | Size | Basis |
|---|---|---|
| Statue | round 8 (`liberty27.py`): 11.0 m sole to torch tip (chin +6.83, head top +8.09, torch cup +10.0 .. +10.36, flame to +11.0); pedestal 6.7 m (two steps, battered shaft, chamfered cornice, top block; round 10: fair-faced grey concrete with corner rebates, no coursing, photo 019; 暫估 from photo ratios); round 9 proportions in `odaiba2027/DIMENSIONS.md` | 東京都港湾局: 像の高さ約11m (OSM 11.5, Walkerplus 12.25 incl. base); proportions of the original |
| Statue facing | round 9: 6° (E, compass ≈ 84°; round 8 had 18°) | geotagged back view from the W (bearing 72°, 35 m); walkway front views from the E |
| Pedestal | 7.4 m base steps → 4.6 m shaft → 5.2 m cornice → 3.9 m top block, 5.0 m high, granite | 暫估: photos |
| Statue plaza | r 14 m at -0.10 (one low step above terrain -0.34), granite rings, radial brass joints 6 cm proud, 4 curved benches | 暫估 |
| Decks | boards on 0.55 m slabs, white fascia, glass balustrade 1.1 m, round piers Ø 0.7 – 0.8 m | 暫估 |
| Deck level | +7.5 | 暫估 from 38 + 12 risers of 0.155 m |

## Lots, masterplan overlap and joints

- **Q05 (land, (-210, 135), Ø 48): the statue stands inside it** (14 m from the centre). Round 8: statue and pedestal are `LOT27_Q05` (max height 17.6 m); the plaza paving is park (group `plaza`), so hiding the lot leaves it whole (≤ 30 m). Q05's 2127 content (park cooling) and this statue must be reconciled by the program: flagged.
- Sea lots: Q06B clear of its ring by ≥ 40.8 m (≥ 25.8 m beyond the +15 m buffer, measured from the generous site polygon); Q02A ≥ 59.4 m. Check `z27_check` lot rule: PASS.
- Replaced faces: `TERRAIN_LOW_DENSITY` 5 faces (statue_plaza) + 4 faces (ring_court). No masterplan instances inside the cuts.
- Kept within 10 m, to review: tree instance #20 (columnar, (-200.6, 107.5)) stands 0.2 m from the lookout stair edge (crown over the stair: remove it); streetlight #14 (road_pole, (-207.2, 103.0)) 1.3 m south of the stair.
- Checked joints: stair foot and path at the masterplan promenade level -0.19; plaza and court ground meet the terrain -0.34 with a soil skirt to -1.0.
- Round 8: the West Promenade bridge no longer ends on an abutment at (-225.45, 50.44); the city build continues it as route P1 to deck A3 (`odaiba2027/city_links.py`). The skywalk's northern continuation (OSM 198117000 past the statue to (-200, 142.5)) lies inside Q05 and is not built.
- Empties: 10 `TREE27_round`, 10 `LAMP27_pedestrian`.

## Round 12 (2026-12-07): statue silhouette from photos

Grey-model comparison at the photo bearings (`liberty_views.py`, evidence `~/city2127-evidence/odaiba2027-r12/liberty/`):
Commons "Odaiba Statue of Liberty 1" (back, Zairon, CC BY-SA 4.0), "New York or Japan - Tokyo - Japan (15862074301)"
(front, Cesar I. Martins, CC BY 2.0), "Odaiba's Statue of Liberty (28967500801)" (front-left, Raita Futo, CC BY 2.0),
Suicasmo front-right and Zairon side views (CC BY-SA 4.0).

| Item | R11 | R12 |
|---|---|---|
| Shoulder width | 2.6 m | 1.7 m, tapering up from a 2.9 m hem |
| Head : shoulders | 0.73 : 2.6 | 0.73 : 1.7 (photo 012) |
| Right arm | straight tube, fist on the cup | elbow ≈ 160 deg, hand round a torch handle |
| Tablet | face forward | turned 30 deg to her left-front, held behind the outer edge |
| Back | one sine ripple | shoulder blades, four diagonal folds, hanging folds, trailing hem |
| Feet | right forward | left forward, right heel raised (NY pose; 暫估, photo 000 ambiguous) |

Still estimated: hem flare and hip bulge from the back are smaller than in photo 000; the tablet edge shows in the back view.