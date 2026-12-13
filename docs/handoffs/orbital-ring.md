# Giant Ring · Orbital Metropolis R1

2026-12-14 · Codex · Owner review pending. Started on a clean `work` checkout at `c196702b`, equal to fetched `origin/main` (0 ahead, 0 behind). This is the fixed 2127 landmark. No changes to voting or the 2027 model.

## Review

Run `npm run dev`. Compare `/?ring=orbital&hour=12&reviewTime=20` with `/?hour=12&reviewTime=20`. Production and the default development view retain the accepted [pilot](ring-glb-pilot.md). The new body uses the same local origin, yaw, +Z front, 90 m centre height and 73 m nominal inner radius. The glazed passage and low entrance occupy the edge of the opening.

The owner's V2 front governs silhouette. Keep the taller left residence, right step, four inclined connectors, west four-level and east two-level gardens, lower U and the crown break. V3 supplies two rear lift shafts. The old portal, bridge, hall, garden court and road cut remain tied to city coordinates. Do not replace the guideway with the speculative V2 tracks during massing review.

## Rebuild

From the project root, run `blender -b --factory-startup --python-exit-code 1 -P asset/models/ring-gate-2127/build_orbital.py`. Tested with Blender 4.3.2. The script creates [editable source](../../asset/models/ring-gate-2127/orbital-r1.blend) and [body GLB](../../asset/models/ring-gate-2127/orbital-r1.glb). The city loads the existing entrance separately. The shell and garden silhouettes are specific to this ring. Reuse the shared tree and concourse builders.

## Scope

R1 tests massing. Window bands and planting blocks stand in for V4B apartments. Garden ramps, lift shafts and docking platforms show scale only. Check the wider overhangs against neighbours and flight paths before replacing the exhibition version. V4 garden detail, V4B balcony variation, transport integration, lighting, animation and performance work remain for later rounds. After owner feedback, adjust R1 or move to R2 residential modules.

## Checks

- Root `npm test`, `npm run build`, `git diff --check` passed. Megastructure tests parse the candidate GLB, check the crown and key modules, then include the new triangles in both existing access clearance checks.
- Body export has 67 mesh objects, 19 materials, 110,304 triangles. With the existing entrance the standalone GLB has 72 meshes, 24 materials, 114,724 triangles and measures 238 × 194.8 × 63.13 m (width × height × depth). Blender game QA passed for the body. Source caps include n-gons and there are internal contact faces. The GLB is triangulated.
- Inspected front and rear Cycles views. The six controls in the standalone Three.js viewer were exercised in headless Chromium. The city requested the orbital GLB successfully, but the standard 120-frame capture timed out under SwiftShader. No exhibition GPU performance claim.
- A separate three-frame visual check at 1024 × 576 showed the new mass in the correct city position with no page errors. The west pavilion is clipped at the left screen edge and attract text overlaps the ring. Review that projection before detailing. This frame-stepped view is only a layout check.
