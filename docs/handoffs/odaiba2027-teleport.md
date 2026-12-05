# odaiba2027-teleport: 2027 real-world 東京テレポート駅 and forecourt

- Owner: jerrycai0702 (project owner); built by Claude Code
- Status: IN_PROGRESS (v2 uploaded and r1 files removed on the owner's instruction, 2026-12-05; owner review of v2 and the other three 2027 sites follow)
- Branch: `feat/odaiba2027-teleport` (worktree `../city2127-teleport2027`), fast-forwarded to `main` under the asset-only exception
- Base commit: `8d0b8566` (origin/main, fetched 2026-12-05 before the v2 commit, equal to HEAD)
- Last verified commit: the v2 commit on `main` (asset checks in the v2 section below)
- Remote availability: pushed to `origin/main` on 2026-12-05.

## Session Git state

- Session starting branch and HEAD: the main checkout `city2127` is on `main`, 361 commits behind origin. It holds another session's uncommitted q03/q10 assets and an edited `LIBRARY.md`. All of that was left untouched; this task runs in its own worktree from origin/main.
- Last fetched origin/main commit: `36acd6640c8b9b6dc7277f5d8ff6cf7095093adc`, 2026-12-04.
- Local changes present at session start: there were none in the worktree; the main checkout's uncommitted work was preserved.
- Upstream integration status: NOT INTEGRATED.
- Pending Git conflicts or synchronization blockers: NONE.

## Goal and acceptance criteria

The first of four 2027 real-world Odaiba sites. Brief: `G:\Dowbload\Odaiba2027_Tokyo_Teleport_Station_Design.md`. Scope:
- Exits A and B, canopies, stairs, escalators and elevators.
- The Teleport Bridge landing.
- The bus forecourt: tactile paving, signs, paving joints and evening lighting.

Materials follow the 2019/2022 site photos. Dimensions with no source are marked 暫估 in `DIMENSIONS.md`.

Deliverables:
- A reproducible script, a `.blend` and a `.glb`.
- Three cameras (front oblique, exit close-up from the stair, plaza top view), each rendered by day and in the evening.
- A GLB re-import check.

The owner accepts the visuals.

## In-scope files and dependencies

`asset/models/odaiba2027-teleport-station/`:
- `build_teleport_station.py` (main builder), `site_frame.py` (plan data and sources), `tp_geom.py` (geometry), `tp_textures.py` (procedural textures and sign artwork).
- `render_previews.py`, `check_glb.py`, `sample_masterplan_edges.py`, `masterplan_edge_heights.json`, `DIMENSIONS.md`.
- `odaiba2027_teleport_station.blend` and `.glb`.

Also changed: one folder row in `asset/models/LIBRARY.md`.

Read-only dependencies:
- `asset/models/odaiba-masterplan` (owner cc100053, see `odaiba-assets.md`). Its edges were sampled and it is used as preview context; it was not modified.
- `city-kit-2127` (`bench`, `tree_round_*`) through `kit_prop`, and `geo_helpers.py`.

Not in scope: runtime placement in `src/`, and the other three 2027 sites.

## Completed work

- Plan from OSM in the station grid:
  - The grid is turned 33.5° from +X. The origin is the exit A forecourt paving, at masterplan (472.3, 54.9, 0.25).
  - The asset needs translation only; +Y is north.
- Ground:
  - Plaza pavers, bus loop asphalt (−0.15), granite kerbs, bus islands with platform tiles, beds with hedges.
  - A 2 m apron meets the sampled masterplan heights (−0.59…+0.66).
- Exit hoods A and B:
  - Segmented aluminium shell with trim, drip lips, gutters and downpipes.
  - Glass lunette, side glass with mullions, C-fins, stone pilasters, columns, a soffit with downlights, and the sign band texture.
  - Pit to −4 m with 4 (A) or 3 (B) escalators and a stair with nosings and handrails.
  - Tactile warning pads at the stair top and bottom, plus a guidance line to the forecourt.
- Teleport Bridge:
  - Deck at 6.6 m with a girder and piers, and a covered section.
  - Escalator and stair hall, a cross deck, and a branch to the elevator drum.
  - A long stair in 4 flights with landings, the pylon and stays, and LED lines.
- Elevators: A is a glass drum with a lit cab; B is a concrete drum.
- Canopies, bus and signs:
  - Covered walkways A and B on white posts with yellow/black guards.
  - Bus shelters, bus stop poles, りんかい線 pylons, map boards, the bus guide and vending machines (no brands).
- Tactile network: lines and dot pads at junctions, stairs and elevators.
- Lamps, kit trees and benches; stains and wear at drainage and contact points.
- Context blocks and preview collection:
  - Context buildings north of the site.
  - `TP27_PREVIEW` (sun, sky, evening lights, three cameras) is kept out of the GLB.

## Actual validation results

- Verification status: PARTIAL (asset checks passed; some repository tests fail on Windows for reasons outside this change).
- Date and checked tree: 2026-12-04, worktree `feat/odaiba2027-teleport` with the uncommitted asset files listed above.
- `check_glb.py` (Blender 5.2, empty-scene re-import): `CHECK OK 0`.
  - 85,417 tris, 135 meshes, 7.11 MB.
  - bbox (−140.7, −152.4, −5.0)…(90.2, 107.7, 55.3).
  - Scale matches the site rectangle; Z is up (pylon top 55.2 m); north is +Y.
  - Ground contact: forecourt 0.000, bus lane −0.150, plaza 0.000, bridge deck 6.606.
  - 56 materials, all `tp27_`; 28 embedded textures with none missing; 8 sign textures; glass blended.
- `render_previews.py`: 6 PNGs in `C:\Users\User\city2127-evidence\odaiba2027-teleport\r1\` (EEVEE 64 samples, 1920×1080; top view 2000×2000). Reviewed by Claude; not yet reviewed by the owner.
- `node --experimental-strip-types tests/assetLibrary.test.ts`: OK (73 folders).
- Root `npm test`, run test by test on Windows 11 with Node 24.19.0: 64 of 70 pass. 6 fail in code this change does not touch:
  - `assertGuard` expects SIGKILL, which Windows does not have.
  - `surveyMeterPipeline`, `energyPipeline`, `rotationPipeline`, `rotationLayout` and `rotationCaptions` fail because `survey/src/survey/questionLoader.ts` turns a URL pathname into the Windows path `C:\C:\…%E6…`.
- `npm run build`: passed (after `npm ci` in the worktree).
- `git diff --check`: passed.
- `survey/` and `module-swap/`: NOT RUN (unchanged).
- Integrated commit and checks: NOT INTEGRATED.
- Changes since verification: only this handoff.

## Known issues and blockers

- Owner review of r1 is pending. Silhouette, proportions and the 暫估 values may change.
- The masterplan ground still covers the site. Placing the asset needs a cut in the masterplan's `SIDEWALK_NETWORK`, `ROAD_SECONDARY`, `PHASE03C_SERVICE_AREA`, `TERRAIN_LOW_DENSITY`, street trees and lights. That belongs to the masterplan owner (cc100053) or to a runtime integration task. `render_previews.py` shows the bisect-and-delete approach (preview only).
- Context buildings north of exit A are placeholders (unknown use and height).
- The bridge is cut at v = 112.
- Sign artwork is redrawn from photos, not official.
- Root tests on Windows: the 6 environment failures listed above.

## Important decisions

- The asset is new, because the masterplan has no Teleport station. Masterplan files were not edited.
- The plan comes from OSM, and appearance from 2019/2022 Commons photos; estimates are listed in `DIMENSIONS.md`.
- The GLB holds only `TP27_SITE`. Sky, sun, cameras and evening lights stay in `TP27_PREVIEW`.
- No people. Scale comes from doors, benches, railings, vending machines and bus poles.

## v2 (2026-12-05): 2027 scene spec version, on main

- Brief: `G:\Dowbload\Odaiba2027_Tokyo_Teleport_Station_Design_V2.md` and `2027 台場場景製作規格 1.md` (rex, 2026-12-04; base `pivot/2027-2127`, whose masterplan, instance and layout files are byte-identical to this branch).
- Committed on `8d0b8566` and pushed straight to `origin/main` (asset-only exception) on the owner's instruction; `origin/feat/odaiba2027-teleport` is gone.
- Outputs:
  - `odaiba2027_teleport_v2.blend`
  - `odaiba2027_core_teleport.glb`
  - `masterplan_overlap.json`
  - The r1 `odaiba2027_teleport_station.blend` and `.glb` are deleted at the owner's request; they stay in history at `4ec31b8d`.
- Scripts:
  - `build_teleport_station.py`, `site_frame.py`, `tp_geom.py` (`strip()` winding fix) and `tp_textures.py` are updated.
  - `check_glb.py` and `render_previews.py` are rewritten.
  - `masterplan_overlap.py` and `compose_hero.py` are new.
- What changed: see `DIMENSIONS.md` § "v2 placement and export".
  - Vertices are baked to world coordinates; the GLB loads at identity.
  - One mesh per material, 11 materials, 7 textures.
  - Trees and lamps are Empties.
  - Ground marks stand 6 cm proud or are inlaid.
  - The bridge now crosses Route 357 and lands by a stair.
  - The CTX duplicates are listed for removal.
- Validation:
  - `check_glb.py`: `CHECK OK 0`. 44,938 tris, 11 meshes, 11 materials, 7 textures (max 2048 × 1024), 3.95 MB, 24 TREE27_ and 24 LAMP27_ Empties, identity nodes, `COLOR_0` on every primitive, no Draco, cameras or lights.
  - Re-import ground contact: anchor 0.250, bus lane 0.100, deck 6.850, tactile on the deck 6.910.
- Previews in `C:\Users\User\city2127-evidence\odaiba2027-teleport\v2\` (EEVEE 64 samples):
  - hero 4K with and without lot rings, a native-pixel station crop, and an overlay on pivot `hero-a.jpg` (coast, Yurikamome and Telecom Center coincide);
  - 3 fly-in frames;
  - the front oblique in 4K, day and evening;
  - the exit close-up, day and evening;
  - the plaza top view.

## Next expected step

1. v2 is on `main` (owner asked for the upload on 2026-12-05). The owner lists any visual changes from the v2 previews and answers the open items in `DIMENSIONS.md`.
2. Iterate on those changes in a fresh worktree from origin/main.
3. Start the other three 2027 sites.
