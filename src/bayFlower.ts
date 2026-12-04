import * as T from 'three';
import { addCityModel } from './modelAssets.ts';
import { BAY_FLOWER } from './layout.ts';
import { movePoint, moveToLot } from './lotPlacement.ts';

const GLB_URL = new URL('../asset/models/bay-flower-receiver/bay-flower-receiver.glb', import.meta.url).href;
/** The GLB's design waterline (local y 0) on the bay surface. */
export const BAY_FLOWER_Y = -.8;
/** Shore-station centre in GLB local metres (build_flower.py SHORE); the platform runs f −7.5…12 seaward and s −10…14 along the shore
 *  from it (PLAT_F with its 1.5 m apron, PLAT_S). */
const SHORE = [-95, 56] as const, PLAT_F = [-7.5, 12] as const, PLAT_S = [-10, 14] as const;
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
    // DEV candidate (pivot surroundings audit, awaiting rex's pick): `&cand=q02b-footing` sets the station on an offshore caisson.
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('cand')?.split(',').includes('q02b-footing')) offshoreFooting(model);
  }).catch(error => console.error('Could not load the Q02-B bay flower', error));
  return root;
}

/** Pivot candidate (2026-12-05, awaiting rex's pick): moved offshore, the shore station's riprap edge (built against the park's sea
 *  wall) reads as a tray in open water. An offshore substation instead: the rock goes, a concrete caisson with a tide band carries the
 *  platform, fenders and a crew-boat landing on its side, and a line of cable buoys marks the subsea link to the flower. GLB local metres. */
function offshoreFooting(model: T.Object3D) {
  const station = model.getObjectByName('Q02B_ShoreStation');
  if (!station) return;
  station.getObjectByName('Q02B_ShoreStation_rock')?.removeFromParent();
  const concrete = new T.MeshStandardMaterial({ color: '#c9c6bd', roughness: .85, name: 'q02b-caisson' });
  const tide = new T.MeshStandardMaterial({ color: '#5d6a66', roughness: .9, name: 'q02b-tide-band' });
  const rubber = new T.MeshStandardMaterial({ color: '#2b2f33', roughness: .8, name: 'q02b-fender' });
  const buoyMat = new T.MeshStandardMaterial({ color: '#f2c230', roughness: .5, name: 'q02b-buoy' });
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
  const boat = new T.Group(); boat.position.set(sx(PLAT_S[0] - 5.6), 0, fMid); g.add(boat);
  add(new T.BoxGeometry(2.8, 1.1, 8.5), new T.MeshStandardMaterial({ color: '#f4f2ec', roughness: .5 }), boat.position.x, .35, boat.position.z);
  add(new T.BoxGeometry(2.2, 1.2, 3.2), new T.MeshStandardMaterial({ color: '#2f4d63', roughness: .3 }), boat.position.x, 1.45, boat.position.z - .8);
  // Cable buoys every 18 m from the caisson toward the flower's skirt (the subsea link runs below).
  for (let d = PLAT_F[1] + 10; d < n - 40; d += 18) {
    add(new T.CylinderGeometry(.55, .7, 1.3, 14), buoyMat, 0, .3, d);
    add(new T.SphereGeometry(.18, 10, 8), lamp, 0, 1.15, d);
  }
  station.add(g);
}
