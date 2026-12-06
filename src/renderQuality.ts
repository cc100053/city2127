import type { Mesh, Object3D } from 'three';

// Render cost presets. `?quality=low` is a manual fallback for weaker GPUs (measured on an M1 at 2131×1334:
// default ~9 FPS, low ~33 FPS); the default keeps the full exhibition look. `?quality=medium` (P3 perf, 2026-12-05) is a candidate
// for a 4K venue screen, for rex to judge against the other two: no MSAA, quarter-size GTAO, a 75 % internal resolution and no
// shadows from meshes under `shadowMinRadius` m.
// aoScale: GTAO buffer size relative to the canvas; shadowHz: shadow map redraws per second (the sun moves ~2°/s, actors cast none).
// scale: internal resolution (see renderScale); shadowMinRadius: meshes whose bounding sphere is smaller cast no shadow (0: all cast).
// smaa: post-process edge smoothing instead of MSAA's multiplied samples.
export type RenderQuality = { pixelRatioCap: number; msaaSamples: number; ambientOcclusion: boolean; aoScale: number; shadows: boolean; shadowHz: number;
  scale: number; shadowMinRadius: number; smaa: boolean };

// 2026-10-27: half-size GTAO and 4 Hz shadows trade little visible detail for most of the per-frame GPU cost.
// 4K perf phase 1 (rex 2026-12-06, venue = Mac mini M6): SMAA replaces 2× MSAA (2127 hero ≈30 → 40 FPS on its own).
const FULL: RenderQuality = { pixelRatioCap: 1.5, msaaSamples: 0, ambientOcclusion: true, aoScale: .5, shadows: true, shadowHz: 4, scale: 1, shadowMinRadius: 0,
  smaa: true };
// GTAO and the shadow map each redraw the whole city.
const LOW: RenderQuality = { pixelRatioCap: 1, msaaSamples: 0, ambientOcclusion: false, aoScale: .5, shadows: false, shadowHz: 4, scale: 1, shadowMinRadius: 0,
  smaa: false };
const MEDIUM: RenderQuality = { pixelRatioCap: 1.5, msaaSamples: 0, ambientOcclusion: true, aoScale: .25, shadows: true, shadowHz: 4, scale: .75, shadowMinRadius: 3,
  smaa: true };

export function renderQuality(search: string): RenderQuality {
  const quality = new URLSearchParams(search).get('quality');
  return quality === 'low' ? LOW : quality === 'medium' ? MEDIUM : FULL;
}

/** `?scale=0.5…1` (P3 perf, 2026-12-05): draw the frame at that fraction of the canvas resolution and let the browser scale it up,
 *  for a 4K venue screen on a weaker GPU. Without it, the preset's own scale; out-of-range values: 1. */
export function renderScale(search: string) {
  const params = new URLSearchParams(search);
  if (!params.has('scale')) return renderQuality(search).scale;
  const scale = Number(params.get('scale'));
  return scale >= .5 && scale < 1 ? scale : 1;
}

const sized = new WeakSet<Object3D>();
/** `quality.shadowMinRadius`: meshes smaller than `radius` m (bounding sphere × world scale) stop casting shadows. Each mesh is
 *  measured once, so models streamed in later are caught at the next shadow redraw. */
export function dropSmallShadowCasters(root: Object3D, radius: number) {
  root.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.castShadow || sized.has(mesh)) return;
    sized.add(mesh);
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    if (mesh.geometry.boundingSphere!.radius * mesh.matrixWorld.getMaxScaleOnAxis() < radius) mesh.castShadow = false;
  });
}

/** GTAO's scene clip box narrowed to the plan (x/z) plus a floor at the box's min y (src/main.ts, 4K perf 2026-12-06).
 *  The render-quality test checks three's shader still has the line this replaces. */
export const AO_PLAN_CLIP = ['float boxDistance = length(max(vec3(0.0), max(sceneBoxMin - worldPos, worldPos - sceneBoxMax)));',
  'float boxDistance = worldPos.y < sceneBoxMin.y ? 1e4 : length(max(vec2(0.0), max(sceneBoxMin.xz - worldPos.xz, worldPos.xz - sceneBoxMax.xz)));'] as const;
