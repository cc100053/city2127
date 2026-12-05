# odaiba2027-city: whole 2027 台場 scene (12/8 對位測試版 / alignment-test version)

- Owner: project owner; built by Claude Code
- Status: IN_PROGRESS (12/8 alignment-test version uploaded on the owner's instruction, 2026-12-05; owner / team review pending)
- Branch: built in worktree `../city2127-odaiba2027-city` (based on `origin/pivot/2027-2127` `7736c0a7`); published from `feat/odaiba2027-city-main` (worktree `../city2127-odaiba2027-publish`) on `origin/main` under the asset-only exception
- Base commit: `359a1990` (origin/main, fetched 2026-12-05). The masterplan blend and `src/odaiba-layout.json` are identical on main and pivot; the four site models are the ones already on main
- Last verified commit: the upload commit on `main` (checks below ran on the identical local files)
- Remote availability: pushed to `origin/main` on 2026-12-05

## Goal

One 2027 scene from the pivot masterplan plus the four 2027 sites (Teleport V2, TOYOTA ARENA TOKYO, お台場海浜公園,
ゆりかもめ台場站), Fuji TV at 1.35 ×, the 13 lots, delivered as `odaiba2027_fuji.glb`, `odaiba2027_core.glb`,
`odaiba2027_mid.glb`, `odaiba2027.blend` and `odaiba2027_hero.png` in `asset/models/odaiba2027/`.

## What exists

- `city_lib.py` (paths, lots, tables), `fuji27.py`, `city_mats.py`, `city_props.py`, `build_city.py`, `city_check.py`, `city_render.py`, `DIMENSIONS.md`.
- `city_report.json` (build: named buildings, sites, seams, lots, Fuji cut, budget) and `city_check.json` (re-import).
- Previews: `~/city2127-evidence/odaiba2027-city/` (hero 4K and night, plan of the four sites, 2027-over-2127 overlays, Fuji, fly-in, seams 1–3, 13 lot tiles, re-import hero).

## Validation (2026-12-05)

- `city_check.py`: CITY CHECK OK. Three GLBs re-imported into an empty scene equal the blend: 74 meshes, 857 Empties, 382,339 tris, 18 materials, 16 textures (≤ 2048 px), 33.9 MB; no Draco, identity transforms, COLOR_0 everywhere; four sea lots empty to ring + 15 m; nine land lots each with `LOT27_<lot>` ≤ 30 m; HAL223 at (−51, −59.8, 143) with no rotation; nothing above 120 m in the fly-in corridor (west max 83.3 m).
- Seam 3 (Daiba × Hilton chapel): 293 triangle pairs before, 0 after (chapel upper floors trimmed in u −45..34, v ≤ 7.67, z ≥ 5.75); section and street views before / after.
- Seam 2 (Q05): statue kept in place; lot top 15.9 m; 91 pedestal faces up to ≈ 4 m outside the ring (kept whole); hiding `LOT27_Q05` leaves the park and a paved fill.
- Seam 1 (Arena): parcel kept at its site position; ground 38,345 m² from X 700, ramp from the masterplan edge (z 0.04) to 0.68.
- Overlay with pivot `hero-a` / `hero-b` (`artifacts/hero-fill/` exists only on `pivot/2027-2127`; `city_render.py --only=overlay` needs a pivot checkout): Fuji frame, sphere and the named buildings line up.
- No app code changed; `npm test` / `npm run build` not run (asset-only).

## Open issues (owner / team decisions)

- Fuji 1.35 × overlaps the DiverCity parking wing: ≈ 9k faces cut and capped. Keep the scale (spec question #1) or shrink?
- Q02C: four towers (42–151 m) replaced by 9 m shops; Q01 revetment and promenade, Q04 / Q06A small blocks moved into lots.
- Fountain not modelled; energy lots may still move (spec); kit `z27_kit.LOTS` still holds the pre-pivot values (sites unaffected).
- **Arena: the external road is not connected yet** — no road joins the masterplan street at X ≈ 680 (ground and ramp only).
- Q08: base-map blocks near the ring were left (their centres lie outside it).

## Next step

Team reviews the 12/8 alignment test from `asset/models/odaiba2027/` on main; connect the arena road; the exhibition switch of the default opening scene is a separate task.
