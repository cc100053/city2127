// Two close-view repairs in the Q05 gardens (surroundings-27 Phase B, 2026-12-09), made on the loaded models before they are baked. Q05-A: one
// trunk stood in the middle of the street view, 3.7 m from the eye; that tree moves 2.8 m along its own row. Q05-C: the hedge on the two
// near lawns was green blocks with leaves hanging loose over the paving; low frost-white and green cushions grow along the lawn edges instead.
// Model frame: metres from the lot centre.
import * as T from 'three';
import { drapedPolygon, type P2 } from './drapedGround.ts';
import { FINISHES } from './lotSurroundings.ts';
import { editIslands } from './meshIslands.ts';

const { atan2, cos, sin, hypot, PI } = Math, RAD = PI / 180;
const parts = (model: T.Object3D, names: readonly string[]) => names.map(name => model.getObjectByName(name)).filter((o): o is T.Mesh => o instanceof T.Mesh);

export const Q05A_TREE = { from: [16.1, -2.3], to: [15.5, -5.05], reach: 3.5 } as const;
/** Trunks beside it, whose leaves stay. */
const NEIGHBOURS = [[19.8, -1.7], [19.9, -3.6], [17, 1.7], [15.2, -8], [17.8, -9.4]] as const;
export function q05aGrove(model: T.Object3D) {
  const [x, z] = Q05A_TREE.from, by = new T.Vector3(Q05A_TREE.to[0] - x, 0, Q05A_TREE.to[1] - z);
  for (const mesh of parts(model, ['q05a_wood', 'q05a_green', 'q05a_leaf_l'])) editIslands(mesh, { shift: c => {
    const d = hypot(c.x - x, c.z - z);
    return d < Q05A_TREE.reach && NEIGHBOURS.every(([a, b]) => hypot(c.x - a, c.z - b) > d) ? by : undefined;
  } });
}

/** The two lawns by the street view: bearings in degrees, radii, and the top of the grass. */
export const Q05C_LAWNS = { arcs: [[-130.6, -114.6], [-106, -87.7]], r0: 19.4, r1: 23.3, y: .505 } as const;
/** The raised bed on the second lawn, in front of the street view: corners, and the top of its soil. */
const BED = { a: [-2.67, -19.53], b: [1.53, -19.65], c: [-2.75, -22.33], y: 1.25 } as const;
const CUSHION = ['#5f9a4e', '#7fb765', '#4b8448', '#eef4f2', '#cfe3ee', '#a9cf93'];
const rand = (k: number) => { const v = sin(k * 53.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
/** Clears the old hedge; returns the new cushions, to be added once the model is baked. */
export function q05cBeds(model: T.Object3D) {
  const { arcs, r0, r1, y } = Q05C_LAWNS;
  for (const mesh of parts(model, ['q05c_green', 'q05c_leaf_l'])) editIslands(mesh, { drop: c => {
    const r = hypot(c.x, c.z), a = atan2(c.z, c.x) / RAD;
    return c.y < 2.6 && r > 18 && r < 24.6 && arcs.some(([a0, a1]) => a > a0 - 3 && a < a1 + 9);
  } });
  const spots: [x: number, y: number, z: number, size: number, v: number][] = [];
  const { a, b, c: far } = BED, lx = b[0] - a[0], lz = b[1] - a[1], wx = far[0] - a[0], wz = far[1] - a[1], within = (x: number, z: number) => {
    const u = ((x - a[0]) * lx + (z - a[1]) * lz) / (lx * lx + lz * lz), v = ((x - a[0]) * wx + (z - a[1]) * wz) / (wx * wx + wz * wz);
    return u > -.12 && u < 1.12 && v > -.16 && v < 1.16;
  };
  // The bed is planted full: 14 by 8, jittered, highest towards the snow.
  for (let i = 0; i < 14; i++) for (let j = 0; j < 8; j++) {
    const k = i * 8 + j + 900, s = (.25 - j * .012) * (.7 + rand(k) * .6), u = .06 + .88 * (i + .2 + rand(k + .3) * .6) / 14, v = .09 + .82 * (j + .2 + rand(k + .7) * .6) / 8;
    spots.push([a[0] + lx * u + wx * v, BED.y, a[1] + lz * u + wz * v, s, rand(k + .9)]);
  }
  arcs.forEach(([a0, a1], k) => {
    for (const [from, to, every, big] of [[r1 - 1.05, r1 - .3, .2, .34], [r0 + .25, r0 + .8, .27, .24]] as const) {
      const n = Math.round((a1 - a0) * RAD * (from + to) / 2 / every);
      for (let i = 0; i < n; i++) {
        const seed = k * 400 + i + from, s = big * (.55 + rand(seed) * .6), r = Math.min(to + .3 - s, from + rand(seed + .3) * (to - from)), inset = (s + .05) / r / RAD;
        const t = (a0 + inset + (a1 - a0 - 2 * inset) * (i + rand(seed + .7)) / n) * RAD, x = cos(t) * r, z = sin(t) * r;
        if (!within(x, z)) spots.push([x, y, z, s, rand(seed + .9)]);
      }
    }
  });
  const plants = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: .9, flatShading: true, name: 'q05c-cushions' }), spots.length), d = new T.Object3D(), c = new T.Color();
  plants.name = 'q05c-cushions'; plants.castShadow = plants.receiveShadow = true;
  spots.forEach(([x, top, z, s, v], i) => { d.position.set(x, top + s * .3, z); d.rotation.set(0, v * 6, 0); d.scale.set(s, s * (.75 + v * .4), s); d.updateMatrix(); plants.setMatrixAt(i, d.matrix); plants.setColorAt(i, c.set(CUSHION[Math.floor(v * CUSHION.length)])); });
  plants.computeBoundingSphere(); return plants;
}

/** One whole lawn in the wedge between the gate fan, the link walk and the seaside walk, where bare ground showed round a ragged patch of grass. Its
 * edges run in under the three walks, which lie 10 cm higher. */
const GATE_LAWN: P2[] = [[-48, -24.5], [-26, -24.5], [-25, -11], [-32, -11], [-42, -15], [-48, -18.5]];
export function q05GateLawn() {
  const mesh = new T.Mesh(drapedPolygon(GATE_LAWN, () => -.31, 0, 4), FINISHES.meadow);
  mesh.name = 'q05-gate-lawn'; mesh.receiveShadow = true; return mesh;
}
