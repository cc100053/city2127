import * as T from 'three';
import { bake, box, dark, futureLight, paint, stone, trim } from './cityRig.ts';
import { LOTS } from './layout.ts';
import { addCityModel } from './modelAssets.ts';
import { NEW_LOT_MODELS } from './newRotationLots.ts';
import { loadRotationLotModel, prepareStormPier } from './rotationLotModels.ts';
import { deck } from './skyways.ts';

type Point = [number, number, number];
export type Q06Review = 'base' | 'a' | 'b' | 'c';

export const Q06_A = {
  center: [-461, .112, 338] satisfies Point,
  radius: 52,
  walk: [[-469, .041, 191.75], [-469, .041, 195], [-469, .121, 287.6]] satisfies Point[],
  width: 6,
  portal: [-469, .121, 289] satisfies Point,
};
export const Q06_B = {
  center: [-651, -3.6, 416] satisfies Point,
  radius: 47,
  foot: [-587.55, -.175, 416] satisfies Point,
  lift: [-582.5, -.175, 416] satisfies Point,
  upper: [-582.5, 3.46, 416] satisfies Point,
  bridgeEnd: [-608, 3.46, 416] satisfies Point,
  seat: [-612.5, 3.52, 416] satisfies Point,
  width: 4,
  deckDepth: .32,
};

export function q06ReviewState(value: string | null): Q06Review | null {
  return value === 'base' || value === 'a' || value === 'b' || value === 'c' ? value : null;
}

export function q06AccessClearance(option: Q06Review, x: number, z: number, margin: number) {
  if (option === 'a') {
    const { center: [cx, , cz], radius, walk, width } = Q06_A;
    return Math.hypot(x - cx, z - cz) < radius + margin ||
      Math.hypot(x - walk[0][0], z - T.MathUtils.clamp(z, walk[0][2], walk[2][2])) < width / 2 + margin;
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

export function q06ApproachA(root: T.Object3D) {
  const { center, radius, walk: [from, joint, to], width, portal: [x, y, z] } = Q06_A;
  const court = new T.Mesh(new T.CylinderGeometry(radius, radius, .54, 128), refugePaving);
  court.name = 'q06-a-refuge-court';
  court.position.set(center[0], center[1] - .27, center[2]);
  court.receiveShadow = true;
  root.add(court);
  span(root, 'q06-a-platform-joint', from, joint, width, .32, refugePaving);
  span(root, 'q06-a-walk', joint, to, width, .54, refugePaving);
  for (const dx of [-2.58, 2.58]) {
    span(root, 'q06-a-wayfinding', shift(joint, dx, .018, 0), shift(to, dx, .018, 0), .12, .035, futureLight);
  }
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

function envelopePlan(scene: T.Scene, option: Q06Review) {
  const c = LOTS['storm-island'];
  for (const { x, z, radius, id, color } of [
    { x: Q06_A.center[0], z: Q06_A.center[2], radius: Q06_A.radius, id: 'a', color: '#eea350' },
    { x: Q06_B.center[0], z: Q06_B.center[2], radius: Q06_B.radius, id: 'b', color: '#40efde' },
    { x: c.x, z: c.z, radius: c.size / 2, id: 'c', color: '#b990ff' },
  ]) {
    const outline = new T.Mesh(new T.RingGeometry(radius - 1.1, radius + 1.1, 160),
      new T.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, transparent: true, opacity: option === id ? .95 : .74, toneMapped: false }));
    outline.name = 'q06-plan-' + id;
    outline.rotation.x = -Math.PI / 2;
    outline.position.set(x, .48, z);
    outline.renderOrder = 40;
    scene.add(outline);
  }
}

export function q06Camera(option: Q06Review, view: string | null): {position: Point; target: Point; fov: number} {
  if (view === 'plan') return { position: [-639, 730, 437], target: [-639, 0, 424], fov: 41 };
  if (view === 'detail' && option === 'a') return { position: [-608, 96, 246], target: [-469, 9, 250], fov: 48 };
  if (view === 'detail' && option === 'b') return { position: [-614, 32, 462], target: [-605, 6, 415], fov: 50 };
  if (view === 'detail' && option === 'c') return { position: [-592, 62, 613], target: [-634, 13, 531], fov: 48 };
  return { position: [-1050, 365, 815], target: [-648, 16, 429], fov: 49 };
}

export async function mountQ06Review(scene: T.Scene, option: Q06Review, params: URLSearchParams) {
  const q04 = loadRotationLotModel(scene, 'Q04', 'A').then(root => { root.visible = true; });
  if (option === 'base' || option === 'c') {
    prepareStormPier(scene).visible = true;
    const original = await loadRotationLotModel(scene, 'Q06', option === 'base' ? 'A' : 'C');
    original.visible = true;
  } else {
    const root = new T.Group();
    const site = option === 'a' ? Q06_A : Q06_B;
    const placed = await addCityModel(root, NEW_LOT_MODELS.Q06[option === 'a' ? 'A' : 'B'].url,
      site.center, option === 'a' ? Math.PI : Math.PI / 2);
    q06AssetParts(placed, option);
    placed.traverse(object => {
      if (!(object instanceof T.Mesh) || Array.isArray(object.material) || !object.material.transparent) return;
      object.material.depthWrite = false;
      object.castShadow = false;
    });
    placed.add(...bake(placed, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent));
    if (option === 'a') q06ApproachA(root);
    else q06ApproachB(root, params.get('q06Lift') === 'upper');
    root.name = 'q06-shore-review-' + option;
    scene.add(root);
  }
  await q04;
  if (params.get('q06View') === 'plan') envelopePlan(scene, option);
}
