# Odaiba 2027 ground pass (2026-12-13)

Streets, paving, lawn, planting, footbridge decks and preview light of the 2027 city, in the generators (not in a
viewer). Buildings, their coordinates and the road topology are unchanged; nothing of 2127 or the survey is touched.

## Why the island read as a white model

- The masterplan draws every street as a road strip (`ROAD_*`, 5–16 m) inside a `SIDEWALK_NETWORK` strip about 2 m
  wider and 10 cm higher, so sidewalk stone covered every carriageway: no asphalt was visible from above.
- `sidewalk`, `plaza`, `service_area` and pads all mapped to one pale `z27_stone` speckle; the lawn was a uniform
  saturated `z27_hedge`; the zero-width `MAJOR_ROAD_MARKINGS` showed nothing.
- Trees and lamps exist only as Empties (spec contract); the GLB consumer had no models to instance, and the .blend had
  kit cones.
- Preview light: exposure 0 under a 4.2 sun and sky put a 0.26-albedo surface at 0.78 sRGB (measured), white roofs
  clipped, and the sun came from the north-north-west.

The formal app (`src/`) is 2127 and loads its own environment (`roadRepair.ts`); the 2027 GLBs are standalone, so the
2027 roads exist once (no second road model, no z-fighting between road layers).

## What the generators do now

| Step | Code | What |
|---|---|---|
| road cut | `city_surface.prepare()` (before `city_ground.build`) | records the 711 road quads (axis, width, island, open ends); exact-boolean cut of the road footprints out of the sidewalk, plaza, service, landscape, promenade, accent and pad layers (cutter walls dropped); secondary roads cut under major roads and access roads under both; the 397 degenerate masterplan marking quads removed. `city_ground.kerbs` then drops a kerb to each street |
| ground roles | `city_surface.ground_role()` via `build_city.retexture` | one role per layer and use (table below); paving laid along its own street (UV angle from the face's long edge) or on the 33.5° Daiba grid; a low-frequency tone variation in the vertex colour (lawn patches and drier areas, paving / asphalt tone) |
| markings | `city_surface.streets()` | left-hand traffic: edge lines (0.15 / 0.20 m), lane dashes (5 on / 5 off; 8 / 12 on major), centre line on two-way strips ≥ 5.5 m; at junction ends: crosswalk bars (0.45 / 0.45 m, 4 m), stop line on the left half of a two-way approach, lane arrows with a straight + left on the leftmost lane; 0.4 m L-gutters, a grate every 20 m, tactile dot blocks at the crosswalk ends, signals (pole, arm, horizontal head green / amber / red from the driver's left) where the foot is on the ground and the column above is clear |
| street trees | `city_surface.street_rows()` | a columnar tree every 12 m, 1.3 m behind the kerb of the general / major roads, only on a walk or verge ≥ 2.5 m wide, 9 m clear overhead, 12 m off junction ends, 6 m from trees, 4 m from lamps (layout-based, never random); tree pits: grate in paving, soil ring in lawn |
| decks | `city_links` | Daiba / Fuji decks (W1, routes A / P, the AQUA plaza): red-brown pavers with the light 6 m stone band grid of the real deck; footbridges and AQUA ↔ DECKS: granite slabs; railings, soffits and piers keep their bridge-pass roles; 29 slim white deck lamps along the W1 rail line |
| tree / lamp library | `city_trees.py` → `odaiba2027_trees.glb` | one model per species (`PROXY27_<species>`): columnar, round, compact, waterfront (black pine), grove (camphor), road lamp, pedestrian lamp, deck lamp; Empties carry the new extra `species`; the .blend instances them, the viewer builds one `InstancedMesh` per model part |
| light | `bridge_views.setup_day`, `build_city` preview | exposure −1.8 EV (sunlit 18 % grey at AgX mid-grey), sky strength 2.4, sun from the south-south-west (compass 200°), 45° up |
| underpass (2026-12-14) | `city_roadnet.TroughGeo` / `build_geometry` / `cut_existing` | trough walls follow the exact per-bin carriageway groups (split / merge noses, soffit per group); open medians are lawn at `zs − 0.08` between the parapets, the lid one lawn trapezoid; parapet back faces reach below the median lawn (no sea-mask slits); everything between the outer walls is cut except the kept cross streets over the covered lid; a lid street within 4.5 m of the open trough is not generated |
| lot leftovers (2026-12-14) | `city_lots` p8 `_island_leftovers` | old `z27_road` islands within 60 m of an OSM lot, outside every lot + 2 m, not a lot mouth and not under `*_roads` asphalt: deleted where lawn lies under them, else turned to lawn (local tint) |
| pass 8 clean-up (2026-12-14) | `city_fix8.run` (after p7 lot) | LOT27 props out of the trough band (Q07 site cabin onto its lot's lawn); stacked duplicate road faces; dead-end stub roads ending in lawn (not under a deck); lone kerbs inside cleared cells; vertical lawn fins left by them; paint and car-park kit off ground; stranded gate / booth / P sign and lot lamps; lot7 up-normals; the 19:08 lawn / road colour grade and underpass lawn tint (so a rebuild keeps them); wear-decal contrast |

## Roles and colours (sRGB targets; photo samples from Commons, art table from the brief)

| Role | Material | Target | Use |
|---|---|---|---|
| `asphalt_major` | `z27_road` | #474B4F | major road bundle (art #45494D) |
| `asphalt_road` | `z27_road` | #56595C | general roads |
| `asphalt_service` | `z27_road` | #64676A | access roads, parking, service yards |
| `road_paint` / `road_paint_yellow` | `z27_paint` | #E6E5DC / #D9AE45 | markings |
| `gutter` | `z27_granite` | #A9A8A1 | L-gutter band, road kerb sides |
| `kerb` | `z27_granite` | #D3CBB6 | raised edges of walks / plazas (photo kerb #DCD3B8) |
| `walk_block` | `z27_pave` | #B4AC9D | sidewalks (photo #AD9F89, art #B9B5AA) |
| `forecourt` | `z27_granite` | #C4BDB0 | building pads / forecourts (art #C9C1B2) |
| `plaza_stone` / `plaza_accent` | `z27_pave` / `z27_granite` | #BBA58D / #A39A8D | commercial plazas (art warm tile #BAA38A) |
| `promenade` | `z27_deck` | #8C735F | seaside promenade (photos #74685A shade … #826453 sun) |
| `deck_brick` / `deck_granite` | `z27_deck` / `z27_granite` | #8E7262 / #BDB6A9 | Daiba decks / footbridges |
| `lawn27` / `planting` / `median` | `z27_lawn` | #627D47 / #5A7343 / #4C6438 | lawn, park ground under trees, planted medians |
| crowns | `z27_crown` | #5E8246 … #3F5B37 | per species (foliage art #547A43) |

All new textures are generated light (mean ≈ 0.8) and tinted down: `tint()` clamps at 1.0, so the shared
`z27_asphalt` (mean 0.25) could never reach #45494D. Means are measured from the saved images. Colour space: textures
are sRGB images, vertex tints linear (COLOR_0), as the rest of the z27 family; glTF and three.js read them the same way.

## Numbers (three city GLBs)

| | before | after |
|---|---|---|
| triangles | 503,911 | 572,534 (+ trees / lamps: 1,114 in the library, 1,607 instances = 223,554 drawn) |
| primitives (≈ draw calls) | 205 | 222 (+16 instanced) |
| materials / textures | 21 / 22 | 26 / 26 (+ library: z27_crown, tex_crown) |
| size | 45.92 MB | 54.68 MB (+ 0.18 MB library) |

## Not done / known limits

- The Shutoko 11 Daiba line viaduct is not in the masterplan; the `ROAD_MAJOR` bundle carries expressway-grade markings,
  but there is no elevated expressway, no expansion joints, no noise walls. Adding it is a structural decision.
- Guardrails, traffic signs, bus-stop furniture, hotel drive / taxi-bay detail and medians' shrubs as geometry are not
  modelled (medians are planted lawn only); signals stand only where the strip's own end is a junction (16).
- Lanes and directions are inferred from the masterplan strips (pairs of parallel strips = one-way, left-hand); the
  masterplan's major bundle is fragmented, so some junction mouths get partial crosswalks.
- No LOD for the tree library (low-poly, instanced); the Daiba / Teleport site GLBs keep their own ground.
