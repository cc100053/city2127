# perf-4k — 4K FPS without visible quality loss

- Owner: rex (implementation by Claude, coordinator reviews each step)
- Status: DONE for this round (step 1 accepted; further levers need rex's judgment or content freeze, see Next)
- Branch: `claude/project-thread-rxpihb` on origin = `origin/pivot/2027-2127` (37921a43) + the step 1 commit + this handoff; fast-forwards pivot
- Base commit: `37921a43` (origin/pivot/2027-2127 on 2026-12-06). The work started on a local branch at `87b91aa3` (it carried `855fbc19` and `87b91aa3` from `claude/project-thread-0joy2v`); only the perf change was carried over, its two `main.ts` conflicts resolved for pivot (no `timeJumpCut` there).
- Last verified commit: `fad761ad` (npm test, npm run build, 4K browser render of 2127 hero, ride t7/t11, tour Q04 on that tree)
- Remote availability: `origin/claude/project-thread-rxpihb`; pivot itself not pushed (awaiting rex's OK for the fast-forward)

## Goal and acceptance criteria

rex 2026-12-06: the exhibition runs on the Mac mini M6 at 3840×2160; raise FPS there with no visible quality loss, step by step. Each step is accepted
by the coordinator on before/after FPS plus same-frame pixel diffs (old build vs new build, same camera, `reviewTime=40`, UI hidden) and, for
anti-aliasing, a 200 % pan clip. Rejected directions: lowering resolution while the camera moves (rex, "第四項唔做").

## Method

- Capture: headless Chrome, `--disable-gpu-vsync --disable-frame-rate-limit`, 3840×2160 at dpr 1, `?rotation&nopanel&venue&hour=12|20&reviewTime=40&jump=…`.
  States: 2027 hero, ride t=7 and t=11 (cutting and steady), 2127 hero, all nine tour stops. FPS = mean of 4 s of frames; p95 frame time.
- Old build: `git archive` of the base served on its own Vite port; a second old run gives the noise mask (pixels that change between two runs of the same build are ignored).
- Diff: % of pixels whose max channel differs by more than 12/255 and 40/255, heatmaps and the worst 480×270 crop.
- Scripts lived in the session scratchpad (`compare.mjs`, `diff.py`, `clip.mjs`, `p95.mjs`, `costs.mjs`); the review page with images and clips: https://claude.ai/artifact/BNMqpdDWcAJvXD7KZkQxg4
- Run-to-run FPS varies ±10–15 % on this Mac (heat): compare interleaved runs, not numbers from different hours.
- p95 without vsync is misleading: with the GPU busy the browser paces frames unevenly (40/10/23 ms cycles at tours). Judge p95 with vsync on, as at the venue.

## Step 1 (accepted by the coordinator, commit `fad761ad`)

- 2× MSAA covers the scene pass only; every post pass is single-sampled. Before, every post pass drew into MSAA targets: most of MSAA's cost at 4K.
- GTAO reads the scene pass's depth (normals rebuilt from it) instead of redrawing the city (~2,000 draws) in its own normal/depth prepass. `KNOWN_DEPTH`
  (`src/timeJumpGrade.ts`) bounds where depth stands for the city (built extent measured 2026-12-06, above the sea plane); AO is clipped to it through GTAO's
  scene clip box (narrowed to x/z plus a floor, `AO_PLAN_CLIP` in `src/renderQuality.ts`, tested against three's shader), and the wave grade treats depth
  outside it as unknown. This reproduces the old prepass, which hid the sea and the curved bay context. Lit transparent glass (`depthWrite:false`) re-writes
  its depth after the scene on its own layer, because the old prepass counted glass as a surface. **A model placed outside `KNOWN_DEPTH` gets no AO: widen the box.**

Mac mini M6 4K, same hour, old → new: 2127 hero 30.5 → 38.6 FPS (+27 %), 2027 hero 26.7 → 34.6 (+30 %), ride t11 31.6 → 38.9, tours +3 % (Q03) to +24 % (Q01).
Same-frame diff vs old ≤ 1.4 % of pixels by day, ≤ 1.2 % at night (MSAA resolve positions on edges); AO part alone ≤ 0.16 %. 200 % pan: frame-to-frame change
(lower = steadier) Sky Ring 2.21 → 2.15, Fuji TV 5.38 → 5.02, railings 5.43 → 5.42. With vsync, tour p95 equals the old build (33 ms); 2127 hero p95 83 → 50 ms.

## Measured and dropped

| Idea | Result |
| --- | --- |
| SMAA / FXAA instead of MSAA | +10 % more FPS, but at 200 % the Sky Ring stair stringers broke up and pendant lights faded |
| Single-pass transparent glass (stops three's per-frame `needsUpdate` churn on double-sided glass) | +0.5–1 FPS (~2 %), changes the glass look |
| World matrices re-multiplied only when a local matrix changed | no measurable change (GPU-bound) |
| Vignette + tone mapping + grade merged into one pass | diff ≤ 0.05 %, no measurable change |
| Lower resolution while moving | rejected by rex |

## Where the time goes now (2127 hero / tour Q06, ms per frame, vsync off)

- Whole frame 32.5 / 24.3. At 1/16 of the pixels: 20 / 7.6, so 2127 hero has a ~20 ms CPU floor (about 2,500 draws) and tours are GPU-bound.
- AO 4.3 / 7.1; bloom 1.8 / 1.0; shadow map redraw (4 Hz) adds ~18 ms to one frame in four per second at 2127 hero (one dropped refresh each time).

## Next (each needs rex's judgment or content freeze)

1. Draw calls (CPU floor at 2127 hero): merge/instance static meshes once content freezes (rex 2026-12-05: big perf work waits for content freeze).
2. Shadow stutter: the day cycle is 180 s, so the sun moves ~2°/s and the map must keep redrawing. Options trade look: smaller map than 4096², fewer
   VSM blur samples, or no shadows from small casters (`shadowMinRadius`, already in `?quality=medium`).
3. AO at tours (7 ms): fewer samples or quarter-size buffer; a visible-noise trade for rex to judge.
4. Integration: rex's OK, then `git push origin fad761ad:refs/heads/pivot/2027-2127` (fast-forward), or merge the branch head.

## Actual validation results

- Verification status: PASSED for step 1 (coordinator accepted 2026-12-06)
- Checked: `fad761ad` tree exported and run: `npm test` pass, `npm run build` pass; 4K browser render of 2127 hero, ride t7/t11, tour Q04. On the original branch (same change): `git diff --check` pass, day and night diffs over all nine tours, `?quality=medium` and `?quality=low` render.
- Not covered: the venue display itself (only headless Chrome on this Mac); a real-time ride with vsync was judged from frame-stepped clips.
