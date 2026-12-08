// Q01-C sea-ramp station's forecourt (surroundings-27 Phase B, 2026-12-09; target and prompt: artifacts/surroundings-27). The station stood on a
// railed tray with a slot of open water along its east side. It now has the shared harbour apron (src/q01Apron.ts), closed up to its own paving.
// The one future idea is the line below: a glass strip in the paving follows the tunnel from the shore to the doors. People walk and sit
// along it, and it lights up ahead of the train that passes under their feet. A second strip on the west side shows the line going out to sea.
// World metres at the pivot site; the group undoes the lot's move, which `moveToLot` then applies.
import * as T from 'three';
import { box, paint, trim } from './cityRig.ts';
import { drapedPolygon, offsetPath, ribbon, skirt, type P2 } from './drapedGround.ts';
import { curve, glowLayer, groundKit, layer } from './groundKit.ts';
import { lotMatrix } from './lotPlacement.ts';
import { placeObject, placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { along, apronHeight, apronOutline, deckStone, EAST_SWEEP, layApron, rail, seatBed, shoreOffset, TOP } from './q01Apron.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';

const { PI, abs, min, max } = Math;
export const q01cGround = (x: number, z: number) => apronHeight(shoreOffset(x, z));
/** The station's own paving [x0, x1], down to its front at z; a sill closes the last 2 m to the recessed doors. */
export const Q01C_PAVING = [-460.4, -429.6, -70.5] as const;
const [PX0, PX1, FRONT] = Q01C_PAVING;
export const Q01C_OUTLINE: P2[] = apronOutline([[-475, -110], [PX0, -110], [PX0, FRONT], [PX1, FRONT], [PX1, -110], [-415, -110]]);
/** A glass strip over the line: centre x, half width, sea and land end, all on the paving's 1.5 m grid so that its corners stay square. */
type Strip = { readonly x: number; readonly half: number; readonly z0: number; readonly z1: number };
/** [0] from the shore to the doors, [1] along the station's west side to the sea. */
export const Q01C_GLASS: readonly Strip[] = [{ x: -444, half: 3, z0: -66, z1: -27 }, { x: -468.75, half: 2.25, z0: -106.5, z1: -73.5 }];
const G = Q01C_GLASS[0];
/** Positive outside the strips. */
export const offGlass = (x: number, z: number) => min(...Q01C_GLASS.map(g => max(abs(x - g.x) - g.half, g.z0 - z, z - g.z1)));
/** Planted seat beds [x, z, yaw, length, width]: two rows along the glass, open in the middle; one row on each flank. */
export const Q01C_BEDS: readonly (readonly [number, number, number, number, number])[] = [
  [G.x - 8, -57.5, 0, 14, 2.2], [G.x - 8, -38.5, 0, 14, 2.2], [G.x + 8, -57.5, 0, 14, 2.2], [G.x + 8, -41.5, 0, 10, 2.2],
  [-418.8, -97, 0, 12, 2.2], [-418.8, -80, 0, 12, 2.2], [-418.8, -62, 0, 12, 2.2]];
export const Q01C_TABLES: P2[] = [[-464.4, -56.4], [-468.4, -53.6], [-464.2, -50.8], [-468.2, -48], [-464, -45.4], [-467.8, -42.4]];
export const Q01C_KIOSK: P2 = [-467, -61.6];
export const Q01C_ROUTES: Route[] = [
  { path: [[-425, -13], [-433.6, -24.5], [-439.2, -33], [-439.2, -50], [-439.2, -68.8]], count: 11 }, // promenade -> along the glass, east side -> doors
  { path: [[-440, -6.6], [-447.4, -19], [-448.8, -32], [-448.8, -50], [-448.8, -68.8]], count: 10 }, // promenade -> along the glass, west side -> doors
  { path: [[-424.6, -47.6], [-434, -47.9], [-443.6, -48], [-453, -48], [-459.8, -48]], count: 7 }, // over the glass, between the beds
  { path: [[-437, -66.9], [-427.6, -67], [-424.4, -74], [-424.4, -105]], count: 5 }, // doors -> the east sea walk
  { path: [[-450.5, -66.9], [-460.8, -67], [-462.5, -71.5], [-462.4, -86], [-462.4, -105.4]], count: 6 }, // doors -> the west sea walk
];
const pale = layer('#f1ede3', 2, .7), frame = layer('#fbf9f3', 4, .5), guide = glowLayer('#4da3ff', 5, .8);
const railTop = paint('#e8eef0', .3), tie = paint('#7d8f96', .9), sill = paint('#e4ddcf', .75), lining = paint('#16303f', .9), bars = paint('#f4f2ec', .5), top = paint('#e9edef', .35), table = paint('#eceae3', .5), timber = paint('#94765a', .85), chairs = ['#c8775a', '#5f8a96', '#d9ad5e'].map(c => paint(c, .9));
const windows = new T.MeshStandardMaterial({ color: '#ffe3a6', emissive: '#ffc766', emissiveIntensity: 1.6, roughness: .4 });
const glass = new T.MeshStandardMaterial({ color: '#8fd0dc', roughness: .06, metalness: .1, transparent: true, opacity: .26, depthWrite: false });

export function q01cLine() {
  const y = q01cGround, g = groundKit('q01-quay', y), { root, kit, lay } = g;
  const apron = layApron(kit, { outline: Q01C_OUTLINE, y, clear: (x, z) => offGlass(x, z) - .3, bands: true, keep: (x, z) => offGlass(x, z) - .001 });
  // Each strip: a white frame flush with the glass, a line of light beside it, a dark lined trench parallel to the paving and above the sea.
  for (const t of Q01C_GLASS) {
    const side = (d: number, over: number): P2[] => [[t.x + d, t.z0 - over], [t.x + d, t.z1 + over]], rect: P2[] = [[t.x - t.half, t.z0], [t.x + t.half, t.z0], [t.x + t.half, t.z1], [t.x - t.half, t.z1]];
    for (const s of [-1, 1]) { lay(ribbon(side(s * (t.half + .16), .32), .44), frame, undefined, 1); lay(ribbon(side(s * (t.half + .7), .4), .2), guide, undefined, 1); }
    for (const z of [t.z0 - .16, t.z1 + .16]) lay(ribbon([[t.x - t.half - .3, z], [t.x + t.half + .3, z]], .44), frame, undefined, 1);
    kit.add(new T.Mesh(drapedPolygon(rect, (x, z) => y(x, z) - 1, 0, 1.5), lining), new T.Mesh(skirt(rect, y, -.75, true), lining));
    const pane = new T.Mesh(drapedPolygon(rect, y, .035, 1.5), glass); pane.renderOrder = 2; pane.receiveShadow = true; root.add(pane);
    // The track, so that the trench reads as a railway between trains.
    const bed = (x: number, z: number) => y(x, z) - .96;
    for (const u of [-.85, .85]) kit.add(new T.Mesh(drapedPolygon(ribbon([[t.x + u, t.z0], [t.x + u, t.z1]], .2), bed, .07, 1.5), railTop));
    for (let z = t.z0 + .5; z < t.z1; z += 1) kit.add(new T.Mesh(drapedPolygon(ribbon([[t.x - 1.4, z], [t.x + 1.4, z]], .34), bed, .03, 3), tie));
    for (let z = t.z0 + 3; z < t.z1 - 1; z += 3) box(g.at(t.x, z, 0, .02), [t.half * 2, .05, .12], [0, 0, 0], bars, 0);
  }
  // Pale walks along the strip to the doors; the light line leaves the walk's lit rim on both sides and runs to it.
  for (const s of [-1, 1]) lay(ribbon([[G.x + s * (G.half + 1.7), FRONT + .1], [G.x + s * (G.half + 1.7), G.z1 + .4]], 3.2), pale);
  lay(ribbon([[G.x - G.half - 3.3, FRONT + 2], [G.x + G.half + 3.3, FRONT + 2]], 3.8), pale);
  const rim = along(5.05);
  lay(ribbon(rim, .34), guide, undefined, .8);
  for (const [from, lead, s] of [[rim[0], [-427, -31], 1], [rim[3], [-446.6, -19.6], -1]] as const) lay(ribbon(curve([from, lead, [G.x + s * (G.half + .7), G.z1 + .4]], 24), .2), guide, undefined, .8);
  box(kit, [PX1 - PX0 - .2, 1, 2.7], [(PX0 + PX1) / 2, TOP - .52, FRONT - 1.25], sill, 0);
  // The café by the sea steps.
  kit.add(placeObject('kiosk', Q01C_KIOSK[0], TOP, Q01C_KIOSK[1], 0, 1, { label: '湾東岸駅' }));
  const people: Person[] = [], seats: [number, number, number, number][] = [...apron.seated], trees: Tree[] = [];
  const stand = (x: number, z: number, yaw: number) => people.push({ x, y: y(x, z) + .04, z, yaw, walk: false });
  Q01C_TABLES.forEach(([x, z], i) => {
    const t = g.at(x, z, i * 1.3), disc = new T.Mesh(new T.CylinderGeometry(.62, .62, .06, 20), table); disc.position.y = .74; t.add(disc); box(t, [.1, .72, .1], [0, .36, 0], timber, 0);
    for (const a of [0, 2.1, 4.2]) { const q = a + i * 1.3, px = x + Math.sin(q) * 1.12, pz = z + Math.cos(q) * 1.12, c = g.at(px, pz, q); box(c, [.46, .44, .46], [0, .22, 0], chairs[i % 3], .05); if ((i * 3 + Math.round(a)) % 4) seats.push([px, y(px, pz) + .48, pz, q + PI]); }
    if (i % 2) { const pole = g.at(x, z); box(pole, [.07, 2.6, .07], [0, 1.3, 0], trim, 0); const sail = new T.Mesh(new T.ConeGeometry(1.9, .5, 8), chairs[(i >> 1) % 3]); sail.position.y = 2.7; pole.add(sail); }
  });
  Q01C_BEDS.forEach((bed, k) => {
    const [x, z, , length, width] = bed, h = seatBed(kit, y, bed), inner = k < 4, side = x < G.x ? 1 : -1, n = Math.round(length / 4.6);
    for (let i = 0; i < n; i++) trees.push({ x, y: h, z: z + (i - (n - 1) / 2) * length / n, h: (inner ? 6 : 5.2) + (k * 7 + i * 3) % 4 * .3, crown: (inner ? 1.65 : 1.35) + (k + i) % 3 * .12, form: 'round' });
    // Along the glass people face it; on the flank they face the station.
    for (const d of inner ? [-.38, -.3, -.06, .16, .34] : [-.25, .2]) if (inner || k % 2 === 0) seats.push([x + side * (width / 2 + .3), h - .04, z + d * length, side * PI / 2]);
  });
  // People stopped at the glass, looking down the line; two children and a parent stand on it.
  for (const [dx, z, yaw] of [[-3.1, -61, PI / 2], [-3.1, -60, 1.9], [3.1, -55, -PI / 2], [3.1, -36, -1.2], [3.15, -35, -1.8], [-3.1, -41.4, 1.2], [-.8, -52.4, .3], [.2, -52.8, -.4], [.9, -51.9, -1.4], [-.6, -30.4, 2.9], [.5, -30.2, 3.3]]) stand(G.x + dx, z, yaw);
  // The kiosk's queue, the west rail where the train climbs out of the bay, the east rail.
  for (let i = 0; i < 4; i++) stand(-467 + i * .95, -58.9 + Math.sin(i * 2.1) * .12, i ? -PI / 2 : PI);
  for (const [x, z, yaw] of [[-472.6, -100, 1.5], [-472.6, -98.8, 1.8], [-472.5, -88.4, 1.4], [-465.2, -86, -1.5], [-465.1, -84.9, -1.8], [-468.4, -92.6, .4], [-473.4, -78, -1.6], [-470.2, -108.4, PI], [-468.9, -108.4, 2.9], [-421, -108.4, PI], [-416.6, -88, PI / 2], [-426.8, -71.4, .6], [-426, -70.4, -2.4]]) stand(x, z, yaw);
  // The bikes of those who ride to the station, by the east sweep.
  for (const z of [-56, -51.6]) kit.add(placeObject('bike-rack', -425.4, y(-425.4, z), z, PI / 2, 0, { label: '' }));
  rail(kit, [[-474.7, -36], [-474.7, -109.7], [PX0 - .1, -109.7]], y);
  rail(kit, [[PX1 + .1, -109.7], [-415.3, -109.7], [-415.3, -58], ...offsetPath(EAST_SWEEP, -.3).slice(1, -2)], y);
  rail(kit, apron.foot.slice(3), apron.footGround);
  for (const z of [-104, -88, -71, -54]) kit.add(placeObject('lamp', -416.4, y(-416.4, z), z, PI, 0, { label: '' }));
  for (const z of [-99, -84, -69]) kit.add(placeObject('lamp', -473.6, y(-473.6, z), z, 0, 0, { label: '' }));
  g.finish();
  for (const mesh of root.children) if (mesh instanceof T.Mesh && mesh.material === deckStone) mesh.castShadow = false;
  plantTrees(root, trees); placePeople(root, people, 0); seatPeople(root, seats, 'q01c-seated-people');
  addRotationMotion(root, routeWalkers(root, Q01C_ROUTES, (x, z) => y(x, z) + .04, 'q01-walkers'));
  Q01C_GLASS.forEach((strip, i) => trainBelow(root, strip, i * 9));
  root.applyMatrix4(lotMatrix('q01').invert());
  return root;
}

/** A four-car train under the strip `G` every 18 s, towards the city and towards the sea in turn; the lamps in the trench light ahead of it. City clock. */
function trainBelow(root: T.Object3D, G: Strip, shift: number) {
  const CAR = 10.4, CARS = 4, ROUND = 18, RUN = 9, y = q01cGround;
  const cars = Array.from({ length: CARS }, (_, k) => {
    const car = new T.Group(); car.name = `q01c-below-${shift}-${k}`;
    box(car, [3.5, .5, CAR - .5], [0, -.28, 0], top, .2);
    for (const s of [-1, 1]) { const w = new T.Mesh(new T.BoxGeometry(.5, .04, CAR - 1.6), windows); w.position.set(s * 1.15, -.01, 0); car.add(w); }
    for (let i = -1; i < 2; i++) { const w = new T.Mesh(new T.BoxGeometry(1.1, .04, 1.9), windows); w.position.set(0, -.01, i * 3); car.add(w); }
    root.add(car); return car;
  });
  const n = 28, lamps = new T.InstancedMesh(new T.BoxGeometry(.16, .08, 1), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), n * 2), m = new T.Matrix4(), dim = new T.Color('#2f6f8c'), lit = new T.Color('#bff2ff').multiplyScalar(1.5), c = new T.Color();
  lamps.name = 'q01c-trench-lamps';
  const at = (i: number) => G.z0 + (i + .5) * (G.z1 - G.z0) / n;
  for (let i = 0; i < n; i++) for (const s of [0, 1]) lamps.setMatrixAt(i * 2 + s, m.makeTranslation(G.x + (s ? 1 : -1) * (G.half - .3), y(G.x, at(i)) - .2, at(i)));
  root.add(lamps);
  // The run starts with the whole train behind one end of the glass and stops behind the other; hidden cars are under the paving.
  const length = CARS * CAR, span = G.z1 - G.z0 + length + 6;
  const motion = (clock: number) => {
    const now = clock + shift, turn = Math.floor(now / ROUND), t = now - turn * ROUND, u = min(1, t / RUN), inland = T.MathUtils.euclideanModulo(turn, 2) === 0;
    const head = inland ? G.z0 - 3 + span * u : G.z1 + 3 - span * u, way = inland ? 1 : -1;
    cars.forEach((car, k) => {
      const z = head - way * (k + .5) * CAR, a = z - CAR / 2, b = z + CAR / 2, ya = y(G.x, a), yb = y(G.x, b);
      car.visible = u > 0 && u < 1 && b > G.z0 && a < G.z1 && b < G.z1 + CAR;
      car.position.set(G.x, (ya + yb) / 2 - .34, z); car.rotation.x = -Math.atan2(yb - ya, CAR);
    });
    for (let i = 0; i < n; i++) {
      const ahead = (at(i) - head) * way, glow = u >= 1 ? 0 : ahead > 0 ? max(0, 1 - ahead / 16) : ahead > -length ? 1 : max(0, 1 + (ahead + length) / 8);
      c.copy(dim).lerp(lit, glow); lamps.setColorAt(i * 2, c); lamps.setColorAt(i * 2 + 1, c);
    }
    lamps.instanceColor!.needsUpdate = true;
  };
  motion(5); addRotationMotion(root, motion);
}
