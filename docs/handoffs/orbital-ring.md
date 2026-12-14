# Giant Ring · Orbital Metropolis — R8 review

**R2–R8 implemented on `feat/giant-ring-orbital`. Owner visual acceptance pending.** The development opt-in selects R8. The original exhibition model remains the default, with its original files intact. Integration into `pivot/2027-2127` keeps R8 development-only. No deployment. Removing `ring=orbital` and reloading returns to the exhibition version. If the R8 body fails to load, the loader requests the exhibition sections automatically.

## Review and reproduce

Run `npm run dev` from the repository root. Keep the same camera and review time for comparisons.

| View | Day | Night |
| --- | --- | --- |
| City, R8 | `/?ring=orbital&hour=12&reviewTime=20` | `/?ring=orbital&hour=22&reviewTime=20` |
| City, exhibition | `/?hour=12&reviewTime=20` | `/?hour=22&reviewTime=20` |
| Isolated review | `/orbital.html` | `/orbital.html?night&view=rear` |

In the city remove `reviewTime` for live motion. The [viewer](../../orbital.html) has ten presets, orbit, zoom, lighting and playback. It opens paused. Use `?clean&view=garden` for unobstructed frames. The standalone viewer uses studio lighting and includes one portal. The city supplies the connecting plaza and mobility systems. Use the **body-only** [GLB](../../asset/models/ring-gate-2127/orbital-r8.glb) for installation. The [editable source](../../asset/models/ring-gate-2127/orbital-r8.blend) retains separate section/finish meshes with UVs.

Blender 4.3.2, built-in glTF exporter, metres, +Y up in the GLB, +Z front, unchanged yaw and site. From the repository root, use a fresh output directory for each standalone export.

```sh
blender -b --factory-startup --python-exit-code 1 -P asset/models/ring-gate-2127/build_orbital.py
blender -b --factory-startup --python-exit-code 1 -P asset/models/ring-gate-2127/review_orbital.py -- /tmp/orbital-review
node scripts/orbitalViewer.mjs /tmp/orbital-review/Giant-Ring-R8.html
```

The review script reloads the GLB and adds the portal, removing the full landing-rail hierarchy. It also assembles a separate editable .blend with four cameras and two suns. The HTML embeds both source GLBs and Three.js. Playback comes from [orbitalRing.ts](../../src/orbitalRing.ts). The GLB has no baked animation clips or textures.


## Review continuation · 2026-12-14

Clean start at fetched feature tip `f9270617`, matching remote (0/0), two ahead of main, zero behind. Includes R1 `9119e616`. No portable archive or Gemini plates here. Recreated the R1 baseline from Git. All passes use the same working R8 filenames in `build_orbital.py`, preserving both checked-in R1 assets. Evidence in `/workspace/giant-ring/`, outside Git. The number prefixes the pose, e.g. `2bhomes.png`. Letter suffixes are corrections. Whole-object images use the R1 camera coordinates in Three.js, with the real portal separately loaded and landing rail removed.

- R2 — `residence`, `rim`. Compared 1/2/2b front, rear, homes. Recessed the apartment fronts to 16.55 m and projected slab edges to 21.85 m, stepping out to 24.9 below. Added sliding frames, timber returns, soffits and individual planters. Closed the exposed guard ends and darkened the second glass tint after the first render. 73 m inner frame retained. The two thin guides run just inside it.
- R3 — `pavilion`. 3/3b garden and side. Pulled the west tip from −123 to −109 m. Crossed two 22 m runs with 5.2 m rise, 2.4 m clear between guards, centre lines 3.1 m apart in depth. At the overlapping landings the 5.2 m pitch leaves over 4 m clear. The steep scenic walks are unsuitable for step-free access. Added edge caps and opened the roof rail at the dock after checking the profile.
- R4 — `connector`, gallery, dock and rear lifts. 4 front, rear, below, crown and garden, then 4b crown/homes/rear. Replaced solid crown partitions with perimeter frames. Opened the upper balcony guard and omitted its planter at the landing after inspection. The 15.6 m discs serve small craft. They are not new destinations for the existing 22 m taxis. The route test samples the taxi loop, both berth approaches and all sky corridors at ≤2 m intervals against the whole exported bounds plus 12 m.
- R5 — `bed` and city kit props. 5/5b garden, homes, entry. Shortened the café planters to reveal the central table. Kept a clear centre at sliding doors, rooted the trees in white beds and used the shared café sets, benches, pots, facet foliage, limbs and leaf cards. First corrected garden frame 47 calls / 130,832 submitted triangles, homes 45 / 135,622. Counts are WebGL colour passes with frustum culling. They exclude shadow passes.
- R6 — `base`, `setback`, shaft stops and `tests/megastructures.test.ts`. 6/6b front, rear, entry. Found intersections with DECKS in both the pilot and the R1-derived foot. Recessed the orbital rear edge only, below the neighbouring roof. Removed orphan stops revealed on the rear cutaway. Reused the skew road gate, the transfer recess, the hall, the planted court and the bridge threshold. Both installations now run the walking probes at 0.32 m steps across lanes and edges, including the 2.2 m head envelope. Added a triangle intersection check against the entire retained DECKS model.
- R7 — `src/orbitalRing.ts`, `megastructures.ts`, `odaibaScene.ts`, `main.ts`. 7/7b front at both hours, rear, homes, garden and entry at night. Staggered the café lights and added rim guides and lit lower bays after the first night pass. The two cars have different cycles and stop at selected levels. Dock guidance hoops rise by up to 0.36 m. The normal city clock drives them. Reduced motion returns to the landing pose, leaving the night lighting active. No V5 reference was available.
- R8 — `build_orbital.py`, `review_orbital.py`, loader, viewer and tests. Checked 8a–8g and the final R8 presets. Shortened the last west projection to −107.5 m, tightened the glass and counter joints, connected chair frames and vine stems and closed the DECKS regression at the far rear corner of the tunnel. The settled 1024 × 576 hero projects the westernmost vertex 1.95 px inside the image and the garden 2.5 px inside. The foreground arch and attract text still overlap the ring by design of the existing city view. Camera, UI and adjacent buildings were left unchanged.

### Geometry and runtime

| Pass | Mesh draws in isolated full frame | Submitted triangles |
| --- | ---: | ---: |
| R1 with portal | 72 | 114,724 |
| R7b with portal | 126 | 272,030 |
| R8 with portal | 55 | 276,192 |

R8 batches repeated opaque finishes while keeping separate translucent and moving parts. This reduces draw calls, but more triangles survive close-up frustum culling. Body GLB 12,600,360 bytes, 50 meshes, 26 materials, 271,772 triangles. Standalone GLB 13,145,428 bytes, 55 meshes, 31 materials. Bounds including the portal are 220.5 × 194.96 × 66.82 m (width × height × depth). The buried base reaches −0.31 m. Production Vite output omits the R8 binary.


### Validation of bf31336f

- Root `npm test`, `npm run build` and `git diff --check` passed. Vite emitted existing module and chunk-size warnings.
- Both installed variants passed `tests/megastructures.test.ts`. The smallest measured canopy clearance from DECKS was 1.723 m along the local depth axis on each. The orbital body returned zero DECKS triangle intersections. The installed walk checks include both bridge routes and the local court walk. The gate test covers the reserved road and train box every 0.5 m through the foot. The surrounding city and flight checks use the existing route data.

- WebGL 2, Linux Chromium with SwiftShader. Compared the 1024 × 576 city at 12:00 and 22:00 with the stock UI, fixed pose and `reviewTime=20`. The headless runner stepped two frames after load, with remote fonts unavailable. These are layout checks. No venue GPU or sustained city FPS measurement. The 1240 px isolated frames use the same module and two GLBs as the review page. Tested all ten buttons, night, play/pause and reduced motion. Local file navigation was blocked by managed Chromium, so the offline test supplied the complete HTML as page content with networking disabled.
- Loaded the actual city loader in three browser cases. R8 requested just the body and gate. Aborting the R8 GLB request restored all three exhibition sections. The default route skipped R8 entirely. All three preserved one gate, one transfer floor and no landing rail. The new DEV-only URL avoids copying the review asset into production.
- Exhibition versus R8 GLBs including the common gate total 1,888,444 versus 12,773,212 bytes. The visible mesh totals after removing the rail are 54,276 versus 276,192 triangles. Node 24.22.3 in-memory GLTFLoader parse medians were 41.5 versus 117.3 ms over five warm runs while other checks ran. This excludes network and GPU upload and has high variance.
- Reloaded both GLBs in Blender. The combined file has 55 meshes after removing both child meshes of the rail. The editable body has 123 meshes. Inspected the Cycles camera and the Three.js front, rear, homes, terraces, café, pavilion, underside, side, crown and entrance. The 16-sample Blender still has some grain.
- Stock Blender game QA returned 21 mesh-level inward-normal errors (383 small components), all on small details. Its single-precision signed volume against the world origin is unstable at this scale. Repeating the same check in a temporary copy with the first vertex of each connected component as volume origin passed with zero errors. Independent double-precision signed volumes using the world origin were positive on all 9,753 closed components. This excludes 5,466 open components such as leaf cards. No z-fighting pairs or detached parts remained. UV checks on the original source passed. The 85 warnings cover n-gon caps triangulated on export, coincident vertices at distinct pieces, internal contacts, five enclosed timber elements and the buried base. The review archive contains both QA reports and the independent volume check. The repository QA skill was left intact.

## Original brief and R1 record (archived)

**Start at R2 and continue through R8 in the same assignment.** On 2026-12-14 the owner said “create handoff, next agent will do until R8”. This supersedes the routine one-round stop for this task. Implement, render, inspect, correct and record each round, then continue. Do not wait for a new prompt after each round. Owner visual acceptance remains pending. Communicate in Traditional Chinese / Cantonese.

## Starting state

- Owner — Codex. IN PROGRESS. Fixed Odaiba **2127** landmark in the root application. Leave the horizontal Sky Ring, 2027 city, other landmarks, voting and guest flow alone.
- Last verified R1 implementation — `9119e6167ec23b6c3a472d21ddc590f8340c0f34`. Handoff preflight started clean on `work` at this commit, 1 ahead and 0 behind fetched `origin/main` at `c196702b216907f3ebf5998a9704d458efb70349` on 2026-12-14. No conflicts. R1 and this handoff are local, not integrated. Keep this history when resuming. A fresh checkout of main alone lacks R1.
- Read [AGENTS](../../AGENTS.md), [PROJECT](../PROJECT.md), [art direction](../ODAIBA_2127_REFERENCES/CITY_MASTER_TASTE.md), [library](../../asset/models/LIBRARY.md), [Blender](../BLENDER.md) and [validation](../VALIDATION.md). Follow the Blender and asset QA guidance. Reuse the city kit. Preserve the old pilot for comparison and rollback.
- First compare the R1 front, rear and city captures. Review files are in `/workspace/giant-ring/` in the original workspace, or the portable archive's `R1/`. Files include `front.png`, `rear.png`, `city-check.png`, and `Giant-Ring-R1.{html,blend,glb}`. The HTML has six camera presets. The standalone blend and GLB already include the portal. Do **not** load them in place of the body in the city, which would double the entrance.

## Design references in the original conversation

The owner chose **E, a mixed-use vertical city**, and **B, Orbital Metropolis**. The uploaded Gemini targets are in the conversation only. The R1 images show implementation progress. If the chat images are unavailable, use this specification and R1 as the starting geometry and continue.

| Target | What to match |
| --- | --- |
| V1, city view | Large upright ring on the left of the hero frame, warm white against blue water and living green. Check the silhouette behind the foreground arch and exhibition text. Keep the camera fixed for comparisons. |
| V2, primary front | Preserve the roughly 146 m circular opening. Thick ivory curved frames, taller left housing wing, stepped lower right wing at the crown, curved glazed crown link, open side gaps with four inclined transparent connectors, four-storey garden on the viewer's left, two-storey on the right, planted U-shaped lower housing. Preserve the real city connections where the image invents tracks. |
| V3, rear | Two slim glass lift shafts on the back serving the levels. Keep them behind the housing in front view. The physical west garden appears on the right when seen from behind. |
| V4, west pavilion | Rounded slabs, crossing diagonal white ramps with glass rails, recessed glazed café, warm soffits, rooftop trees, circular dock and visible internal ribs inside the field columns. |
| V4B, housing | Level floor plates taper into the curved shell. Recessed sliding windows, narrow champagne frames, timber soffits and dividers, clear balcony guards, long white planters. Vary planting and furniture by home, leaving pockets of open space. |

## Work sequence and evidence

| Round | Build | Check before continuing |
| --- | --- | --- |
| **R2 · housing** | Start in `residence()` and `rim()`. Deepen the white frame, replace dark bands with recessed apartment bays and real balconies, add glazing, soffits and mullions. Step the lower gardens into the U. | Compare a 6–8 floor close-up to V4B and both whole-ring views to V2/V3. Check floor edges meet the shell and preserve the opening. |
| **R3 · gardens** | Refine `pavilion()`. Bring the clipped west overhang inward while retaining four and two levels. Give the crossing ramps separate elevations, landings, guards and clear walking width. | Check the unaltered city hero with UI, the side profile and a third-floor V4 view. Check ramp continuity and headroom. Record remaining UI overlap. |
| **R4 · connections** | Resolve `connector()`, rear shafts, crown gallery and docking discs. Add frames, stabiliser rings, service ribs, lift stops, landing pads and access paths. | Inspect front, rear and underside. Check real attachments, air gaps, transparent sorting, dock approach and clearance from existing flights. |
| **R5 · landscape** | Replace green boxes with varied shrubs, sculpted pines, grasses, vines, occasional red foliage, trees, pots and planters. Add café seating, shade and residential furniture. Use shared geometry and instancing where useful. | Compare V4 and V4B views. Check roots sit in beds, furniture rests on slabs, doors remain usable and silhouettes vary. Measure draw calls and triangles. |
| **R6 · arrival** | Integrate the lower plaza, hall, garden court, entrance and actual bridge, road and guideway. Reuse the skew tunnel and transfer builders. | Test exported geometry and installed orbital variant along the entire resident route, train and road envelopes, garden landing and DECKS setback. Check the wider upper volumes against adjacent buildings. |
| **R7 · lighting and motion** | Use Three.js for warm occupied windows, restrained cool white-blue field edges, lift and dock movement. Follow the existing day/night update and reduced-motion handling. | Capture noon and night from matching poses. Check transitions, glass depth, motion clearance and stationary mode. V5 night target was never supplied. |
| **R8 · integration** | Finish city integration and rollback, optimise repeated meshes, materials, transparency and loading. Resolve any outstanding collisions or clipping. Keep the established exhibition version recoverable. | Compare the actual old/new city, front, rear, gardens, homes and entrance by day and night. Test normal loading and failed asset fallback. Report measured performance, asset sizes, test results and gaps. Deliver editable Blender, GLB, viewer, screenshots, working route and a final handoff. Distinguish the review build from any change to the exhibition default. |

## Engineering notes

- [Builder](../../asset/models/ring-gate-2127/build_orbital.py) is the source of truth. It currently overwrites both R1 outputs when run. Keep R1 reproducible from its commit and version later outputs consistently with the loader and tests. Reuse [gate](../../asset/models/ring-gate-2127/build_ring_gate.py), [body cuts](../../asset/models/ring-gate-2127/build_ring_body.py) and [transfer](../../asset/models/ring-gate-2127/build_ring_transfer.py).
- [Placement](../../src/megaFootprints.ts) uses ring-local metres, +Y up, +Z front, origin at (95, 0, −195), yaw −1.25 radians. Keep the 90 m centre height and nominal 73 m inner radius. The actual overhang exceeds the 210 m shell diameter.
- [Loader](../../src/megastructures.ts) → [city](../../src/odaibaScene.ts). Preserve `Concourse_floor` detection, `ring-transfer-2127`, removal of `Ring_LandingRail` and the shared plaza paths. Keep legacy planted ledges and rail suppressed on the new body. [Current tests](../../tests/megastructures.test.ts) check orbital modules, skyline, tunnel and entrance. The detailed walk checks still use the pilot assembly. Extend them to the orbital installation in R6.
- For each round log files, decisions, measured checks, images and unresolved items here. Use the same poses for comparisons. R1 Cycles used 61 mm, square 1400 px, camera positions (−221, −416, 155) and (−233, 410, 164) looking at (−6, 0, 98) in Blender coordinates. A frame-stepped layout check cannot establish FPS.
- From the root, install dependencies if absent with `npm ci` and `npm ci --prefix survey`. Run `node --experimental-strip-types tests/megastructures.test.ts` during iteration. Before delivery run `npm test`, `npm run build`, `git diff --check`, Blender mesh QA, reload the exported GLB and inspect actual browser views. On this Linux host a writable npm cache under `/tmp` was needed. The capture script defaults to macOS Chrome. The portable archive contains Linux helper scripts from R1.

## R1 record

### Review

Run `npm run dev`. Compare `/?ring=orbital&hour=12&reviewTime=20` with `/?hour=12&reviewTime=20`. Production and the default development view retain the accepted [pilot](ring-glb-pilot.md). The new body uses the same local origin, yaw, +Z front, 90 m centre height and 73 m nominal inner radius. The glazed passage and low entrance occupy the edge of the opening.

The owner's V2 front governs silhouette. Keep the taller left residence, right step, four inclined connectors, west four-level and east two-level gardens, lower U and the crown break. V3 supplies two rear lift shafts. The old portal, bridge, hall, garden court and road cut remain tied to city coordinates. Do not replace the guideway with the speculative V2 tracks during massing review.

### Rebuild

From the project root, run `blender -b --factory-startup --python-exit-code 1 -P asset/models/ring-gate-2127/build_orbital.py`. Tested with Blender 4.3.2. The script creates [editable source](../../asset/models/ring-gate-2127/orbital-r1.blend) and [body GLB](../../asset/models/ring-gate-2127/orbital-r1.glb). The city loads the existing entrance separately. The shell and garden silhouettes are specific to this ring. Reuse the shared tree and concourse builders.

### Scope

R1 tests massing. Window bands and planting blocks stand in for V4B apartments. Garden ramps, lift shafts and docking platforms show scale only. Check the wider overhangs against neighbours and flight paths before replacing the exhibition version. V4 garden detail, V4B balcony variation, transport integration, lighting, animation and performance work remain for later rounds. Fold the massing adjustments into R2 and R3.

### Checks

- Root `npm test`, `npm run build`, `git diff --check` passed. Megastructure tests parse the candidate GLB, check the crown and key modules, then include the new triangles in both existing access clearance checks.
- Body export has 67 mesh objects, 19 materials, 110,304 triangles. With the existing entrance the standalone GLB has 72 meshes, 24 materials, 114,724 triangles and measures 238 × 194.8 × 63.13 m (width × height × depth). Blender game QA passed for the body. Source caps include n-gons and there are internal contact faces. The GLB is triangulated.
- Inspected front and rear Cycles views. The six controls in the standalone Three.js viewer were exercised in headless Chromium. The city requested the orbital GLB successfully, but the standard 120-frame capture timed out under SwiftShader. No exhibition GPU performance claim.
- A separate three-frame visual check at 1024 × 576 showed the new mass in the correct city position with no page errors. The west pavilion is clipped at the left screen edge and attract text overlaps the ring. Review that projection before detailing. This frame-stepped view is only a layout check.
