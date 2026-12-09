# perf-4k — 4K FPS without visible quality loss

- Owner: rex (implementation by Claude, coordinator reviews each step)
- Status: steps 1 and 2 on pivot (`fad761ad`, `b7c8b1ee`; checked 2026-12-09); further levers wait for content freeze (rex 2026-12-05)
- Branch: `claude/project-thread-rxpihb` = `origin/pivot/2027-2127` (`62918d5a`) + the step 2 commit + this handoff; fast-forwards pivot
- Base commit: `37921a43` (origin/pivot/2027-2127 on 2026-12-06). The work started on a local branch at `87b91aa3` (it carried `855fbc19` and `87b91aa3` from `claude/project-thread-0joy2v`); only the perf change was carried over, its two `main.ts` conflicts resolved for pivot (no `timeJumpCut` there).
- Last verified commit: step 2 commit on `62918d5a` (npm test, npm run build, git diff --check; 4K day and night diffs over all nine tours, 200 % pan)
- Remote availability: step 1 fast-forwarded into `pivot/2027-2127` (`3be93e73`, rex 2026-12-06); step 2 on `origin/claude/project-thread-rxpihb`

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

## Step 2 (AO buffer 0.35 with a depth-guided upsample; awaiting review)

- AO was already at half size (`aoScale` .5), upsampled bilinearly. `src/aoUpsample.ts` replaces GTAOPass's output (a full-frame copy, then a
  multiply blend) with one pass that reads the frame, upsamples the AO with the full-size depth as a guide (joint bilateral over the four
  nearest AO texels), and writes the darkened frame. That keeps AO edges at a smaller buffer, so FULL's `aoScale` goes .5 → .35.
- The single pass alone gave no measurable gain (diff ≤ 0.05 %); the gain is the smaller buffer.

Mac mini M6 4K, base `62918d5a`, two interleaved runs per build: 2127 hero 39.5 → 41.4 FPS (+5 %), 2027 hero +3 %, ride t7 +5 %, tours +7 %
(Q01, Q07) to +16 % (Q03, Q09). Same-frame diff vs old ≤ 0.91 % of pixels over 12/255 and ≤ 0.053 % over 40/255 (day), ≤ 0.59 % / 0.024 % (night).
200 % pan at tour Q05 (60 frames, second temporal difference, lower = steadier): 5.451 → 5.490. At `aoScale` .25 tours gain +17–27 %, diff ≤ 1.2 %,
pan 5.496: a choice for rex. Plain bilinear at .35 moves 4× more pixels past 40/255 than the guided upsample.

## Measured and dropped

| Idea | Result |
| --- | --- |
| SMAA / FXAA instead of MSAA | +10 % more FPS, but at 200 % the Sky Ring stair stringers broke up and pendant lights faded |
| Single-pass transparent glass (stops three's per-frame `needsUpdate` churn on double-sided glass) | +0.5–1 FPS (~2 %), changes the glass look |
| World matrices re-multiplied only when a local matrix changed | no measurable change (GPU-bound) |
| Vignette + tone mapping + grade merged into one pass | diff ≤ 0.05 %, no measurable change |
| Lower resolution while moving | rejected by rex |
| Spreading the shadow redraw over frames | not built: with vsync a tour frame (~24 ms) absorbs the 8 ms redraw inside one 33 ms refresh, and 2127 hero (~25–30 ms) has no slack for any share, so a split would drop as many refreshes |

## Where the time goes now (2127 hero / tour Q06, ms per frame, vsync off)

- Whole frame 32.5 / 24.3. At 1/16 of the pixels: 20 / 7.6, so 2127 hero has a ~20 ms CPU floor (about 2,500 draws) and tours are GPU-bound.
- AO 4.3 / 7.1 (before step 2); bloom 1.8 / 1.0. A shadow map redraw (4 Hz) costs ~8 ms: ~5 ms drawing the casters and receivers, ~3 ms VSM blur.

## Next (each needs rex's judgment or content freeze)

1. Draw calls (CPU floor at 2127 hero): merge/instance static meshes once content freezes (rex 2026-12-05: big perf work waits for content freeze).
2. Shadow stutter: the day cycle is 180 s, so the sun moves ~2°/s and the map must keep redrawing. Options trade look: smaller map than 4096², fewer
   VSM blur samples (2 instead of 12 saves ~2.5 ms per redraw), or no shadows from small casters (`shadowMinRadius`, already in `?quality=medium`).
3. AO: `aoScale` .25 (see step 2) or 8 GTAO / denoise samples (~1.3 ms each at tours); rex judges.
4. Integration of step 2: coordinator review, then fast-forward pivot to the branch head.

## Actual validation results

- Verification status: PASSED for step 1 (coordinator accepted 2026-12-06, on pivot); step 2 measured, review pending
- Checked: `fad761ad` tree exported and run: `npm test` pass, `npm run build` pass; 4K browser render of 2127 hero, ride t7/t11, tour Q04. On the original branch (same change): `git diff --check` pass, day and night diffs over all nine tours, `?quality=medium` and `?quality=low` render.
- Not covered: the venue display itself (only headless Chrome on this Mac); a real-time ride with vsync was judged from frame-stepped clips.
