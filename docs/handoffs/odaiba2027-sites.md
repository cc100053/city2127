# odaiba2027-sites: TOYOTA ARENA TOKYO, Odaiba Marine Park, Yurikamome Daiba station (2027 real-world sites)

- Owner: jerrycai0702 (project owner); built by Claude Code
- Status: IN_PROGRESS (first drafts of all three uploaded on the owner's instruction, 2026-12-05; owner review pending)
- Branch: `feat/odaiba2027-sites` (worktree `../city2127-odaiba2027-sites`), fast-forwarded to `main` under the asset-only exception
- Base commit: `b0174054` (origin/main, fetched 2026-12-05, equal to HEAD)
- Last verified commit: the upload commit on `main` (asset checks below)
- Remote availability: pushed to `origin/main` on 2026-12-05.

## Goal

The remaining three of the four 2027 Odaiba sites, after Teleport v2. Briefs: `G:\Dowbload\2027 台場場景製作規格 1.md` and the three
`Odaiba2027_*_Design_V2.md`. Each site: editable `.blend`, city `.glb` in world position, rebuild script, 4K hero alignment image plus
day / evening close-ups, GLB re-import check, masterplan overlap list, `DIMENSIONS.md` with sources and estimates.

## What exists

- `asset/models/odaiba2027-kit/`: shared kit (`z27_kit`, `z27_geom`, `z27_check`, `z27_overlap`, `z27_render`, `z27_shared_check`). The `z27_` materials are identical to Teleport v2.
- `odaiba2027-toyota-arena/` (`build_arena.py`, zone B), `odaiba2027-marine-park/` (`build_marine.py`, statue in `LOT27_Q05`), `odaiba2027-daiba-station/` (`build_daiba.py`, replaces the masterplan station box and guideway u -34..34).
- Previews (outside Git): `~/city2127-evidence/odaiba2027-sites/{arena,marine-park,daiba-station}/`.

## Validation (2026-12-05)

- `z27_check.py` CHECK OK for all three (raw glTF, re-import position / heights / ground probes, names, budget, lot rules).
- `z27_shared_check.py` SHARED OK across Teleport + the three sites.
- Daiba: train clearance envelope (half width 1.27 m, 3.7 m high, u -34..34): 0 violations.
- No app code changed; `npm test` / `npm run build` not run (asset-only).

## Open issues (flagged, owner / program decisions)

- Arena: masterplan land stops at X 700, so ~70 % of the parcel floats; zone B named beyond the spec's X 690 edge; street / Aomi / Yurikamome not joined; roof finish unconfirmed.
- Marine Park: the statue stands in land lot Q05 (2127 park cooling): reconcile; masterplan tree #20 sits on the lookout stair; Aqua City deck continuation missing.
- Daiba: masterplan Hilton chapel intrudes under the north girder (cut `hilton_chapel_trim`); girder 3.6 m vs masterplan strip 2.4 m at the joints; deck walkway ends at v ±30; station mostly hidden by the Hilton in the hero view.
- Most sizes are estimates from photos: see each `DIMENSIONS.md`.

## Next step

Owner reviews the three models and previews; then wire them into the 2027 scene (separate task).
