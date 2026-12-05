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

## Zones

Zone A X −650..700, Y −600..550 (`Z27_A_*`, fine); zone B everything else (`Z27_B_*`, massing). The arena parcel sits
mostly east of X 700 (91 % of its vertices) and stays in zone B with its own ground `Z27_B_arena_ground`.

## Estimates and fills (not from a survey)

- Q02C: four base-map towers (151, 42, 42, 42 m) inside the ring replaced by 9 m low shops (lot rule: at most 30 m).
- Q03 / Q08 / Q02C: surface car parks on free 2.5 m cells; Q09: small park corner; Q07: fenced vacant lot on the paving.
- Arena ground: hull of the parcel plus the X 700 edge, top 0.68 m (arena G0 − 0.12), ramp 690 → 700, revetment skirt to −1 m.
- Q05 ground fill under the statue pedestal at the paving height (0.01 m): 763 m².
- DiverCity parking wing: cut by the Fuji footprint and closed with concrete walls (estimate until the Fuji scale is fixed).
