# Odaiba 2027 bridges: materials and colours (bridge pass, 2026-12-12)

Scope: every bridge, footbridge and viaduct that exists in the 2027 scene. Materials and colours only; the layout is
unchanged. Structural problems found on the way are listed at the end. Nothing in the 2127 city, the survey or the app changes.

## Which real bridges are in the scene

| Real structure | In the 2027 scene? | Source |
|---|---|---|
| Yurikamome viaduct (Daiba – Odaiba-kaihinkōen – Telecom Center) | yes | masterplan `YURIKAMOME_*` meshes (`rail_structure`), Daiba site `build_daiba.py` guideway |
| Daiba station footbridges and decks | yes | `build_daiba.py` (`walk`, `bridge_and_deck`) |
| AQUA CiTY / DECKS / Fuji TV pedestrian decks (A1–A4, W1, P1) | yes | `city_links.py`, routes A / W / P |
| Bridge B1 (DECKS – Trade Pia side) | yes | `city_links.py`, route B |
| Seaside links C1–C3 | yes | `city_links.py`, route C (left as it was, see below) |
| Tokyo Teleport Bridge (pedestrian, cable-stayed) | yes | `build_teleport_station.py` |
| Marine park ring bridge | yes | marine-park site (left as it was, see below) |
| Rainbow Bridge, Yume no Ōhashi, Nozomi Bridge, Ariake-nishi canal bridges, Shutoko viaduct | **no** | not modelled: the roads are at grade. Out of scope |

## Method

- Reference photos (daytime only) from Wikimedia Commons, listed per bridge below. A mean colour was taken over a box
  on each photo (sRGB, `refs/samples/samples.json` in the evidence folder). Photos give the hue and the relative
  value between parts. Exposure varies, so the final lightness was set by rendering the model under the city's day
  light and comparing it with the photos side by side.
- No new materials, textures or draw calls: every new role is a vertex tint (COLOR_0) on an existing shared `z27_`
  material (`z27_stone` speckled concrete, rough .62; `z27_paint`, rough .55). The roles live in
  `odaiba2027-kit/z27_kit.py` and, for Teleport, in `build_teleport_station.py`.
- Tri count unchanged (core 362,112 / mid 100,749 / fuji 41,050), 21 materials, 22 textures, total 45.92 MB (was 45.91).
- Normal maps: none were added. The project shades from vertex tints over a few shared tiling textures. Adding a normal
  map per bridge part would add textures and materials against the budget, for a detail that does not show at city scale.

## Per bridge

### Yurikamome viaduct (masterplan + Daiba site)

Refs:
- https://commons.wikimedia.org/wiki/File:FCG_Headquarters_Building_and_Yurikamome_viaduct.jpg
- https://commons.wikimedia.org/wiki/File:Yurikamome_at_Daiba_170827-1.jpg
- https://commons.wikimedia.org/wiki/File:%E5%8F%B0%E5%A0%B4_-_panoramio_(4).jpg
- https://commons.wikimedia.org/wiki/File:Yurikamome_Metro_Line_@_Tokyo_(8994505842).jpg

Seen in the photos: pale blue-grey painted steel/concrete box girder; light grey concrete piers; a dull grey-beige
running surface; the outer face of the guide wall reads in one band with the girder.

Before: one `rail_structure` material (blue-grey, metallic .45). It was classified as reflective metal, so the guideway
mirrored the sky as a blue band and the piers looked like plastic.

| Part | Role | Material | Model hex | Photo sample |
|---|---|---|---|---|
| Piers | `yk_pier` | z27_stone | #B8BABA | #52565C (db4), #404040 (fcg, in shadow) |
| Girder / guide walls (masterplan side bars, `PHASE03D_GUARDRAILS` z > 5) | `yk_girder` | z27_paint | #BDC9D4 | #687B8A (db4 web) |
| Guideway sheet (top, and its back as the soffit) | `yk_deck` | z27_stone | #A8ABA8 | #747161 (running surface) |
| Daiba site guide rail | `alu_dark` | z27_metal | unchanged | — |

Notes:
- The masterplan guideway is a single-sided sheet, so the street sees its back face as the soffit. A neutral light
  concrete reads right from above and from below; the photo's darker grey-beige was tried first, and from the street
  it read as a dirty brown strip (round 3).
- On z27_metal the side walls still mirrored the sky (round 2), so they were moved to matte paint.
- Faces per role: `city_report.json` → `steps.bridge_roles_r17`.

### Daiba station decks and footbridges (`build_daiba.py`), AQUA CiTY / DECKS / Fuji TV decks (routes A, W, P)

Refs:
- https://commons.wikimedia.org/wiki/File:Aqua-City-Odaiba-01.jpg
- https://commons.wikimedia.org/wiki/File:Aqua_City_Odaiba_2012.JPG
- https://commons.wikimedia.org/wiki/File:Daiba,_Minato_-04.jpg
- https://commons.wikimedia.org/wiki/File:Daiba_Station_2019a.jpg
- https://commons.wikimedia.org/wiki/File:View_of_Daiba_Station_of_Yurikamome.jpg
- https://commons.wikimedia.org/wiki/File:Daiba_Station_outside_Jan_07_2020_11AM.jpeg

Seen in the photos: grey concrete edge beams and soffits; dark charcoal painted steel railings (posts and top rail);
warm brick/stone paving on the deck top; grey round concrete piers.

Before: light beige concrete edges with a granite upstand, white soffits, light aluminium posts with stainless rails.

| Part | Role | Material | Model hex | Photo sample |
|---|---|---|---|---|
| Edge beam / upstand | `pd_edge` | z27_stone | #ABABA8 | #58585D (db4 fascia), #56575B (fcg) |
| Soffit | `pd_soffit` | z27_stone | #B2B2AD | — (shadowed in every photo) |
| Piers and caps | `pd_pier` | z27_stone | #ADADAB | #52565C (db4) |
| Railing posts and top rail | `pd_rail` | z27_paint | #383B40 | #2D3038 (aq2) |
| Deck paving | `slabs_warm` | z27_slabs | unchanged | #9A7D71 (aq2), #B9ADA6 (db4) |

The covered Daiba 'bridge' group keeps its white panels. The C route (seaside) is not changed: no usable photo.

### Bridge B1 (DECKS side, route B)

Ref: https://commons.wikimedia.org/wiki/File:DECKS_Tokyo_Beach_-01.jpg

Seen in the photo: a warm beige-grey girder and soffit, with a light railing. That B1 is the bridge in this photo is
**an estimate (推定)**: the photo's position matches, but the photo does not settle it.

| Part | Role | Material | Model hex | Photo sample |
|---|---|---|---|---|
| Girder / upstand | `b1_girder` | z27_stone | #BDB2A1 | #8D7F6B (girder side) |
| Soffit | `b1_soffit` | z27_stone | #B2AB9C | #6F6454 (shadow) |
| Railing | `b1_rail` | z27_paint | #DBD9CC | — |
| Piers | `pd_pier` | z27_stone | #ADADAB | — |

### Tokyo Teleport Bridge (`build_teleport_station.py`)

Refs:
- https://commons.wikimedia.org/wiki/File:Tokyo_Teleport_Bridge.jpg
- https://commons.wikimedia.org/wiki/File:Tokyo_Teleport_Bridge_2.jpg
- https://commons.wikimedia.org/wiki/File:Teleport_Bridge_Tokyo_Metropolitan_Highway_in_Odaiba_dllu.jpg
- https://commons.wikimedia.org/wiki/File:Tokyo_Teleport_Station_exit_A_and_pedestrian_bridge_dllu.jpg
- https://commons.wikimedia.org/wiki/File:%E6%AD%A9%E9%81%93%E6%A9%8B_-_panoramio.jpg

Seen in the photos: an off-white pylon and stays; a light grey deck fascia, piers and stairs; no blue paint.

| Part | Role | Material | Model hex | Before |
|---|---|---|---|---|
| Pylon | `tb_white` | z27_paint | #E8EBEB | `steel_blue` #ADC2D6 |
| Deck fascia, piers, stairs, barrel-cover frame | `tb_grey` | z27_paint | #CCCFCF | `steel_blue` / concrete |

### Not changed

- Seaside links C1–C3 and the marine park ring bridge: no daytime photo of the matching real structure was found, so
  they keep their colours (no guessing).
- Station buildings (masterplan `STATIONS`, blue metallic): not bridges, out of scope.

## Structural issues (recorded, not fixed)

1. The masterplan Yurikamome guideway has no box girder: it is one flat sheet at z 14 with parapet bars on square
   piers. The real viaduct has a deep box girder with rounded piers. A rebuild would be a geometry pass on the masterplan.
2. The Teleport Bridge deck is open, with a partial barrel cover. The real bridge has a continuous canopy and glass
   sides. The pylon's shape should be checked against the real inclined single pylon.
3. Daiba-side railings: the real ones are vertical steel bars; the model uses glass panels with posts (the colour now
   matches; the infill does not).
4. Some leftover `PUBLIC_LINK_BRIDGES` quads in the masterplan (4 faces, now `slabs_warm`) duplicate the link decks.
5. The bridge-walk check (`bridges_r16.py --glb`) reports 16 walks with 0 problems: floors, headroom and arrivals are OK.

## Evidence

`~/city2127-evidence/odaiba2027-bridges/`: `refs/` (photos and samples), `before/` and `r1_after/` (round 1),
`r2_close/` (round 2), `final/before`, `final/after` and `final/compare_{1,2,3}.jpg` (same cameras, full quality).
Views: `bridge_views.py` (`p_*` views follow the photo directions; `p_aq2_deck` is the solved `aqua_station` camera).
