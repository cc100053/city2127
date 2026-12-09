import * as T from 'three';
import { box, futureLight, paint, stone, trim } from './cityRig.ts';
import { APRON_SLOPE, apronStone, BLOCK_Y } from './laneApron.ts';
import { AUTHORED_LOTS as LOTS } from './layout.ts';
import { authoredPoint } from './lotPlacement.ts';
import { NEW_LOT_MODELS, Q06_LOTS } from './newRotationLots.ts';
import { deck } from './skyways.ts';
import { civicWalk } from './streetKit.ts';

export type Point = [number, number, number];

const refuge = LOTS[Q06_LOTS.A], floating = LOTS[Q06_LOTS.B];
export const Q06_A = {
  center: [refuge.x, NEW_LOT_MODELS.Q06.A.y, refuge.z] satisfies Point,
  radius: refuge.size / 2,
  // R6 (2026-12-03): the Gemini target's S between the Q04 lawn and the shelter, in place of R2's single arc.
  walk: [[-469, .041, 191.75], [-469, .041, 195], [-466, .047, 205], [-468, .054, 216], [-480, .063, 224], [-500, .076, 229], [-515, .087, 238], [-519, .095, 251], [-514, .102, 262], [-519, .109, 272], [-530, .117, 278], [-534, .121, 283.08]] satisfies Point[],
  width: 6,
  portal: [-534, .121, 284.2] satisfies Point,
};
export const Q06_B = {
  center: [floating.x, NEW_LOT_MODELS.Q06.B.y, floating.z] satisfies Point,
  radius: floating.size / 2,
  foot: [-587.55, -.175, 416] satisfies Point,
  lift: [-582.5, -.175, 416] satisfies Point,
  upper: [-582.5, 3.46, 416] satisfies Point,
  bridgeEnd: [-608, 3.46, 416] satisfies Point,
  seat: [-612.5, 3.52, 416] satisfies Point,
  width: 4,
  deckDepth: .32,
};

/** The landing on the pivot shore (still in the authored frame, +x is inland). The sea is on the same side, but here the walk lies inland of the
 * lift behind a raised kerb, with stepped lawns below it. The lift stands on the lawn side, level with the kerb's top, and a 1:12.5 ramp leads
 * down to the walk, so nobody steps over the kerb and nothing hangs over the lawn (surroundings-27, 2026-12-09). */
export const Q06_B_PIVOT: Q06BSite = {
  ...Q06_B, foot: [-578.7, -.045, 416], lift: [-584, .12, 416], upper: [-584, 3.46, 416], plinth: 1,
};
type Q06BSite = Omit<typeof Q06_B, 'foot' | 'lift' | 'upper'> & { foot: Point; lift: Point; upper: Point; plinth?: number };

export const q06RefugeWalk = new T.CatmullRomCurve3(Q06_A.walk.map(point => new T.Vector3(...point)));
const refugeWalkSamples = q06RefugeWalk.getSpacedPoints(Math.ceil(q06RefugeWalk.getLength()));

export function q06AccessClearance(option: string, x: number, z: number, margin: number) {
  if (option === 'a') {
    [x, z] = authoredPoint('q06a', x, z); // moved with the pivot (src/lotPlacement.ts)
    const { center: [cx, , cz], radius, width } = Q06_A;
    return Math.hypot(x - cx, z - cz) < radius + margin ||
      refugeWalkSamples.some(p => Math.hypot(x - p.x, z - p.z) < width / 2 + margin);
  }
  if (option === 'b') {
    // Q06-B moved with the pivot: test the world point in its authored frame.
    [x, z] = authoredPoint('q06b', x, z);
    const { foot, lift } = Q06_B;
    return Math.hypot(x - T.MathUtils.clamp(x, foot[0], lift[0] + 3), z - lift[2]) < 3 + margin;
  }
  return false;
}

const lane = paint('#d3e5dd', .62);
const soffit = paint('#577477', .64);
const liftGlazing = new T.MeshPhysicalMaterial({
  color: '#a1d6d7', roughness: .17, metalness: .12, transparent: true, opacity: .33, depthWrite: false,
});
const shift = ([x, y, z]: Point, dx: number, dy: number, dz: number): Point => [x + dx, y + dy, z + dz];

function span(root: T.Object3D, name: string, from: Point, to: Point, width: number, depth: number, material: T.Material) {
  const geometry = deck(new T.LineCurve3(new T.Vector3(...from), new T.Vector3(...to)), width, depth, 1);
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

/** Keep both footprints clear for the full run, including during an exclusive swap. */
export const q06BackdropClearance = (x: number, z: number, margin: number) =>
  q06AccessClearance('a', x, z, margin) || q06AccessClearance('b', x, z, margin);

// Feather the outer edge between the full-width sections, leaving the 6 m travel line fixed.
const widening = (distance: number, start: number, full: number, release: number, end: number, reach: number) =>
  reach * T.MathUtils.smoothstep(distance, start, full) * (1 - T.MathUtils.smoothstep(distance, release, end));

export function q06ApproachA(root: T.Object3D) {
  const { center, radius, width, portal: [x, y, z] } = Q06_A;
  // The court is the block's own paving, falling 1:12.5 to the block all round (surroundings-27, 2026-12-09): the mint disc it replaces lay half
  // buried in the block on the moved lot and ended in a step.
  const rise = center[1] - BLOCK_Y + .02, top = radius - 5;
  const court = new T.Mesh(new T.CylinderGeometry(top, top + rise * APRON_SLOPE, rise, 128), apronStone);
  court.name = 'q06-a-refuge-court';
  court.position.set(center[0], center[1] - rise / 2, center[2]);
  court.receiveShadow = true;
  root.add(court);
  // R5/R6 (owner review of R4, 2026-12-02: far from the Gemini target): a planted street rather than a wide plaza, now on the
  // target's S. Lengths below are authored on the R5 116.4 m walk and stretched to the S (`at`); the 6 m line keeps a modest seat
  // pocket each side, deep flowering verges with street trees line both edges, a green pergola shades the Q04-end and middle
  // pockets, and the arrival forecourt keeps its R4 width for gathering. Seats and signs turn to the walk by themselves.
  const k = q06RefugeWalk.getLength() / 116.4, at = (d: number) => d * k;
  const span = (a: number, b: number): [number, number] => [at(a), at(b)];
  const streetscape = civicWalk(q06RefugeWalk, {
    edge: [
      d => -(width / 2 + widening(d / k, 56, 62, 80, 86, 4) + widening(d / k, 86, 100, 109, 116.4, 7.5)),
      d => width / 2 + widening(d / k, 22, 28, 40, 46, 3.6) + widening(d / k, 86, 97, 106, 116.4, 4.5),
    ],
    planting: [],
    belts: [
      { span: span(9, 54), side: -1, width: 5.6, trees: 6.5, treeScale: 1.45 },
      { span: span(57, 85), side: -1, width: 4.6, trees: 7 },
      { span: span(88, 110), side: -1, width: 5, trees: 6.5 },
      { span: span(10, 20), side: 1, width: 4.8, trees: 5, treeScale: 1.5 },
      { span: span(23, 45), side: 1, width: 4.8, trees: 0 },
      { span: span(51, 80), side: 1, width: 5.8, trees: 7 },
      { span: span(88, 101), side: 1, width: 4.2, trees: 6.5 },
    ],
    seats: [
      { at: [at(31), 6.1], width: 3.4 }, { at: [at(37), 6.1], width: 3.4 },
      { at: [at(68), -6.4], width: 3.4, back: true }, { at: [at(74), -6.4], width: 3.4, back: true },
      { at: [at(98), -8.4], width: 4.2, back: true }, { at: [at(106), -8.6], width: 4.4 }, { at: [at(95), 6.4], width: 3.6 },
    ],
    shades: [[at(34), 5.8], [at(71), -5.6]],
    signs: [
      { at: [at(100), 6.4], label: '避難拠点  →' },
      { at: [at(103), -7.52], label: '避難集合場所' },
    ],
    residents: [
      // Q04 end: a couple heading out, others resting under the first pergola.
      { at: [at(12), -.8], yaw: 2.6 }, { at: [at(12.6), .1], yaw: 2.5 }, { at: [at(30.5), 5], yaw: -.25 }, { at: [at(33.8), 5.2], yaw: -2.15 },
      { at: [at(37.5), 4.9], yaw: -2.6 },
      // Walkers along the line, both directions.
      { at: [at(21), 1.2], yaw: -.6 }, { at: [at(45), -1.3], yaw: 2.5 }, { at: [at(46), -.4], yaw: 2.6 }, { at: [at(55), 1.6], yaw: -.7 },
      { at: [at(84), -1], yaw: 2.4 }, { at: [at(87), .8], yaw: -.8 },
      // Under the middle pergola.
      { at: [at(67.5), -5.5], yaw: -.94 }, { at: [at(69.2), -5.6], yaw: 1.9 }, { at: [at(73.6), -5.4], yaw: -1.2 }, { at: [at(76), -4.6], yaw: 2.2 },
      // Arrival forecourt: groups reading the boards and resting.
      { at: [at(101), -4.5], yaw: -.5 }, { at: [at(102.8), -5.1], yaw: 2.6 }, { at: [at(106.8), -6.4], yaw: 1.1 }, { at: [at(107.2), -5.1], yaw: -1.5 },
      { at: [at(103.5), 4.5], yaw: 2.4 }, { at: [at(104.8), 4.65], yaw: -1.5 }, { at: [at(109.5), 1.5], yaw: -.2 }, { at: [at(110.4), 2.6], yaw: 2.9 },
      { at: [at(97), -1.5], yaw: -.5 }, { at: [at(112), -6.5], yaw: .9 },
      // More people along the far-shot S (R6 review): families strolling, a pair chatting under the trees, a runner heading home.
      { at: [at(16), -1.6], yaw: 2.4 }, { at: [at(16.8), -.9], yaw: 2.5 }, { at: [at(17.4), -1.9], yaw: 2.3 },
      { at: [at(27), 1.8], yaw: -.7 }, { at: [at(50), .4], yaw: 2.6 }, { at: [at(50.9), 1.2], yaw: 2.7 },
      { at: [at(61), -1.8], yaw: -.6 }, { at: [at(62), -2.4], yaw: 2.5 }, { at: [at(79), 1.2], yaw: 2.3 },
      { at: [at(91), -2.2], yaw: -.7 }, { at: [at(92), -1.4], yaw: -.6 }, { at: [at(99.5), 3.2], yaw: 1.8 },
      { at: [at(108.5), -3.2], yaw: -.4 }, { at: [at(109.3), -2.5], yaw: 2.9 },
    ],
  });
  streetscape.name = 'q06-a-streetscape';
  root.add(streetscape);
  // Surface threshold for the future passage under the track.
  const gate = new T.Group(); gate.name = 'q06-a-portal'; root.add(gate);
  box(gate, [6, .028, 2.5], [x, y - .014, z], lane, 0).name = 'q06-a-portal-floor';
  for (const dx of [-2.9, 2.9]) {
    box(gate, [.2, 3.23, 2.4], [x + dx, y + 1.615, z], trim, 0);
    box(gate, [.07, 3.1, .065], [x + dx * .97, y + 1.57, z - 1.24], futureLight, 0);
  }
  box(gate, [6.25, .32, 2.75], [x, y + 3.35, z], trim, 0);
  box(gate, [5.56, .11, .07], [x, y + 3.22, z - 1.38], futureLight, 0);
}

export function q06ApproachB(root: T.Object3D, liftAtTop = false, site: Q06BSite = Q06_B) {
  const { foot, lift, upper, bridgeEnd, seat, width, deckDepth, plinth = .24 } = site;
  if (site === Q06_B) span(root, 'q06-b-promenade-joint', foot, shift(lift, 2.65, 0, 0), width, .23, stone);
  else {
    const kerb = shift(foot, -2.06, lift[1] - foot[1], 0);
    span(root, 'q06-b-promenade-joint', shift(lift, 2.6, 0, 0), kerb, width, .3, stone);
    span(root, 'q06-b-promenade-ramp', kerb, foot, width, .3, stone);
  }
  const [x, low, z] = lift;
  const high = upper[1];
  const exit = shift(upper, -2.65, 0, 0);
  span(root, 'q06-b-fixed-bridge', exit, bridgeEnd, width, deckDepth, stone);
  span(root, 'q06-b-gangway', bridgeEnd, seat, 3.4, .16, stone);
  // The walkway below the bridge and the native coping both stay continuous.
  box(root, [.65, 4.45, .65], [-603, 1.04, z], soffit, .08);
  box(root, [.75, .45, 4.2], [-603, 2.92, z], soffit, .05);
  for (const dz of [-1.92, 1.92]) {
    span(root, 'q06-b-bridge-rail', shift(exit, 0, 1.06, dz), shift(bridgeEnd, 0, 1.06, dz), .12, .13, trim);
    span(root, 'q06-b-bridge-light', shift(exit, 0, .12, dz * .94), shift(bridgeEnd, 0, .12, dz * .94), .09, .06, futureLight);
    for (const px of [-587, -591, -595, -599, -603, -607.7]) {
      box(root, [.12, 1.06, .12], [px, high + .52, z + dz], trim, 0);
    }
  }
  for (const dz of [-1.62, 1.62]) {
    span(root, 'q06-b-gangway-rail', shift(bridgeEnd, 0, 1.02, dz), shift(seat, 1, 1.02, dz), .12, .13, trim);
    box(root, [.12, 1, .12], [bridgeEnd[0], high + .5, z + dz], trim, 0);
    box(root, [.12, 1, .12], [seat[0] + 1, seat[1] + .49, z + dz], trim, 0);
  }

  const roof = high + 2.9;
  box(root, [5.3, plinth, 4.85], [x, low - plinth / 2 - (site === Q06_B ? 0 : .04), z], stone, .05).name = 'q06-b-lift-base';
  box(root, [5.65, .32, 5.15], [x, roof, z], trim, .08);
  for (const dz of [-2.18, 2.18]) {
    box(root, [4.95, roof - low, .09], [x, (roof + low) / 2, z + dz], liftGlazing, 0);
    for (const dx of [-2.52, 2.52]) {
      box(root, [.16, roof - low, .18], [x + dx, (roof + low) / 2, z + dz], trim, 0);
    }
    box(root, [4.9, .15, .08], [x, high + .08, z + dz], futureLight, 0);
  }
  // The two fixed headers show opposite land/bridge entrances. The car has one floor at each reviewed stop.
  box(root, [.18, .21, 4.45], [x + 2.56, low + 2.52, z], trim, 0);
  box(root, [.18, .21, 4.45], [x - 2.56, high + 2.49, z], trim, 0);
  box(root, [.2, .16, 3.68], [x - 2.57, high - .08, z], trim, 0).name = 'q06-b-upper-threshold';
  // The car rides between the two stops (`q06LiftMotion`); `liftAtTop` only sets where a still view shows it.
  const car = new T.Group();
  car.name = 'q06-b-lift-car';
  car.position.y = liftAtTop ? high : low;
  root.add(car);
  // A pale floor with a lit edge: the dark one read as an open pit from the walk.
  box(car, [4.95, .16, 3.65], [x, -.08, z], stone, 0).name = 'q06-b-lift-car-floor';
  for (const dz of [-1.6, 1.6]) box(car, [4.7, .03, .1], [x, .01, z + dz], futureLight, 0);
  box(car, [4.95, .09, 3.73], [x, 2.31, z], lane, .05);
  for (const dz of [-1.77, 1.77]) {
    box(car, [4.95, 1.06, .09], [x, .47, z + dz], liftGlazing, 0);
    for (const dx of [-2.39, 2.39]) box(car, [.08, 2.28, .08], [x + dx, 1.14, z + dz], trim, 0);
  }
  return car;
}

/** Q06-B lift (phase 2 motion): 20 s round trip, 4 s at the promenade, 6 s up to the bridge, 4 s there, 6 s down. */
export function q06LiftMotion(car: T.Object3D, site: Q06BSite = Q06_B) {
  const low = site.lift[1], high = site.upper[1], ease = (u: number) => u * u * (3 - 2 * u);
  return (now: number) => {
    const t = now % 20, k = t < 4 ? 0 : t < 10 ? ease((t - 4) / 6) : t < 14 ? 1 : 1 - ease((t - 14) / 6);
    car.position.y = low + (high - low) * k;
  };
}

export function q06AssetParts(model: T.Object3D, option: 'a' | 'b') {
  const omit = option === 'a' ? ['PLAZA', 'BATTERY', 'PASSAGES'] : ['SITE', 'WATER', 'BRIDGE'];
  for (const name of omit) model.getObjectByName(name)?.removeFromParent();
}
