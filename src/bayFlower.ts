import * as T from 'three';
import { addCityModel } from './modelAssets.ts';
import { bake } from './cityRig.ts';
import { BAY_FLOWER } from './layout.ts';
import { movePoint, moveToLot } from './lotPlacement.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { beatClock } from './tourBeat.ts';

const GLB_URL = new URL('../asset/models/bay-flower-receiver/bay-flower-receiver.glb', import.meta.url).href;
/** The GLB's design waterline (local y 0) on the bay surface. */
export const BAY_FLOWER_Y = -.8;
/** Shore-station centre in GLB local metres (build_flower.py SHORE); the platform runs f −7.5…12 seaward and s −10…14 along the shore
 *  from it (PLAT_F with its 1.5 m apron, PLAT_S). */
const SHORE = [-95, 56] as const, PLAT_F = [-7.5, 12] as const, PLAT_S = [-10, 14] as const;
/** The floating service walk: metres beside the line from the station to the flower (its base has a fender on that line), deck heights over the
 *  waterline, and the plant's base deck it climbs to [radius, height]. */
export const Q02B_WALK = { x: 2, width: 1.9, y: .55, base: 26.3, deck: 3.62, stair: 5.2 } as const;
/** Marker buoys round the flower: radius, and bearings from the line to the station; none within 18° of it, where the walk and the boat pass. */
export const Q02B_MARKERS = { r: 80, bearings: Array.from({ length: 28 }, (_, i) => 18 + i * 12) } as const;
/** GLB nodes that the vacant state puts away; the shore station stays. */
export const BAY_FLOWER_SHOWN = ['Q02B_Receiver', 'Q02B_SubseaLink', 'Q02B_LightBeam'] as const;

/** GLB local (x, z) to world (x, z) under the placement (three.js rotation.y). */
export function bayFlowerWorld(x: number, z: number): [number, number] {
  const c = Math.cos(BAY_FLOWER.yaw), s = Math.sin(BAY_FLOWER.yaw);
  return movePoint('q02b', BAY_FLOWER.x + x * c + z * s, BAY_FLOWER.z - x * s + z * c);
}
/** World plan rectangle of the shore platform (the yaw turns its f axis to −x and s to −z). */
export function bayFlowerPlatform() {
  const corners = [PLAT_F[0], PLAT_F[1]].flatMap(f => [PLAT_S[0], PLAT_S[1]].map(s => {
    const n = Math.hypot(...SHORE), fx = -SHORE[0] / n, fz = -SHORE[1] / n; // f: from the shore station toward the flower
    return bayFlowerWorld(SHORE[0] + fx * f - fz * s, SHORE[1] + fz * f + fx * s);
  }));
  const xs = corners.map(c => c[0]), zs = corners.map(c => c[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/** The park's sea-wall coping (COAST_REVETMENT, y 0.12) would stand 0.3 m proud of the platform paving: drop its fragments inside the
 *  platform's plan, 0.1 m in from its edges, where the platform body hides the opening. The material is shared (service areas,
 *  planters), so the cut also tests height. */
export function cutUnderPlatform(material: T.Material) {
  const p = bayFlowerPlatform(), compile = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  const v = (n: number) => n.toFixed(2);
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 flowerCut;').replace('#include <project_vertex>', '#include <project_vertex>\nflowerCut=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 flowerCut;').replace('#include <clipping_planes_fragment>',
      `if(flowerCut.y<.5&&flowerCut.x>${v(p.minX + .1)}&&flowerCut.x<${v(p.maxX - .1)}&&flowerCut.z>${v(p.minZ + .1)}&&flowerCut.z<${v(p.maxZ - .1)})discard;\n#include <clipping_planes_fragment>`);
  };
  material.customProgramCacheKey = () => key() + '|bay-flower-cut';
}

/** Owner 2026-11-18 (R1 verdict): the version4 run shows only the vacant state; the flower appears only under DEV `?bayFlower=1`
 *  until the rotation branch's lot runtime shows it in rotation runs. */
export function bayFlowerShown(search: string, dev: boolean) {
  return dev && new URLSearchParams(search).get('bayFlower') === '1';
}

/** Q02-B bay flower off the south park's west shore: the shore station on the promenade in every run; the flower, duct and beam only
 *  when `bayFlowerShown`. ponytail: the whole GLB (94k tris) still loads just to show the station, so the rotation runtime can show
 *  the flower without a second load. */
export function bayFlower() {
  const root = new T.Group(); root.name = 'q02b-bay-flower';
  root.position.set(BAY_FLOWER.x, BAY_FLOWER_Y, BAY_FLOWER.z); root.rotation.y = BAY_FLOWER.yaw;
  moveToLot(root, 'q02b'); // 2027→2127 pivot (src/lotPlacement.ts)
  if (typeof window === 'undefined') return root;
  const vacant = !bayFlowerShown(location.search, import.meta.env.DEV);
  addCityModel(root, GLB_URL, [0, 0, 0]).then(model => {
    model.name = 'q02b-bay-flower-glb';
    const beam = model.getObjectByName('Q02B_LightBeam');
    beam?.traverse(object => { object.castShadow = object.receiveShadow = false; }); // a 900 m beam would draw a shadow line across the park
    if (vacant) for (const name of BAY_FLOWER_SHOWN) { const node = model.getObjectByName(name); if (node) node.visible = false; }
    // rex 2026-12-05 picked the pivot audit's candidate: the moved station stands on an offshore caisson.
    offshoreFooting(model);
    if (beam) beamPulses(beam, petalTracking(model));
  }).catch(error => console.error('Could not load the Q02-B bay flower', error));
  return root;
}

/** The beam was a still light column (tour audit 2026-12-10, rex: do it): every PULSE_S a packet of light runs down it into the
 *  aperture (FALL_S), which flares as it lands, so the flower reads as taking power from the sky. Additive rings on the beam, under the
 *  beam node (hidden with it). GLB local metres: the beam stands from y 33.7, the aperture at 35. */
const PULSE_S = 2.4, FALL_S = 1.3, TOP = 150, APERTURE = 35;
function beamPulses(beam: T.Object3D, petals?: PetalUniforms) {
  const look = (opacity: number) => new T.MeshBasicMaterial({ color: '#dff4ff', blending: T.AdditiveBlending, transparent: true, opacity, depthWrite: false, toneMapped: false });
  const packets = [0, 1].map(k => { const m = new T.Mesh(new T.CylinderGeometry(3.2, 3.2, 7, 24, 1, true), look(0)); m.name = `q02b_beam_pulse_${k}`; m.renderOrder = 3; beam.add(m); return m; });
  const flare = new T.Mesh(new T.CircleGeometry(6, 32).rotateX(-Math.PI / 2), look(0)); flare.name = 'q02b_aperture_flare'; flare.position.y = APERTURE + .2; flare.renderOrder = 3; beam.add(flare);
  addRotationMotion(beam, now => {
    const t = beatClock('Q02B', now);
    packets.forEach((packet, k) => {
      const u = ((t - k * PULSE_S / 2) % PULSE_S + PULSE_S) % PULSE_S / FALL_S;
      packet.visible = u < 1;
      packet.position.y = TOP - (TOP - APERTURE - 3.5) * u * u;
      (packet.material as T.MeshBasicMaterial).opacity = .9 * Math.min(1, u * 4);
    });
    const since = ((t - FALL_S) % (PULSE_S / 2) + PULSE_S / 2) % (PULSE_S / 2);
    (flare.material as T.MeshBasicMaterial).opacity = .85 * Math.exp(-since / .25);
    flare.scale.setScalar(1 + since * 1.5);
    if (petals) { petals.uTime.value = t; petals.uRing.value = 14 + since * 42; petals.uGlow.value = 2.2 * Math.exp(-since / .5); }
  });
}

type PetalUniforms = { uTime: { value: number }; uRing: { value: number }; uGlow: { value: number } };
/** The petals track the beam (rex 2026-12-10: the flower's job did not read): the whole crown tilts a few degrees towards a point that
 *  circles slowly, as a dish follows its source, and each light packet that lands sends a ring of light out across the solar panels.
 *  In the vertex shader, as a continuous function of the receiver's local position: everything outside the collar (r > 16 m) and above
 *  the pistons' feet (y > 5 m) turns about the tangent at r 16, y 8, so the petals, ribs, frames and pistons move together without
 *  seams; the base and the ring below stay put. The materials keep their own finishes (the lot fade owns them). Normals are left as
 *  they are: at 4° the shading change does not show. */
const PETAL_TILT = .07, R0 = 16, Y0 = 8;
function petalTracking(model: T.Object3D): PetalUniforms {
  const uniforms: PetalUniforms = { uTime: { value: 0 }, uRing: { value: 0 }, uGlow: { value: 0 } };
  const patched = new Set<T.Material>();
  for (const part of ['shell', 'panel', 'petal_rib', 'petal_shoe', 'frame', 'piston']) {
    const mesh = model.getObjectByName(`Q02B_Receiver_${part}`) as T.Mesh | undefined;
    for (const material of mesh ? [mesh.material].flat() : []) {
      if (patched.has(material)) continue;
      patched.add(material);
      const ripple = part === 'panel';
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vPetalR;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            float pr = length(transformed.xz), pw = smoothstep(${R0}.0, ${R0 + 6}.0, pr) * smoothstep(5.0, 8.0, transformed.y);
            float pa = ${PETAL_TILT} * pw * sin(atan(transformed.z, transformed.x) - uTime * .35);
            vec2 pd = vec2(pr - ${R0}.0, transformed.y - ${Y0}.0), pq = vec2(cos(pa) * pd.x - sin(pa) * pd.y, sin(pa) * pd.x + cos(pa) * pd.y);
            if (pr > .001) transformed.xz *= (${R0}.0 + pq.x) / pr;
            transformed.y = ${Y0}.0 + pq.y;
            vPetalR = pr;`);
        if (ripple) shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uRing;\nuniform float uGlow;\nvarying float vPetalR;')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance += vec3(.55, .85, 1.0) * uGlow * exp(-pow((vPetalR - uRing) / 3.5, 2.0));`);
        else shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPetalR;');
      };
      material.customProgramCacheKey = () => `q02b-petal-${ripple ? 'ripple' : 'flex'}`;
      material.needsUpdate = true;
    }
  }
  return uniforms;
}

/** Pivot (rex 2026-12-05, adopted from the surroundings audit's candidate): moved offshore, the shore station's riprap edge (built against the park's sea
 *  wall) reads as a tray in open water. An offshore substation instead: the rock goes, a concrete caisson with a tide band carries the
 *  platform, with fenders and a boat landing on its side. GLB local metres. */
function offshoreFooting(model: T.Object3D) {
  const station = model.getObjectByName('Q02B_ShoreStation');
  if (!station) return;
  station.getObjectByName('Q02B_ShoreStation_rock')?.removeFromParent();
  const concrete = new T.MeshStandardMaterial({ color: '#c9c6bd', roughness: .85, name: 'q02b-caisson' });
  const tide = new T.MeshStandardMaterial({ color: '#5d6a66', roughness: .9, name: 'q02b-tide-band' });
  const rubber = new T.MeshStandardMaterial({ color: '#2b2f33', roughness: .8, name: 'q02b-fender' });
  const lamp = new T.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd36a', emissiveIntensity: 1.2, name: 'q02b-buoy-lamp' });
  const n = Math.hypot(...SHORE), f = [-SHORE[0] / n, -SHORE[1] / n] as const, side = [-f[1], f[0]] as const;
  const g = new T.Group(); g.name = 'q02b-offshore-footing';
  g.position.set(SHORE[0], 0, SHORE[1]); g.rotation.y = Math.atan2(f[0], f[1]); // local +z toward the flower, +x along s
  const fMid = (PLAT_F[0] + PLAT_F[1]) / 2, sMid = (PLAT_S[0] + PLAT_S[1]) / 2, fLen = PLAT_F[1] - PLAT_F[0] + 1.6, sLen = PLAT_S[1] - PLAT_S[0] + 1.6;
  const add = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // s runs along local x with its sign flipped by the turn (side = f rotated +90°); f along local z.
  const sx = (s: number) => s * (side[0] * Math.cos(g.rotation.y) - side[1] * Math.sin(g.rotation.y));
  add(new T.BoxGeometry(sLen, 3.9, fLen), concrete, sx(sMid), -1.4, fMid);
  add(new T.BoxGeometry(sLen + .06, .5, fLen + .06), tide, sx(sMid), .02, fMid);
  // Fenders down both long sides, and a crew-boat landing on the −s side, clear of the duct's dive.
  for (const s of [PLAT_S[0] - .9, PLAT_S[1] + .9]) for (let k = 0; k < 4; k++) add(new T.CylinderGeometry(.35, .35, 2.4, 12), rubber, sx(s), -.3, PLAT_F[0] + 2 + k * (fLen - 4) / 3);
  add(new T.BoxGeometry(2.6, .35, 7), concrete, sx(PLAT_S[0] - 2.4), .15, fMid);
  // Unmanned sea (surroundings-27 Phase B, 2026-12-09; target: artifacts/surroundings-27): a floating service walk from the platform to the plant's base deck
  // between two petals, one small boat without a crew at its berth, and an even ring of marker buoys with one gap where the boat goes in.
  const white = new T.MeshStandardMaterial({ color: '#f1efe9', roughness: .5, name: 'q02b-marker' }), steel = new T.MeshStandardMaterial({ color: '#c9ced0', roughness: .4, metalness: .5, name: 'q02b-rail' }), dark = new T.MeshStandardMaterial({ color: '#2f4d63', roughness: .3, name: 'q02b-boat-dark' });
  const w = Q02B_WALK, from = PLAT_F[1] + .7, foot = n - w.base - w.stair, x0 = w.x, length = foot - from;
  for (let k = 0, parts = Math.round(length / 6); k < parts; k++) {
    const z = from + (k + .5) * length / parts, l = length / parts - .12;
    add(new T.BoxGeometry(w.width, .16, l), concrete, x0, w.y - .08, z); add(new T.BoxGeometry(w.width + .5, .5, 1.8), tide, x0, w.y - .4, z);
    for (const s of [-1, 1]) { for (const y of [.55, 1.05]) add(new T.BoxGeometry(.05, .05, l + .12), steel, x0 + s * (w.width / 2 - .05), w.y + y, z); for (const e of [-l / 2 + .1, 0]) add(new T.BoxGeometry(.06, 1.05, .06), steel, x0 + s * (w.width / 2 - .05), w.y + .52, z + e); }
  }
  // The platform's own railing opens where the walk comes in; the walk's rails run on to it.
  for (const s of [-1, 1]) { for (const y of [.55, 1.05]) add(new T.BoxGeometry(.05, .05, 1.6), steel, x0 + s * (w.width / 2 - .05), w.y + y, from - .75); add(new T.BoxGeometry(.06, 1.05, .06), steel, x0 + s * (w.width / 2 - .05), w.y + .52, from - 1.5); }
  g.updateMatrix(); station.updateWorldMatrix(true, true);
  station.traverse(o => {
    if (!(o instanceof T.Mesh) || Array.isArray(o.material) || o.material.name !== 'q02b_pavilion_frame') return;
    const toWalk = station.matrixWorld.clone().multiply(g.matrix).invert().multiply(o.matrixWorld), m = (o.material as T.Material).clone(), compile = m.onBeforeCompile.bind(m), f = (v: number) => v.toFixed(3);
    m.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer); shader.uniforms.toWalk = { value: toWalk };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 toWalk;varying vec3 walkAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwalkAt=(toWalk*vec4(position,1.)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 walkAt;').replace('#include <clipping_planes_fragment>', `if(abs(walkAt.x-${f(x0)})<${f(w.width / 2 - .05)}&&walkAt.z>${f(from - 2)}&&walkAt.z<${f(from + .5)}&&walkAt.y>.6&&walkAt.y<2.)discard;\n#include <clipping_planes_fragment>`);
    };
    m.customProgramCacheKey = () => 'q02b-rail-opening'; o.material = m;
  });
  const steps = 16, rise = w.deck - w.y, pitch = Math.atan2(rise, w.stair);
  for (let k = 0; k < steps; k++) add(new T.BoxGeometry(w.width - .3, .06, w.stair / steps + .04), steel, x0, w.y + rise * (k + 1) / steps - .03, foot + w.stair * (k + .5) / steps);
  for (const s of [-1, 1]) for (const y of [-.08, .95]) add(new T.BoxGeometry(.07, y < 0 ? .24 : .06, Math.hypot(rise, w.stair)), steel, x0 + s * (w.width / 2 - .12), w.y + rise / 2 + y, foot + w.stair / 2).rotation.x = -pitch;
  // The boat: a closed hull, a low sensor house without windows, one mast.
  const boat = new T.Group(); boat.name = 'q02b-service-boat'; boat.position.set(sx(PLAT_S[0] - 5.4), 0, fMid); g.add(boat);
  const hull = new T.Shape([[-1.25, -4], [1.25, -4], [1.35, 0], [1.1, 2.4], [0, 4.4], [-1.1, 2.4], [-1.35, 0]].map(([x, z]) => new T.Vector2(x, z)));
  const on = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; boat.add(m); };
  on(new T.ExtrudeGeometry(hull, { depth: 1.2, bevelEnabled: false }).rotateX(Math.PI / 2), white, 0, .9, 0); on(new T.ExtrudeGeometry(hull, { depth: .14, bevelEnabled: false }).rotateX(Math.PI / 2).scale(1.04, 1, 1.02), dark, 0, .72, 0);
  on(new T.BoxGeometry(1.7, .7, 2.6), white, 0, 1.25, -.9); on(new T.BoxGeometry(1.74, .2, 2.64), dark, 0, 1.35, -.9); on(new T.CylinderGeometry(.05, .07, 1.5, 8), steel, 0, 2.3, -1.2); on(new T.SphereGeometry(.22, 12, 8), white, 0, 3.05, -1.2); on(new T.BoxGeometry(1.5, .12, 1.8), dark, 0, .95, 1.4); on(new T.SphereGeometry(.1, 8, 6), lamp, 0, 1.75, .3);
  addRotationMotion(station, now => { boat.position.y = Math.sin(now * .8) * .06; boat.rotation.z = Math.sin(now * .63) * .02; });
  for (const deg of Q02B_MARKERS.bearings) {
    const a = deg * Math.PI / 180, x = Math.sin(a) * Q02B_MARKERS.r, z = n - Math.cos(a) * Q02B_MARKERS.r;
    add(new T.CylinderGeometry(1, 1.15, .7, 16), white, x, .15, z); add(new T.CylinderGeometry(.3, .42, 3.4, 12), white, x, 2.1, z); add(new T.CylinderGeometry(.43, .45, .4, 12), dark, x, .75, z); add(new T.SphereGeometry(.3, 12, 8), lamp, x, 3.95, z);
  }
  // One mesh per finish: the parts above number several hundred.
  const still = new T.Group(); for (const c of [...g.children]) if (c !== boat) still.add(c); g.add(...bake(still)); boat.add(...bake(boat));
  station.add(g);
}
