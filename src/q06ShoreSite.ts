import * as T from 'three';
import { box, dark, futureLight, paint, stone, trim } from './cityRig.ts';
import { LOTS } from './layout.ts';
import { NEW_LOT_MODELS, Q06_LOTS } from './newRotationLots.ts';
import { deck } from './skyways.ts';
import { civicWalk } from './streetKit.ts';

export type Point = [number, number, number];

const refuge = LOTS[Q06_LOTS.A], floating = LOTS[Q06_LOTS.B];
export const Q06_A = {
  center: [refuge.x, NEW_LOT_MODELS.Q06.A.y, refuge.z] satisfies Point,
  radius: refuge.size / 2,
  walk: [[-469, .041, 191.75], [-469, .041, 195], [-469, .042, 202], [-475, .044, 214], [-496, .070, 236],
    [-519, .096, 257], [-532, .114, 273], [-534, .121, 283.08]] satisfies Point[],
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

export const q06RefugeWalk = new T.CatmullRomCurve3(Q06_A.walk.map(point => new T.Vector3(...point)));
const refugeWalkSamples = q06RefugeWalk.getSpacedPoints(Math.ceil(q06RefugeWalk.getLength()));

export function q06AccessClearance(option: string, x: number, z: number, margin: number) {
  if (option === 'a') {
    const { center: [cx, , cz], radius, width } = Q06_A;
    return Math.hypot(x - cx, z - cz) < radius + margin ||
      refugeWalkSamples.some(p => Math.hypot(x - p.x, z - p.z) < width / 2 + margin);
  }
  if (option === 'b') {
    const { foot, lift } = Q06_B;
    return Math.hypot(x - T.MathUtils.clamp(x, foot[0], lift[0] + 3), z - lift[2]) < 3 + margin;
  }
  return false;
}

const lane = paint('#d3e5dd', .62);
const refugePaving = paint('#a7b8b0', .85);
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
  const court = new T.Mesh(new T.CylinderGeometry(radius, radius, .54, 128), refugePaving);
  court.name = 'q06-a-refuge-court';
  court.position.set(center[0], center[1] - .27, center[2]);
  court.receiveShadow = true;
  root.add(court);
  const streetscape = civicWalk(q06RefugeWalk, {
    edge: [
      d => -(width / 2 + widening(d, 15, 26, 40, 52, 2.8)
        + widening(d, 45, 63, 81, 96, 7.2) + widening(d, 83, 100, 109, 116.35, 10.6)),
      d => width / 2 + widening(d, 17, 29, 43, 56, 7.7)
        + widening(d, 47, 59, 77, 90, 2.7) + widening(d, 79, 94, 106, 116.35, 6.1),
    ],
    planting: [
      { span: [23, 44], side: -1, width: 1.25 },
      { span: [22, 49], side: 1, width: 2.1 },
      { span: [53.5, 87], side: -1, width: 2.2 },
      { span: [55, 80], side: 1, width: 1.25 },
      { span: [85, 107], side: 1, width: 1.85 },
      { span: [88, 111], side: -1, width: 2.3 },
    ],
    seats: [
      { at: [32, 6.8], width: 3.8, yaw: -2.32 },
      { at: [40, 6.3], width: 2.6, yaw: -2.2 },
      { at: [70, -7.4], width: 5.1, yaw: .72, back: true },
      { at: [98, -9.45], width: 4.2, yaw: 1.03, back: true },
      { at: [106, -9.95], width: 4.4, yaw: 1.44 },
      { at: [94, 5.7], width: 3.6, yaw: -2.02 },
    ],
    shade: [70, -6.55],
    signs: [
      { at: [100, 6.4], yaw: -1.47, label: '避難拠点  →' },
      { at: [103, -7.52], yaw: -2.48, label: '避難集合場所' },
    ],
    residents: [
      { at: [33, 4.65], yaw: -.25 }, { at: [34.2, 5.1], yaw: -2.15 },
      { at: [70.3, -5.2], yaw: -.94 }, { at: [71.6, -5], yaw: 1.9 },
      { at: [101, -4.5], yaw: -.5 }, { at: [102.8, -5.1], yaw: 2.6 },
      { at: [106.8, -6.4], yaw: 1.1 }, { at: [107.2, -5.1], yaw: -1.5 },
      { at: [103.5, 4.5], yaw: 2.4 }, { at: [104.8, 4.65], yaw: -1.5 },
    ],
  });
  streetscape.name = 'q06-a-streetscape';
  root.add(streetscape);
  // Surface threshold for the future passage under the track.
  box(root, [6, .028, 2.5], [x, y - .014, z], lane, 0).name = 'q06-a-portal-floor';
  for (const dx of [-2.9, 2.9]) {
    box(root, [.2, 3.23, 2.4], [x + dx, y + 1.615, z], trim, 0);
    box(root, [.07, 3.1, .065], [x + dx * .97, y + 1.57, z - 1.24], futureLight, 0);
  }
  box(root, [6.25, .32, 2.75], [x, y + 3.35, z], trim, 0);
  box(root, [5.56, .11, .07], [x, y + 3.22, z - 1.38], futureLight, 0);
}

export function q06ApproachB(root: T.Object3D, liftAtTop = false) {
  const { foot, lift, upper, bridgeEnd, seat, width, deckDepth } = Q06_B;
  span(root, 'q06-b-promenade-joint', foot, shift(lift, 2.65, 0, 0), width, .23, stone);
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
  box(root, [5.3, .24, 4.85], [x, low - .12, z], stone, .05).name = 'q06-b-lift-base';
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
  const level = liftAtTop ? high : low;
  box(root, [4.95, .16, 3.65], [x, level - .08, z], dark, 0).name = 'q06-b-lift-car-floor';
  box(root, [4.95, .09, 3.73], [x, level + 2.31, z], lane, .05);
  for (const dz of [-1.77, 1.77]) {
    box(root, [4.95, 1.06, .09], [x, level + .47, z + dz], liftGlazing, 0);
    for (const dx of [-2.39, 2.39]) box(root, [.08, 2.28, .08], [x + dx, level + 1.14, z + dz], trim, 0);
  }
}

export function q06AssetParts(model: T.Object3D, option: 'a' | 'b') {
  const omit = option === 'a' ? ['PLAZA', 'BATTERY', 'PASSAGES'] : ['SITE', 'WATER', 'BRIDGE'];
  for (const name of omit) model.getObjectByName(name)?.removeFromParent();
}
