# Resident Studio · Odaiba waterfront

Follow the [resident development plan](../docs/RESIDENT_STUDIO_PLAN.md) and [current handoff](../docs/handoffs/resident-studio-waterfront.md) for each round.

Run `npm run dev` in the City2127 root and visit `/resident-studio/`. This development page is isolated. The [2127 exhibition crowd](../src/residentCrowd.ts) reuses its four silhouettes and the seated interval of each V5 action with the city clock, existing route matrices and gait controls. The separate review pages below retain their original controls. Run `node resident-studio/check.mjs` for the gait and geometry regression checks.

Use `?t=7.5&view=face` for portrait follow, `?t=7&view=sea` for the over-shoulder shot, `?t=5.48&view=side` to inspect seat contact, or `?n=1000` to stress the animated batches. Drag to orbit and wheel to zoom. The timeline steps at 48 Hz. The fixed camera looks down the path in side view. The front railing hides when it would block inspection. The 16-second take resets on replay.

The original procedural commuter uses twelve rigid transforms baked into a 48 × 769 RGBA32F texture at launch. One shader samples successive poses for all instances in each detail tier. The 20-triangle tier below 15 pixels uses camera-facing strips and a single pose sample. The other tiers use 104, 240, 706 and 1098 triangles. Standing and sit-to-stand use a fixed 0.425 m seat and analytical knee placement. Other bench heights need new motion data.

Crowd mode distributes the same take with different phases over an empty grid. It omits scenery, benches, contacts with other people, navigation and city simulation. It measures rendering throughput only. Camera changes can rebuild batches. A production integration would need spatial culling, persistent instance slots and measurements on the exhibition GPU.

A prior baseline Chromium SwiftShader playback sample at 1170 × 820 with automatic detail gave roughly 35 fps at 1,000 and 13 fps at 5,000 (20,000 and 100,000 resident triangles respectively, one resident draw each). The HUD reports current FPS, resident triangles, resident draws and total draws. Different zoom levels change the workload.

The V3 proportion study stands about 1.60 m tall. It retains the pixel face, enlarges the head by 12%, shortens the arms and torso, and uses a 32 cm thigh and 38.8 cm shin. Changes to mesh proportions run once when building each tier. The forward seat position, 0.84 m/s approach and arm angles are tuned for this body. The 48 Hz check covers fixed segment lengths, foot placement and the original triangle limits.

## City2127 waterfront review

Open `/resident-studio/city.html` with the repository's Vite dev server for the isolated review. It uses the district environment, DECKS and Hilton GLBs, native `cityRig`, `build2127`, mobility, bench instances, and a fixed city sample at 12 seconds. Day and night approximate the main daylight rig. This route omits the complete landmark set, postprocessing and shadow passes. The fixed background is intentional for comparisons.

For the full running scene use `/?residentLab&hour=12&site=8&t=7&version=fill` in development. The toggle is inactive during survey runs. It takes control of the camera and reserves the two resting slots of one bench. Reload without residentLab to leave. The live scene keeps other actors moving. Use the same time and bench for comparison. The hour selector reloads this route.

Both waterfront views support `version=old|v3|lit|fill|v4|kai|mio|ren`, `angle=front|side|bay|wide`, `hour=12|22`, zero-based bench index `site` and clip seconds `t`. The original pedestrian is driven along the same review path for a silhouette comparison. V3 uses its fixed shader, lit samples directional and hemisphere lighting with fog, and fill adds diffuse bounce for readability. Neither variant samples local lights or shadow maps. The character is a single review instance, with a 40 cm seat bake. This is not a city-wide deployment or a crowd benchmark.

## V4 · 海風

The studio and both review routes default to V4. Add `?version=v3` in the studio to restore the original mesh and take. In the city, switch versions on the review plate to keep the bench, camera and resident time fixed.

- [Noon](http://127.0.0.1:5173/?residentLab&hour=12&reviewTime=12&site=8&t=7&angle=front&version=v4)
- [Night](http://127.0.0.1:5173/?residentLab&hour=22&reviewTime=12&site=8&t=7&angle=front&version=v4)

Remove `reviewTime=12` for playback. The full scene uses that clock for both city motion and the play button. V4 uses the sun and hemisphere colours, fog and a soft approximation of reflected light from the promenade. The wrist pass and earpieces use a fractional joint tag for their light strips. Local lights and shadow maps are still excluded from the resident shader.

The jacket changes colour at existing cross sections. The knot and thumbs survive through LOD1. Wrist hardware is close-up only. The skeleton, pixel face, 48 Hz texture layout and one instanced draw per populated tier are unchanged.

| Tier | V4 triangles | Limit |
| --- | ---: | ---: |
| 0 | 1194 | 1200 |
| 1 | 750 | 750 |
| 2 | 240 | 250 |
| 3 | 104 | 110 |
| 4 | 20 | 20 |

Run `node resident-studio/check.mjs` for both versions and bench heights. Use `/resident-studio/?n=5000` for the animation grid. Its draw count excludes scenery and its frame rate does not predict full-city performance.

## Waterfront cast · development only

The original V4 stays selected by default. Select a resident in Studio or either waterfront review. The new residents share the V4 rig, pixel eyes, blink shader, 16-second take and one baked texture per seat height.

| Version | Resident | Shape and equipment | LOD 0 / 1 / 2 / 3 / 4 triangles |
| --- | --- | --- | --- |
| v4 | 海風 | Side knot, teal jacket and wrist pass | 1194 / 750 / 240 / 104 / 20 |
| kai | 海斗 | Swept quiff, boxy amber flight jacket and luminous headphones | 1094 / 730 / 240 / 104 / 20 |
| mio | 澪 | Twin buns, flared rose tunic, bell sleeves and voice pin | 1138 / 746 / 240 / 104 / 20 |
| ren | 蓮 | Silver bob, optical frames, mint cape and wide trousers | 1088 / 744 / 240 / 104 / 20 |

- [Standing lineup](http://127.0.0.1:5173/resident-studio/?version=mix&t=4) and [seated pose](http://127.0.0.1:5173/resident-studio/?version=mix&t=7) synchronise the four outfits on a bare deck. Select an individual for the bench, foot shadows, skeleton and portrait camera.
- [Mixed crowd](http://127.0.0.1:5173/resident-studio/?version=mix&n=5000) cycles the four residents with staggered phases. Add `&lod=0` through `&lod=4` to force a tier. LOD 0–2 group by outline, up to four instanced draws per populated tier. LOD 3–4 use one draw per populated tier with per-instance colours and the common distant silhouette.
- For city comparisons use the noon and night links above and change the resident on the plate. The full city still previews one resident at a time. Existing street crowds are untouched.

## V5 · 1A seated comparison

Studio only. [Same outfit](http://127.0.0.1:5173/resident-studio/?same) shows four copies of 海風. [Mixed lineup](http://127.0.0.1:5173/resident-studio/?version=mix&motion=mix) uses the same actions from left to right on 海風, 海斗, 澪 and 蓮. Pause around 7.75 s and switch between V4 原版 and V5 混合 without losing time or camera. The bare deck makes the silhouettes easy to compare. For the bench select one resident, turn 同款並排 off and use 大頭 or 側面.

- Select any outfit and set `motion=pass|call|sea|sky` to isolate a wrist check, headset call, relaxed sea view or look up at passing traffic. Only the gaze is staged for traffic. The equipment stays with the outfit.
- `motion=mix` uses the suggested action for a solo resident and cycles actions in a [crowd](http://127.0.0.1:5173/resident-studio/?version=mix&motion=mix&n=5000). Omit motion for V4, except that `?same` implies mixed motion. Use `?same&motion=original` to compare four identical originals.
- GPU playback keeps the 16 s clock and per-instance phase. A float per instance selects one of four 313-row inserts (5–11.5 s at 48 Hz, including shared endpoints). The mixed RGBA32F texture is 48 × 2021. The original is 48 × 769. Each is baked on first use and cached until reload.
- The [handoff](../docs/handoffs/resident-studio-waterfront.md#v5-1a--studio-only) records the local comparison player, performance measurements and remaining review.
