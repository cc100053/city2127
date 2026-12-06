// 2027→2127 time jump, the seamless cut (rex 2026-12-06: "貼住個光，啲建築物就跟住消失"). Every 2127 surface is drawn only inside
// `radius` of WAVE_ORIGIN and every 2027 surface only outside it, per pixel, with a bright edge where the cut runs: a building is
// eaten (or grown) exactly where the wave's ring passes, instead of swapping whole when the ring crosses its centre. The rule reads
// world plan distance only, so rex's team's 2027 GLB takes it as the stand-in blocks do. The tracked roots' materials are cloned
// per side (a material shared with the untouched background stays as it was); their shadows take a cut depth material too.
import * as T from 'three';

/** Shared by every cut material: the wave radius (m), its centre (timeJump.ts sets WAVE_ORIGIN) and the edge's colour × strength (0 off). */
export const cutUniforms = {
  tjRadius: { value: 1e9 },
  tjOrigin: { value: new T.Vector2() },
  tjEdge: { value: new T.Color('#9fdcff') },
  tjEdgeAmount: { value: 0 },
};

/** +1: a 2127 surface (kept inside the radius); −1: a 2027 one (kept outside). */
export type CutSide = 1 | -1;

const DECL = 'varying vec2 vTjXZ;uniform float tjRadius,tjEdgeAmount;uniform vec2 tjOrigin;uniform vec3 tjEdge;\n';
// The plan position from the vertex's own position (instance and model matrices), set first thing in main, so it holds whatever a
// material's own onBeforeCompile does to the later chunks (curvature, wobble). Skinning and morphs are left out: a resident's
// displacement is far below what a cut line can show.
const VERTEX_FN = `vec2 tjWorldXZ(){vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
return (modelMatrix*p).xz;}\n`;

/** Whether the cut can patch this material (the built-in mesh materials; custom shaders keep the whole-object swap). */
export const cuttable = (m: T.Material) => (m as T.MeshStandardMaterial).isMeshStandardMaterial || (m as T.MeshLambertMaterial).isMeshLambertMaterial ||
  (m as T.MeshBasicMaterial).isMeshBasicMaterial || (m as T.MeshPhongMaterial).isMeshPhongMaterial || (m as T.MeshToonMaterial).isMeshToonMaterial ||
  (m as T.MeshMatcapMaterial).isMeshMatcapMaterial || (m as T.MeshDepthMaterial).isMeshDepthMaterial;

/** GLSL for one side: declarations and the vertex hook, the discard at the top of the fragment and the edge glow at its end. */
export function cutShader(shader: { vertexShader: string; fragmentShader: string; uniforms: Record<string, T.IUniform> }, side: CutSide, glow = true) {
  Object.assign(shader.uniforms, cutUniforms);
  shader.vertexShader = DECL + VERTEX_FN + shader.vertexShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => `${m}\nvTjXZ=tjWorldXZ();`);
  const discard = `float tjD=distance(vTjXZ,tjOrigin)-tjRadius;if(${side.toFixed(1)}*tjD>0.)discard;`;
  shader.fragmentShader = DECL + shader.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => `${m}\n${discard}`);
  if (glow) shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>',
    'gl_FragColor.rgb+=tjEdge*tjEdgeAmount*2.4*(1.-smoothstep(0.,5.,abs(tjD)));\n#include <dithering_fragment>');
}

const clones = [new WeakMap<T.Material, T.Material>(), new WeakMap<T.Material, T.Material>()];
/** The cut clones made of `source` so far (none before the time jump scans its root). A runtime that keeps animating its own material
 *  after the scan (lotRuntime's fades) passes its changes on to these, or the mesh keeps drawing the clone as it was when cut. */
export const cutCopies = (source: T.Material) => clones.flatMap(cache => cache.get(source) ?? []);
/** The cut clone of `source` for `side` (one per material and side). Keeps the source's own onBeforeCompile and program key. */
export function cutMaterial(source: T.Material, side: CutSide): T.Material {
  const cache = clones[side > 0 ? 0 : 1];
  let material = cache.get(source);
  if (material) return material;
  material = source.clone();
  material.name = source.name;
  const own = source.onBeforeCompile === T.Material.prototype.onBeforeCompile ? null : source.onBeforeCompile.bind(source);
  const key = source.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => { own?.(shader, renderer); cutShader(shader, side); };
  material.customProgramCacheKey = () => `${key}|tjcut${side}`;
  cache.set(source, material);
  return material;
}

const depths: Partial<Record<CutSide, T.MeshDepthMaterial>> = {};
/** A shadow depth material with the same cut, so the hidden part casts no shadow. */
export function cutDepth(side: CutSide) {
  return depths[side] ??= Object.assign(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), {
    onBeforeCompile: (shader: Parameters<T.Material['onBeforeCompile']>[0]) => cutShader(shader, side, false),
    customProgramCacheKey: () => `tjcut-depth${side}`,
  });
}

/** Puts every cuttable mesh material under `root` on its `side` clone; returns the meshes that could not be cut (custom shaders,
 *  lines, points, sprites), which the caller swaps whole at their own centre. Idempotent. */
export function applyCut(root: T.Object3D, side: CutSide) {
  const loose: T.Object3D[] = [];
  root.traverse(object => {
    const mesh = object as T.Mesh;
    if (!mesh.isMesh || mesh.userData.tjCut === side) { if (!mesh.isMesh && ((object as T.Line).isLine || (object as T.Points).isPoints || (object as T.Sprite).isSprite)) loose.push(object); return; }
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (!list.every(cuttable)) { loose.push(mesh); return; }
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(m => cutMaterial(m, side)) : cutMaterial(mesh.material, side);
    if (!mesh.customDepthMaterial) mesh.customDepthMaterial = cutDepth(side);
    mesh.userData.tjCut = side;
  });
  return loose;
}
