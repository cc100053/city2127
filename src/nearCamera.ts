// Flying traffic keeps clear of the lens (camera round 4, 2026-12-07). The time jump's camera crosses the air lanes at up to 280 m/s and
// the craft run on the city's own clock, so now and then one met the lens and filled the frame for a frame or two. No route can
// rule that out for every guest; the craft's own material can: it dissolves before the camera that draws it comes within `nearLimit`.
import * as T from 'three';

/** A craft is gone within `gone` × its instance scale (air taxi ×5: 40 m, regional ×9: 72 m; about 3.5 × its half span), never under
 *  `least` m, and whole again from `whole`: a narrow band, because at a tour stop a slow
 *  craft can ride along its edge and stay half dissolved (Q06-C, over a second at 11). */
export const NEAR = { gone: 8, whole: 9, least: 25 } as const;
export const nearLimit = (scale: number) => Math.max(NEAR.least, NEAR.gone * scale);

const f = (n: number) => n.toFixed(2);
/** Craft: measured once, from the instance's origin, so a craft dissolves evenly. Only fleets: the ride's own train shares the guideway
 *  trains' materials, is not instanced and stays whole beside the camera. Light trails and lanes are longer than the gap: per vertex
 *  position, interpolated, so only the part by the lens goes. */
const CRAFT = `
#ifdef USE_INSTANCING
vec3 at=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float s=length(instanceMatrix[0].xyz)*length(modelMatrix[0].xyz);
vNearCamera=at-cameraPosition;vNearGone=max(${f(NEAR.least)},${f(NEAR.gone)}*s);
#else
vNearCamera=vec3(1e4);vNearGone=1.;
#endif
`;
/** One mesh of a single craft (Q01-A's city pods), `least` m from the mesh's own origin. */
const SINGLE = `vNearCamera=modelMatrix[3].xyz-cameraPosition;vNearGone=${f(NEAR.least)};`;
const LIGHT = `vec4 at=vec4(position,1.);
#ifdef USE_INSTANCING
at=instanceMatrix*at;
#endif
vNearCamera=(modelMatrix*at).xyz-cameraPosition;vNearGone=${f(NEAR.gone * 9)};`;
const WHERE = { craft: CRAFT, single: SINGLE, light: LIGHT };
const DECL = 'varying vec3 vNearCamera;varying float vNearGone;\n';

/** Patches `material` (in place; give it one that only things that may cross the lens use) to dissolve near the camera. Keeps its own onBeforeCompile;
 *  the time jump's cut clones carry it on. */
export function clearOfCamera<M extends T.Material>(material: M, kind: keyof typeof WHERE = 'craft'): M {
  const own = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    own(shader, renderer);
    const main = /void\s+main\s*\(\s*\)\s*\{/;
    shader.vertexShader = DECL + shader.vertexShader.replace(main, m => `${m}\n{${WHERE[kind]}\n}`);
    // Interleaved gradient noise instead of blending: the craft stay opaque, so no sorting and no hull seen through its wing.
    shader.fragmentShader = DECL + shader.fragmentShader.replace(main, m => `${m}
float nearKept=smoothstep(vNearGone,vNearGone*${f(NEAR.whole / NEAR.gone)},length(vNearCamera));
if(nearKept<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;`);
  };
  material.customProgramCacheKey = () => `${key}|near-${kind}`;
  return material;
}
