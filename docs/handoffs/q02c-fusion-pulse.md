# q02c-fusion-pulse — Q02-C fusion pulse plant (Blender model)

- Owner: noifex
- Status: IN_PROGRESS (model DONE and on main: owner approved the previews 2026-11-30 «look good»; runtime power effects TODO below)
- Branch: `asset/q02c-fusion-pulse` (worktree `../city2127-q02c`)
- Base commit: `8cafb0b05cecc4c6144b8694009967cb60522c77` (fetched `origin/main`)
- Last verified commit: `d26cb040` (task branch); merged to main as `0c33454b` with the identical tree
- Remote availability: `origin/asset/q02c-fusion-pulse` and `origin/main`

## Session Git state

- Session starting branch and HEAD: `docs/q06-prompts` at `d0fb2763`, 1 ahead / 545 behind `origin/main`, in `city2127/`
- Last fetched origin/main commit: `8cafb0b0` (fetched 2026-11-30)
- Local changes present at session start: unrelated uncommitted planning-team docs and resident-bedroom files on `docs/q06-prompts`; left untouched (work moved to a separate worktree from `origin/main`)
- Upstream integration status: merged into main 2026-11-30 (`0c33454b`, `--no-ff` over `origin/main` `8cafb0b0`)
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Build the Q02-C fusion plant from `.dream-loop/q02c/Q02-C_Design.md` v1.0 (not in Git; target image `.dream-loop/q02c/target.png`, original `~/Downloads/お台場の巨大核融合発電所.png`) as a reproducible Blender asset: build script, `.blend`, `.glb`, review script, previews, GLB reimport check. City placement, lot changes, the 受電テラス農園 decision and captions are out of scope.

## In-scope files and dependencies

- `asset/models/q02c-fusion-pulse-2127/build_fusion_pulse.py`, `review_fusion_pulse.py`, `q02c-fusion-pulse-2127.blend`, `.glb`
- `asset/models/LIBRARY.md` Folders row; uses `geo_helpers.py` and `city-kit-2127/modules.py` (`ell`, `_bez`, `_unit`, `_cross`) unchanged
- Blender 5.2.2 LTS (headless `-b --factory-startup` for the deliverables; live MCP session, addon protocol 16 vs server 17, for iteration)

## Completed work

- Building only (owner, 2026-11-30: «背景はいらない。建物だけでいい»): no ground, lawn, trees, benches, plaza paving or sea rail.
- Tube (r 5, axis Z 15, 8 segments a side, 7 gaps of 0.6 m on a 4.8 m pitch with liner, 62 copper teeth and glow film), collar at the chamber, spindle chamber (r 11, 40 m, five lobes, four 0.8 m seams), paired legs at X ±18 / ±27.6 / ±37.2 / ±46.8 with saddles under the joints, two end halls (R 2 m, roof slope 1.5 m, 4.8 m seams, flange, door 2.4 × 3, cabinet, supply hatch), 2 × 2 insulators a hall, four conduits a hall with clamps every 3 m and ground wells.
- Runtime nodes (separate objects, own materials): `q02c_pulse_w`, `q02c_pulse_e`, `q02c_gaps`, `q02c_flash`, `q02c_current`; contract in the build script docstring and the LIBRARY row.

## Actual validation results

- Verification status: PARTIAL (Blender only; application NOT INTEGRATED)
- Date and checked commit/worktree: 2026-11-30, uncommitted worktree on `asset/q02c-fusion-pulse` over `8cafb0b0`
- Commands/manual checks and results:
  - headless build: 76,650 tris, GLB 2,440,308 bytes
  - `review_fusion_pulse.py -- --check` (empty-scene GLB reimport): one root `Q02C_FUSION_PULSE`, 16 meshes, 16 materials, 76,650 tris; bounds X −77.35…77.35, Y −13.55…12.35, Z 0…37.32 (Blender); five runtime nodes present with UVs, pulses at (∓57, 0, 15), flash at (0, 0, 15); emission linear (.855, .921, 1) = #EEF6FF for pulses/flash, (.521, .745, 1) = #BFE0FF for gaps/current
  - review renders (EEVEE, bloom compositor): main, closeA, closeB, joint, top, state_rest/pulse/flash/current, states.png, state_current_closeB
  - root `npm ci` + `npm ci --prefix survey`, then `npm test`: exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 55 folders)»; `npm run build`: exit 0 (chunk-size warning only); `git diff --check`: OK
- Evidence/environment: full set in `~/city2127-evidence/q02c-fusion-pulse/r1/` (outside Git); records published with `scripts/publish-evidence.mjs`: [states](../../artifacts/q02c-fusion-pulse/states.jpg) (rest / pulse / flash / current), [main](../../artifacts/q02c-fusion-pulse/main.jpg), [closeA](../../artifacts/q02c-fusion-pulse/closeA.jpg), [closeB](../../artifacts/q02c-fusion-pulse/closeB.jpg), [joint](../../artifacts/q02c-fusion-pulse/joint.jpg), [current close](../../artifacts/q02c-fusion-pulse/state_current_closeB.jpg)
- Integrated commit and checks: `0c33454b`; its tree equals the verified `d26cb040` tree (origin/main had not moved), `git diff --check origin/main..HEAD` OK
- Changes since verification: this handoff only

## Known issues and blockers

- Application verification: NOT INTEGRATED (no runtime consumer; the pulse/gap/flash/current animation is only emulated by review-only materials in Blender).
- Pulses sit inside the opaque tube, so they are seen only through the lit gaps; the runtime must light `q02c_gaps` by UV u.
- Flash is two flat star planes just outside the chamber (Y ±11.45) plus a column to (0, −6); it is meant to be drawn additive with no depth write.
- Three.js appearance, FPS and fresh-clone rebuild: NOT RUN.

## Important decisions

- Deviations from the design text, for owner review: main camera ≈ 16° down (matching target.png) instead of 30°; conduits drop down the land face (−Y) near the outer corner, as in the target, instead of the outer end wall, so they show in the main view; insulator sheds 2.2 / 1.8 m alternating (design 1.8 m) because 1.8 m read as thin spikes; chamber profile is one superellipse (≥ 10.6 m over the middle 12 m) rather than a flat 12 m barrel.
- Previews live in the evidence folder, not in the asset folder (AGENTS evidence rule); publish selected images with `node scripts/publish-evidence.mjs` when committing.

## TODO: power effects (runtime, not started)

The GLB carries the five glow nodes; nothing animates them yet. Do this in the place-building round, with a runtime module like [src/reverseAc.ts](../../src/reverseAc.ts) (clone each node's material, `AdditiveBlending`, `transparent`, `depthWrite: false`). Timing is the design's 3.6 s cycle (Q02-C_Design.md §5):

- [ ] Loader: find the five nodes by name under `Q02C_FUSION_PULSE`; keep them out of any merge or instancing; give each its own material clone.
- [ ] `q02c_pulse_w` / `q02c_pulse_e`, 0.0–1.4 s: slide `position.x` from ∓57 to ∓3 with an ease-in (accelerating), hidden for the rest of the cycle. They are inside the opaque tube, so decide whether to show them at all or only drive the gaps from their X.
- [ ] `q02c_gaps`: gap X is `u * 154 - 77` (UV u), `v` 0 = tube gap, 1 = chamber seam. Light tube gaps within 3 m of a pulse (smooth falloff), seams only with the flash; everything 0 at rest, so the idle tube never reads as a chain of rings. Needs a small shader patch (`onBeforeCompile`) or one material per gap; the Blender review emulation is `_gap_material()` in `review_fusion_pulse.py`.
- [ ] `q02c_flash`, from 1.4 s: opacity up in 0.15 s, down over 0.6 s; optional scale on three.js x / y only (the two star planes sit at z = ∓11.45, so a uniform scale would sink them into the chamber). It includes the light column to the plaza centre (0, −6).
- [ ] `q02c_current`, 1.6–2.8 s: scroll a band down the conduits along UV v (0 at the insulator, 1 at the ground well); fade the shed rims (v 0) in and out with it.
- [ ] 2.8–3.6 s: everything off and still. The ≈ 13 s close-up then shows 3–4 cycles.
- [ ] Reduced motion: hold the static flash frame only.
- [ ] Colours stay #EEF6FF (pulse, flash) and #BFE0FF (gaps, current); never the concept-lot cyan `#5fdcff` or scan lines.
- [ ] Check in the app under its daylight and tone mapping (the review renders use a compositor bloom the city does not have): emissive strength may need raising; the flash rays must not cover the insulators from the hero camera; then the desktop browser checks and FPS in [VALIDATION](../VALIDATION.md).

## Next expected step

The model is on main. Exhibition placement and runtime work are pending. On 2026-12-04 the owner confirmed this plant must replace the current rectenna farm in Q02-C. Survey the proposed enlarged southern lot (`SCAN_LOT=170,80,-152,408`), confirm placement and integrate the captions and power effects above. Retire the farm from Q02-C after verification and preserve its asset and DEV scene. See the [replacement handoff](exhibition-model-status.md).
