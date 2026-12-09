import * as T from 'three';
import { addCityModel } from './modelAssets.ts';
import { startRotationMotion } from './rotationMotion.ts';
import { bake, box, chrome, paint, publicLight, stone, trim } from './cityRig.ts';
import { HYDRO_TERRACE } from './layout.ts';
import { foam, openPlaza, q02aChannel, Q02A_POOL, Q02A_TROUGH, q02aWater, Q02A_WALK_WATER } from './q02aChannel.ts';

const GLB_URL = new URL('../asset/models/q02a-hydro-terrace/q02a-hydro-terrace.glb', import.meta.url).href;
const deck = paint('#c6beb0', .85), deckJoint = paint('#aca392', .9);
/** The GLB's ground plane (its plaza top, local y 0) stands 2 m above the bay surface (−0.8 m). */
export const HYDRO_DECK = 1.2;
/** Plaza footprint in GLB local metres (x toward the sea side, z toward the front); its own sea strip beyond x 20 is dropped. */
export const HYDRO_PLAZA = { minX: -32, maxX: 20, minZ: -32, maxZ: 32 } as const;
/** Public walk from the island to the shore walk (world x, y, z): level with the walk's raised kerb at `to`, then 1:12.5 down to the paving at `foot`
 *  (surroundings-27, 2026-12-09: it used to cross the walk 50 cm up and stop at the garden wall); through the gap between the tidal edge's islet and
 *  pavilion off (−330, −118) / (−331, −91) and the lane beacon at (−383, −96): about 10 m clear of each, and of water court 1 and its spur. */
export const HYDRO_WALK = { from: [-380, HYDRO_DECK, -139], to: [-346.62, .12, -78.23], foot: [-345.6, -.045, -76.39], width: 4 } as const;

/** Q02-A hydro terrace as fixed background: the supplied GLB on a stone island in the west-shore bay, joined to the shore by a railed walk. */
export function hydroTerrace() {
  const root = new T.Group(); root.name = 'q02a-hydro-terrace';
  const site = new T.Group(); site.name = 'q02a-site';
  site.position.set(HYDRO_TERRACE.x, HYDRO_DECK, HYDRO_TERRACE.z); site.rotation.y = HYDRO_TERRACE.yaw; root.add(site);
  // Revetment under the GLB's 1 m plaza slab: stone to below the waterline, a pale coping where it meets the slab.
  // Both go round the pool (surroundings-27, 2026-12-09: as whole blocks they filled half of it above its water, and the last fall landed on stone).
  const block = (out: number, top: number, height: number, material: T.Material) => {
    const { x, z, r } = Q02A_POOL, x1 = HYDRO_PLAZA.maxX + out, x0 = HYDRO_PLAZA.minX - out, z0 = HYDRO_PLAZA.minZ - out, z1 = HYDRO_PLAZA.maxZ + out, a = Math.acos((x1 - x) / (r - .3)), shape = new T.Shape();
    shape.moveTo(x0, z0); shape.lineTo(x1, z0); shape.absarc(x, z, r - .3, -a, a, true); shape.lineTo(x1, z1); shape.lineTo(x0, z1);
    const mesh = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 48 }).rotateX(Math.PI / 2), material); mesh.position.y = top; mesh.castShadow = mesh.receiveShadow = true; site.add(mesh);
  };
  block(.3, -1, 1.7, stone); block(.5, -.95, .22, trim);

  const [ax, ay, az] = HYDRO_WALK.from, [bx, by, bz] = HYDRO_WALK.to;
  const start = new T.Vector3(ax, ay, az), end = new T.Vector3(bx, by, bz), length = start.distanceTo(end), half = HYDRO_WALK.width / 2;
  const walk = new T.Group(); walk.name = 'q02a-walk'; walk.position.copy(start).add(end).multiplyScalar(.5); walk.lookAt(end); walk.updateMatrix(); root.add(walk);
  // The deck beside the open channel that brings the terrace's water ashore (src/q02aChannel.ts).
  const near = Q02A_TROUGH.s - Q02A_TROUGH.w / 2, far = Q02A_TROUGH.s + Q02A_TROUGH.w / 2, [w0, w1] = Q02A_WALK_WATER;
  box(walk, [near + half, .5, length], [(near - half) / 2, -.25, 0], deck, 0);
  for (let z = -length / 2 + 3; z < length / 2; z += 3) box(walk, [near + half, .01, .06], [(near - half) / 2, .004, z], deckJoint, 0);
  box(walk, [.12, .1, length], [near - .06, .04, 0], trim, 0); box(walk, [half - far + .08, .56, length], [(half + far + .08) / 2, -.22, 0], trim, 0); box(walk, [Q02A_TROUGH.w, .12, length], [Q02A_TROUGH.s, -.44, 0], stone, 0);
  const water = new T.Mesh(new T.PlaneGeometry(Q02A_TROUGH.w, Math.hypot(length, w1 - w0)).rotateX(-Math.PI / 2 - Math.atan2(w1 - w0, length)), q02aWater); water.position.set(Q02A_TROUGH.s, (w0 + w1) / 2, 0); walk.add(water);
  for (let z = -length / 2 + 5; z < length / 2 - 2; z += 7) { const y = w0 + (w1 - w0) * (z / length + .5); box(walk, [Q02A_TROUGH.w, .2, .22], [Q02A_TROUGH.s, y - .085, z], trim, 0); box(walk, [Q02A_TROUGH.w - .1, .02, .35], [Q02A_TROUGH.s, y, z + .3], foam, 0); }
  const foot = new T.Vector3(...HYDRO_WALK.foot), run = foot.distanceTo(end), ramp = new T.Group();
  ramp.position.copy(end).add(foot).multiplyScalar(.5); ramp.lookAt(foot); root.add(ramp);
  box(ramp, [near + half, .3, run + .04], [(near - half) / 2, -.15, 0], deck, 0);
  for (const x of [-half, half]) {
    if (x < 0) box(walk, [.16, .08, length], [x, .02, 0], trim);
    for (const y of [.45, .85, 1.1]) box(walk, [.07, .07, length], [x, y, 0], chrome);
    for (let z = -length / 2 + 1.4; z < length / 2; z += 2.8) box(walk, [.08, 1.1, .08], [x, .55, z], chrome);
    for (let z = -length / 2 + 6; z < length / 2 - 2; z += 9) box(walk, [.12, .1, 1.1], [x * .96, 1.16, z], publicLight);
  }
  // Paired piers carry the walk over the bay; each foot stands in the water below the deck.
  for (let z = -length / 2 + 10; z < length / 2 - 6; z += 12) for (const x of [-half + .4, half - .4]) {
    const top = new T.Vector3(x, -.5, z).applyMatrix4(walk.matrix);
    box(walk, [.5, top.y + 2.5, .5], [x, -.5 - (top.y + 2.5) / 2, z], trim);
  }
  root.updateMatrixWorld(true);
  const fixed = bake(root); root.add(...fixed);
  site.add(q02aChannel());

  if (typeof window !== 'undefined') addCityModel(site, GLB_URL, [0, 0, 0]).then(model => {
    model.name = 'q02a-hydro-terrace-glb';
    model.getObjectByName('q02a_sea')?.removeFromParent();
    openPlaza(model);
    startRotationMotion('q02a-hydro-terrace', model, root);
  }).catch(error => console.error('Could not load the Q02-A hydro terrace', error));
  return root;
}
