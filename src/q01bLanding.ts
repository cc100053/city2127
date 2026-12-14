// Q01-B water station's quay (surroundings-27 Phase B, 2026-12-09; target and prompt: artifacts/surroundings-27). The hall stood on a railed tray
// that ended in a wall across the shore walk. The shared harbour apron (src/q01Apron.ts) now joins it to the shore: a flight of
// steps up to the doors, and beside it, behind a planted divider, a step-free slope no steeper than 1:12.
// The one future idea is a pavement that boats come to: the whole west side steps down to the bay, and small self-steering boats lie at a
// floating landing there. One sails off and comes back for the next people.
// World metres at the pivot site; the group undoes the lot's move, which `moveToLot` then applies.
import * as T from 'three';
import { box, paint, trim } from './cityRig.ts';
import { depthIn, drapedPolygon, offsetPath, resample, ribbon, skirt, type Height, type P2 } from './drapedGround.ts';
import { curve, glowLayer, groundKit, layer } from './groundKit.ts';
import { lotMatrix } from './lotPlacement.ts';
import { placeObject, placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { along, apronHeight, apronOutline, cafeTables, deckStone, EAST_SWEEP, layApron, longSweep, planting, kerb, rail, seatBed, shoreOffset, timber, TOP, wall } from './q01Apron.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';

const { PI, min, max, hypot, sin, cos } = Math;
/** The hall's own floor [x0, x1], down to its front at z. */
const HALL = [-471.2, -418.8, -42.4] as const, [HX0, HX1, FRONT] = HALL;
const SWEEP = longSweep(-100);
export const Q01B_OUTLINE: P2[] = apronOutline([[-475, -110], [HX0, -110], [HX0, FRONT], [HX1, FRONT], [HX1, -110], [-415, -110]], SWEEP);
/** The divider runs from the hall to the foot of the slope; `eastOf` is the distance from it, positive on the steps' side. */
const D0: P2 = [-455.6, FRONT], D1: P2 = [-438.4, -26.4], DL = hypot(D1[0] - D0[0], D1[1] - D0[1]), DX = (D1[0] - D0[0]) / DL, DZ = (D1[1] - D0[1]) / DL;
export const eastOf = (x: number, z: number) => (x - D0[0]) * DZ - (z - D0[1]) * DX;
/** The flight: from this shore offset, 11 risers of 0.15 m. */
const FOOT = 7, GOING = .42, RISERS = 11, HEAD = FOOT + GOING * (RISERS - 1);
const slope: Height = (x, z) => apronHeight(shoreOffset(x, z), min(30, shoreOffset(min(x, D0[0]), FRONT) - 3));
const flight: Height = (x, z) => { const s = shoreOffset(x, z); return s < FOOT ? apronHeight(min(s, 6)) : min(TOP, .15 + (TOP - .15) * (s - FOOT) / (HEAD - FOOT)); };
export const q01bGround: Height = (x, z) => eastOf(x, z) > 0 ? flight(x, z) : slope(x, z);
const at = (d: number): P2 => [D0[0] + DX * d, D0[1] + DZ * d], YAW = Math.atan2(DX, DZ);
/** Planted seat beds [x, z, yaw, length, width] on the slope, beside the way to the doors. */
export const Q01B_BEDS: readonly (readonly [number, number, number, number, number])[] = [[-467.2, -32.4, .3, 6, 2.2], [-458.4, -23, 1.2, 8, 2.2]];
/** The café on the level before the doors. */
export const Q01B_TABLES: P2[] = [[-431.4, -36.4], [-427.8, -38.4], [-434.8, -38.6], [-452.6, -33.8], [-449.4, -31.4]];
/** The floating landing [x0, x1, z0, z1], its level, the gangways' z and the boats' berths. */
export const Q01B_PONTOON = [-487.4, -483.4, -90, -52] as const, AFLOAT = -.28;
const GANGWAYS = [-80, -62], BERTHS: P2[] = [[-489.3, -84.2], [-489.3, -72.6], [-489.3, -60.4]], BOAT = .74, SEA = -.8;
export const Q01B_ROUTES: Route[] = [
  { path: [[-441, -7.6], [-446.4, -20.4], [-453.4, -29], [-460.4, -36.6], [-459.6, -40.4], [-454, -41], [-448, -41]], count: 9 }, // promenade -> up the slope -> doors
  { path: [[-427, -11.4], [-433.6, -25], [-438, -34], [-443.4, -41]], count: 9 }, // promenade -> up the steps -> doors
  { path: [[-419, -19.6], [-421, -29], [-422.6, -37], [-425.4, -40.9], [-434, -41.2], [-441, -41.2]], count: 7 }, // promenade -> up the steps -> doors
  { path: [[-452, -40.9], [-462, -40.7], [-471, -38.8], [-473.1, -43], [-473.1, -106]], count: 9 }, // doors -> along the top of the sea steps
];
const LANDING_ROUTE: Route[] = [{ path: [[-485.2, -88], [-485.2, -54]], count: 4 }];
const pale = layer('#f1ede3', 2, .7), guide = glowLayer('#4da3ff', 5, .8), nosing = layer('#f7f5ef', 4, .5), step = paint('#d8cdb9', .8), hull = paint('#f1efe9', .5), plank = paint('#b79e7c', .8), cloth = ['#d18362', '#658dac'].map(c => paint(c, .9));
const berth = new T.MeshStandardMaterial({ color: '#dff7f4', emissive: '#4fd6c8', emissiveIntensity: .9, roughness: .4 });

/** The line at shore offset `s` across the flight, cut to the deck. */
function contour(s: number, on: Height) {
  const wide: P2[] = [[-396, -35.5], [-405, -32], [-423, -27], [-436, -20], [-449, -6]], out: P2[] = [];
  for (const p of resample(offsetPath(wide, -s), .6)) {
    let [x, z] = p;
    for (let i = 0; i < 3; i++) { const d = s - shoreOffset(x, z), gx = (shoreOffset(x + .05, z) - shoreOffset(x - .05, z)) * 10, gz = (shoreOffset(x, z + .05) - shoreOffset(x, z - .05)) * 10, l = hypot(gx, gz) || 1; x += gx / l * d; z += gz / l * d; }
    if (on(x, z) > 0) out.push([x, z]);
  }
  return out;
}

export function q01bLanding(station: T.Object3D) {
  const y = q01bGround, g = groundKit('q01-quay', y), { root, kit, lay } = g;
  const nearFlight = (x: number, z: number) => max(-eastOf(x, z) - 1.9, max(FOOT - .7 - shoreOffset(x, z), shoreOffset(x, z) - HEAD - .3));
  const clear: Height = (x, z) => min(nearFlight(x, z), max(Math.abs(eastOf(x, z)) - 1.9, D1[1] + .6 < z ? 1 : -1));
  const apron = layApron(kit, { outline: Q01B_OUTLINE, y: (x, z) => eastOf(x, z) > -.02 ? flight(x, z) : slope(x, z), clear, bands: true, treads: 7, reach: 6.3, sweep: SWEEP, seat: plank, keep: (x, z) => -eastOf(x, z) - .05 });
  // The steps' side: the level foot, the flight, the landing before the hall.
  const east: Height = (x, z) => min(depthIn(Q01B_OUTLINE, x, z), eastOf(x, z) + .05), deck = (level: Height, m: T.Material, keep: Height, size = 1.5) => { const mesh = new T.Mesh(drapedPolygon([[-460.5, -112.5], [-403.5, -112.5], [-403.5, -7.5], [-460.5, -7.5]], level, 0, size, keep), m); mesh.receiveShadow = true; kit.add(mesh); };
  deck(flight, deckStone, (x, z) => min(east(x, z), FOOT - shoreOffset(x, z))); deck(flight, deckStone, (x, z) => min(east(x, z), shoreOffset(x, z) - HEAD));
  const lines = Array.from({ length: RISERS }, (_, k) => contour(FOOT + GOING * k, east));
  lines.forEach((line, k) => {
    const h = .15 * (k + 2);
    if (k < RISERS - 1) { const m = new T.Mesh(drapedPolygon([...line, ...[...lines[k + 1]].reverse()], () => h, 0, 3), step); m.receiveShadow = true; kit.add(m); }
    kit.add(new T.Mesh(skirt(line, () => h, h - .16, false), wall), new T.Mesh(drapedPolygon([...line, ...offsetPath(line, -.09).reverse()], () => h, .012, 3), nosing));
  });
  // The divider: two stepped beds that hold the level before the doors over the slope, four trees in them.
  const trees: Tree[] = [], bed = (d0: number, d1: number, h: number) => { const [x, z] = at((d0 + d1) / 2), b = new T.Group(); b.position.set(x, h, z); b.rotation.y = YAW; kit.add(b); box(b, [2.6, h + .3, d1 - d0], [0, -(h + .3) / 2, 0], kerb, .05); box(b, [2.1, .06, d1 - d0 - .5], [0, .02, 0], planting, 0); };
  bed(3.4, 16.6, TOP + .5); bed(16.6, DL - .4, 1.15);
  for (const [d, h] of [[5.2, TOP + .5], [9.2, TOP + .5], [13.6, TOP + .5], [19.4, 1.15]]) { const [x, z] = at(d); trees.push({ x, y: h, z, h: 6 + d % 1, crown: 1.75, form: 'round' }); }
  const people: Person[] = [], seats: [number, number, number, number][] = apron.seated.filter((_, i) => i % 17 < 2 || i % 23 === 9); // pairs and a few alone, most of the steps free
  const stand = (x: number, z: number, yaw: number, h = y(x, z) + .04) => people.push({ x, y: h, z, yaw, walk: false });
  Q01B_BEDS.forEach((b, k) => {
    const [x, z, yaw, length, width] = b, h = seatBed(kit, y, b);
    for (const d of [-.3, 0, .3]) trees.push({ x: x + sin(yaw) * d * length, y: h, z: z + cos(yaw) * d * length, h: 5.6 + (k + d * 10 + 3) % 3 * .3, crown: 1.55, form: 'round' });
    for (const [side, d] of [[1, -.3], [1, .1], [-1, -.15], [-1, .22], [-1, .32]]) seats.push([x + cos(yaw) * side * (width / 2 + .3) + sin(yaw) * d * length, h - .04, z - sin(yaw) * side * (width / 2 + .3) + cos(yaw) * d * length, yaw + side * PI / 2]);
  });
  seats.push(...cafeTables(kit, y, Q01B_TABLES));
  // The shore's light line crosses the apron; a pale walk with a branch of the line leads up the slope and along the hall to the doors.
  const rim = along(5.05), way: P2[] = [[-447.4, -21.6], [-453.4, -29], [-460, -36], [-459.6, -39.6]];
  lay(ribbon(curve([[-445.4, -9], ...way], 32), 3.6), pale, (x, z) => shoreOffset(x, z) - 5.05, 1); lay(ribbon([[-459.6, -40.9], [-441, -40.9]], 2.6), pale); lay(ribbon(rim, .34), guide, undefined, .8); lay(ribbon(curve([rim[3], [-447.4, -17.4], ...way], 40), .24), guide, undefined, .8);
  // Half steps up the sea steps opposite each gangway.
  const lineAt = (k: number, z: number) => { const l = apron.stepLine(k); let i = l.findIndex(p => p[1] < z); i = max(1, i); const [a, b] = [l[i - 1], l[i]], u = (z - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * u; };
  for (const z of GANGWAYS) for (let k = 1; k <= 7; k++) box(kit, [.46, .15, 2.6], [lineAt(k - 1, z) - .46, apron.tread(k) + .075, z], step, 0);
  // The floating landing: a timber deck on a white float between piles, level with the lowest step.
  const [x0, x1, z0, z1] = Q01B_PONTOON, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  box(kit, [x1 - x0, .7, z1 - z0], [cx, AFLOAT - .41, cz], hull, .06); box(kit, [x1 - x0 - .3, .08, z1 - z0 - .3], [cx, AFLOAT - .04, cz], plank, 0);
  for (const z of GANGWAYS) { const inner = lineAt(7, z) + .3; box(kit, [inner - x1 + .3, .12, 2.6], [(inner + x1 - .3) / 2, AFLOAT - .05, z], plank, 0); for (const s of [-1.25, 1.25]) rail(kit, [[inner - .3, z + s], [x1, z + s]], () => AFLOAT); }
  for (const [px, pz] of [[x0 + .2, z0 + .3], [x0 + .2, z1 - .3], [x1 - .2, z0 + .3], [x1 - .2, z1 - .3]]) { const pile = new T.Mesh(new T.CylinderGeometry(.2, .2, 4.4, 12), hull); pile.position.set(px, .2, pz); kit.add(pile); }
  // Each berth: a line of light in the landing's edge; two sails for shade over long seats.
  for (const [, z] of BERTHS) box(kit, [.22, .05, 7], [x0 + .3, AFLOAT + .02, z], berth, 0);
  [-71, -53.6 - 2].forEach((z, i) => {
    for (const u of [-1.3, 1.3]) for (const v of [-2.4, 2.4]) box(kit, [.09, 2.7 + (u > 0 ? .35 : 0), .09], [cx + .3 + u, AFLOAT + (2.7 + (u > 0 ? .35 : 0)) / 2, z + v], trim, 0);
    box(kit, [3, .06, 5.4], [cx + .3, AFLOAT + 2.9, z], cloth[i], 0).rotation.z = .134; box(kit, [.5, .44, 4], [x1 - .6, AFLOAT + .22, z], timber, .02);
    for (const d of [-1.3, -.2, 1.1]) seats.push([x1 - .6, AFLOAT + .48, z + d, -PI / 2]);
  });
  for (const [x, z, yaw] of [[-486.6, -83, -1.5], [-486.5, -81.9, -1.8], [-486.6, -61.4, -1.4], [-486.5, -60.2, -1.7], [-486.4, -59, -1.5], [-486.6, -73.4, -1.2]]) stand(x, z, yaw, AFLOAT);
  for (const [x, z, yaw] of [[-438, -38.6, .4], [-438.8, -37.6, 2.2], [-431.4, -22.4, .6], [-430.4, -21.6, -2.6], [-420.4, -39.4, .3], [-458, -19.8, -1.8], [-416.4, -70, PI / 2], [-416.4, -71.2, 1.2], [-464.6, -38.4, 1.2]]) stand(x, z, yaw);
  // Bikes under the landing's rail on the east side, lamps along both.
  kit.add(placeObject('bike-rack', -409.6, y(-409.6, -32.4), -32.4, .3, 0, { label: '' }));
  rail(kit, [[-474.7, -101], [-474.7, -109.7], [HX0 - .2, -109.7]], y);
  rail(kit, [[HX1 + .2, -109.7], [-415.3, -109.7], [-415.3, -58], ...offsetPath(EAST_SWEEP, -.3).slice(1, -2)], y);
  for (const z of [-102, -86, -70, -54]) kit.add(placeObject('lamp', -416.2, y(-416.2, z), z, PI, 0, { label: '' }));
  g.finish();
  for (const mesh of root.children) if (mesh instanceof T.Mesh && mesh.material === deckStone) mesh.castShadow = false;
  plantTrees(root, trees); placePeople(root, people, 0); seatPeople(root, seats, 'q01b-seated-people');
  addRotationMotion(root, routeWalkers(root, Q01B_ROUTES, (x, z) => y(x, z) + .04, 'q01-walkers'));
  addRotationMotion(root, routeWalkers(root, LANDING_ROUTE, () => AFLOAT, 'q01b-landing-walkers'));
  smallBoats(root, station);
  root.applyMatrix4(lotMatrix('q01').invert());
  return root;
}

/** Copies of the station's own boat, smaller, at the landing. The south one takes a turn round the bay every 64 s and lies at its berth for 18 s. City clock. */
function smallBoats(root: T.Object3D, station: T.Object3D) {
  const own = station.getObjectByName('q12b_boat_arrive');
  if (!own) return;
  const boats = BERTHS.map(([x, z], i) => { const boat = own.clone(true); boat.name = `q01b-small-boat-${i}`; boat.position.set(x, SEA + .15 * BOAT, z); boat.rotation.set(0, PI, 0); boat.scale.setScalar(BOAT); root.add(boat); return boat; });
  // Bow north (−z) at the berth, so the round leaves and comes back without turning on the spot.
  const [bx, bz] = BERTHS[2], path = new T.CatmullRomCurve3(([[bx, bz], [bx - 2.6, bz - 14], [-494, -92], [-501, -120], [-516, -132], [-530, -118], [-531, -86], [-526, -54], [-514, -34], [-500, -34], [bx - 2.6, bz + 13]] as P2[]).map(([x, z]) => new T.Vector3(x, 0, z)), true, 'centripetal');
  const wakeLook = new T.MeshBasicMaterial({ color: '#f2fbff', transparent: true, opacity: .4, depthWrite: false, side: T.DoubleSide }), shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute([-.9, 0, 0, -1.5, 0, 0, -4, 0, -15, .9, 0, 0, 1.5, 0, 0, 4, 0, -15], 3)); shape.setAttribute('normal', new T.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  const wake = new T.Mesh(shape, wakeLook); wake.name = 'q01b-small-wake'; wake.renderOrder = 2; root.add(wake);
  const p = new T.Vector3(), q = new T.Vector3(), ROUND = 64, STAY = 18;
  const motion = (now: number) => {
    const t = T.MathUtils.euclideanModulo(now, ROUND), v = max(0, (t - STAY) / (ROUND - STAY)), u = v < .12 ? v * v / .2112 : v > .88 ? 1 - (1 - v) ** 2 / .2112 : (v - .06) / .88;
    path.getPointAt(min(.9999, max(0, u)), p); path.getTangentAt(min(.9999, max(0, u)), q);
    const yaw = Math.atan2(q.x, q.z), boat = boats[2];
    boat.position.set(p.x, SEA + .15 * BOAT, p.z); boat.rotation.y = yaw;
    wake.visible = v > .08 && v < .92; wake.position.set(p.x - q.x * 2, SEA + .06, p.z - q.z * 2); wake.rotation.y = yaw;
    for (const i of [0, 1]) boats[i].position.y = SEA + .15 * BOAT + sin(now * .9 + i * 2) * .03;
  };
  motion(0); addRotationMotion(root, motion);
}
