// Q02-C fusion pulse plant (asset/models/q02c-fusion-pulse-2127, owner-approved model 2026-11-30, wired 2026-12-04 in place of the
// rectenna farm): its runtime glow on the design's 3.6 s cycle (docs/handoffs/archive/q02c-fusion-pulse.md, TODO power effects).
//   0.0–1.4 s  two plasma pulses fly from the end halls to the chamber inside the opaque tube: the tube gaps light as they pass and
//              fade behind them (the pulse capsules themselves stay hidden: the tube would hide them anyway).
//   1.4 s      the collision flash on both chamber faces and its light column to the plaza: up in 0.15 s, down over 0.6 s; the
//              chamber seams light with it.
//   1.6–2.8 s  the recovered current runs down the conduits from the insulators to the ground wells; the shed rims glow as it leaves.
//   2.8–3.6 s  everything dark and still.
// Reduced motion holds the flash frame. Glows add light only (additive, colour black, emissive driven), so the idle tube never reads
// as a chain of rings. The gap and conduit glows are split into one mesh per gap and per conduit band at load, each with its own
// material, so lotRuntime's own finishes (ownFinishes clones per material) keep them independent; no shader patch is needed.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { beatClock } from './tourBeat.ts';

export const FUSION_PLANT_ROOT = 'q02c-fusion-pulse-2127';
export const FUSION_CYCLE = 3.6;
/** GLB node names (build_fusion_pulse.py). */
const NODE = { pulseW: 'q02c_pulse_w', pulseE: 'q02c_pulse_e', gaps: 'q02c_gaps', flash: 'q02c_flash', current: 'q02c_current' } as const;
const GLOWS = new Set<string>(Object.values(NODE));
/** Whether `bake` may merge this mesh: everything but the glow nodes and their split pieces. */
export const fusionBakes = (mesh: Mesh) => !Array.isArray(mesh.material) && !mesh.material.transparent && !GLOWS.has(mesh.name) && !mesh.userData.fusionGlow;

/** Peak emissive strengths in the city (the review renders had a compositor bloom the city lacks, so a little above the GLB's; raised
 *  again for the tour, where the flash read faint in daylight: rex 2026-12-10). */
const PEAK = { gap: 11, seam: 10, flash: 24, current: 12 } as const;
const smooth = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };

/** Pulse distance from the chamber centre along the tube (m), 57 → 3 with an ease-in over 0.0–1.4 s; null outside that window. */
export function pulseX(t: number) {
  if (t < 0 || t > 1.4) return null;
  const u = t / 1.4;
  return 57 - 54 * u * u;
}
/** Flash level 0…1: up over 0.15 s from 1.4 s, down over 0.6 s. */
export function flashLevel(t: number) {
  if (t < 1.4 || t > 2.15) return 0;
  return t < 1.55 ? smooth((t - 1.4) / .15) : 1 - smooth((t - 1.55) / .6);
}
/** Tube-gap level 0…1 for a gap `x` m from the centre at cycle time `t`: lit within 3 m of a passing pulse, then an afterglow. */
export function gapLevel(x: number, t: number) {
  if (t < 0 || t > 1.4 + .5) return 0;
  const reach = pulseX(Math.min(t, 1.4))!;
  const near = 1 - smooth(Math.abs(x - reach) / 3);
  if (reach > x) return near; // not reached yet
  // When the pulse passed this gap: invert the ease-in (x = 57 − 54 u²).
  const passed = 1.4 * Math.sqrt(Math.max(0, (57 - x) / 54));
  return Math.max(near, Math.exp(-(t - passed) / .22));
}
/** Conduit band level 0…1 for band centre `v` (0 insulator … 1 ground well): a band scrolls down over 1.6–2.8 s. */
export function currentLevel(v: number, t: number) {
  if (t < 1.6 || t > 2.8) return 0;
  const head = (t - 1.6) / 1.2 * 1.3 - .15; // enters above the insulator, leaves below the well
  return 1 - smooth(Math.abs(v - head) / .18);
}

type Glow = { mesh: Mesh; level: (t: number) => number; peak: number };

/** One glow material: adds light only, black base, its strength driven per frame. */
function glowMaterial(source: MeshStandardMaterial) {
  const material = source.clone();
  material.color = new Color(0, 0, 0);
  material.blending = AdditiveBlending; material.transparent = true; material.depthWrite = false; material.toneMapped = false;
  material.emissiveIntensity = 0;
  return material;
}

/** Splits `mesh` into one mesh per key of its triangles' centroid UV; each piece keeps the node transform and gets its own material. */
function splitByUv(mesh: Mesh, key: (u: number, v: number) => string) {
  const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv');
  const groups = new Map<string, number[]>();
  for (let tri = 0; tri < position.count / 3; tri++) {
    let u = 0, v = 0;
    for (let k = 0; k < 3; k++) { u += uv.getX(tri * 3 + k) / 3; v += uv.getY(tri * 3 + k) / 3; }
    const id = key(u, v), list = groups.get(id) ?? [];
    list.push(tri); groups.set(id, list);
  }
  const pieces: { id: string; mesh: Mesh }[] = [];
  for (const [id, tris] of groups) {
    const piece = new BufferGeometry();
    for (const [name, source] of [['position', position], ['normal', normal], ['uv', uv]] as const) {
      if (!source) continue;
      const size = source.itemSize, data = new Float32Array(tris.length * 3 * size);
      tris.forEach((tri, i) => { for (let k = 0; k < 3 * size; k++) data[i * 3 * size + k] = source.array[tri * 3 * size + k] as number; });
      piece.setAttribute(name, new BufferAttribute(data, size));
    }
    const part = new Mesh(piece, glowMaterial(mesh.material as MeshStandardMaterial));
    part.name = `${mesh.name}:${id}`; part.userData.fusionGlow = true;
    part.position.copy(mesh.position); part.quaternion.copy(mesh.quaternion); part.scale.copy(mesh.scale);
    part.renderOrder = 3; part.castShadow = false; part.receiveShadow = false;
    pieces.push({ id, mesh: part });
  }
  mesh.parent!.add(...pieces.map(piece => piece.mesh));
  mesh.removeFromParent();
  return pieces;
}

/** Prepares a loaded plant (before lotRuntime owns its materials): hides the pulse capsules, splits the gap and conduit glows, makes
 *  every glow additive and dark. Returns the per-frame motion `(now, reducedMotion)`, or undefined when the GLB lacks a glow node. */
export function prepareFusionPlant(model: Object3D) {
  const nodes = Object.fromEntries(Object.entries(NODE).map(([key, name]) => [key, model.getObjectByName(name)])) as Record<keyof typeof NODE, Object3D | undefined>;
  if (Object.values(nodes).some(node => !(node instanceof Mesh))) return undefined;
  nodes.pulseW!.removeFromParent(); nodes.pulseE!.removeFromParent();
  const glows: Glow[] = [];
  // Gaps: UV u = (X + 77) / 154 of that gap, Blender v 0 tube gap, 1 chamber seam (glTF stores v flipped: 1 − v); the two sides light
  // together, so one piece per |X|.
  for (const { id, mesh } of splitByUv(nodes.gaps as Mesh, (u, v) => `${v < .5 ? 's' : 'g'}${Math.round(Math.abs(u * 154 - 77))}`)) {
    const x = Number(id.slice(1));
    glows.push(id[0] === 's' ? { mesh, level: flashLevel, peak: PEAK.seam } : { mesh, level: t => gapLevel(x, t), peak: PEAK.gap });
  }
  // Conduits: Blender v 0 at the insulator (with the shed rims), 1 at the ground well (glTF 1 − v); ten bands scroll down.
  for (const { id, mesh } of splitByUv(nodes.current as Mesh, (_u, v) => String(Math.min(9, Math.max(0, Math.floor((1 - v) * 10)))))) {
    const v = (Number(id) + .5) / 10;
    glows.push({ mesh, level: t => currentLevel(v, t), peak: PEAK.current });
  }
  const flash = nodes.flash as Mesh;
  flash.material = glowMaterial(flash.material as MeshStandardMaterial);
  flash.renderOrder = 3; flash.castShadow = false;
  glows.push({ mesh: flash, level: flashLevel, peak: PEAK.flash });
  return (now: number, reducedMotion: boolean) => {
    const beat = beatClock('Q02C', now), t = reducedMotion ? 1.55 : ((beat % FUSION_CYCLE) + FUSION_CYCLE) % FUSION_CYCLE;
    for (const glow of glows) {
      const material = glow.mesh.material as MeshStandardMaterial; // lotRuntime's own clone once it has faded the model
      material.emissiveIntensity = glow.peak * glow.level(t);
    }
  };
}
