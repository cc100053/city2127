// The neighbours' court beside Q04 (surroundings-27 Phase B, 2026-12-09). The old plaza here was a blank white disc 25 cm over the ground, lapping
// 4 m over the pod tower's garden, with two ranks of people on it; it filled the street view of all three Q04 models. It is now a round court
// flush with the block paving and clear of the garden: a big tree with a seat round it, planted arcs with seats on their rims, and tables.
// Fixed for A, B and C (one of them always stands). World metres.
import * as T from 'three';
import { box, paint } from './cityRig.ts';
import { drapedPolygon, sector, skirt, type Height, type P2 } from './drapedGround.ts';
import { groundKit, layer } from './groundKit.ts';
import { placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { cafeTables } from './q01Apron.ts';
import { seatPeople } from './routeWalkers.ts';

const { PI, cos, sin, atan2 } = Math, TAU = PI * 2, RAD = PI / 180;
export const Q04_COURT = { x: -410, z: 120, r: 14.6 } as const;
const C = Q04_COURT, at = (r: number, deg: number): P2 => [C.x + cos(deg * RAD) * r, C.z + sin(deg * RAD) * r];
/** Planted arcs [from, to bearing], open towards the tower, the avenue and the market. */
const BEDS = [[18, 60], [108, 152], [196, 236], [278, 322]] as const, BED = [11.4, 13.9] as const;
const TABLES: P2[] = [at(8.6, 38), at(8.8, 128), at(8.4, 172), at(8.6, 258), at(8.4, 320)];
const stone = paint('#b9afa0', .85), course = layer('#8f8577', 1), pale = layer('#d8d0c2', 2), joint = layer('#968d80', 3), rim = paint('#e4dccd', .75), soil = paint('#5d5a3c', .95), timber = paint('#a8774f', .7);
const GREENS = ['#6fa34a', '#4f8a43', '#8fb85a', '#d98f8a', '#e8c46a'];
const rand = (k: number) => { const v = sin(k * 71.3 + 11.9) * 43758.5453; return v - Math.floor(v); };

export function q04Court(y: Height) {
  const g = groundKit('q04-court', y), { root, kit, lay } = g, trees: Tree[] = [], people: Person[] = [], seats: [number, number, number, number][] = [];
  const ring = (r0: number, r1: number, m: T.Material) => { for (let q = 0; q < 4; q++) lay(sector(C.x, C.z, r0, r1, q * PI / 2, (q + 1) * PI / 2), m); };
  lay(sector(C.x, C.z, 0, C.r, 0, TAU), stone);
  ring(C.r - .35, C.r, pale); ring(10.7, 11, course); ring(6.1, 6.4, course); ring(3.1, 3.4, pale);
  for (let i = 0; i < 24; i++) { const a = i * 15 * RAD, u = [cos(a), sin(a)], w = .04; for (const [r0, r1] of i % 2 ? [[6.4, 10.7]] : [[3.4, 6.1], [6.4, 10.7], [11, C.r - .35]]) lay([[C.x + u[0] * r0 - u[1] * w, C.z + u[1] * r0 + u[0] * w], [C.x + u[0] * r1 - u[1] * w, C.z + u[1] * r1 + u[0] * w], [C.x + u[0] * r1 + u[1] * w, C.z + u[1] * r1 - u[0] * w], [C.x + u[0] * r0 + u[1] * w, C.z + u[1] * r0 - u[0] * w]], joint); }
  const bed = (outer: P2[], inner: P2[], h: number, edge: T.Material) => {
    const top: Height = (x, z) => y(x, z) + h;
    kit.add(new T.Mesh(drapedPolygon(inner, y, h - .08, 2), soil), new T.Mesh(skirt(outer, top, -.2, true), edge), new T.Mesh(skirt(inner, top, -.2, true), edge));
    for (let i = 0; i < outer.length; i++) { const j = (i + 1) % outer.length; kit.add(new T.Mesh(drapedPolygon([outer[i], outer[j], inner[j], inner[i]], top, 0, 3), edge)); }
  };
  const plants: { x: number; y: number; z: number; s: number; c: string }[] = [];
  // Round seat under the court's tree. Both outlines have the same number of points, so the seat between them closes.
  const hoop = (r: number): P2[] => Array.from({ length: 28 }, (_, i) => at(r, i * 360 / 28));
  bed(hoop(2.1), hoop(1.45), .45, timber);
  trees.push({ x: C.x, y: y(C.x, C.z) + .3, z: C.z, h: 8.4, crown: 3.4, form: 'round' });
  for (const d of [20, 46, 150, 205, 228, 310]) { const [x, z] = at(1.8, d); seats.push([x, y(x, z) + .48, z, atan2(cos(d * RAD), sin(d * RAD))]); }
  BEDS.forEach(([a0, a1], k) => {
    const arc = (r: number, d: number) => Array.from({ length: 13 }, (_, i) => at(r, a0 + d / r / RAD + (a1 - a0 - 2 * d / r / RAD) * i / 12));
    bed([...arc(BED[1], 0), ...arc(BED[0], 0).reverse()], [...arc(BED[1] - .3, .3), ...arc(BED[0] + .45, .3).reverse()], .46, rim);
    for (let i = 0; i < 46; i++) { const d = a0 + 2.6 + rand(k * 90 + i) * (a1 - a0 - 5.2), r = BED[0] + .75 + rand(k * 90 + i + .5) * (BED[1] - BED[0] - 1.3), [x, z] = at(r, d), s = .2 + rand(i + k * 7.7) * .2; plants.push({ x, y: y(x, z) + .36 + s * .4, z, s, c: GREENS[(i * 3 + k) % 9 > 6 ? 3 + i % 2 : i % 3] }); }
    const [tx, tz] = at(12.8, k % 2 ? a0 + 9 : a1 - 9); trees.push({ x: tx, y: y(tx, tz) + .34, z: tz, h: 5.4, crown: 1.8, form: 'round' });
    for (const u of [.2, .27, .55, .78]) if (rand(k * 13 + u * 50) > .3) { const d = a0 + (a1 - a0) * u, [x, z] = at(BED[0] + .22, d); seats.push([x, y(x, z) + .49, z, atan2(-cos(d * RAD), -sin(d * RAD))]); }
  });
  seats.push(...cafeTables(kit, y, TABLES));
  // Crates of greens on two of the bed rims, put out by whoever grew them.
  for (const d of [57, 111]) { const [x, z] = at(BED[0] + .25, d), c = g.at(x, z, -d * RAD, .47); box(c, [.36, .2, .5], [0, .1, 0], timber, .02); for (const v of [-.14, .05, .18]) plants.push({ x: x + v * .4, y: y(x, z) + .72, z: z + v, s: .11, c: GREENS[v > 0 ? 4 : 0] }); }
  for (const [r, d, yaw] of [[5, 345, 2.6], [5.6, 352, -.6], [12.6, 70, 2.9], [13.2, 75, -.2], [13, 250, .9], [13.4, 256, -2.2], [5.2, 190, 1.4]] as const) { const [x, z] = at(r, d); people.push({ x, y: y(x, z) + .04, z, yaw, walk: false }); }
  g.finish();
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: .9, flatShading: true }), plants.length), d = new T.Object3D(), c = new T.Color();
  mesh.name = 'q04-court-plants'; mesh.receiveShadow = true;
  plants.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, i * 1.9, 0); d.scale.setScalar(p.s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, c.set(p.c)); });
  mesh.computeBoundingSphere(); root.add(mesh);
  plantTrees(root, trees); placePeople(root, people, 0); seatPeople(root, seats, 'q04-court-seated-people');
  return root;
}
