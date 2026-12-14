// Ground behind the 2127 sea wall (rex 2026-12-08: no messy roads or cut-off blocks in the close cameras). East of the Q09 lot two painted
// street grids, the boundary avenue and leftover lawn triangles crossed each other between the avenue and the shore: one garden now covers
// them, with a single branching walk from the avenue to the waterfront and a paved apron round each building that stands there. In the
// east the surveyed plate ends at x 690: the same landscape runs on to the waterfront walk, with a tree row and planted beds along it.
import * as T from 'three';
import { bake, leaf, paint } from './cityRig.ts';
import { drapedPolygon, offsetPath, resample, ribbon, type P2 } from './drapedGround.ts';
import { eastShore, HYDRO_TERRACE, INTERCHANGE, inFusionYard, inQ01Quay, northShore, westShore } from './layout.ts';
import { plantTrees, type Tree } from './lotSurroundings.ts';
import { cityLawn } from './siteSurrounds.ts';
import { recedeBeyondDistrict } from './bayContext.ts';
import { shoreRise } from './shoreBank.ts';
import { HYDRO_WALK } from './hydroTerrace.ts';
import { shoreRoomBays } from './waterRooms.ts';

const inland = (x: number, d = 12.6): P2 => { const [a, b] = [northShore[2], northShore[3]], k = (x - b[0]) / (a[0] - b[0]), l = Math.hypot(a[0] - b[0], a[1] - b[1]), nx = -(a[1] - b[1]) / l, nz = (a[0] - b[0]) / l; return [x + nx * d, b[1] + (a[1] - b[1]) * k + nz * d]; };
/** The Q09 bay garden's outline: along the waterfront walk, down its east street, along the avenue's footway, round the Q09 court. */
export const BAY_GARDEN: P2[] = [inland(19), inland(202), [185.5, -366.5], [93.5, -300.2], [87.2, -301], [86, -313], [80, -327.5], [71.2, -333], [71.4, -340.4], [61, -341], [55, -346.5], [47, -345.3], [38, -342.2], [30, -339]];
/** The walk: from the avenue between the two round groves to the waterfront, with one branch past the buildings to the Q09 lawn's end. */
export const BAY_GARDEN_WALKS: readonly { path: P2[]; width: number }[] = [
  { path: [[146.5, -335.5], [143.6, -343], [141.4, -352], [141.5, -363], [145.5, -375], [152, -386.5], inland(152.5, 8)], width: 4.6 },
  { path: [[142, -349.5], [130, -346.8], [114, -345.2], [100, -347.6], [88.5, -352.5], [80.5, -357], inland(71, 8)], width: 3.4 },
];
/** Buildings (surveyed blocks) that stand in the garden: paved 3 m round. */
const APRONS: P2[][] = [[[71.6, -347.6], [93.6, -348.2], [94.4, -323.6], [78.4, -323.2], [71.6, -330]], [[94, -359], [124.5, -381.8], [134.5, -370], [104, -346.7]]];

const smooth = (path: readonly P2[]): P2[] => new T.CatmullRomCurve3(path.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(60).map(p => [p.x, p.z]);
const layer = (color: string, k: number) => Object.assign(paint(color, .8), { polygonOffset: true, polygonOffsetFactor: -2 * k, polygonOffsetUnits: -4 * k });
const kerb = layer('#cfc8ba', 2), paving = layer('#b9ae9c', 3), apron = layer('#bdbab2', 3), planter = paint('#e9e5db', .6);
for (const m of [kerb, paving, apron, planter]) recedeBeyondDistrict(m);

/** Call before `trimShore`: reads the surveyed ground. */
export function bayGarden(environment: T.Object3D) {
  environment.updateMatrixWorld(true);
  const terrain = environment.getObjectByName('TERRAIN_LOW_DENSITY') as T.Mesh, ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), from = new T.Vector3(), seen = new Map<string, number>();
  const node = (i: number, j: number) => { const k = `${i},${j}`; let y = seen.get(k); if (y === undefined) { ray.set(from.set(Math.min(i * 4, 688), 50, j * 4), down); seen.set(k, y = ray.intersectObject(terrain, false)[0]?.point.y ?? -.35); } return y; };
  const ground = (x: number, z: number) => { const i = Math.floor(x / 4), j = Math.floor(z / 4), u = x / 4 - i, v = z / 4 - j; return (node(i, j) * (1 - u) + node(i + 1, j) * u) * (1 - v) + (node(i, j + 1) * (1 - u) + node(i + 1, j + 1) * u) * v; };
  const root = new T.Group(), kit = new T.Group(); root.name = 'bay-garden';
  const lay = (poly: readonly P2[], lift: number, m: T.Material, step = 4) => { const mesh = new T.Mesh(drapedPolygon(poly, ground, lift, step), m); kit.add(mesh); };
  lay(BAY_GARDEN, .05, cityLawn);
  for (const { path, width } of BAY_GARDEN_WALKS) { const line = smooth(path); lay(ribbon(line, width + .6), .065, kerb); lay(ribbon(line, width), .08, paving); }
  for (const poly of APRONS) lay(poly, .075, apron);
  // East: the surveyed landscape (its streets and blocks are painted by world position) continues from the plate's edge to the walk.
  const edge = resample(eastShore.filter(([x, z]) => x > 640 && z < 1300), 10), inner = offsetPath(edge, 12.8).filter(([x]) => x > 689);
  const fill = new T.Mesh(drapedPolygon([...inner, [689, inner.at(-1)![1]], [689, inner[0][1]]], ground, 0, 8), terrain.material as T.Material);
  fill.name = 'TERRAIN_EAST_SHORE'; fill.receiveShadow = true;
  const north = offsetPath(resample(eastShore.filter(([, z]) => z < -500), 10), 12.8).filter(([, z]) => z < -534);
  if (north.length > 2) { const cap = new T.Mesh(drapedPolygon([...north, [north.at(-1)![0], -534], [north[0][0], -534]], ground, 0, 8), terrain.material as T.Material); cap.name = 'TERRAIN_EAST_SHORE'; cap.receiveShadow = true; root.add(cap); }
  root.add(fill);
  // Planted beds in the sea wall's top and a tree row on the walk's land side. They leave the landings open: the Q01 quay, the hydro terrace
  // walk, the interchange pier and the water rooms.
  const landings: [number, number, number][] = [[HYDRO_WALK.foot[0], HYDRO_WALK.foot[2], 12], [INTERCHANGE.shore[0], INTERCHANGE.shore[2], 14], ...shoreRoomBays().map(b => [b.sx, b.sz, 9] as [number, number, number])];
  const open = (x: number, z: number) => inQ01Quay(x, z, 14) || inFusionYard(x, z, 5) || landings.some(([a, b, r]) => Math.hypot(a - x, b - z) < r) || Math.hypot(x - HYDRO_TERRACE.x, z - HYDRO_TERRACE.z) < 40;
  const trees: Tree[] = [];
  const row = (shore: readonly P2[], planted: boolean) => {
    const line = resample(shore, 1), seaward = (d: number, i: number) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [line[i][0] - (b[1] - a[1]) / l * d, line[i][1] + (b[0] - a[0]) / l * d] as P2; };
    for (let i = 8; i + 18 < line.length; i += 26) {
      const run = line.slice(i, i + 18), turn = Math.abs(Math.atan2(run[17][1] - run[12][1], run[17][0] - run[12][0]) - Math.atan2(run[5][1] - run[0][1], run[5][0] - run[0][0]));
      if (turn > .12 || run.some(([x, z]) => open(x, z))) continue;
      const y = Math.max(shoreRise(...run[0]), shoreRise(...run[17])) + .12, flat = () => y;
      kit.add(new T.Mesh(drapedPolygon(ribbon(offsetPath(run, 2.7), 2.6), flat, .34, 6), planter), new T.Mesh(drapedPolygon(ribbon(offsetPath(run, 2.7), 2.1), flat, .36, 6), leaf));
      const rim = ribbon(offsetPath(run, 2.7), 2.6), side: number[] = [];
      rim.forEach((a, k) => { const b = rim[(k + 1) % rim.length]; side.push(a[0], y + .34, a[1], b[0], y + .34, b[1], b[0], y - .1, b[1], a[0], y + .34, a[1], b[0], y - .1, b[1], a[0], y - .1, a[1]); side.push(b[0], y - .1, b[1], b[0], y + .34, b[1], a[0], y + .34, a[1], a[0], y - .1, a[1], b[0], y - .1, b[1], a[0], y + .34, a[1]); });
      const wall = new T.BufferGeometry(); wall.setAttribute('position', new T.Float32BufferAttribute(side, 3)); wall.computeVertexNormals(); wall.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(side.length / 3 * 2), 2)); kit.add(new T.Mesh(wall, planter));
      if (planted) for (const k of [4, 13]) { const [x, z] = seaward(-14.6, i + k); trees.push({ x, y: ground(x, z), z, h: 6.4 + (i * 7 + k) % 5 * .35, crown: 2.3 + (i + k) % 3 * .25, form: 'round' }); }
    }
  };
  row(eastShore.filter(([, z]) => z < 130), true); row(northShore, false); row(westShore.filter(([, z]) => z < 301), true);
  // Trees in the garden, in loose groups between the walks.
  for (const [x, z] of [[62, -347.4], [66, -351], [84, -366.5], [91, -362.5], [97, -369], [112, -340], [118, -337], [133, -380.5], [137, -375.5], [128, -357.5], [134, -355], [160, -383], [167, -385.5], [175, -389], [183, -384], [187, -391], [195, -394], [178, -379.5]] as P2[])
    trees.push({ x, y: ground(x, z), z, h: 6 + (Math.abs(x * 3 + z) % 4) * .5, crown: 2.4 + Math.abs(x) % 3 * .2, form: 'round' });
  const merged = bake(kit); for (const mesh of merged) { mesh.name = 'bay-garden'; mesh.castShadow = mesh.material === planter || mesh.material === leaf; }
  root.add(...merged); plantTrees(root, trees);
  return root;
}
