# perf-4k — 4K FPS without visible quality loss

- Owner: rex (implementation by Claude, coordinator reviews each step)
- Status: IN_PROGRESS
- Branch: `claude/project-thread-rxpihb` (to be integrated into `pivot/2027-2127` once the coordinator accepts a step)
- Base commit: `87b91aa3` (branch head at session start; carries `855fbc19` and `87b91aa3` from `claude/project-thread-0joy2v`, which `origin/pivot/2027-2127` does not have)
- Last verified commit: see the step table below
- Remote availability: NOT PUSHED

## Goal and acceptance criteria

rex 2026-12-06: the exhibition runs on the Mac mini M6 at 3840×2160; raise FPS there with no visible quality loss, step by step. Each step is accepted
by the coordinator on before/after FPS plus same-frame pixel diffs (old build vs new build, same camera, `reviewTime=40`, UI hidden). Rejected
directions: lowering resolution while the camera moves (rex, "第四項唔做"); single-pass glass (changed the glass look, no FPS gain).

## Method

- Capture: headless Chrome, `--disable-gpu-vsync --disable-frame-rate-limit`, 3840×2160 at dpr 1, `?rotation&nopanel&venue&hour=12|20&reviewTime=40&jump=…`.
  States: 2027 hero, ride t=7 and t=11 (cutting and steady), 2127 hero, all nine tour stops. FPS = mean of 4 s of frames; p95 frame time.
- Old build: `git archive` of the base commit served on its own Vite port; a second old run gives the noise mask (animated pixels that change between two runs of the same build are ignored).
- Diff: % of pixels whose max channel differs by more than 12/255 and 40/255, heatmaps and the worst 480×270 crop.
- Scripts and results live outside Git in the session scratchpad (`prof/compare.mjs`, `prof/diff.py`, `prof/abl2.mjs`); evidence copies go to `~/city2127-evidence/4k-perf/`.
- Run-to-run FPS varies ±15 % on this Mac (heat); compare interleaved runs, not numbers from different hours.

## Steps

| Step | Change | Result | State |
| --- | --- | --- | --- |
| 1a | 2× MSAA on the scene pass only; post passes single-sampled (before: every post pass drew into MSAA targets) | 2127 hero 30.5 → 38.6 FPS, diff ≤ 1.4 % of pixels, no added shimmer in a 200 % pan | awaiting review |
| 1b | AO and the wave grade read the scene pass's depth; no GTAO normal/depth prepass | +2–5 FPS on wide views, neutral on tours; diff vs old ≤ 0.16 % of pixels | accepted (coordinator) |
| 2 | Matrices: re-multiply world matrices only when a local matrix changed | not started | — |

Step 1b details (src/main.ts, src/timeJumpGrade.ts):
- The scene renders into its own target with a depth texture; the light-copy pass carries its colour into the composer.
- `KNOWN_DEPTH` (timeJumpGrade.ts) bounds where depth stands for the city (built extent measured 2026-12-06, above the sea plane); AO is clipped to it through GTAO's scene clip box (narrowed to x/z plus a floor, `AO_PLAN_CLIP` in renderQuality.ts, tested against three's shader), and the wave grade treats depth outside it as unknown. This reproduces the old prepass, which hid the sea and the curved bay context.
- Lit transparent glass with `depthWrite:false` re-writes its depth after the scene (one extra render on its own layer, about 240 meshes), because the old prepass counted glass as a surface. Measured cost: within noise.
- If a model is placed outside `KNOWN_DEPTH`, it gets no AO: widen the box.

## Next

1. Coordinator review of step 1; integrate into `pivot/2027-2127` (route to be agreed: the pivot branch has diverged from this branch).
2. Step 2: matrix updates only on change (draft in the session scratchpad, `staticMatrices.ts`).
3. Step 3: frame-time spikes (p95) at 2027 hero and tours; static merge / material dedupe candidates.

## Actual validation results

- Verification status: PARTIAL (step 1: browser diffs + FPS done, `npm test` / `npm run build` / `git diff --check` pass; coordinator review pending)
- Review page: https://claude.ai/artifact/BNMqpdDWcAJvXD7KZkQxg4

Rejected in step 1: SMAA and FXAA in place of MSAA (+10 % more FPS, but in a 200 % pan the Sky Ring trusses' stair stringers broke up and pendant lights faded); single-pass glass; lower resolution while moving.
Open: p95 frame time at tours Q06/Q07/Q09 rose from about 31 to 40 ms with step 1 (mean FPS still up); step 3 investigates.
