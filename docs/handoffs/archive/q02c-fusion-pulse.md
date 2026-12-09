# q02c-fusion-pulse — Q02-C fusion pulse plant (Blender model)

- Owner: noifex
- Status: REVIEW (model DONE 2026-11-30; exhibition placement, surroundings, captions and runtime power effects wired 2026-12-04 on `claude/project-thread-md6qya`, accepted by rex with the industrial surroundings and merged to main 2026-12-04)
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
- Evidence/environment: full set in `~/city2127-evidence/q02c-fusion-pulse/r1/` (outside Git); records published with `scripts/publish-evidence.mjs`: [states](../../../artifacts/q02c-fusion-pulse/states.jpg) (rest / pulse / flash / current), [main](../../../artifacts/q02c-fusion-pulse/main.jpg), [closeA](../../../artifacts/q02c-fusion-pulse/closeA.jpg), [closeB](../../../artifacts/q02c-fusion-pulse/closeB.jpg), [joint](../../../artifacts/q02c-fusion-pulse/joint.jpg), [current close](../../../artifacts/q02c-fusion-pulse/state_current_closeB.jpg)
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

The GLB carries the five glow nodes; nothing animates them yet. Do this in the place-building round, with a runtime module like [src/reverseAc.ts](../../../src/reverseAc.ts) (clone each node's material, `AdditiveBlending`, `transparent`, `depthWrite: false`). Timing is the design's 3.6 s cycle (Q02-C_Design.md §5):

- [x] Loader: find the five nodes by name under `Q02C_FUSION_PULSE`; keep them out of any merge or instancing; give each its own material clone.
- [x] `q02c_pulse_w` / `q02c_pulse_e`, 0.0–1.4 s: slide `position.x` from ∓57 to ∓3 with an ease-in (accelerating), hidden for the rest of the cycle. They are inside the opaque tube, so decide whether to show them at all or only drive the gaps from their X.
- [x] `q02c_gaps`: gap X is `u * 154 - 77` (UV u), `v` 0 = tube gap, 1 = chamber seam. Light tube gaps within 3 m of a pulse (smooth falloff), seams only with the flash; everything 0 at rest, so the idle tube never reads as a chain of rings. Needs a small shader patch (`onBeforeCompile`) or one material per gap; the Blender review emulation is `_gap_material()` in `review_fusion_pulse.py`.
- [x] `q02c_flash`, from 1.4 s: opacity up in 0.15 s, down over 0.6 s; optional scale on three.js x / y only (the two star planes sit at z = ∓11.45, so a uniform scale would sink them into the chamber). It includes the light column to the ground at (0, −6) (the equipment plinth).
- [x] `q02c_current`, 1.6–2.8 s: scroll a band down the conduits along UV v (0 at the insulator, 1 at the ground well); fade the shed rims (v 0) in and out with it.
- [x] 2.8–3.6 s: everything off and still. The ≈ 13 s close-up then shows 3–4 cycles.
- [x] Reduced motion: hold the static flash frame only.
- [x] Colours stay #EEF6FF (pulse, flash) and #BFE0FF (gaps, current); never the concept-lot cyan `#5fdcff` or scan lines.
- [x] Check in the app under its daylight and tone mapping (the review renders use a compositor bloom the city does not have): emissive strength raised; the flash rays checked from the close-up and hero cameras.
- [ ] FPS in [VALIDATION](../../VALIDATION.md) (`fps.sh`): NOT RUN.

## Exhibition placement (2026-12-04)

Owner (rex) decisions in the project thread, 2026-12-04: wire the fusion plant into Q02-C in place of the farm; lot at (−110, 415), east–west, chosen over the farm centre (−152, 408), whose west end would cross the Yurikamome guideway; builds and servers allowed when needed, stopped after review.

- **Lot.** `LOTS['q02-fusion-south']` (−110, 415, 170 m); `SCAN_LOT=170,50,-110,415` fails only on the district edge (like the farm lot); hero 1,121 px. `FUSION_PLANT` in `src/layout.ts`: origin under the chamber, `y` 0.95 (the deck), yaw π so the land face (conduits, hall doors, service apron) looks north to the city.
- **Rotation.** Question set Q02-C `modelId` `q02c-fusion-pulse-2127`, `lotId` `q02-fusion-south`. `q02Models` gains `fusion`; rotation runs keep the farm off for every option (version4 energy vote and DEV unchanged). `LotRuntime` fades the plant like the other Q02 lots; vote journey lands on the new lot.
- **Caption.** `Q02_RESULTS.C`: place 「南岸の核融合の発電所」, effect 「お台場の南岸に、白い管の中で光がぶつかる核融合の発電所が建ち、その光が夜の南岸を照らすようになりました。」 (provisional, plan 5.2); preference unchanged. `tests/rotationCaptions.test.ts` passes. Big-screen facility cards follow the legacy Meter layout and show no Q02 card in rotation runs, so none changes.
- **Close-up.** `q02:fusion` from the park north-west (−205, 62, 330) → (−96, 10, 420): plaza, chamber, whole tube and both halls; the SW lot (Q09-C airship) stays out of frame. `flyover: 100` arcs the flight: without it the straight return to hero cut through a central tower for ≈ 0.2 s (seen in the first live video). Replaces `q02:farm` (`energy:farm` stays for version4).
- **Power effects** (`src/fusionPlant.ts`): pulse capsules removed (the tube hides them); `q02c_gaps` split per |X| and `q02c_current` into ten bands at load, each piece its own additive material (black base, emissive driven), so `ownFinishes` keeps them independent without a shader patch. glTF stores UV v flipped (gaps v 1, seams v 0; current v 1 at the insulator). Peaks: gap 7, seam 6, flash 11, current 9. Reduced motion holds t = 1.55 s (flash and seams lit).
- **Surroundings** (`src/fusionSurroundings.ts`; rex 2026-12-04 in a follow-up thread: industrial, not a park to rest in; principles S4): one level stone yard under halls and legs, widened north into a service apron (flush with the lawn at the east hall, a kerbed terrace ≈ 1.1 m at the west); a marked service lane between the paired legs under the whole tube (darker surface, yellow edges, dashed centre line); an equipment plinth with a pale ring where the flash column lands (0, 6); a transformer yard by each hall on gravel, three transformers each, fed by a covered cable trench from the conduit corner; van bays and three service vans; a 2.2 m see-through security fence round the whole yard with one gate at the north centre, a gatehouse and one sign; eight lamps; one clipped row outside the north fence; only staff inside and one resident passing on the lane. The service lane leaves the gate north to the SW lot's edge along the old park path (no street runs closer: the guideway and parkland lie between, and the sampled ground table covers only this route). The plaza, benches, clapping crowd and strollers of the first version are gone. New reusable kit props in `src/lotSurroundings.ts` KIT: `fence-bay`, `transformer`, `service-van`, `gatehouse`. Ground from a sampled table (regenerate if the terrain changes). Three backdrop tree groves that stood on the deck and the east hall (`FUSION_GROVES_CLEARED` in `src/coastalCanopy.ts`, under rex's rule that background may be removed for a lot) are no longer planted; they still reserve their space, so every other grove keeps its place. No background building removed.
- **Copy (rex 2026-12-04, with the industrial surroundings).** iPad option 「核融合の発電所。夜、フェンス越しに管を走る光を眺める。」 (was 「…管の下の散歩道で、閃光に合わせて手を叩く。」); result effect 「…核融合の発電所が建ち、その光が夜の南岸を照らすようになりました。」 (was 「…管の下を散歩できるようになりました。」).

### Validation (2026-12-04)

- Verified commit `1132b7f0` (branch `claude/project-thread-md6qya`): root `npm test` exit 0 (run on the tree before the last `flyover` line; `headlineCamera` rerun after it passes), root `npm run build` and `git diff --check` pass; survey `npm test`/build passed on `0c8b05ab`, survey untouched since.

- New `tests/fusionPlant.test.ts` (cycle order, rest, GLB nodes, deck heights); `lotRuntime`, `voteJourney`, `headlineCamera`, `rotationCaptions` updated or passing.
- Browser (DEV `?rotation`, headless Chrome, development Mac): night keyframes at cycle 0.3–3.2 s show outer gaps → inner gaps → flash with seams and light column → current down the near hall's conduits → dark. Live B→C result day and night: title and floating tag carry the guest's option at 3.5 s, effect line after the build at 10.5 s, 0 page errors. Q02-A vacant view: plant, deck and plaza gone, lawn as before. Hero pose day and night at a flash phase: the plant sits behind the central blocks and the flash does not reach the frame. Real vote pipeline: `tests/rotationFullFlow.browser.mjs` PASS against a fresh rotation scratch server (Q02 A→C with a city reload mid-transition lands on the plant, Undo, reset C→A clears it, reduced motion, offline, A/B, 0 page errors); its Q02 check now reads `lots.fusion` and the farm stays hidden, and its stale Q09 rule (SW vacant only for A/B) now follows the Q09-B/C models placed on 2026-12-04. Evidence `~/city2127-evidence/q02c-fusion/` (`final2/` after the grove clearing, `full-flow/`, `live/` with `result-day.mp4`, `result-night.mp4`, `r1/` keyframes); published records in `artifacts/q02c-fusion-placement/`.
- FPS: capture sidecars only (not a measurement); `fps.sh` NOT RUN.
- Not verified: the aerial layers (`src/layout.ts`) against the ≈ 38 m top of the plant, iPad, A/B dual-station.

## Next expected step

- Industrial surroundings round (2026-12-04, branch `claude/project-thread-bxslfi` over `d928a7e2`): root `npm test` exit 0, `npm run build` exit 0, `survey/` `npm test` and `npm run build` exit 0, `git diff --check` OK, `tests/rotationCaptions.test.ts` passes with the new copy; change sheet regenerated. Browser (DEV `?rotation`, headless Chrome, development Mac): top, close-up day and night, eye level at the north fence day and night, and the live B→C result day and night (option in title and tag at 3.5 s, new effect line at 10.5 s, 0 page errors). Evidence `~/city2127-evidence/q02c-fusion/industrial/` (`live/result-day.mp4`, `result-night.mp4`); the park version's videos are kept in `live-park-v1/`.

rex judges the placement, surroundings, close-up and pulse. On acceptance: merge to main, mark Q02-C accepted in the rotation table, and plan the fusion resident scene separately (RESIDENT_SCENE_PLAN).
