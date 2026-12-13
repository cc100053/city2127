# Resident Studio waterfront cast

- Owner: Codex. Implementation verified locally on 2026-12-14. Visual acceptance pending rex.
- Branch: `codex/resident-studio-waterfront`, [draft PR 33](https://github.com/cc100053/city2127/pull/33). Keep separate from the exhibition fleet. Do not merge.
- Base: `155a0ec7ee2221a8a9af127ba196d473bfc750b4`. Initial fetch confirmed a clean tree matching its upstream. On resumption a second fetch confirmed one local commit ahead with no remote-only changes.
- Last verified code: `b48a7f0b89e93f7bd9e23b57bb2a40cdc0d048ff`. This handoff accompanies it on the same branch.

## Scope and verification

[Studio controls and per-style counts](../../resident-studio/README.md#waterfront-cast--development-only). Three new outfits share the V4 atlas. No change to motion.js, production city residents or the survey. V3 and V4 position, colour, normal and joint arrays matched the base across five tiers. The Studio lineup synchronises four models on a bare deck. City review shows a single selection at the original bench.

Root npm test, npm run build (chunk size warning), node resident-studio/check.mjs and git diff --check passed. No npm run check script. Local review at `~/city2127-evidence/resident-cast/index.html` includes Studio and eight full-city captures at 1280 × 800 DPR 1. Sidecars record the uncommitted working tree on the V4 base. Fixed site 8, front, t=7, reviewTime=12, hours 12 and 22. Zero page errors. Whole-scene draws stayed at 804 by day and 805 by night. The foreground rail masks the shoes in this shot.

Chrome 158 on Apple M6, WebGL2, 1280 × 800, 120 requestAnimationFrame intervals per grid run after the first HUD sample. See local perf.json beside the images. Mixed 5,000 auto used 100,000 resident triangles in one draw. Mixed 5,000 forced LOD2 used 1,200,000 in four draws. Mixed 1,000 forced LOD0 used 1,128,500 in four draws. Each measured 60.0 FPS, as did V4 at those settings. Mixed P95 frame intervals across all eight settings were 16.7–16.8 ms. Refresh-limited samples cannot establish GPU headroom. No exhibition hardware or production mixed fleet test.

## Next session · V5 1A

On 2026-12-14 rex requested the [four-stage roadmap](../RESIDENT_STUDIO_PLAN.md) and a new session to start 1A. The documentation round started clean at `446ba53ce75086feeff2403637478058a9f7fa84`, level with the fetched feature branch. Use the latest feature branch including this plan. Keep PR 33 in draft.

Implement the four seated behaviours in Studio first. Preserve the original take and provide motion comparisons and mixed population measurements. New outfits remain pending visual review. Record results here and update the plan before handing off. No production replacement or merge.
