# Resident Studio waterfront cast

On 2026-12-14 rex confirmed the [movement plan](../RESIDENT_STUDIO_PLAN.md). From 1B onward, validate shared behaviours with the [2027 cast](../../src/residents2027.ts) from [PR #40](https://github.com/cc100053/city2127/pull/40) first, then adapt and retest them in 2127. Keep the existing 2127 seated actions. The 1A visual review is still pending.

## Original Studio review

- Owner: Codex. Implementation verified locally on 2026-12-14. Visual acceptance pending rex.
- Branch: `codex/resident-studio-waterfront`, [draft PR 33](https://github.com/cc100053/city2127/pull/33). Original review branch. Its cast and seated actions now feed the [2127 crowd](../../src/residentCrowd.ts) via the shared pedestrian factory. The 2027 fleet retains its original geometry. The following measurements cover the standalone study.
- Base: `155a0ec7ee2221a8a9af127ba196d473bfc750b4`. Initial fetch confirmed a clean tree matching its upstream. On resumption a second fetch confirmed one local commit ahead with no remote-only changes.
- Previous V4 code: `b48a7f0b89e93f7bd9e23b57bb2a40cdc0d048ff`.

## Scope and verification

[Studio controls and per-style counts](../../resident-studio/README.md#waterfront-cast--development-only). Three new outfits share the V4 atlas. No change to motion.js, production city residents or the survey. V3 and V4 position, colour, normal and joint arrays matched the base across five tiers. The Studio lineup synchronises four models on a bare deck. City review shows a single selection at the original bench.

Root npm test, npm run build (chunk size warning), node resident-studio/check.mjs and git diff --check passed. No npm run check script. Local review at `~/city2127-evidence/resident-cast/index.html` includes Studio and eight full-city captures at 1280 × 800 DPR 1. Sidecars record the uncommitted working tree on the V4 base. Fixed site 8, front, t=7, reviewTime=12, hours 12 and 22. Zero page errors. Whole-scene draws stayed at 804 by day and 805 by night. The foreground rail masks the shoes in this shot.

Chrome 158 on Apple M6, WebGL2, 1280 × 800, 120 requestAnimationFrame intervals per grid run after the first HUD sample. See local perf.json beside the images. Mixed 5,000 auto used 100,000 resident triangles in one draw. Mixed 5,000 forced LOD2 used 1,200,000 in four draws. Mixed 1,000 forced LOD0 used 1,128,500 in four draws. Each measured 60.0 FPS, as did V4 at those settings. Mixed P95 frame intervals across all eight settings were 16.7–16.8 ms. Refresh-limited samples cannot establish GPU headroom. No exhibition hardware or production mixed fleet test.

## Planning checkpoint

On 2026-12-14 rex requested the [four-stage roadmap](../RESIDENT_STUDIO_PLAN.md) and a new session to start 1A. The documentation round started clean at `446ba53ce75086feeff2403637478058a9f7fa84`, level with the fetched feature branch. Use the latest feature branch including this plan. Keep PR 33 in draft.

## V5 1A · Studio only

Owner Codex, 2026-12-14. Resumed clean at `39b8566006d0f25a3db59d376d3cd8a55e064b34`, 0 ahead / 0 behind after fetch. Verified implementation `47b956aec4e43c6fd327adb8c169d411b4cfb5a7`. [Studio controls](../../resident-studio/README.md#v5--1a-seated-comparison) cover the original, four individual actions, mixed cast and same-outfit lineup. The city and waterfront review routes still request their old bakes. No exhibition replacement, merge or deployment.

Open `~/city2127-evidence/resident-1a/index.html` locally. Compare same.mp4, v5.mp4 and v4.mp4 (16 s each, 24 fps canvas exports, 1280 × 608). Start with the same outfit. Look at 5.5–11 s before revealing the intended actions. Chrome preserved the paused time across all three clips. Keyframes original, mixed, same-look, pass, call, sea, sky and return have PNG and JSON pairs from the clean implementation commit. Earlier test shots in that directory are superseded.

- Studio check passed. It compares the reverse-order CPU samples with the 48 Hz atlas, checks both splice frames, unchanged legs, limb lengths, action cues and per-tier grouping. A separate local LOD0 triangle intersection probe sampled hands and cuffs against the head and thighs across all 16 style/action pairings from 5.5 to 11 s at 48 Hz. No sampled crossings after elbow and wrist adjustments. This does not cover continuous collisions or every LOD.
- Chrome playback under a controlled frame clock matched a direct seek pixel-for-pixel at 7.75 s in all three lineups. Verified ±1 frame, motion switches at fixed time and wrap to 0 after 16 s. No page errors. The sky look has no aircraft in Studio. Equipment stays on the original outfits. Assess the relaxed hands and headset gap in motion.
- Root npm test reached surveyMeterPipeline and stopped on sandbox loopback EPERM. That test passed outside the sandbox, including real HTTP/WebSocket. All remaining npm test commands passed separately outside the sandbox. Local documentation links and anchors passed. Root build passed with the chunk size warning. Studio check and whitespace check passed.

### Mixed cast measurements

Chrome 158.0.8127.109, Apple M6 via ANGLE Metal, WebGL2, 1280 × 800 viewport at DPR 1. Same empty grid, camera and four outfits for both takes. Each run waited for the first HUD sample then measured 120 animation frame intervals. See `perf.json` beside the player.

| Population | LOD | Resident triangles | Resident / total draws | V4 / V5 FPS | V4 / V5 P95 ms |
| --- | --- | ---: | --- | --- | --- |
| 1,000 | Auto | 20,000 | 1 / 2 | 60.0 / 60.0 | 16.7 / 16.7 |
| 5,000 | Auto | 100,000 | 1 / 2 | 60.0 / 60.0 | 16.7 / 16.7 |
| 1,000 | 0 | 1,128,500 | 4 / 5 | 60.0 / 60.0 | 16.8 / 16.7 |
| 5,000 | 2 | 1,200,000 | 4 / 5 | 60.0 / 60.0 | 16.7 / 16.7 |

Original versus mixed atlas payload was 590,592 versus 1,552,128 bytes. Both stay cached after switching (2,142,720 bytes combined per CPU or GPU copy). Median warm CPU bake over 11 calls was 1.3 versus 2.4 ms, excluding GPU upload and shader compilation. Refresh-limited grid measurements cannot establish full-city cost or venue headroom.

Next step is rex’s visual assessment of the four gestures and candidate outfits. Record any unclear action and refine 1A before moving to 1B. Keep PR 33 in draft.
